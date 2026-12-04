import { folderDisplayPath, folderTree } from "./folder-tree.js";

export const workspaceTreeTypes = [
  ["all", "全部"],
  ["http", "HTTP"],
  ["sse", "SSE"],
  ["websocket", "WebSocket"],
  ["tcp", "TCP"],
  ["grpc", "gRPC"],
  ["socketio", "Socket.IO"],
  ["document", "文档"],
];

export function workspaceTreeItems(project, search, searchType, drafts) {
  return [
    ...(project?.requests || [])
      .filter((item) => !item.deletedAt && !drafts?.has(item))
      .map((item) => ({
        ...item,
        kind: "http",
        label:
          item.graphqlEditorVersion === 1
            ? "GQL"
            : item.method === "DELETE"
              ? "DEL"
              : item.method,
        badge: item.graphqlEditorVersion === 1 ? "graphql-badge" : item.method,
      })),
    ...(project?.documents || []).flatMap((item, index) =>
      drafts?.has(item)
        ? []
        : [
            {
              ...item,
              name: item.title,
              url: "",
              kind: "document",
              label: "MD",
              documentIndex: index,
            },
          ],
    ),
    ...(project?.settings?.grpcDefinitions || []).map((item) => ({
      ...item,
      kind: "grpc",
      label: "gRPC",
      url: item.target,
    })),
    ...(project?.settings?.socketioDefinitions || []).map((item) => ({
      ...item,
      kind: "socketio",
      label: "Socket.IO",
    })),
    ...(project?.protocols || []).map((item) => ({
      ...item,
      kind: item.type,
      label: item.type === "websocket" ? "WS" : item.type.toUpperCase(),
    })),
  ].filter(
    (item) =>
      (searchType === "all" || item.kind === searchType) &&
      (
        item.name +
        " " +
        (item.url || "") +
        " " +
        folderDisplayPath(item.folder || "", project?.settings)
      )
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
}

// Both frontends use the same folder ordering, display aliases and filtered counts.
export function workspaceTreeGroups(project, items) {
  const byFolder = new Map(),
    counts = new Map();
  for (const item of items) {
    const path = item.folder || "";
    if (!byFolder.has(path)) byFolder.set(path, []);
    byFolder.get(path).push(item);
    if (!path) continue;
    let parent = path;
    for (;;) {
      counts.set(parent, (counts.get(parent) || 0) + 1);
      const end = parent.lastIndexOf("/");
      if (end < 1) break;
      parent = parent.slice(0, end);
    }
  }
  const folders = [
    ...new Set([...(project?.folders || []), ...byFolder.keys()]),
  ];
  return {
    byFolder,
    counts,
    branches: folderTree(folders, project?.settings),
    root: byFolder.get("") || [],
  };
}
