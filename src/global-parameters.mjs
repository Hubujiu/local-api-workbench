import { folderScopePaths } from "../public/folder-scopes.js";
import {
  validateGlobalParameters,
  validateFolderParameters,
  globalParameterKinds,
} from "../public/global-parameters.js";
export { validateGlobalParameters, validateFolderParameters };
export function applyGlobalParameters(project, request) {
  const result = structuredClone(request);
  if (
    request.parametersSnapshot === true ||
    request.inheritGlobalParameters === false
  )
    return result;
  const defaults = validateGlobalParameters(project.settings?.globalParameters);
  const folders = validateFolderParameters(project.settings?.folderParameters);
  const scopes = folderScopePaths(project.settings, request.folder);
  for (const kind of globalParameterKinds) {
    if (
      kind === "form" &&
      !["form-data", "urlencoded"].includes(request.bodyType)
    )
      continue;
    const own = result[kind] || [];
    const key = (name) =>
      kind === "headers" ? String(name).toLowerCase() : String(name);
    const nativeRootIndex = scopes.findIndex(
      (path) => project.settings?.folderInheritanceRoots?.[path] === true,
    );
    const overridingKeys = (rows, native) =>
      new Set(
        rows
          .filter((row) => !native || row.enabled !== false)
          .map((row) => key(row.key)),
      );
    const overrides = overridingKeys(own, nativeRootIndex >= 0);
    let inherited = defaults[kind];
    for (const [index, scope] of scopes.entries()) {
      const rows = Object.hasOwn(folders, scope)
        ? folders[scope][kind] || []
        : [];
      const keys = overridingKeys(
        rows,
        nativeRootIndex >= 0 && index >= nativeRootIndex,
      );
      inherited = [
        ...inherited.filter((row) => !keys.has(key(row.key))),
        ...rows,
      ];
    }
    result[kind] = [
      ...inherited.filter((row) => row.enabled && !overrides.has(key(row.key))),
      ...own,
    ];
  }
  return result;
}
