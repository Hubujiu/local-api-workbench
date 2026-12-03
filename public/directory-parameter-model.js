import { validateGlobalParameters } from "./global-parameters.js";
import { copyProjectData } from "./project-data-copy.js";

export const parameterTabs = [
  ["headers", "Header"],
  ["form", "Body"],
  ["query", "Query"],
  ["auth", "认证"],
  ["cookies", "Cookie"],
  ["beforeScript", "预执行操作"],
  ["afterScript", "后执行操作"],
];
const folderSetting = (project, tab, map) =>
  tab.path && Object.hasOwn(project.settings?.[map] || {}, tab.path)
    ? project.settings[map][tab.path]
    : undefined;
export const nativeFolderLayer = (settings, path) =>
  settings?.nativeInheritance?.folders.find((item) => item.path === path)
    ?.layer;
const nativeFolderAuth = (settings, path) => {
  const auth = nativeFolderLayer(settings, path)?.auth;
  return auth?.mode === "none" ? { type: "none" } : auth?.value;
};
export const readAuth = (project, tab) =>
  Object.hasOwn(tab.directoryChanges || {}, "auth")
    ? tab.directoryChanges.auth
    : nativeFolderAuth(project.settings, tab.path) ||
      folderSetting(project, tab, "folderAuth");
export const readScripts = (project, tab) =>
  tab.directoryChanges?.scripts ||
  nativeFolderLayer(project.settings, tab.path)?.scripts ||
  folderSetting(project, tab, "folderScripts") || {
    enabled: false,
    beforeScript: "",
    afterScript: "",
  };
export const readParameters = (project, tab, section) =>
  tab.directoryChanges?.parameters?.[section] ||
  nativeFolderLayer(project.settings, tab.path)?.[section] ||
  folderSetting(project, tab, "folderParameters")?.[section] ||
  [];

export function directoryParameterBasis(settings, path) {
  return copyProjectData({
    inherited: nativeFolderLayer(settings, path),
    parameters: settings?.folderParameters?.[path],
    auth: settings?.folderAuth?.[path],
    scripts: settings?.folderScripts?.[path],
  });
}

export function applyDirectoryChanges(settings, path, edits) {
  if (!edits) return;
  const layer = nativeFolderLayer(settings, path);
  if (layer) {
    if (edits.scripts) {
      if (edits.scripts.beforeScript || edits.scripts.afterScript)
        layer.scripts = copyProjectData(edits.scripts);
      else delete layer.scripts;
    }
    for (const [kind, rows] of Object.entries(edits.parameters))
      layer[kind] = rows.filter((row) => row.key.trim() || row.value);
    if (Object.hasOwn(edits, "auth"))
      layer.auth = edits.auth
        ? edits.auth.type === "none"
          ? { mode: "none" }
          : { mode: "own", value: copyProjectData(edits.auth) }
        : { mode: "inherit" };
    return;
  }
  if (Object.keys(edits.parameters).length) {
    const paths = (settings.folderParameters ??= {});
    const current = { ...paths[path] };
    for (const [kind, rows] of Object.entries(edits.parameters))
      current[kind] = rows.filter((row) => row.key.trim() || row.value);
    paths[path] = validateGlobalParameters(current, { folder: true });
  }
  if (Object.hasOwn(edits, "auth")) {
    const paths = (settings.folderAuth ??= {});
    if (edits.auth) paths[path] = copyProjectData(edits.auth);
    else delete paths[path];
  }
  if (edits.scripts)
    (settings.folderScripts ??= {})[path] = copyProjectData(edits.scripts);
}
