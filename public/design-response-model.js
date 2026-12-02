import { validateMockResponse } from "./response-example.js";
import { isJsonResponseType } from "./response-media.js";
import {
  addSchemaProperty,
  editSchemaNode,
  schemaTypes,
} from "./schema-edit-model.js";
export function responseSelection(definitions, selection = {}) {
  const index = definitions.findIndex(
    (entry) => entry && String(entry.status) === selection.status,
  );
  const current = index < 0 && definitions.length ? 0 : index;
  const definition = definitions[current];
  const mediaTypes = Object.keys(definition?.content || {});
  const media = mediaTypes.includes(selection.media)
    ? selection.media
    : mediaTypes[0];
  return { index: current, definition, media, mediaTypes };
}

export const record = (value) =>
  value && typeof value === "object" && !Array.isArray(value);

export function editableRoot(schema) {
  return (
    record(schema) &&
    !Object.hasOwn(schema, "$ref") &&
    !Object.hasOwn(schema, "$dynamicRef") &&
    !Object.hasOwn(schema, "$recursiveRef")
  );
}

const rootTypeMetadata = new Set([
  "type",
  "description",
  "title",
  "$comment",
  "deprecated",
  "readOnly",
  "writeOnly",
]);

export const quickRootTypes = schemaTypes.filter(
  (type) => type !== "array" && type !== "null",
);

export function simpleRootType(schema, content) {
  return (
    (schema.type === undefined || schemaTypes.includes(schema.type)) &&
    !Object.hasOwn(content, "example") &&
    !Object.hasOwn(content, "examples") &&
    Object.entries(schema).every(
      ([key, value]) =>
        rootTypeMetadata.has(key) ||
        (key === "properties" && record(value) && !Object.keys(value).length) ||
        (key === "required" && Array.isArray(value) && !value.length),
    )
  );
}

export function editDesignResponseRoot(definition, media, action, value) {
  const content = definition?.content;
  if (
    !media ||
    !record(content) ||
    !Object.hasOwn(content, media) ||
    !record(content[media]) ||
    !editableRoot(content[media].schema)
  )
    throw Error("当前状态或媒体类型没有可编辑的 Schema 根节点");
  const entry = content[media];
  const original = entry.schema;
  let schema;
  if (action === "description") {
    if (value === (original.description ?? "")) return definition;
    schema = editSchemaNode(original, [], { description: value });
  } else if (action === "type") {
    if (value === original.type || (!value && original.type === undefined))
      return definition;
    if (!simpleRootType(original, entry) || !quickRootTypes.includes(value))
      throw Error(
        "此根类型变更可能影响现有字段、约束或示例，请使用响应定义 JSON",
      );
    schema = editSchemaNode(original, [], { type: value });
  } else if (action === "add") {
    if (original.type !== "object") throw Error("只有对象根节点可以添加字段");
    schema = addSchemaProperty(original, [], value);
  } else {
    throw Error("不支持的 Schema 根节点操作");
  }
  return {
    ...definition,
    content: { ...content, [media]: { ...entry, schema } },
  };
}

export function schemaKind(node) {
  return node?.$ref
    ? "$ref"
    : Array.isArray(node?.type)
      ? node.type.join(" | ")
      : (node?.type ?? (typeof node === "boolean" ? String(node) : "未指定"));
}

export function editDesignResponseHeader(definition, source, name, header) {
  name = String(name).trim();
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name))
    throw Error("请输入有效的响应头名称");
  if (name.toLowerCase() === "content-type")
    throw Error("Content-Type 请在响应 Body 的媒体类型中设置");
  if (
    !record(definition) ||
    !record(header) ||
    (definition.headers !== undefined && !record(definition.headers))
  )
    throw Error("响应头定义必须是 JSON 对象");
  const headers = definition.headers || {};
  if (source !== null && !Object.hasOwn(headers, source))
    throw Error("响应头已不存在，请重新打开");
  if (
    Object.keys(headers).some(
      (key) => key !== source && key.toLowerCase() === name.toLowerCase(),
    )
  )
    throw Error("同名响应头已存在（不区分大小写）");
  const entries = Object.entries(headers).map(([key, value]) =>
    key === source ? [name, header] : [key, value],
  );
  if (source === null) entries.push([name, header]);
  return { ...definition, headers: Object.fromEntries(entries) };
}

export function addDesignResponseStringHeader(
  definition,
  { name, example = "", description = "" },
) {
  if (
    typeof name !== "string" ||
    name.length > 256 ||
    typeof example !== "string" ||
    example.length > 8192 ||
    typeof description !== "string" ||
    description.length > 8192
  )
    throw Error("字符串响应头的名称、示例值或描述无效");
  const header = { schema: { type: "string" } };
  if (example !== "") header.example = example;
  if (description !== "") header.description = description;
  return editDesignResponseHeader(definition, null, name, header);
}

export function exampleMedia(headers) {
  const types = Object.entries(headers || {}).filter(
    ([name]) => name.toLowerCase() === "content-type",
  );
  return types.length > 1 ? null : (types[0]?.[1] ?? "application/json");
}

export function scopedResponseExamples(examples, status, media) {
  return examples.flatMap((example, index) =>
    String(example?.status) === String(status) &&
    exampleMedia(example.headers) === media
      ? [{ example, index }]
      : [],
  );
}

export function supportsDesignExamples(definition, media, managed) {
  const status = String(definition?.status);
  const content = definition?.content?.[media];
  return (
    /^[1-5][0-9]{2}$/.test(status) &&
    isJsonResponseType(media) &&
    Boolean(content) &&
    (managed ||
      (!Object.hasOwn(content, "example") &&
        !Object.hasOwn(content, "examples")))
  );
}

export function designExampleTarget(rows, choice) {
  if (choice === "new" || !rows.length) return { key: "new" };
  const picked =
    rows.find(({ example }) => example === choice) ||
    (rows.length === 1 ? rows[0] : null);
  return picked ? { ...picked, key: String(picked.index) } : { key: "" };
}

export function prepareDesignExampleBody(
  definition,
  media,
  managed,
  example,
  body,
) {
  if (
    !supportsDesignExamples(definition, media, managed) ||
    (example &&
      (String(example.status) !== String(definition.status) ||
        exampleMedia(example.headers) !== media))
  )
    throw Error("示例不属于当前响应状态和媒体类型");
  const next = {
    ...(example || {
      name: "响应示例",
      status: Number(definition.status),
      headers: { "content-type": media },
    }),
    body,
  };
  validateMockResponse(next, { allowInformational: true });
  try {
    JSON.parse(body);
  } catch {
    throw Error("JSON 响应示例正文无效");
  }
  return next;
}
