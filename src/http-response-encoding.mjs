import { isUtf8 } from "node:buffer";
import iconv from "iconv-lite";
import {
  responseByteLimit,
  responseEncodings,
} from "../public/http-response-encodings.js";

const previewBytes = new WeakMap();

export function captureTextPreviewBytes(response, bytes) {
  const type = String(response.headers?.["content-type"] || "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (
    !bytes.length ||
    bytes.length > responseByteLimit ||
    response.rawBodyBase64 !== undefined ||
    (type &&
      !type.startsWith("text/") &&
      !/(?:[+/])(?:json|xml|javascript|x-javascript|x-www-form-urlencoded|graphql|yaml|x-yaml|ndjson|x-ndjson)$/.test(
        type,
      ))
  )
    return;
  // Valid UTF-8 can be losslessly reconstructed from the compatibility body.
  // Keep non-UTF-8 evidence only for the live manual response, outside history,
  // project snapshots, scripts, assertions and frozen plan results.
  previewBytes.set(response, isUtf8(bytes) ? true : bytes.toString("base64"));
}
export function manualTextPreviewBytes(response) {
  return previewBytes.get(response);
}
export function decodeResponseText(input) {
  const { encoding, base64 } = input || {};
  if (
    !responseEncodings.includes(encoding) ||
    typeof base64 !== "string" ||
    base64.length > Math.ceil(responseByteLimit / 3) * 4 ||
    base64.length % 4 !== 0
  )
    throw Error("响应编码或原始字节无效");
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length > responseByteLimit || bytes.toString("base64") !== base64)
    throw Error("响应字节超限或 Base64 无效");
  return { text: iconv.decode(bytes, encoding) };
}
