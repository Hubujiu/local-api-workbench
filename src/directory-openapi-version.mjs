import { referenceChildMode } from "./openapi-reference-context.mjs";

const fail = (message) => {
  throw Error("Swagger 2.0 无法保留" + message);
};
const map = (values, fn) =>
  Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, fn(value, key)]),
  );

function schemaDialect(value, mode, version) {
  if (value === null || typeof value !== "object" || mode === "literal")
    return value;
  if (Array.isArray(value))
    return value.map((child, index) =>
      schemaDialect(
        child,
        referenceChildMode(mode, String(index), child),
        version,
      ),
    );
  const next = map(value, (child, key) =>
    schemaDialect(child, referenceChildMode(mode, key, child), version),
  );
  if (version === "openapi31" && mode === "schema") {
    if (next.nullable && next.type) next.type = [next.type, "null"];
    delete next.nullable;
    for (const [key, bound] of [
      ["exclusiveMinimum", "minimum"],
      ["exclusiveMaximum", "maximum"],
    ]) {
      if (typeof next[key] === "boolean") {
        if (next[key] && typeof next[bound] === "number") {
          next[key] = next[bound];
          delete next[bound];
        } else delete next[key];
      }
    }
  }
  if (
    version === "swagger2" &&
    [
      "schema",
      "parameter",
      "response",
      "requestBody",
      "securityScheme",
    ].includes(mode)
  ) {
    if (next.$ref) {
      const ref = next.$ref.match(
        /^#\/components\/(schemas|parameters|responses|securitySchemes)\/(.+)$/,
      );
      if (!ref) fail("该引用位置");
      next.$ref =
        "#/" +
        {
          schemas: "definitions",
          parameters: "parameters",
          responses: "responses",
          securitySchemes: "securityDefinitions",
        }[ref[1]] +
        "/" +
        ref[2];
    }
    if (mode === "schema") {
      if (
        [
          "oneOf",
          "anyOf",
          "not",
          "writeOnly",
          "deprecated",
          "discriminator",
        ].some((k) => Object.hasOwn(next, k))
      )
        fail("所选 Schema 约束");
      if (Object.hasOwn(next, "nullable")) {
        next["x-nullable"] = next.nullable;
        delete next.nullable;
      }
    }
  }
  return next;
}

function swaggerParameter(p) {
  if (p.$ref) return p;
  const { schema, example, style, explode, ...next } = p;
  if (
    !schema ||
    p.in === "cookie" ||
    p.content ||
    p.examples ||
    p.allowReserved ||
    p.deprecated ||
    schema.$ref ||
    !["string", "integer", "number", "array", "boolean"].includes(schema.type)
  )
    fail("所选参数样式");
  const defaults = p.in === "query" ? "form" : "simple";
  if (
    style &&
    style !== defaults &&
    !(p.in === "query" && ["pipeDelimited", "spaceDelimited"].includes(style))
  )
    fail("参数序列化样式");
  if (schema.type === "array") {
    const format =
      style === "pipeDelimited"
        ? "pipes"
        : style === "spaceDelimited"
          ? "ssv"
          : p.in === "query" && explode !== false
            ? "multi"
            : "csv";
    next.collectionFormat = format;
  }
  return {
    ...next,
    ...schema,
    ...(example === undefined ? {} : { "x-example": example }),
  };
}

function singleMedia(content) {
  const entries = Object.entries(content || {});
  if (entries.length > 1) fail("同一位置的多种媒体类型");
  const [type, media] = entries[0] || [];
  if (
    media &&
    Object.keys(media).some((key) => !["schema", "example"].includes(key))
  )
    fail("媒体类型的编码或示例集合");
  return { type, schema: media?.schema, example: media?.example };
}

function swaggerResponse(r, produces) {
  if (r.$ref) return r;
  const { content, headers, links, ...next } = r;
  if (links) fail("响应链接");
  if (headers)
    next.headers = map(headers, (h) => {
      const {
        in: _in,
        name: _name,
        required: _required,
        ...fields
      } = swaggerParameter({ ...h, in: "header" });
      return fields;
    });
  const m = singleMedia(content);
  if (m.type) {
    produces.add(m.type);
    if (m.schema) next.schema = m.schema;
    if (m.example !== undefined) next.examples = { [m.type]: m.example };
  }
  return next;
}

function swaggerOperation(operation) {
  const {
    parameters = [],
    requestBody,
    responses,
    servers,
    callbacks,
    ...next
  } = operation;
  if (callbacks) fail("操作回调");
  const params = parameters.map(swaggerParameter);
  if (requestBody) {
    const m = singleMedia(requestBody.content);
    if (requestBody.$ref || !m.type || !m.schema) fail("此请求正文");
    params.push({
      in: "body",
      name: "body",
      required: !!requestBody.required,
      ...(requestBody.description
        ? { description: requestBody.description }
        : {}),
      schema: m.schema,
      ...(m.example === undefined ? {} : { "x-example": m.example }),
    });
    next.consumes = [m.type];
  }
  if (params.length) next.parameters = params;
  const produces = new Set();
  next.responses = map(responses, (r) => swaggerResponse(r, produces));
  if (produces.size > 1) fail("不同响应使用的不同媒体类型");
  if (produces.size) next.produces = [...produces];
  return next;
}

function swaggerSecurity(value) {
  if (value.type === "http" && value.scheme === "basic") {
    const { scheme, ...rest } = value;
    return { ...rest, type: "basic" };
  }
  if (value.type === "apiKey" && ["header", "query"].includes(value.in))
    return value;
  fail("所选认证方式");
}

export function directoryOpenAPIVersion(document, version) {
  if (version === "openapi") return document;
  const mapped = schemaDialect(document, "document", version);
  if (version === "openapi31") return { ...mapped, openapi: "3.1.0" };
  const { openapi, components = {}, paths, ...rest } = mapped;
  if (
    version !== "swagger2" ||
    Object.keys(components).some(
      (k) =>
        !["schemas", "parameters", "responses", "securitySchemes"].includes(k),
    )
  )
    fail("所选组件类型");
  const servers = new Set();
  const converted = {
    swagger: "2.0",
    ...rest,
    paths: map(paths, (path) =>
      map(path, (op, method) => {
        if (method === "parameters") return op.map(swaggerParameter);
        if (method.startsWith("x-") || method === "$ref") return op;
        if (
          ![
            "get",
            "head",
            "post",
            "put",
            "delete",
            "patch",
            "options",
          ].includes(method)
        )
          fail("该 HTTP 方法");
        const endpoints = op.servers || mapped.servers || [];
        if (
          endpoints.length > 1 ||
          endpoints.some((e) => e.variables || typeof e.url !== "string")
        )
          fail("多个操作服务器或服务器模板");
        servers.add(endpoints[0]?.url || "");
        return swaggerOperation(op);
      }),
    ),
  };
  delete converted.servers;
  if (servers.size > 1) fail("不同操作的服务器地址");
  const endpoint = [...servers][0];
  if (endpoint) {
    const u = new URL(endpoint);
    if (
      !["http:", "https:"].includes(u.protocol) ||
      u.username ||
      u.password ||
      u.search ||
      u.hash
    )
      fail("服务器地址");
    converted.host = u.host;
    converted.schemes = [u.protocol.slice(0, -1)];
    if (u.pathname !== "/") converted.basePath = u.pathname;
  }
  if (components.schemas) converted.definitions = components.schemas;
  if (components.parameters)
    converted.parameters = map(components.parameters, swaggerParameter);
  if (components.responses)
    converted.responses = map(components.responses, (r) => {
      const media = new Set();
      const result = swaggerResponse(r, media);
      if (media.size) fail("可复用响应的媒体类型");
      return result;
    });
  if (components.securitySchemes)
    converted.securityDefinitions = map(
      components.securitySchemes,
      swaggerSecurity,
    );
  return converted;
}
