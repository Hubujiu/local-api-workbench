import {
  applyDirectoryChanges,
  directoryParameterBasis,
  nativeFolderLayer,
} from "../../public/directory-parameter-model.js";
import {
  copyProjectData,
  sameProjectData,
} from "../../public/project-data-copy.js";
import { activeFolderPaths } from "../../public/folder-tree.js";
import type { RecordData, Workspace } from "./workspace";

export type DirectoryScopeDraft = {
  parameters: Record<string, RecordData[]>;
  basis: RecordData;
  auth?: RecordData | null;
  scripts?: RecordData;
};

// A failed save can leave the prepared settings in this window's project draft.
const staged = new WeakMap<RecordData, RecordData>();
function validateBasis(
  owner: RecordData,
  path: string,
  draft: DirectoryScopeDraft,
) {
  const basis = directoryParameterBasis(owner.settings, path);
  if (
    !sameProjectData(basis, draft.basis) &&
    !sameProjectData(basis, staged.get(draft.basis))
  )
    throw Error("目录参数已在其他位置修改，请重新打开项目核对草稿");
}

export async function saveDirectoryScopes(w: Workspace, paths?: string[]) {
  const edits = Object.entries(w.directoryScopeDrafts()).filter(
    ([path]) => !paths || paths.includes(path),
  );
  if (!edits.length) return false;
  const owner = w.project();
  if (
    !owner ||
    w.savingDirectoryScopes() ||
    w.lifecycle() ||
    w.saving() ||
    w.running()
  )
    throw Error("请等待当前项目操作完成");
  const active = activeFolderPaths(owner);
  if (edits.some(([path]) => !active.has(path)))
    throw Error("目录已变化，请重新打开项目核对");
  for (const [path, draft] of edits) validateBasis(owner, path, draft);
  w.savingDirectoryScopes.set(true);
  try {
    if (!owner.settings?.nativeInheritance) {
      w.checkDraft();
      const settings = copyProjectData(owner.settings || {});
      for (const [path, draft] of edits)
        applyDirectoryChanges(settings, path, draft);
      for (const [path, draft] of edits)
        staged.set(draft.basis, directoryParameterBasis(settings, path));
      w.updateProject({ settings });
      await w.save();
      if (w.project()?.id === owner.id && !w.dirty())
        for (const [path, draft] of edits) w.clearDirectoryScope(path, draft);
      return true;
    }
    if (w.dirty()) await w.save();
    for (const [path, draft] of edits) {
      const current = w.project();
      const active = () =>
        w.project() === current &&
        current?.id === owner.id &&
        w.directoryScopeDrafts()[path] === draft;
      const source = current?.settings?.nativeInheritance?.folders?.find(
        (node: RecordData) => node.path === path,
      );
      if (!active() || !source) throw Error("原生目录或草稿已变化，请重新确认");
      validateBasis(current!, path, draft);
      const settings = copyProjectData(current!.settings);
      applyDirectoryChanges(settings, path, draft);
      const layer = nativeFolderLayer(settings, path);
      await w.commitDirectoryOperation(
        current!,
        active,
        (url, snapshot) =>
          w.api(url + "/native-inheritance-edit", "POST", {
            configRevision: snapshot.configRevision ?? snapshot.revision,
            operation: {
              type: "edit-folder",
              sourceId: source.sourceId,
              parentId: source.parentId,
              name: source.name,
              layer,
            },
          }),
        (saved) =>
          saved.settings?.nativeInheritance?.folders.some(
            (node: RecordData) =>
              node.sourceId === source.sourceId &&
              node.path === path &&
              node.parentId === source.parentId &&
              sameProjectData(node.layer, layer),
          ),
      );
      if (w.project()?.id === owner.id) w.clearDirectoryScope(path, draft);
    }
    w.say("已保存到本地");
    return true;
  } finally {
    w.savingDirectoryScopes.set(false);
  }
}
