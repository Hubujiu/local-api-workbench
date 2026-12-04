export const LOCAL_SCHEMA_LIMIT = 2 * 1024 * 1024;
const maxTypes = 2048;
const typeKinds = new Set([
  "SCALAR",
  "OBJECT",
  "INTERFACE",
  "UNION",
  "ENUM",
  "INPUT_OBJECT",
]);
const rootKinds = ["query", "mutation", "subscription"];
const namePattern = /^[_A-Za-z][_0-9A-Za-z]{0,127}$/;
const invalid = () =>
  Error("文件不是受支持的 GraphQL Introspection JSON 类型目录。");
const object = (value) =>
  value && typeof value === "object" && !Array.isArray(value);

const cachedKinds = {
  objects: "OBJECT",
  interfaces: "INTERFACE",
  unions: "UNION",
  enums: "ENUM",
  inputObjects: "INPUT_OBJECT",
  scalars: "SCALAR",
};
const cachedRoots = {
  query: "queries",
  mutation: "mutations",
  subscription: "subscriptions",
};

function cachedTypeReference(value, depth = 0) {
  if (!object(value) || depth > 16) throw invalid();
  if (["LIST", "NON_NULL"].includes(value.kind)) {
    const inner = cachedTypeReference(value.ofType, depth + 1);
    return {
      name: inner.name,
      label: value.kind === "LIST" ? `[${inner.label}]` : `${inner.label}!`,
    };
  }
  if (!typeKinds.has(value.kind) || !namePattern.test(value.name || ""))
    throw invalid();
  return { name: value.name, label: value.name };
}

export function readCachedGraphQLSchema(cache) {
  const keys = [
    ...Object.keys(cachedKinds),
    ...Object.values(cachedRoots),
    "directives",
  ];
  if (
    !object(cache) ||
    Object.keys(cache).length !== keys.length ||
    keys.some((key) => !Object.hasOwn(cache, key) || !object(cache[key])) ||
    new TextEncoder().encode(JSON.stringify(cache)).byteLength >
      LOCAL_SCHEMA_LIMIT
  )
    throw invalid();
  const entries = new Map();
  const fields = new Map();
  const add = (type, name, kind) => {
    if (
      !object(type) ||
      typeof name !== "string" ||
      !namePattern.test(name) ||
      name !== type.name ||
      type.kind !== kind ||
      entries.has(name) ||
      entries.size >= maxTypes
    )
      throw invalid();
    entries.set(name, { name, kind });
    const inputs = kind === "INPUT_OBJECT" ? type.inputFields : type.fields;
    if (inputs !== undefined) {
      if (!Array.isArray(inputs)) throw invalid();
      fields.set(
        name,
        inputs.map((field) => {
          if (
            !object(field) ||
            typeof field.name !== "string" ||
            !namePattern.test(field.name)
          )
            throw invalid();
          const args = field.args ?? [];
          if (!Array.isArray(args)) throw invalid();
          return {
            name: field.name,
            type: cachedTypeReference(field.type),
            args: args.map((arg) => {
              if (
                !object(arg) ||
                typeof arg.name !== "string" ||
                !namePattern.test(arg.name)
              )
                throw invalid();
              return {
                name: arg.name,
                label: cachedTypeReference(arg.type).label,
              };
            }),
          };
        }),
      );
    }
  };
  for (const [key, kind] of Object.entries(cachedKinds))
    for (const [name, type] of Object.entries(cache[key]))
      add(type, name, kind);
  const roots = [];
  for (const [role, key] of Object.entries(cachedRoots)) {
    const type = cache[key];
    if (role !== "query" && !Object.keys(type).length) continue;
    add(type, type.name, "OBJECT");
    if (!fields.has(type.name)) throw invalid();
    roots.push({ role, name: type.name });
  }
  return { roots, types: [...entries.values()], fields };
}

export function readLocalGraphQLSchema(bytes) {
  if (
    !(bytes instanceof Uint8Array) ||
    !bytes.length ||
    bytes.length > LOCAL_SCHEMA_LIMIT
  )
    throw Error("请选择不超过 2 MiB 的 UTF-8 Schema JSON 文件。");
  let payload;
  try {
    payload = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes),
    );
  } catch {
    throw invalid();
  }
  if (
    !object(payload) ||
    (Object.hasOwn(payload, "errors") &&
      (!Array.isArray(payload.errors) || payload.errors.length !== 0)) ||
    !object(payload.data) ||
    !Object.hasOwn(payload.data, "__schema")
  )
    throw invalid();
  const schema = payload.data.__schema;
  if (
    !object(schema) ||
    !Array.isArray(schema.types) ||
    schema.types.length === 0 ||
    schema.types.length > maxTypes
  )
    throw invalid();
  const entries = new Map();
  for (const type of schema.types) {
    if (
      !object(type) ||
      typeof type.name !== "string" ||
      !namePattern.test(type.name) ||
      !typeKinds.has(type.kind) ||
      entries.has(type.name)
    )
      throw invalid();
    entries.set(type.name, Object.freeze({ name: type.name, kind: type.kind }));
  }
  const roots = [];
  for (const root of rootKinds) {
    const value = schema[root + "Type"];
    if (root !== "query" && value == null) continue;
    if (
      !object(value) ||
      typeof value.name !== "string" ||
      entries.get(value.name)?.kind !== "OBJECT"
    )
      throw invalid();
    roots.push(Object.freeze({ role: root, name: value.name }));
  }
  return Object.freeze({
    roots: Object.freeze(roots),
    types: Object.freeze(
      [...entries.values()].sort((left, right) =>
        left.name < right.name ? -1 : left.name > right.name ? 1 : 0,
      ),
    ),
  });
}
