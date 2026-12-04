export const documentImageLimit = 128 * 1024;
const previewLimit = 256 * 1024;
const pngMagic = [137, 80, 78, 71, 13, 10, 26, 10];
const jpegMagic = [255, 216, 255];

export function documentImageMime(bytes, declared) {
  const startsWith = (magic) =>
    magic.every((value, index) => bytes[index] === value);
  if (startsWith(pngMagic)) return "image/png";
  if (startsWith(jpegMagic)) return "image/jpeg";
  if (declared === "image/png") throw Error("PNG文件头无效");
  if (declared === "image/jpeg") throw Error("JPEG文件头无效");
  throw Error("仅支持PNG/JPEG图片");
}

export function documentImagePatch(text, end, uri) {
  const before = text.slice(0, end);
  const after = text.slice(end);
  const lead =
    !before || before.endsWith("\n\n")
      ? ""
      : before.endsWith("\n")
        ? "\n"
        : "\n\n";
  const tail =
    !after || after.startsWith("\n\n")
      ? ""
      : after.startsWith("\n")
        ? "\n"
        : "\n\n";
  const insertion = `${lead}![图片](${uri})${tail}`;
  if (text.length + insertion.length > previewLimit)
    throw Error("文档超过256KiB预览限制");
  return insertion;
}
