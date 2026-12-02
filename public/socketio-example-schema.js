const types = new Set([
  "string",
  "number",
  "integer",
  "boolean",
  "object",
  "array",
  "null",
]);
export const socketIOCombinations = ["allOf", "anyOf", "oneOf"];
const fields = new Set([
  "type",
  "description",
  "default",
  "enum",
  "format",
  "properties",
  "required",
  "items",
  "x-schema-orders",
  "x-schema-mock",
  "x-schema-refs",
  ...socketIOCombinations,
]);
const reservedKeys = new Set(["__proto__", "prototype", "constructor"]);
const referencePrefix = "#/components/schemas/";
const referenceField = "x-schema-refs";
const orderField = "x-schema-orders";
const overrideField = "x-schema-overrides";

function object(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value))
  );
}

export function socketIOReferenceModelId(entry) {
  if (
    !object(entry) ||
    Object.keys(entry).some((key) => !["$ref", overrideField].includes(key)) ||
    typeof entry.$ref !== "string" ||
    !entry.$ref.startsWith(referencePrefix) ||
    entry.$ref.length > 4096
  )
    return null;
  let pointer;
  try {
    pointer = decodeURIComponent(entry.$ref.slice(referencePrefix.length));
  } catch {
    return null;
  }
  if (!pointer || /\/|~(?:[^01]|$)/.test(pointer)) return null;
  const id = pointer.replaceAll("~1", "/").replaceAll("~0", "~");
  return id.length <= 200 && id.isWellFormed() && !reservedKeys.has(id)
    ? id
    : null;
}

const fieldName = (name) =>
  typeof name === "string" &&
  name.length > 0 &&
  name.isWellFormed() &&
  name.length <= 512 &&
  !reservedKeys.has(name);
const description = (text) =>
  typeof text === "string" && text.isWellFormed() && text.length <= 8192;
const scalarDefault = (value) =>
  value === null ||
  typeof value === "boolean" ||
  Number.isFinite(value) ||
  description(value);
const enumValues = (values) =>
  Array.isArray(values) &&
  values.length > 0 &&
  values.length <= 100 &&
  new Set(values).size === values.length &&
  values.every(scalarDefault);
export const socketIOExampleFormat = (value) =>
  typeof value === "string" &&
  /^[a-zA-Z0-9][\w.-]{0,127}$/.test(value) &&
  !Object.hasOwn(Object.prototype, value);
const allowedOverrides = {
  description,
  default: scalarDefault,
  enum: enumValues,
  format: socketIOExampleFormat,
  "x-schema-mock": description,
};

export function socketIODefaultMatchesType(value, type) {
  if (!scalarDefault(value)) return false;
  if (!type) return true;
  if (value === null) return type === "null";
  if (type === "integer") return Number.isSafeInteger(value);
  return typeof value === type;
}

export function socketIOEnumMatchesType(values, type) {
  return (
    enumValues(values) &&
    values.every((value) => socketIODefaultMatchesType(value, type))
  );
}

function validOverride(patch) {
  return (
    object(patch) &&
    Object.keys(patch).length > 0 &&
    Object.entries(patch).every(
      ([key, value]) =>
        Object.hasOwn(allowedOverrides, key) && allowedOverrides[key](value),
    )
  );
}

export function socketIOModelReference(id) {
  return {
    $ref:
      referencePrefix +
      encodeURIComponent(id.replaceAll("~", "~0").replaceAll("/", "~1")),
  };
}

export function socketIOFieldOrder(schema) {
  return [
    ...new Set([
      ...(schema[orderField] ?? []),
      ...Object.keys(schema.properties ?? {}),
      ...Object.keys(schema[referenceField] ?? {}),
    ]),
  ];
}

export function socketIOSchemaHasModels(schema, withFieldSettings = false) {
  return Boolean(
    schema &&
      (Object.values(schema[referenceField] ?? {}).some(
        (reference) =>
          !withFieldSettings ||
          Object.values(reference?.[overrideField] ?? {}).some(
            (patch) => patch !== null,
          ),
      ) ||
        Object.values(schema.properties ?? {}).some((child) =>
          socketIOSchemaHasModels(child, withFieldSettings),
        ) ||
        socketIOCombinations.some(
          (key) =>
            Array.isArray(schema[key]) &&
            schema[key].some((child) =>
              socketIOSchemaHasModels(child, withFieldSettings),
            ),
        ) ||
        socketIOSchemaHasModels(schema.items, withFieldSettings)),
  );
}

export function validateSocketIOExampleSchema(schema) {
  const fail = () => {
    throw Error("Socket.IO 数据结构无效或包含待接入的字段");
  };
  let count = 0;
  function walk(node, depth) {
    if (
      !object(node) ||
      ++count > 2000 ||
      depth > 24 ||
      Object.keys(node).some((key) => !fields.has(key))
    )
      fail();
    if (node.type !== undefined && !types.has(node.type)) fail();
    for (const [key, valid] of Object.entries(allowedOverrides))
      if (node[key] !== undefined && !valid(node[key])) fail();
    if (node.properties !== undefined && !object(node.properties)) fail();
    const properties = Object.entries(node.properties ?? {});
    const names = new Set(properties.map(([name]) => name));
    if (node[referenceField] !== undefined) {
      if (
        !object(node[referenceField]) ||
        (node.type && node.type !== "object")
      )
        fail();
      for (const [slot, entry] of Object.entries(node[referenceField])) {
        if (
          ++count > 2000 ||
          !/^[a-zA-Z0-9_-]{1,128}$/.test(slot) ||
          reservedKeys.has(slot) ||
          names.has(slot) ||
          !socketIOReferenceModelId(entry)
        )
          fail();
        names.add(slot);
        const overrides = entry[overrideField];
        if (overrides === undefined) continue;
        if (!object(overrides)) fail();
        for (const [key, patch] of Object.entries(overrides)) {
          if (
            ++count > 2000 ||
            !fieldName(key) ||
            (patch !== null && !validOverride(patch))
          )
            fail();
        }
      }
    }
    for (const [name, child] of properties) {
      if (!fieldName(name)) fail();
      walk(child, depth + 1);
    }
    for (const key of ["required", "x-schema-orders"]) {
      const list = node[key];
      if (list === undefined) continue;
      if (
        !Array.isArray(list) ||
        list.length > names.size ||
        new Set(list).size !== list.length ||
        list.some((name) => !names.has(name))
      )
        fail();
    }
    if (node.items !== undefined) walk(node.items, depth + 1);
    for (const key of socketIOCombinations) {
      if (node[key] === undefined) continue;
      const branches = node[key];
      if (!Array.isArray(branches) || !branches.length || branches.length > 16)
        fail();
      for (const branch of branches) walk(branch, depth + 1);
    }
  }
  walk(schema, 0);
  if (new TextEncoder().encode(JSON.stringify(schema)).byteLength > 256 * 1024)
    fail();
}

export function socketIOObjectModel(model) {
  const schema = model?.schema;
  if (
    !object(schema) ||
    socketIOCombinations.some((key) => Object.hasOwn(schema, key)) ||
    (schema.type !== "object" && (schema.type || !schema.properties))
  )
    return false;
  try {
    validateSocketIOExampleSchema(schema);
    return true;
  } catch {
    return false;
  }
}

export function addSocketIOModelReferences(node, ids) {
  const refs = (node[referenceField] ??= {});
  const order = socketIOFieldOrder(node);
  for (const id of ids) {
    const slot = crypto.randomUUID();
    refs[slot] = socketIOModelReference(id);
    order.push(slot);
    (node.required ??= []).push(slot);
  }
  node[orderField] = order;
}

export function replaceSocketIOModelReference(node, slot, inline) {
  const order = socketIOFieldOrder(node);
  const additions = socketIOFieldOrder(inline ?? {});
  if (additions.some((key) => key !== slot && order.includes(key)))
    throw Error("模型字段与已有字段同名");
  if (additions.length)
    node.properties = { ...node.properties, ...inline.properties };
  node[orderField] = order.flatMap((key) => (key === slot ? additions : [key]));
  if (node.required || inline?.required)
    node.required = [
      ...new Set([
        ...(node.required ?? []).filter((key) => key !== slot),
        ...(inline?.required ?? []),
      ]),
    ];
  delete node[referenceField][slot];
  if (!Object.keys(node[referenceField]).length) delete node[referenceField];
}

export function resolveSocketIOSchemaModels(schema, models) {
  validateSocketIOExampleSchema(schema);
  const inspected = new Set();
  let count = 0;
  function resolve(node, ancestors, depth) {
    if (++count > 2000 || depth > 24)
      throw Error("模型字段展开超过节点或深度限制");
    const next = { ...node };
    if (node.items) next.items = resolve(node.items, ancestors, depth + 1);
    for (const key of socketIOCombinations)
      if (node[key])
        next[key] = node[key].map((branch) =>
          resolve(branch, ancestors, depth + 1),
        );
    if (!node[referenceField] && !node.properties) return next;
    const columns = new Map();
    const required = new Set(node.required ?? []);
    const add = (key, field) => {
      if (columns.has(key)) throw Error("模型字段与已有字段同名");
      columns.set(key, field);
    };
    for (const key of socketIOFieldOrder(node)) {
      if (!Object.hasOwn(node[referenceField] ?? {}, key)) {
        add(key, resolve(node.properties[key], ancestors, depth + 1));
        continue;
      }
      const id = socketIOReferenceModelId(node[referenceField][key]);
      const model = models.get(id);
      if (!model) throw Error("当前项目缺少引用的模型");
      if (ancestors.has(id)) throw Error("模型引用存在循环");
      if (!inspected.has(id)) {
        if (!socketIOObjectModel(model))
          throw Error("引用模型包含暂未接入的结构");
        inspected.add(id);
      }
      const resolved = resolve(
        model.schema,
        new Set([...ancestors, id]),
        depth + 1,
      );
      const overrides = node[referenceField][key][overrideField] ?? {};
      if (
        Object.keys(overrides).some(
          (name) => !Object.hasOwn(resolved.properties ?? {}, name),
        )
      )
        throw Error("模型字段已变化，请在 Raw 编辑中移除原字段覆盖");
      const modelRequired = new Set(resolved.required ?? []);
      for (const name of socketIOFieldOrder(resolved)) {
        if (overrides[name] === null) continue;
        const field = resolved.properties[name];
        add(
          name,
          Object.hasOwn(overrides, name)
            ? { ...field, ...overrides[name] }
            : field,
        );
        if (modelRequired.has(name)) required.add(name);
      }
      required.delete(key);
    }
    next.properties = Object.fromEntries(columns);
    next[orderField] = [...columns.keys()];
    if (node.required || required.size) next.required = [...required];
    delete next[referenceField];
    return next;
  }
  const resolved = resolve(schema, new Set(), 0);
  validateSocketIOExampleSchema(resolved);
  return resolved;
}

export function resolveSocketIOModelReference(entry, models) {
  return resolveSocketIOSchemaModels(
    { type: "object", [referenceField]: { model: entry } },
    models,
  );
}

export function setSocketIOModelOverrides(entry, name, patch) {
  if (
    !fieldName(name) ||
    (patch !== null &&
      (!object(patch) || (Object.keys(patch).length && !validOverride(patch))))
  )
    throw Error("模型字段覆盖无效或过长");
  const next = { ...entry[overrideField] };
  if (patch === null || Object.keys(patch).length) next[name] = patch;
  else delete next[name];
  if (Object.keys(next).length) entry[overrideField] = next;
  else delete entry[overrideField];
}
