// Display labels and ordering of the offline response viewer.
export const responseEncodings = Object.freeze([
  "UTF-8",
  "GB2312",
  "GBK",
  "GB18030",
  "Windows936",
  "EUC-CN",
  "ISO-8859-1",
  "ISO-8859-16",
  "cesu8",
  "UTF7",
  "UTF7-IMAP",
  "UTF-16",
  "UTF-16BE",
  "utf16le",
  "UTF-32",
  "UTF-32LE",
  "ascii",
  "binary",
  "base64",
  "hex",
  "Big5",
  "Big5-HKSCS",
  "Windows950",
  "CP932",
  "CP936",
  "CP949",
  "CP950",
]);

export const responseByteLimit = 8 * 1024 * 1024;

export function textPreviewBase64(response) {
  if (response.textPreviewBytes === undefined) return null;
  if (typeof response.textPreviewBytes === "string")
    return response.textPreviewBytes;
  if (response.textPreviewBytes !== true) return null;
  const bytes = new TextEncoder().encode(response.body);
  if (
    bytes.byteLength !== response.size ||
    bytes.byteLength > responseByteLimit
  )
    return null;
  if (typeof bytes.toBase64 === "function") return bytes.toBase64();
  // Multiples of three permit independently encoded chunks without padding.
  const chunks = [];
  for (let offset = 0; offset < bytes.length; offset += 24576)
    chunks.push(
      btoa(String.fromCharCode(...bytes.subarray(offset, offset + 24576))),
    );
  return chunks.join("");
}
