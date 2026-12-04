import { folderTree } from "./folder-tree.js";
export function planPickerEntries(requests, settings, includePaths = false) {
  const byPath = new Map();
  for (const request of requests) {
    if (request.deletedAt) continue;
    const path = request.folder || "";
    if (!byPath.has(path)) byPath.set(path, []);
    byPath.get(path).push(request);
  }
  const entries = (path, folders) => [
    ...folders.map(({ name, path, children }) => ({
      name,
      ...(includePaths ? { path } : {}),
      children: entries(path, children),
    })),
    ...(byPath.get(path) || []).map((request) => ({ request })),
  ];
  return entries("", folderTree([...byPath.keys()], settings));
}

export function createPlanPickerSelection() {
  const selected = new Set();
  return {
    ids: () => [...selected],
    count: () => selected.size,
    has: (id) => selected.has(id),
    set(id, checked) {
      if (checked) selected.add(id);
      else selected.delete(id);
    },
    state(ids) {
      const count = ids.filter((id) => selected.has(id)).length;
      return {
        checked: count === ids.length && count > 0,
        mixed: count > 0 && count < ids.length,
      };
    },
    toggleFolder(ids) {
      const checked = !ids.every((id) => selected.has(id));
      for (const id of ids) {
        if (checked) selected.add(id);
        else selected.delete(id);
      }
    },
  };
}
