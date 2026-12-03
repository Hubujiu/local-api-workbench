import {
  editSchemaNode,
  schemaRows,
  schemaTypes,
} from "./schema-edit-model.js";
export const orderedTypes = [
  "string",
  "number",
  "integer",
  "boolean",
  "object",
  "array",
  "null",
];
const supported = new Set(schemaTypes);
const annotations = new Set([
  "type",
  "title",
  "description",
  "$comment",
  "$id",
  "$schema",
  "$anchor",
  "deprecated",
  "readOnly",
  "writeOnly",
]);
const literals = new Set(["default", "example", "examples", "const", "enum"]);
const stringKeys = new Set([
  "minLength",
  "maxLength",
  "pattern",
  "contentEncoding",
  "contentMediaType",
  "contentSchema",
]);
const numberKeys = new Set([
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "multipleOf",
]);
const objectKeys = new Set([
  "properties",
  "required",
  "additionalProperties",
  "patternProperties",
  "propertyNames",
  "minProperties",
  "maxProperties",
  "dependencies",
  "dependentRequired",
  "dependentSchemas",
  "unevaluatedProperties",
]);
const arrayKeys = new Set([
  "items",
  "prefixItems",
  "additionalItems",
  "minItems",
  "maxItems",
  "uniqueItems",
  "contains",
  "minContains",
  "maxContains",
  "unevaluatedItems",
]);
const complexKeys = [
  "$ref",
  "$dynamicRef",
  "$recursiveRef",
  "allOf",
  "anyOf",
  "oneOf",
  "not",
  "if",
  "then",
  "else",
];

export function isModelTypeProperty(row) {
  const node = row?.schema;
  return Boolean(
    row?.path.at(-2) === "properties" &&
      node &&
      typeof node === "object" &&
      !Array.isArray(node) &&
      supported.has(node.type) &&
      !complexKeys.some((key) => Object.hasOwn(node, key)),
  );
}

function matchesLiteral(value, type) {
  if (type === "null") return value === null;
  if (type === "array") return Array.isArray(value);
  if (type === "object")
    return value !== null && typeof value === "object" && !Array.isArray(value);
  if (type === "integer") return Number.isInteger(value);
  return typeof value === type;
}

export function changeWorkspaceModelFieldType(schema, offset, target) {
  const row = Number.isSafeInteger(offset) && schemaRows(schema)[offset + 1];
  if (!supported.has(target) || !isModelTypeProperty(row))
    throw Error("当前字段不能在这里更改类型，请使用 Raw 编辑");
  const node = row.schema;
  if (node.type === target) return schema;
  const constraints = {
    string: stringKeys,
    number: numberKeys,
    integer: numberKeys,
    object: objectKeys,
    array: arrayKeys,
  }[target];
  for (const key of Object.keys(node)) {
    if (annotations.has(key) || constraints?.has(key)) continue;
    if (literals.has(key)) {
      const value = node[key];
      if (
        ["examples", "enum"].includes(key)
          ? Array.isArray(value) &&
            value.every((entry) => matchesLiteral(entry, target))
          : matchesLiteral(value, target)
      )
        continue;
    }
    throw Error("该类型会与现有字段约束或值冲突，请用 Raw 编辑");
  }
  return editSchemaNode(schema, row.path, { type: target });
}
