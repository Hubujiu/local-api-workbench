import { workspaceTreeItems } from "./workspace-tree-items.js";

export const documentShareTypes = [
  ["all", "全部"],
  ["custom", "自定义"],
  ["folder", "目录"],
  ["http", "HTTP"],
  ["sse", "SSE"],
  ["document", "MD"],
  ["grpc", "gRPC"],
  ["tcp", "TCP"],
  ["websocket", "Websocket"],
  ["socketio", "Socket.IO"],
  ["graphql", "GraphQL"],
];
const assetKinds = new Set(documentShareTypes.slice(2).map(([id]) => id));
const shareKinds = new Set(["custom", ...assetKinds]);
export const documentSharePeriods = [
  ["7", "7天有效"],
  ["30", "30天有效"],
  ["closed", "关闭分享"],
  ["permanent", "永久有效"],
];
const periods = new Map(documentSharePeriods);
const validTimestamp = (value) =>
  typeof value === "number" && Number.isFinite(new Date(value).getTime());
const shareId =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const documentShareRoute =
  /^\/docs\/share\/([A-Za-z0-9-]{1,200})\/([0-9a-f-]{36})$/;

export function shareAssets(project, drafts) {
  return workspaceTreeItems(project, "", "all", drafts)
    .filter((item) => !item.deletedAt)
    .map((item) => {
      const kind = item.graphqlEditorVersion === 1 ? "graphql" : item.kind;
      return { ...item, kind, ref: kind + ":" + item.id };
    });
}

export function readDocumentShares(project) {
  const records = project.settings?.documentShares;
  if (!Array.isArray(records)) return [];
  return records
    .slice(0, 100)
    .filter(
      (record) =>
        shareId.test(record?.id || "") &&
        typeof record.name === "string" &&
        record.name.trim() &&
        record.name.length <= 120 &&
        shareKinds.has(record.kind) &&
        periods.has(record.period) &&
        ["public", "password"].includes(record.access) &&
        validTimestamp(record.updatedAt) &&
        (["7", "30"].includes(record.period)
          ? validTimestamp(record.expiresAt)
          : record.expiresAt === null) &&
        Array.isArray(record.refs) &&
        record.refs.length > 0 &&
        record.refs.length <= 2000 &&
        record.refs.every(
          (ref) =>
            typeof ref === "string" && ref.length > 0 && ref.length <= 720,
        ) &&
        Array.isArray(record.attributes) &&
        record.attributes.length <= 500 &&
        record.attributes.every(
          (key) => typeof key === "string" && key.length <= 200,
        ),
    );
}

export function sharePeriodLabel(record, now = Date.now()) {
  if (record.expiresAt !== null && record.expiresAt <= now) return "已过期";
  return periods.get(record.period);
}

export function documentShareConfigured(record) {
  return (
    record.access === "public" ||
    (record.access === "password" &&
      typeof record.credential?.salt === "string" &&
      /^[a-f0-9]{32}$/.test(record.credential.salt) &&
      typeof record.credential?.hash === "string" &&
      /^[a-f0-9]{64}$/.test(record.credential.hash))
  );
}

export function localShareAvailable(record, now = Date.now()) {
  return (
    documentShareConfigured(record) &&
    record.period !== "closed" &&
    (record.expiresAt === null || record.expiresAt > now)
  );
}

export function selectedShareProject(project, share) {
  const refs = new Set(share.refs);
  const folders = share.refs
    .filter((ref) => ref.startsWith("folder:"))
    .map((ref) => ref.slice(7));
  const contents = shareAssets(project).filter(
    (item) =>
      refs.has(item.ref) ||
      folders.some(
        (path) =>
          path && (item.folder === path || item.folder?.startsWith(path + "/")),
      ),
  );
  const selectedIds = new Set(contents.map((item) => item.ref));
  return {
    ...project,
    name: share.name,
    requests: project.requests.filter((item) =>
      selectedIds.has(
        (item.graphqlEditorVersion === 1 ? "graphql:" : "http:") + item.id,
      ),
    ),
    documents: project.documents.filter((item) =>
      selectedIds.has("document:" + item.id),
    ),
    shareProtocols: contents
      .filter((item) => !["http", "graphql", "document"].includes(item.kind))
      .map(
        ({
          name,
          label,
          description,
          url,
          address,
          port,
          apipostProtocol,
        }) => ({
          name,
          label,
          description,
          url:
            address ||
            (url && port && apipostProtocol === "socket"
              ? url + ":" + port
              : url),
        }),
      ),
    settings: { attributes: project.settings?.attributes || [] },
  };
}
