import { copyProjectData } from "./project-data-copy.js";

export const folderSettingMaps = [
  "folderParameters",
  "folderAuth",
  "folderScripts",
  "folderServices",
  "folderDescriptions",
  "folderDisplayNames",
  "folderInheritanceRoots",
];
const within = (value, root) => value === root || value.startsWith(root + "/");
const folderResources = (project) =>
  [
    project.requests,
    project.documents,
    project.protocols,
    project.settings?.grpcDefinitions,
    project.settings?.socketioDefinitions,
  ].flatMap((items) => items || []);
export function validateFolderPath(path) {
  if (
    typeof path !== "string" ||
    !path ||
    path.length > 500 ||
    /[\r\n\0]/.test(path) ||
    path
      .split("/")
      .some(
        (x) =>
          !x.trim() ||
          [".", "..", "__proto__", "prototype", "constructor"].includes(x),
      ) ||
    path.split("/").length > 32
  )
    throw Error("目录路径无效（最多32层）");
}

export function validateFolderDisplayName(name) {
  if (typeof name !== "string" || !name.isWellFormed() || name.includes("/"))
    throw Error("目录名称无效");
  validateFolderPath(name);
}

export function activeFolderPaths(project) {
  const paths = new Set();
  const entries = [
    ...(project.folders || []),
    ...folderResources(project)
      .filter((item) => !item.deletedAt)
      .map((item) => item.folder),
    ...folderSettingMaps.flatMap((key) =>
      Object.keys(project.settings?.[key] || {}),
    ),
  ];
  for (const path of entries) {
    if (!path) continue;
    if (typeof path !== "string") throw Error("目录必须为文本");
    const parts = path.split("/");
    for (let length = 1; length <= parts.length; length++)
      paths.add(parts.slice(0, length).join("/"));
  }
  return paths;
}

export function reservedFolderPaths(project) {
  const paths = activeFolderPaths(project);
  for (const item of project.settings?.nativeInheritance?.folders || [])
    paths.add(item.path);
  for (const batch of project.apiResourceTrash?.batches || [])
    if (!batch.restoredAt)
      for (const path of batch.folderPaths || []) paths.add(path);
  return paths;
}

export function allocateFolderPath(occupied, parent, name, reservedNames) {
  validateFolderDisplayName(name);
  const base = parent ? parent + "/" : "";
  let leaf = name;
  for (
    let suffix = 2;
    occupied.has(base + leaf) || (leaf !== name && reservedNames?.has(leaf));
    suffix++
  )
    leaf = name + " (" + suffix + ")";
  const path = base + leaf;
  validateFolderPath(path);
  return path;
}

export function folderDisplayName(
  path,
  settings,
  fallback = path.split("/").at(-1),
) {
  const names = settings?.folderDisplayNames;
  return names && Object.hasOwn(names, path) ? names[path] : fallback;
}

export function folderDisplayPath(path = "", settings) {
  const names = path.split("/");
  let prefix = "";
  return names
    .map((name) => {
      prefix = prefix ? prefix + "/" + name : name;
      return folderDisplayName(prefix, settings, name);
    })
    .join("/");
}

export function directoryOptions(project) {
  const options = [...activeFolderPaths(project)].map((path) => [
    path,
    folderDisplayPath(path, project.settings),
  ]);
  options.sort((a, b) => a[1].localeCompare(b[1]));
  return [["", "根目录"], ...options];
}

export function folderPathForWrite(owner, parent, name, previous) {
  const previousParent = previous?.split("/").slice(0, -1).join("/");
  if (
    previous &&
    parent === previousParent &&
    name === folderDisplayName(previous, owner.settings)
  )
    return previous;
  const occupied = reservedFolderPaths(owner);
  occupied.delete(previous);
  return allocateFolderPath(occupied, parent, name);
}

export function setFolderDisplayName(settings, path, name) {
  validateFolderDisplayName(name);
  if (name !== path.split("/").at(-1)) {
    (settings.folderDisplayNames ??= {})[path] = name;
  } else if (settings.folderDisplayNames) {
    delete settings.folderDisplayNames[path];
    if (!Object.keys(settings.folderDisplayNames).length)
      delete settings.folderDisplayNames;
  }
}

export function folderTree(paths, settings) {
  const roots = [],
    nodes = new Map();
  for (const path of paths.filter(Boolean)) {
    // Existing odd names remain visible as flat labels; new moves are validated.
    let parts = path.split("/");
    try {
      validateFolderPath(path);
    } catch {
      parts = [path];
    }
    let parent = roots,
      full = "";
    for (const name of parts) {
      full = full ? full + "/" + name : name;
      let node = nodes.get(full);
      if (!node) {
        node = {
          path: full,
          name: folderDisplayName(full, settings, name),
          children: [],
        };
        nodes.set(full, node);
        parent.push(node);
      }
      parent = node.children;
    }
  }
  return roots;
}
export function moveFolderTree(project, previous, next) {
  if (typeof previous !== "string" || !previous || previous.length > 1000)
    throw Error("源目录无效");
  if (next !== null) validateFolderPath(next);
  if (next === previous) return copyProjectData(project);
  if (next !== null && within(next, previous))
    throw Error("不能移入自己的子目录");
  const all = [
    ...(project.folders || []),
    ...folderResources(project).map((item) => item.folder),
    ...folderSettingMaps.flatMap((k) =>
      Object.keys(project.settings?.[k] || {}),
    ),
  ].filter(Boolean);
  if (!all.some((path) => within(path, previous))) throw Error("源目录不存在");
  if (next !== null && all.some((x) => !within(x, previous) && within(x, next)))
    throw Error("目标目录已存在");
  const change = (path) =>
    within(path, previous)
      ? next === null
        ? ""
        : next + path.slice(previous.length)
      : path;
  for (const path of all.filter((x) => within(x, previous)))
    if (next !== null) validateFolderPath(change(path));
  const result = copyProjectData(project);
  result.folders = [
    ...new Set((result.folders || []).map(change).filter(Boolean)),
  ];
  if (next !== null && !result.folders.includes(next))
    result.folders.push(next);
  for (const item of folderResources(result))
    if (item.folder) item.folder = change(item.folder);
  result.settings ??= {};
  for (const key of folderSettingMaps)
    if (result.settings[key])
      result.settings[key] = Object.fromEntries(
        Object.entries(result.settings[key])
          .filter(([path]) => next !== null || !within(path, previous))
          .map(([path, value]) => [change(path), value]),
      );
  return result;
}
