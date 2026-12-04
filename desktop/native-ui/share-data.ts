import { Clipboard, openUrl } from "nsh";
import {
  readDocumentShares,
  shareAssets,
  documentShareConfigured,
} from "../../public/document-share-model.js";
import {
  activeFolderPaths,
  folderDisplayName,
} from "../../public/folder-tree.js";
import { locale } from "./controls";
import type { DirectorySelection } from "./directory-batch";
import type { Workspace, RecordData } from "./workspace";

export async function openSavedShare(
  w: Workspace,
  kind: string,
  id: string,
  active: () => boolean,
  restore?: () => void,
) {
  const owner = w.project()?.id;
  if (!owner) return;
  const disk = await w.api("/projects/" + encodeURIComponent(owner));
  if (disk.id !== owner || w.project()?.id !== owner || !active()) return;
  const ref = kind + ":" + id;
  const name =
    kind === "folder"
      ? activeFolderPaths(disk).has(id)
        ? folderDisplayName(id, disk.settings)
        : ""
      : shareAssets(disk).find((a) => a.ref === ref)?.name;
  if (!name) {
    w.say("请先保存要分享的内容");
    return;
  }
  w.shareEditor.set({ project: owner, kind, ref, name, restore });
}

export async function openDirectoryShare(
  w: Workspace,
  items: DirectorySelection[],
  active: () => boolean,
  restore: () => void,
) {
  const owner = w.project();
  if (!owner || !active() || w.shareEditor()) return;
  const refs = items.map(
    (item) =>
      (item.graphqlEditorVersion === 1 ? "graphql" : item.kind) + ":" + item.id,
  );
  if (!refs.length || refs.length > 2000 || new Set(refs).size !== refs.length)
    throw Error("请选择 1 至 2000 项内容");
  const disk = await w.api("/projects/" + encodeURIComponent(owner.id));
  if (w.project() !== owner || !active() || w.shareEditor()) return;
  if (
    disk.id !== owner.id ||
    disk.archived ||
    (disk.configRevision ?? disk.revision) !==
      (owner.configRevision ?? owner.revision) ||
    disk._diskFingerprint !== owner._diskFingerprint
  )
    throw Error("项目已变化，请刷新接口列表后重新选择");
  const saved = new Map(
    shareAssets(disk).map((item: RecordData) => [item.ref, item]),
  );
  if (
    !refs.every((ref, index) => {
      const source = saved.get(ref);
      return source && (source.folder || "") === (items[index].folder || "");
    })
  )
    throw Error("所选资源尚未保存或已删除");
  w.shareEditor.set({ project: owner.id, kind: "custom", refs, restore });
}
export function shareAddress(
  w: Workspace,
  project: string,
  record: RecordData,
) {
  return (
    w.localOrigin() +
    "/docs/share/" +
    encodeURIComponent(project) +
    "/" +
    encodeURIComponent(record.id)
  );
}
export function safeShare(w: Workspace, owner: string, record: RecordData) {
  const actual = readDocumentShares(w.project() || {}).find(
    (s) => s.id === record.id,
  );
  if (
    w.project()?.id !== owner ||
    !actual ||
    actual.updatedAt !== record.updatedAt
  )
    throw Error("分享已变化，请重新选择");
  return actual;
}
export async function visitShare(
  w: Workspace,
  owner: string,
  record: RecordData,
  copy = false,
) {
  const actual = safeShare(w, owner, record);
  if (!documentShareConfigured(actual)) throw Error("分享链接当前不可用");
  const url = shareAddress(w, owner, actual);
  if (copy) {
    await Clipboard.write({ text: url });
    w.say("已复制文档链接");
    return;
  }
  if (!(await openUrl(url)).opened) throw Error("未能打开分享链接");
}
export async function exportDocs(
  w: Workspace,
  owner: string,
  format: string,
  record?: RecordData,
  fields: string[] = [],
) {
  if (owner !== w.project()?.id) throw Error("当前项目已变化");
  if (record) safeShare(w, owner, record);
  if (!w.desktop?.exportProjectDocs)
    throw Error("当前窗口无法打开系统保存对话框");
  if (
    await w.desktop.exportProjectDocs(
      owner,
      record?.id,
      format,
      fields,
      locale(),
    )
  )
    w.say("文档已导出");
}
export async function saveShare(
  w: Workspace,
  owner: string,
  previous: RecordData | null,
  record: RecordData,
  requireAll = false,
) {
  if (owner !== w.project()?.id) throw Error("当前项目已变化");
  if (!record.refs.length || record.refs.length > 2000)
    throw Error("请选择 1 至 2000 项内容");
  if (record.name.length > 120) throw Error("分享名称最多 120 个字符");
  if (!documentShareConfigured(record)) throw Error("请设置访问密码");
  await w.commitProjectField("documentShares", "settings", (raw, disk) => {
    const records: RecordData[] = raw || [],
      current = records.find((r) => r.id === record.id);
    if (JSON.stringify(current || null) !== JSON.stringify(previous))
      throw Error("分享已变化，请重新打开核对");
    const refs = new Set(shareAssets(disk).map((a) => a.ref));
    for (const path of activeFolderPaths(disk)) refs.add("folder:" + path);
    const contains = (ref: string) => refs.has(ref);
    if (
      !(requireAll ? record.refs.every(contains) : record.refs.some(contains))
    )
      throw Error("所选资源尚未保存或已删除");
    if (!current && records.length >= 100)
      throw Error("最多创建 100 条文档分享");
    return current
      ? records.map((r) => (r.id === record.id ? record : r))
      : [record, ...records];
  });
}
