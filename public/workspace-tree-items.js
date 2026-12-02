import { folderDisplayPath } from "./folder-tree.js";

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
