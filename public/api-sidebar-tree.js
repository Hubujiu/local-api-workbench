import { uiHTML, uiText } from "./workbench-language.js";
import { folderDisplayPath, folderTree } from "./folder-tree.js";
import { icon } from "./icons.js";

const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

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
        attribute: ["data-request", item.id],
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
              attribute: ["data-document-index", index],
            },
          ],
    ),
    ...(project?.settings?.grpcDefinitions || []).map((item) => ({
      ...item,
      kind: "grpc",
      label: "gRPC",
      url: item.target,
      attribute: ["data-grpc-definition", item.id],
    })),
    ...(project?.settings?.socketioDefinitions || []).map((item) => ({
      ...item,
      kind: "socketio",
      label: "Socket.IO",
      attribute: ["data-socketio-definition", item.id],
    })),
    ...(project?.protocols || []).map((item) => ({
      ...item,
      kind: item.type,
      label: item.type === "websocket" ? "WS" : item.type.toUpperCase(),
      attribute: ["data-protocol-id", item.id],
    })),
  ].filter(
    (item) =>
      (searchType === "all" || item.kind === searchType) &&
      (item.name + " " + (item.url || "") + " " +
        folderDisplayPath(item.folder || "", project?.settings))
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
}

export function renderWorkspaceTree({
  project,
  search,
  searchType,
  page,
  current,
  activeDocumentId,
  selectedProtocolId,
  activeExtraTab,
  unlistedWorkspaceDrafts,
  collapsedFolders,
}) {
  const isAPI = page === "apis";
  const items = workspaceTreeItems(
    project,
    search,
    searchType,
    unlistedWorkspaceDrafts,
  );
  const folders = [
    ...new Set([
      ...(project?.folders || []),
      ...items.map((item) => item.folder || ""),
    ]),
  ];
  const renderItem = (item, depth = 0) => {
    const [selector, identifier] = item.attribute;
    const active =
      (item.kind === "http" &&
        !activeDocumentId &&
        !activeExtraTab &&
        item.id === current &&
        isAPI) ||
      (item.kind === "document" &&
        activeDocumentId &&
        item.id === activeDocumentId &&
        isAPI) ||
      (item.kind === activeExtraTab?.kind && item.id === activeExtraTab.id) ||
      (item.kind !== "http" &&
        item.id === selectedProtocolId &&
        page === "protocols");
    const graphql = item.kind === "http" && item.graphqlEditorVersion === 1;
    const socketio = item.kind === "socketio";
    const name = esc(graphql ? "GraphQL " + item.name : item.name);
    const accessible = socketio ? esc("Socket.IO " + item.name) : name;
    const badgeTitle = graphql ? "GraphQL" : socketio ? "Socket.IO" : "";
    const button = `<button type="button" class="tree-item${active ? " active" : ""}" ${active ? 'aria-current="true"' : ""} data-tree-kind="${esc(item.kind)}" data-tree-depth="${Math.min(depth, 4)}" ${selector}="${esc(identifier)}" title="${name}"${badgeTitle ? ` aria-label="${accessible}"` : ""}><span class="method ${esc(item.badge || item.method || item.label)}"${badgeTitle ? ` aria-hidden="true" title="${badgeTitle}"` : ""}>${socketio ? "IO" : esc(item.label)}</span><span>${esc(item.name)}</span></button>`;
    if (!isAPI || item.kind !== "http" || project.settings?.nativeInheritance)
      return button;
    return `<div class="api-tree-request-row">${button}<button type="button" class="api-tree-row-menu-trigger" data-api-row-menu="${esc(item.id)}" aria-label="${esc(uiText("更多操作：{name}", { name: item.name }))}" aria-haspopup="menu" aria-expanded="false" aria-controls="api-tree-row-menu"><span aria-hidden="true">${icon("more")}</span></button></div>`;
  };
  const renderFolder = (node, depth = 0) => {
    const path = node.path;
    const direct = items.filter((item) => (item.folder || "") === path);
    const total = items.filter(
      (item) =>
        (item.folder || "") === path ||
        (path && (item.folder || "").startsWith(path + "/")),
    ).length;
    const open = search || !collapsedFolders.has(project.id + ":" + path);
    const active =
      isAPI &&
      activeExtraTab?.kind === "folder" &&
      activeExtraTab.path === path;
    const settings = !path
      ? ""
      : isAPI
        ? `<span class="folder-row-actions"><button type="button" class="ghost folder-create" data-folder-create="${esc(path)}" aria-label="${esc(uiText("在 {name} 中新建", { name: node.name }))}" aria-expanded="false" aria-controls="api-create-menu">${icon("add")}</button><button type="button" class="ghost folder-edit" data-folder-menu="${esc(path)}" aria-label="${esc(uiText("{name} 的目录操作", { name: node.name }))}" aria-expanded="false" aria-controls="api-folder-row-menu" aria-haspopup="menu">${icon("more")}</button></span>`
        : uiHTML`<button type="button" class="ghost folder-edit" data-edit-folder="${esc(path)}" aria-label="${esc(uiText("编辑目录 {name}", { name: path }))}">设置</button>`;
    return `<details class="tree-folder" data-tree-folder="${esc(path)}" ${open ? "open" : ""}><summary class="folder${active ? " active" : ""}"${active ? ' aria-current="true"' : ""} data-tree-depth="${Math.min(depth, 4)}">${isAPI ? `<span class="tree-folder-caret" aria-hidden="true"></span>${icon("folder")}` : ""}<span class="tree-folder-name" title="${esc(node.name)}">${esc(node.name)}</span> <span class="tree-folder-count">(${total})</span>${settings}</summary>${direct.map((item) => renderItem(item, depth + 1)).join("")}${node.children.map((child) => renderFolder(child, depth + 1)).join("")}</details>`;
  };
  const root = items.filter((item) => !item.folder);
  const branches = folderTree(folders, project?.settings)
    .map((folder) => renderFolder(folder))
    .join("");
  const contents = isAPI
    ? root
        .filter(({ kind }) => kind === "document")
        .map((item) => renderItem(item))
        .join("") +
      branches +
      root
        .filter(({ kind }) => kind !== "document")
        .map((item) => renderItem(item))
        .join("")
    : branches +
      (root.length
        ? renderFolder({ path: "", name: "未分组", children: [] })
        : "");
  return contents
    ? contents +
        (isAPI && folders.some(Boolean)
          ? uiHTML(
              '<div id="api-folder-row-menu" popover role="menu" aria-label="目录操作"></div>',
            )
          : "") +
        (isAPI &&
        !project.settings?.nativeInheritance &&
        items.some((item) => item.kind === "http")
          ? uiHTML(
              '<div id="api-tree-row-menu" popover role="menu" aria-label="接口操作"></div>',
            )
          : "")
    : uiHTML('<div class="notice">没有匹配的项目内容。</div>');
}
