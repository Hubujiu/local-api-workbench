import { normalizeTCPDelimiter } from "./tcp-delimiter.mjs";
import { encode } from "@msgpack/msgpack";
// Shared by saved definitions, one-shot execution, plans and live SSE sessions.
// No source application code is used here.
export function protocolRequestOptions(input) {
  const result = {};
  if (input.sendEmptyMessage !== undefined) {
    if (
      input.type !== "websocket" ||
      typeof input.sendEmptyMessage !== "boolean"
    )
      throw Error("sendEmptyMessage 仅支持 WebSocket 布尔值");
    if (input.message !== undefined && typeof input.message !== "string")
      throw Error("sendEmptyMessage 仅支持文本消息");
    result.sendEmptyMessage = input.sendEmptyMessage;
  }
  if (
    input.method !== undefined ||
    input.body !== undefined ||
    input.bodyType !== undefined
  ) {
    if (input.type !== "sse") throw Error("仅 SSE 支持 HTTP 方法与正文");
    const method = input.method ?? "GET";
    if (
      ![
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "COPY",
        "HEAD",
        "OPTIONS",
      ].includes(method)
    )
      throw Error("SSE HTTP 方法无效");
    if (
      input.body !== undefined &&
      (typeof input.body !== "string" ||
        !input.body.isWellFormed() ||
        Buffer.byteLength(input.body) > 65536)
    )
      throw Error("SSE 正文须为有效 UTF-8 文本且最多64KiB");
    if (["GET", "HEAD"].includes(method) && input.body !== undefined)
      throw Error(method + " SSE 不支持正文");
    result.method = method;
    if (input.body !== undefined) result.body = input.body;
    if (input.bodyType !== undefined) {
      if (
        ![
          "binary",
          "msgpack",
          "form-data",
          "urlencoded",
          "json",
          "xml",
          "text",
        ].includes(input.bodyType) ||
        input.body === undefined
      )
        throw Error("SSE 正文类型无效或缺少正文");
      result.bodyType = input.bodyType;
    }
  }
  if (input.completion !== undefined) {
    if (
      input.type !== "tcp" ||
      !["end", "first-data", "delimiter"].includes(input.completion)
    )
      throw Error("TCP 完成规则仅支持 end/first-data/delimiter");
    result.completion = input.completion;
  }
  if (input.completion === "delimiter")
    result.delimiterHex = normalizeTCPDelimiter(input.delimiterHex);
  else if (input.delimiterHex !== undefined)
    throw Error("TCP 结束标记仅用于 delimiter 完成规则");
  return result;
}

export function sseTransportOptions(input, headers) {
  const {
    method,
    bodyType,
    body: source,
  } = protocolRequestOptions({ ...input, type: "sse" });
  let body = source;
  const requestHeaders = new Headers(headers);
  const contentType = {
    binary: "application/octet-stream",
    msgpack: "application/msgpack",
    json: "application/json",
    xml: "application/xml",
    text: "text/plain",
    urlencoded: "application/x-www-form-urlencoded",
  }[bodyType];
  if (contentType && !requestHeaders.has("content-type"))
    requestHeaders.set("content-type", contentType);
  if (bodyType === "binary") {
    body = Buffer.from(source, "base64");
    if (body.toString("base64") !== source)
      throw Error("SSE 二进制正文须为 Base64");
  } else if (bodyType === "msgpack") {
    body = encode(JSON.parse(source), { maxDepth: 64 });
    if (body.length > 65536) throw Error("SSE MessagePack 正文最多支持 64 KiB");
  } else if (bodyType === "form-data") {
    const entries = JSON.parse(source);
    if (
      !Array.isArray(entries) ||
      entries.length > 100 ||
      entries.some(
        (entry) =>
          !Array.isArray(entry) ||
          entry.length !== 2 ||
          entry.some((part) => typeof part !== "string"),
      )
    )
      throw Error("SSE multipart 文本表单最多支持 100 组键值");
    body = new FormData();
    for (const [name, value] of entries) body.append(name, value);
    requestHeaders.delete("content-type");
  }
  return { method, body, headers: requestHeaders };
}
