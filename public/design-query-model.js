export const designQueryTypes = Object.freeze([
  "string",
  "number",
  "integer",
  "boolean",
]);
export const isDesignQueryScalarType = (type) =>
  designQueryTypes.includes(type);
const annotations = new Set([
  "type",
  "title",
  "description",
  "$comment",
  "deprecated",
  "readOnly",
  "writeOnly",
]);
const stringConstraints = new Set([
  "minLength",
  "maxLength",
  "pattern",
  "contentEncoding",
  "contentMediaType",
]);
const numberConstraints = new Set([
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "multipleOf",
]);
const literals = new Set(["default", "example", "const", "enum", "examples"]);
const serialization = [
  "querySerialization",
  "queryObjectSerialization",
  "reservedQuerySerialization",
];
const format = {
  string: new Set([
    "date",
    "date-time",
    "time",
    "uri",
    "email",
    "uuid",
    "byte",
    "binary",
    "password",
    "hostname",
    "ipv4",
    "ipv6",
  ]),
  number: new Set(["float", "double"]),
  integer: new Set(["int32", "int64"]),
};
const changeError = () =>
  Error("快速类型切换无法保留现有约束、格式或示例，请使用「定义」编辑。");
const object = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

export function designQueryMetadata(row) {
  if (typeof row?.key !== "string" || !row.key.trim()) return null;
  const schema = row.schema;
  const type = schema === undefined ? "string" : object(schema) && schema.type;
  return {
    required: row.required === true,
    type:
      designQueryTypes.includes(type) &&
      !serialization.some((key) => Object.hasOwn(row, key)) &&
      (!object(schema) ||
        Object.keys(schema).every(
          (key) =>
            annotations.has(key) ||
            stringConstraints.has(key) ||
            numberConstraints.has(key) ||
            literals.has(key) ||
            key === "format",
        ))
        ? type
        : null,
  };
}

export function prepareDesignQueryType(row, type) {
  const info = designQueryMetadata(row);
  if (!info?.type || !designQueryTypes.includes(type)) throw changeError();
  if (info.type === type) return null;
  const schema = row.schema ?? { type: "string" };
  const matches = (v) =>
    type === "integer"
      ? Number.isInteger(v)
      : type === "number"
        ? Number.isFinite(v)
        : typeof v === type;
  for (const key of Object.keys(schema)) {
    if (annotations.has(key)) continue;
    if (key === "format" && format[type]?.has(schema.format)) continue;
    if (type === "string" && stringConstraints.has(key)) continue;
    if (["number", "integer"].includes(type) && numberConstraints.has(key))
      continue;
    if (literals.has(key)) {
      const value = schema[key];
      if (key === "examples" || key === "enum") {
        if (Array.isArray(value) && value.every(matches)) continue;
      } else if (matches(value)) continue;
    }
    throw changeError();
  }
  return { ...schema, type };
}

export const provisionalQueryDefaults = Object.freeze({
  type: "string",
  required: false,
  enabled: true,
});

export function changedProvisionalQuery(options) {
  return (
    options &&
    (options.type !== "string" || options.required || !options.enabled)
  );
}

/** @param {string} name @param {{type:string, enabled:boolean, required:boolean}} [options] */
export function provisionalQueryRow(name, options = provisionalQueryDefaults) {
  if (typeof name !== "string" || !name.trim()) return null;
  const row = { key: name, value: "", enabled: true };
  row.enabled = options.enabled;
  if (options.type !== "string") row.schema = { type: options.type };
  if (options.required) row.required = true;
  return row;
}
