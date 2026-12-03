import { lineLimit } from "./response-json.js";

export function isPopulatedHTTPResponse(response) {
  return Boolean(
    response &&
      Number.isInteger(response.status) &&
      response.status >= 200 &&
      response.status <= 599 &&
      !response.error &&
      response.codecError === undefined &&
      response.rawBodyBase64 === undefined &&
      typeof response.body === "string" &&
      response.body.length,
  );
}

export const formats = [
  ["auto", "Auto"],
  ["json", "JSON"],
  ["xml", "XML"],
  ["html", "HTML"],
  ["text", "Text"],
];
export function detectedFormat(response, pretty) {
  const type = String(response.headers?.["content-type"] || "").toLowerCase();
  if (type.includes("html")) return "html";
  if (type.includes("xml")) return "xml";
  if (pretty !== null || type.includes("json")) return "json";
  return "text";
}

export function lineNumbers(source) {
  let count = 1;
  const breaks = /\r\n?|\n/g;
  while (breaks.test(source)) {
    if (++count > lineLimit) return null;
  }
  return Array.from({ length: count }, (_, i) => i + 1).join("\n");
}
