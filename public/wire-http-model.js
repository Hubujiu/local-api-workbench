export const sseMethods = [
  "POST",
  "GET",
  "PUT",
  "PATCH",
  "DELETE",
  "COPY",
  "HEAD",
  "OPTIONS",
];

export const sseRequestPanels = [
  ["headers", "Header"],
  ["query", "Query"],
  ["path", "Path"],
  ["body", "Body"],
  ["auth", "认证"],
  ["cookies", "Cookie"],
  ["before", "预执行操作"],
  ["after", "后执行操作"],
];

export const sseBodyTypes = [
  ["none", "none"],
  ["form-data", "form-data"],
  ["urlencoded", "urlencoded"],
  ["binary", "binary"],
  ["msgpack", "msgpack"],
  ["text", "raw · Text"],
  ["json", "raw · JSON"],
  ["xml", "raw · XML"],
];

export const sseBodyHints = {
  "form-data": "name=value",
  urlencoded: "name=value",
  binary: "Base64",
  msgpack: "JSON",
};

function pairs(text, separator) {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => {
      const delimiter = line.indexOf(separator);
      if (delimiter < 1 || !line.slice(0, delimiter).trim())
        throw Error("参数格式无效，每行应包含名称" + separator + "值");
      return [
        line.slice(0, delimiter).trim(),
        line.slice(delimiter + 1).trim(),
      ];
    });
}

export function wireHTTPURL(tab, type) {
  const sse = type === "sse";
  const params = new Map(pairs(tab.path || "", "="));
  const address = tab.address
    .trim()
    .replace(/\{([^{}]+)\}/g, (key, name) =>
      params.has(name) ? encodeURIComponent(params.get(name)) : key,
    );
  let url;
  try {
    url = new URL(address);
    if (
      !(sse ? ["http:", "https:"] : ["ws:", "wss:"]).includes(url.protocol) ||
      url.username ||
      url.password ||
      url.hash
    )
      throw Error();
  } catch {
    throw Error(
      sse ? "请输入有效的 HTTP/HTTPS URL" : "请输入有效的 ws:// 或 wss:// 地址",
    );
  }
  for (const [name, value] of pairs(tab.query || "", "="))
    url.searchParams.append(name, value);
  return url.href;
}

export function wireHTTPHeaders(tab, handshake) {
  const headers = new Headers(pairs(tab.headers || "", ":"));
  for (const [name, value] of Object.entries(handshake?.headers || {}))
    if (!headers.has(name)) headers.set(name, value);
  const cookies = pairs(tab.cookies || "", "=");
  if (cookies.length)
    headers.set(
      "cookie",
      cookies
        .map(
          ([name, value]) =>
            encodeURIComponent(name) + "=" + encodeURIComponent(value),
        )
        .join("; "),
    );
  if (tab.authType === "bearer" && tab.authValue)
    headers.set("authorization", "Bearer " + tab.authValue);
  if (tab.authType === "basic" && tab.authValue)
    headers.set(
      "authorization",
      "Basic " +
        btoa(String.fromCharCode(...new TextEncoder().encode(tab.authValue))),
    );
  for (const name of handshake?.requiredHeaders || [])
    if (!headers.get(name)?.trim())
      throw Error("缺少协议运行时 Header: " + name);
  return Object.fromEntries(headers);
}

export function sseBodyInput({ method, bodyType, body }, stored) {
  if (["GET", "HEAD"].includes(method) || bodyType === "none")
    return { method };
  if (["json", "msgpack"].includes(bodyType)) JSON.parse(body);
  if (
    bodyType === "binary" &&
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
      body,
    )
  )
    throw Error("请输入有效的 Base64 正文");
  return {
    method,
    bodyType,
    body:
      stored ??
      (bodyType === "urlencoded"
        ? new URLSearchParams(pairs(body, "=")).toString()
        : bodyType === "form-data"
          ? JSON.stringify(pairs(body, "="))
          : body),
  };
}

export function sseBodySource(bodyType, original) {
  const body = original ?? "";
  try {
    let entries;
    if (bodyType === "form-data") entries = JSON.parse(body);
    if (bodyType === "urlencoded") entries = [...new URLSearchParams(body)];
    if (entries)
      return entries.map(([name, value]) => name + "=" + value).join("\n");
  } catch {
    // Keep unsupported stored text visible in the editor.
  }
  return body;
}
