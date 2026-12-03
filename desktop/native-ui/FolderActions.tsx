import { signal } from "nsh";
import { Checkbox } from "nsh/base";
import {
  activeFolderPaths,
  directoryOptions,
  folderDisplayName,
  folderDisplayPath,
  folderPathForWrite,
  moveFolderTree,
  setFolderDisplayName,
} from "../../public/folder-tree.js";
import {
  directoryClipboardField,
  directoryClipboardFields,
  isDirectoryClipboard,
} from "../../public/directory-clipboard.js";
import {
  Field,
  Glyph,
  Label,
  MenuChoice,
  caption,
  colors,
  row,
} from "./controls";
import { ProjectDialog } from "./ProjectDialog";
import type { RecordData, Workspace } from "./workspace";

export type FolderIntent = {
  action: "edit" | "move" | "trash" | "paste";
  owner: RecordData;
  path: string;
  opener: any;
};
export const insideFolder = (path: string | undefined, root: string) =>
  path === root || path?.startsWith(root + "/") === true;

const revision = (owner: RecordData) => owner.configRevision ?? owner.revision;
const parentOf = (path: string) =>
  path.slice(0, Math.max(0, path.lastIndexOf("/")));

export async function pasteFolder(
  w: Workspace,
  owner: RecordData,
  folder: string,
  text: string,
  ready: () => boolean,
) {
  if (!isDirectoryClipboard(text)) throw Error("剪贴板中暂无目录信息");
  let added: RecordData;
  await w.commitDirectoryOperation(
    owner,
    ready,
    async (path, snapshot) => {
      const result = await w.api(path + "/directory-clipboard", "POST", {
        folder,
        text,
        configRevision: revision(snapshot),
        fingerprint: snapshot._diskFingerprint,
      });
      added = result.added;
      return result.project;
    },
    (saved, before) =>
      Array.isArray(added?.folders) &&
      Array.isArray(added?.renamed) &&
      added.folders.every(
        (path: string) =>
          path.startsWith(folder + "/") &&
          saved.folders.includes(path) &&
          !before.folders.includes(path),
      ) &&
      added.renamed.every((path: string) => added.folders.includes(path)) &&
      directoryClipboardFields.every(
        (key) =>
          Array.isArray(added[key]) &&
          added[key].every(
            (id: string) =>
              !directoryClipboardField(before, key)?.[key]?.some(
                (item: RecordData) => item.id === id,
              ) &&
              directoryClipboardField(saved, key)?.[key]?.some(
                (item: RecordData) =>
                  item.id === id && insideFolder(item.folder, folder),
              ),
          ),
      ) &&
      added.folders.length +
        directoryClipboardFields.reduce((n, key) => n + added[key].length, 0) >
        0,
  );
  w.say("已粘贴目录内容");
  return added!;
}

export function FolderActionDialog(p: {
  w: Workspace;
  intent: FolderIntent;
  current: () => boolean;
  clean: () => boolean;
  canRebase: () => boolean;
  changed: (path: string, destination: string | null, trashed: boolean) => void;
  revealPasted: (path: string) => void;
  close: () => void;
}) {
  const { w, intent } = p;
  const { owner, path, action } = intent;
  const oldParent = parentOf(path);
  const graph = owner.settings?.nativeInheritance;
  const source = graph?.folders.find(
    (folder: RecordData) => folder.path === path,
  );
  const oldLabel = folderDisplayName(path, owner.settings) || path;
  const targetOptions = directoryOptions(owner).filter(
    ([value]) => !insideFolder(value, path),
  );
  const name = signal(
    action === "edit" && !graph
      ? folderDisplayPath(path, owner.settings)
      : oldLabel,
  );
  const parent = signal("");
  const service = signal(owner.settings?.folderServices?.[path] || "");
  const ungroup = signal(false),
    text = signal("");
  let first: any, submit: () => void;
  let pending = () => false;
  const ready = () => p.current() && p.clean();
  const title = {
    edit: "编辑目录",
    move: "移动",
    trash: "删除目录",
    paste: "粘贴接口/文本",
  }[action];
  const supported = !graph || !!source || action === "paste";
  const serviceOptions = [
    { value: "", label: caption("不绑定服务") },
    ...(owner.servers || []).map((entry: RecordData) => ({
      value: entry.id,
      label: entry.name,
    })),
  ];
  if (service() && !serviceOptions.some((entry) => entry.value === service()))
    serviceOptions.push({
      value: service(),
      label: caption("已删除服务（保留引用）"),
    });

  async function save() {
    if (!p.current() || !activeFolderPaths(owner).has(path))
      throw Error("目录已变化，请重新选择");
    if (!supported) throw Error("当前目录缺少原生继承绑定");
    if (action === "paste") {
      await pasteFolder(w, owner, path, text(), ready);
      p.revealPasted(path);
      return;
    }
    if (!p.canRebase())
      throw Error("请先保存目录中的协议草稿，并结束该目录的活动连接");
    if (action === "trash") {
      const ref = "folder:" + path;
      await w.commitDirectoryOperation(
        owner,
        ready,
        (url, saved) =>
          graph
            ? w.api(url + "/native-inheritance-edit", "POST", {
                configRevision: revision(saved),
                operation: {
                  type: "recycle-folder",
                  sourceId: source.sourceId,
                },
              })
            : w.api(url + "/api-resource-trash", "POST", {
                configRevision: revision(saved),
                targetIds: [ref],
              }),
        (saved, before) => {
          const oldBatches = new Set(
            (before.apiResourceTrash?.batches || []).map(
              (batch: RecordData) => batch.id,
            ),
          );
          return (
            !activeFolderPaths(saved).has(path) &&
            saved.apiResourceTrash?.batches.some(
              (batch: RecordData) =>
                !oldBatches.has(batch.id) &&
                !batch.restoredAt &&
                batch.selectedTargetIds?.includes(ref),
            )
          );
        },
      );
      p.changed(path, null, true);
      w.say("已移到回收站");
      return;
    }
    const editDraft = action === "edit" && !graph;
    let destination: string | null = null,
      label = oldLabel;
    if (editDraft && !ungroup()) {
      const segments = name().trim().split("/");
      label = segments.pop() || "";
      const prefix = segments.join("/");
      const matches = targetOptions.filter(
        ([value, display]) => value && display === prefix,
      );
      if (
        prefix !== folderDisplayPath(oldParent, owner.settings) &&
        matches.length > 1
      )
        throw Error("有多个同名上级目录，请在移动菜单中选择");
      const target =
        prefix === folderDisplayPath(oldParent, owner.settings)
          ? oldParent
          : (matches[0]?.[0] ?? prefix);
      destination = folderPathForWrite(owner, target, label, path);
    } else if (!editDraft) {
      const target = action === "move" ? parent() : oldParent;
      label = action === "move" ? oldLabel : name().trim();
      destination = folderPathForWrite(owner, target, label, path);
      if (destination === path) return;
    }
    if (editDraft) {
      if (w.lifecycle() || w.saving() || w.running())
        throw Error("请等待当前项目操作完成");
      w.checkDraft();
      if (
        destination === path &&
        service() === (owner.settings?.folderServices?.[path] || "")
      )
        return;
      const next = moveFolderTree(owner, path, destination);
      if (destination !== null) {
        setFolderDisplayName(next.settings, destination, label);
        const map = { ...next.settings.folderServices };
        delete map[destination];
        if (service()) map[destination] = service();
        next.settings.folderServices = map;
      }
      w.updateProject(next);
      p.changed(path, destination, false);
      return;
    }
    const target = parentOf(destination!);
    const parentId = target
      ? graph?.folders.find((folder: RecordData) => folder.path === target)
          ?.sourceId
      : "0";
    if (graph && !parentId) throw Error("目标目录不属于活动继承图");
    const next = graph ? null : moveFolderTree(owner, path, destination);
    if (next) setFolderDisplayName(next.settings, destination!, label);
    await w.commitDirectoryOperation(
      owner,
      ready,
      (url, saved) =>
        graph
          ? w.api(url + "/native-inheritance-edit", "POST", {
              configRevision: revision(saved),
              operation: {
                type: "edit-folder",
                sourceId: source.sourceId,
                parentId,
                name: destination!.split("/").at(-1),
                displayName: label,
              },
            })
          : w.api(url, "PUT", { ...next, history: [], runs: [] }),
      (saved) =>
        activeFolderPaths(saved).has(destination!) &&
        !activeFolderPaths(saved).has(path) &&
        folderDisplayName(destination!, saved.settings) === label &&
        (!graph ||
          saved.settings.nativeInheritance?.folders.some(
            (folder: RecordData) =>
              folder.sourceId === source.sourceId &&
              folder.path === destination &&
              folder.parentId === parentId,
          )),
    );
    p.changed(path, destination, false);
    w.say(action === "move" ? "已移动目录" : "已保存到本地");
  }
  return (
    <ProjectDialog
      title={title}
      titleSize={14}
      footerHeight={66}
      padding={20}
      close={p.close}
      save={save}
      width={action === "move" ? 520 : 640}
      height={
        action === "edit"
          ? graph
            ? 246
            : 372
          : action === "move"
            ? 197
            : action === "paste"
              ? 360
              : 203
      }
      canSave={supported && (action !== "paste" || !!text().trim())}
      cancelFocus={action === "trash"}
      submitLabel={action === "edit" && graph ? "保存" : "确定"}
      focus={() => first?.focus()}
      bindSubmit={(fn) => (submit = fn)}
      bindPending={(fn) => (pending = fn)}
    >
      <If when={!supported}>
        {() => (
          <Label wrap color={colors().red}>
            {caption("当前目录缺少原生继承绑定，请刷新项目核对。")}
          </Label>
        )}
      </If>
      <If when={action === "edit"}>
        {() => (
          <>
            <Label>{caption("目录名称")}</Label>
            <Field
              id="folder-action-name"
              disabled={pending()}
              label={caption("目录名称")}
              value={name()}
              change={name.set}
              bind={(v) => (first = v)}
              submit={() => submit?.()}
              style={{ height: 38 }}
            />
            <If when={!graph}>
              {() => (
                <>
                  <Label>{caption("目录默认服务")}</Label>
                  <MenuChoice
                    id="folder-action-service"
                    disabled={pending()}
                    label={caption("目录默认服务")}
                    value={service()}
                    options={serviceOptions}
                    change={service.set}
                    style={{
                      height: 38,
                      borderWidth: 1,
                      borderColor: colors().line,
                    }}
                  />
                  <Label wrap color={colors().muted} style={{ marginTop: 6 }}>
                    {caption("目录服务用于未绑定服务的相对路径接口。")}
                  </Label>
                  <Checkbox
                    checked={ungroup()}
                    testID="folder-action-ungroup"
                    disabled={pending()}
                    onChange={(event) => ungroup.set(event.checked)}
                    style={{ ...row, gap: 5, marginTop: 4, minHeight: 26 }}
                    indicatorStyle={{
                      width: 13,
                      height: 13,
                      borderRadius: 4,
                      borderWidth: 1,
                      borderColor: colors().edge,
                      backgroundColor: ungroup()
                        ? colors().blue
                        : colors().surface,
                    }}
                    indicator={
                      <If when={ungroup()}>
                        {() => <Glyph name="check" size={11} color="#ffffff" />}
                      </If>
                    }
                  >
                    <Label wrap style={{ flex: 1 }}>
                      {caption(
                        "将此目录和子目录中的内容移至未分组，并移除目录共享配置",
                      )}
                    </Label>
                  </Checkbox>
                </>
              )}
            </If>
          </>
        )}
      </If>
      <If when={action === "move"}>
        {() => (
          <MenuChoice
            id="folder-action-destination"
            disabled={pending()}
            label={caption("目标目录")}
            value={parent()}
            change={parent.set}
            options={targetOptions.map(([value, label]) => ({
              value,
              label: caption(label),
            }))}
            bind={(v) => (first = v)}
            style={{ height: 38, borderWidth: 1, borderColor: colors().line }}
          />
        )}
      </If>
      <If when={action === "trash"}>
        {() => (
          <Label wrap>
            {caption("确定将「{name}」及其内容移到回收站？").replace(
              "{name}",
              oldLabel,
            )}
          </Label>
        )}
      </If>
      <If when={action === "paste"}>
        {() => (
          <>
            <Label wrap color={colors().muted}>
              {caption("目标目录")} · {folderDisplayPath(path, owner.settings)}
            </Label>
            <Field
              id="folder-action-text"
              disabled={pending()}
              label={caption("粘贴接口/文本")}
              multiline
              value={text()}
              change={text.set}
              bind={(v) => (first = v)}
              placeholder={caption("粘贴已复制的目录内容")}
              style={{ height: 148, fontFamily: "monospace" }}
            />
          </>
        )}
      </If>
    </ProjectDialog>
  );
}
