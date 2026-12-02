import { validateFolderPath } from "./folder-tree.js";

export function folderScopePaths(settings = {}, path = "") {
  if (
    settings.recursiveFolderScopes !== undefined &&
    typeof settings.recursiveFolderScopes !== "boolean"
  )
    throw Error("递归目录继承开关必须为布尔值");
  const roots = settings.folderInheritanceRoots ?? {};
  if (
    !roots ||
    typeof roots !== "object" ||
    Array.isArray(roots) ||
    Object.keys(roots).length > 1000 ||
    Object.values(roots).some((value) => value !== true)
  )
    throw Error("原版目录继承范围无效");
  const names = Object.keys(roots);
  for (const name of names) validateFolderPath(name);
  if (!path) return [];
  if (
    settings.recursiveFolderScopes !== true &&
    !names.some((name) => path === name || path.startsWith(name + "/"))
  )
    return [path];
  const parts = path.split("/");
  if (
    parts.length > 32 ||
    parts.some(
      (x) =>
        !x.trim() ||
        [".", "..", "__proto__", "prototype", "constructor"].includes(x),
    )
  )
    throw Error("递归目录路径无效（最多32层）");
  const ancestors = parts.map((_, i) => parts.slice(0, i + 1).join("/"));
  if (settings.recursiveFolderScopes === true) return ancestors;
  const index = ancestors.findIndex((name) => Object.hasOwn(roots, name));
  return index < 0 ? [path] : ancestors.slice(index);
}
