const types = new Set([
  "string",
  "number",
  "integer",
  "boolean",
  "object",
  "array",
  "null",
]);
const fields = new Set([
  "type",
  "description",
  "properties",
  "required",
  "items",
  "x-schema-orders",
]);
const reservedKeys = new Set(["__proto__", "prototype", "constructor"]);

function object(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value))
  );
}

export function validateSocketIOExampleSchema(schema) {
  const fail = () => {
    throw Error("Socket.IO 响应数据结构无效或包含待接入的字段");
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
    if (
      node.description !== undefined &&
      (typeof node.description !== "string" ||
        !node.description.isWellFormed() ||
        node.description.length > 8192)
    )
      fail();
    if (node.properties !== undefined && !object(node.properties)) fail();
    const properties = Object.entries(node.properties ?? {});
    const names = new Set(properties.map(([name]) => name));
    for (const [name, child] of properties) {
      if (
        !name ||
        !name.isWellFormed() ||
        name.length > 512 ||
        reservedKeys.has(name)
      )
        fail();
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
  }
  walk(schema, 0);
  if (new TextEncoder().encode(JSON.stringify(schema)).byteLength > 256 * 1024)
    fail();
}
