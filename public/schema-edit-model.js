import { schemaChildMode } from "./schema-positions.js";
import { copyProjectData } from "./project-data-copy.js";
export const object = (value) =>
  value && typeof value === "object" && !Array.isArray(value);
export const schemaTypes = Object.freeze([
  "string",
  "integer",
  "number",
  "boolean",
  "object",
  "array",
  "null",
]);
const types = schemaTypes;
export const combinations = ["allOf", "anyOf", "oneOf"];
export const constraintFields = {
  minimum: "数值下限",
  maximum: "数值上限",
  multipleOf: "数值步长",
  minLength: "最短长度",
  maxLength: "最长长度",
  minItems: "最少数组项",
  maxItems: "最多数组项",
  minProperties: "最少属性数",
  maxProperties: "最多属性数",
  format: "格式",
  pattern: "正则表达式",
  enum: "枚举（JSON数组）",
};
function editConstraints(node, fields) {
  if (!object(fields)) throw Error("约束字段必须为对象");
  for (const [key, value] of Object.entries(fields)) {
    if (!Object.hasOwn(constraintFields, key)) throw Error("未支持的约束字段");
    if (typeof value !== "string" || value.length > 65536)
      throw Error("约束输入无效或过长");
    if (!value.trim()) {
      delete node[key];
      continue;
    }
    if (key === "enum") {
      let values;
      try {
        values = JSON.parse(value);
      } catch {
        throw Error("枚举必须为JSON数组");
      }
      if (!Array.isArray(values) || !values.length || values.length > 100)
        throw Error("枚举须含1至100项");
      node[key] = values;
    } else if (["format", "pattern"].includes(key)) {
      if (value.length > 4096) throw Error("文本约束最多4096字符");
      node[key] = value;
    } else {
      const n = Number(value);
      if (
        !Number.isFinite(n) ||
        (key === "multipleOf" && n <= 0) ||
        (/Length$|Items$|Properties$/.test(key) &&
          (!Number.isSafeInteger(n) || n < 0))
      )
        throw Error("数值约束无效");
      node[key] = n;
    }
  }
  for (const [min, max] of [
    ["minimum", "maximum"],
    ["minLength", "maxLength"],
    ["minItems", "maxItems"],
    ["minProperties", "maxProperties"],
  ])
    if (
      (Object.hasOwn(fields, min) || Object.hasOwn(fields, max)) &&
      typeof node[min] === "number" &&
      typeof node[max] === "number" &&
      node[min] > node[max]
    )
      throw Error("约束下限不能大于上限");
}
function nodeAt(schema, path) {
  if (!Array.isArray(path) || path.length > 32) throw Error("结构路径无效");
  let node = schema;
  for (let i = 0; i < path.length; ) {
    if (!object(node)) throw Error("结构路径无效");
    if (
      path[i] === "properties" &&
      i + 1 < path.length &&
      object(node.properties) &&
      Object.hasOwn(node.properties, path[i + 1])
    ) {
      node = node.properties[path[i + 1]];
      i += 2;
    } else if (path[i] === "items" && object(node.items)) {
      node = node.items;
      i++;
    } else if (
      combinations.includes(path[i]) &&
      Array.isArray(node[path[i]]) &&
      Number.isInteger(path[i + 1]) &&
      Object.hasOwn(node[path[i]], path[i + 1])
    ) {
      node = node[path[i]][path[i + 1]];
      i += 2;
    } else throw Error("结构路径无效");
  }
  return node;
}
function editable(node) {
  if (!object(node)) throw Error("布尔结构请用JSON高级编辑");
  if (node.$ref) throw Error("引用结构请用JSON高级编辑");
}
function name(value) {
  const text = String(value ?? "");
  if (!text.trim() || text.length > 200)
    throw Error("字段名不能为空且至多200字符");
  return text;
}
function visitSchemaPositions(schema, callback) {
  let visited = 0;
  const visit = (node, depth = 0, mode = "schema") => {
    if (depth > 64) throw Error("结构嵌套过深");
    if (!node || typeof node !== "object") return;
    if (++visited > 5000) throw Error("引用检查最多5000节点，请用JSON编辑");
    if (mode === "schema") callback(node);
    for (const [key, value] of Object.entries(node)) {
      const childMode = Array.isArray(node)
        ? mode === "list"
          ? "schema"
          : "literal"
        : mode === "schema"
          ? schemaChildMode(key, value)
          : mode === "map" || (mode === "dependencies" && !Array.isArray(value))
            ? "schema"
            : "literal";
      visit(value, depth + 1, childMode);
    }
  };
  visit(schema);
}
function checkReferences(schema, path, { strictPointers = false } = {}) {
  const prefix =
    "#/" +
    path
      .map((key) => String(key).replace(/~/g, "~0").replace(/\//g, "~1"))
      .join("/");
  visitSchemaPositions(schema, (node) => {
    let reference = node.$ref;
    if (typeof reference === "string") {
      try {
        reference = decodeURIComponent(reference);
      } catch {}
    }
    if (
      strictPointers &&
      (Object.hasOwn(node, "$dynamicRef") ||
        Object.hasOwn(node, "$recursiveRef") ||
        (Object.hasOwn(node, "$ref") &&
          (typeof reference !== "string" ||
            (reference !== "#" && !reference.startsWith("#/")))))
    )
      throw Error("组合包含非本地Pointer或动态引用，请用JSON编辑");
    if (
      typeof reference === "string" &&
      (reference === prefix || reference.startsWith(prefix + "/"))
    )
      throw Error("此字段被本地引用使用，请先在JSON中更新引用");
  });
}
export function schemaRows(schema) {
  const rows = [];
  const walk = (node, path, label, required, depth) => {
    if (rows.length >= 500) throw Error("可视结构最多500节点");
    if (depth > 16) throw Error("可视结构最多16层");
    rows.push({ path, name: label, schema: node, required, depth });
    if (!object(node) || node.$ref) return;
    if (node.properties !== undefined && !object(node.properties))
      throw Error("properties必须是对象");
    if (
      node.required !== undefined &&
      (!Array.isArray(node.required) ||
        node.required.some((key) => typeof key !== "string"))
    )
      throw Error("required必须是字段名数组");
    const properties = new Map(Object.entries(node.properties || {}));
    const order = Array.isArray(node["x-schema-orders"])
      ? [...new Set([...node["x-schema-orders"], ...properties.keys()])].filter(
          (key) => properties.has(key),
        )
      : [...properties.keys()];
    for (const key of order)
      walk(
        properties.get(key),
        [...path, "properties", key],
        key,
        (node.required || []).includes(key),
        depth + 1,
      );
    if (object(node.items))
      walk(node.items, [...path, "items"], "数组项", false, depth + 1);
    for (const kind of combinations) {
      if (!Object.hasOwn(node, kind)) continue;
      if (
        !Array.isArray(node[kind]) ||
        !node[kind].length ||
        node[kind].length > 100
      )
        throw Error("组合须含1至100个分支");
      for (const [index, branch] of node[kind].entries()) {
        if (typeof branch !== "boolean" && !object(branch))
          throw Error("组合分支须为Schema对象或布尔值");
        walk(
          branch,
          [...path, kind, index],
          kind + " 分支 " + (index + 1),
          false,
          depth + 1,
        );
      }
    }
  };
  walk(schema, [], "根结构", false, 0);
  return rows;
}
export function editSchemaNode(schema, path, fields) {
  const next = copyProjectData(schema),
    node = nodeAt(next, path);
  editable(node);
  if (Object.hasOwn(fields, "constraints"))
    editConstraints(node, fields.constraints);
  if (fields.type) {
    if (!types.includes(fields.type)) throw Error("字段类型无效");
    node.type = fields.type;
    if (fields.type === "array" && !Object.hasOwn(node, "items"))
      node.items = { type: "string" };
  }
  if (Object.hasOwn(fields, "description")) {
    const text = String(fields.description);
    if (text.length > 8192) throw Error("说明最多8192字符");
    node.description = text;
  }
  if (Object.hasOwn(fields, "mock")) {
    const rule = fields.mock;
    if (typeof rule !== "string" || !rule.isWellFormed() || rule.length > 8192)
      throw Error("Mock 规则格式无效或过长");
    if (rule.trim()) node["x-schema-mock"] = rule;
    else delete node["x-schema-mock"];
  }
  if (Object.hasOwn(fields, "example")) {
    if (fields.example === "") delete node.example;
    else {
      try {
        node.example = JSON.parse(fields.example);
      } catch {
        throw Error("示例必须为有效JSON，字符串请加双引号");
      }
    }
  }
  if (path.length >= 2 && path.at(-2) === "properties") {
    const parent = nodeAt(next, path.slice(0, -2)),
      old = path.at(-1),
      key = Object.hasOwn(fields, "name") ? name(fields.name) : old;
    if (key !== old) {
      if (Object.hasOwn(parent.properties, key)) throw Error("字段已存在");
      checkReferences(schema, path);
      parent.properties = Object.fromEntries(
        Object.entries(parent.properties).map(([k, v]) => [
          k === old ? key : k,
          v,
        ]),
      );
      if (Array.isArray(parent["x-schema-orders"]))
        parent["x-schema-orders"] = parent["x-schema-orders"].map((name) =>
          name === old ? key : name,
        );
    }
    if (Object.hasOwn(fields, "required") || key !== old) {
      const required = (parent.required || []).includes(old),
        desired = Object.hasOwn(fields, "required")
          ? fields.required
          : required;
      parent.required = (parent.required || []).filter(
        (k) => k !== old && k !== key,
      );
      if (desired) parent.required.push(key);
    }
  }
  schemaRows(next);
  return next;
}
export function addSchemaProperty(schema, path, key) {
  key = name(key);
  const next = copyProjectData(schema),
    node = nodeAt(next, path);
  editable(node);
  if (node.type && node.type !== "object") throw Error("仅对象结构可添加字段");
  if (node.properties && !object(node.properties))
    throw Error("properties格式无效，请用JSON编辑");
  if (Object.hasOwn(node.properties || {}, key)) throw Error("字段已存在");
  node.type ??= "object";
  node.properties = Object.fromEntries([
    ...Object.entries(node.properties || {}),
    [key, { type: "string" }],
  ]);
  if (Array.isArray(node["x-schema-orders"])) node["x-schema-orders"].push(key);
  schemaRows(next);
  return next;
}
export function removeSchemaProperty(schema, path) {
  if (path.length < 2 || path.at(-2) !== "properties")
    throw Error("只能删除对象属性");
  checkReferences(schema, path);
  checkIdentifiers(nodeAt(schema, path));
  const next = copyProjectData(schema),
    parent = nodeAt(next, path.slice(0, -2));
  editable(parent);
  nodeAt(next, path);
  parent.properties = Object.fromEntries(
    Object.entries(parent.properties).filter(([key]) => key !== path.at(-1)),
  );
  if (parent.required)
    parent.required = parent.required.filter((key) => key !== path.at(-1));
  if (Array.isArray(parent["x-schema-orders"]))
    parent["x-schema-orders"] = parent["x-schema-orders"].filter(
      (key) => key !== path.at(-1),
    );
  return next;
}
function checkIdentifiers(schema) {
  visitSchemaPositions(schema, (node) => {
    if (
      ["$id", "$anchor", "$dynamicAnchor"].some((key) =>
        Object.hasOwn(node, key),
      )
    )
      throw Error("包含结构标识或锚点，请用JSON编辑删除");
  });
}
export function addSchemaBranch(schema, path, kind, type) {
  if (!combinations.includes(kind)) throw Error("组合类型无效");
  if (!types.includes(type)) throw Error("分支类型无效");
  schemaRows(schema);
  const next = copyProjectData(schema),
    node = nodeAt(next, path);
  editable(node);
  if ((node[kind]?.length || 0) >= 100) throw Error("组合最多100个分支");
  (node[kind] ??= []).push(
    type === "array" ? { type, items: { type: "string" } } : { type },
  );
  schemaRows(next);
  return next;
}
export function removeSchemaBranch(schema, path) {
  if (
    !Array.isArray(path) ||
    path.length < 2 ||
    !combinations.includes(path.at(-2)) ||
    !Number.isInteger(path.at(-1))
  )
    throw Error("组合分支路径无效");
  schemaRows(schema);
  const node = nodeAt(schema, path),
    parent = nodeAt(schema, path.slice(0, -2)),
    kind = path.at(-2);
  editable(parent);
  if (parent[kind].length <= 1)
    throw Error("组合至少保留一个分支；移除整个组合请用JSON编辑");
  checkReferences(schema, path.slice(0, -1), { strictPointers: true });
  checkIdentifiers(node);
  const next = copyProjectData(schema);
  nodeAt(next, path.slice(0, -2))[kind].splice(path.at(-1), 1);
  schemaRows(next);
  return next;
}
export function editSchemaReference(schema, path, reference) {
  if (typeof reference !== "string" || reference.length > 4096)
    throw Error("引用须为至多4096字符的本地JSON Pointer");
  const next = copyProjectData(schema),
    node = nodeAt(next, path);
  if (!object(node)) throw Error("布尔结构不能添加引用");
  if (!reference) {
    delete node.$ref;
    return next;
  }
  let pointer;
  try {
    pointer = decodeURIComponent(reference.slice(1));
  } catch {
    throw Error("引用URI编码无效");
  }
  if (
    !reference.startsWith("#") ||
    (pointer && !pointer.startsWith("/")) ||
    /~(?:[^01]|$)/.test(pointer)
  )
    throw Error("仅支持当前结构内的JSON Pointer引用");
  const parts = pointer
    ? pointer
        .slice(1)
        .split("/")
        .map((key) => key.replaceAll("~1", "/").replaceAll("~0", "~"))
    : [];
  if (
    parts.length > 32 ||
    parts.some((key) => ["__proto__", "constructor", "prototype"].includes(key))
  )
    throw Error("引用路径无效");
  let target = next,
    mode = "schema";
  for (const key of parts) {
    if (!target || typeof target !== "object" || !Object.hasOwn(target, key))
      throw Error("引用目标不存在");
    const value = target[key];
    mode = Array.isArray(target)
      ? mode === "list"
        ? "schema"
        : "literal"
      : mode === "schema"
        ? schemaChildMode(key, value)
        : mode === "map" || (mode === "dependencies" && !Array.isArray(value))
          ? "schema"
          : "literal";
    target = value;
  }
  if (mode !== "schema" || (typeof target !== "boolean" && !object(target)))
    throw Error("引用目标不是Schema位置");
  node.$ref = reference;
  return next;
}
