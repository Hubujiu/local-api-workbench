import { readDirectoryEntries } from "./apipost-directory-model.js";
export {
  nativeMockTargetId,
  directorySettings,
  allowedDirectoryPath,
} from "./apipost-directory-model.js";
export async function selectedDirectoryDocument(selection, options) {
  let root;
  const files = Array.from(selection || [], (file) => {
    const parts = String(file.webkitRelativePath || "").split("/");
    if (parts.length < 2 || !parts[0] || (root && root !== parts[0]))
      throw Error("请选择单个原版项目目录");
    root = parts.shift();
    return {
      path: parts.join("/"),
      size: file.size,
      arrayBuffer: () => file.arrayBuffer(),
    };
  });
  return readDirectoryEntries(files, options);
}
