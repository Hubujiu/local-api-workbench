import {
  applyDirectoryChanges,
  directoryParameterBasis,
  nativeFolderLayer,
} from "../../public/directory-parameter-model.js";
import {
  copyProjectData,
  sameProjectData,
} from "../../public/project-data-copy.js";
import {
  activeFolderPaths,
  folderDisplayName,
  folderPathForWrite,
  moveFolderTree,
  setFolderDisplayName,
} from "../../public/folder-tree.js";
import {
  directoryClipboardFields,
  directoryClipboardFormat,
} from "../../public/directory-clipboard.js";
import { wireTabTitles } from "../../public/protocol-tab-model.js";
import type { RecordData, Workspace } from "./workspace";

type DirectoryDetails = {
  name: string;
  parent: string;
  serviceId: string;
  description: string;
};

export type DirectoryScopeDraft = {
  parameters: Record<string, RecordData[]>;
  creating?: true;
  basis?: RecordData;
  auth?: RecordData | null;
  scripts?: RecordData;
  details?: Partial<DirectoryDetails>;
};

type DirectoryMove = { path: string; destination: string };
type DirectoryChange = DirectoryMove & {
  draft: DirectoryScopeDraft;
  details: DirectoryDetails;
};
type DirectoryHooks = {
  canRebase: (path: string) => boolean;
  rebase: (path: string, destination: string) => void;
};

export const directoryParent = (path: string) =>
  path.slice(0, Math.max(0, path.lastIndexOf("/")));

export function directoryDetails(
  owner: RecordData,
  path: string,
  draft?: DirectoryScopeDraft,
): DirectoryDetails {
  return {
    name: folderDisplayName(path, owner.settings),
    parent: directoryParent(path),
    serviceId: owner.settings?.folderServices?.[path] || "",
    description: owner.settings?.folderDescriptions?.[path] || "",
    ...draft?.details,
  };
}

export function directoryScopeBasis(owner: RecordData, path: string) {
  const { name, serviceId, description } = directoryDetails(owner, path);
  const source = retainedFolder(owner, path);
  return {
    name,
    serviceId,
    description,
    sourceId: source?.sourceId,
    parameters: directoryParameterBasis(owner.settings, path),
  };
}

export function editDirectoryDetails(
  w: Workspace,
  path: string,
  patch: Partial<DirectoryDetails>,
) {
  const owner = w.project();
  if (!owner || w.savingDirectoryScopes() || w.lifecycle()) return;
  const draft = w.directoryScopeDrafts()[path];
  if (draft?.creating) {
    w.editDirectoryScope(path, { details: { ...draft.details, ...patch } });
    return;
  }
  const saved = directoryDetails(owner, path);
  const details = { ...draft?.details, ...patch };
  for (const key of Object.keys(details) as (keyof DirectoryDetails)[])
    if (details[key] === saved[key]) delete details[key];
  if (Object.keys(details).length) w.editDirectoryScope(path, { details });
  else if (
    draft?.scripts ||
    draft?.auth !== undefined ||
    Object.keys(draft?.parameters || {}).length
  )
    w.editDirectoryScope(path, { details: undefined });
  else w.clearDirectoryScope(path, draft);
}

function retainedFolder(owner: RecordData, path: string) {
  return owner.settings?.nativeInheritance?.folders?.find(
    (folder: RecordData) => folder.path === path,
  );
}

export function rebaseDirectoryPath(path: string, moves: DirectoryMove[]) {
  for (const move of moves)
    if (path === move.path || path.startsWith(move.path + "/"))
      path = move.destination + path.slice(move.path.length);
  return path;
}

function validateBasis(
  owner: RecordData,
  path: string,
  draft: DirectoryScopeDraft,
) {
  if (
    !draft.creating &&
    !sameProjectData(directoryScopeBasis(owner, path), draft.basis)
  )
    throw Error(
      draft.details
        ? "目录设置已在其他位置修改，请重新打开项目核对草稿"
        : "目录参数已在其他位置修改，请重新打开项目核对草稿",
    );
}

function prepare(
  owner: RecordData,
  path: string,
  draft: DirectoryScopeDraft,
  canRebase: DirectoryHooks["canRebase"],
): DirectoryChange {
  const active = activeFolderPaths(owner);
  if (!draft.creating && !active.has(path))
    throw Error("目录已变化，请重新打开项目核对");
  validateBasis(owner, path, draft);
  const details = directoryDetails(owner, path, draft);
  const { parent, serviceId } = details;
  details.name =
    details.name.trim() ||
    (draft.creating ? wireTabTitles.folder : folderDisplayName(path, owner.settings));
  if (parent === path || parent.startsWith(path + "/"))
    throw Error("不能移入自己的子目录");
  if (parent && !active.has(parent)) throw Error("上级目录已变化，请重新选择");
  if (
    serviceId &&
    serviceId !== owner.settings?.folderServices?.[path] &&
    !owner.servers?.some((server: RecordData) => server.id === serviceId)
  )
    throw Error("所选服务已删除，请重新选择");
  const destination = folderPathForWrite(
    owner,
    parent,
    details.name,
    draft.creating ? undefined : path,
  );
  if (!draft.creating && destination !== path && !canRebase(path))
    throw Error("请先保存目录中的协议草稿，并结束该目录的活动连接");
  return { path, destination, draft, details };
}

function applyOrdinary(owner: RecordData, edit: DirectoryChange) {
  const { path, destination, draft, details } = edit;
  const moved =
    draft.creating
      ? { ...owner, folders: [...(owner.folders || []), destination] }
      : path === destination
        ? owner
        : moveFolderTree(owner, path, destination);
  const settings = copyProjectData(moved.settings || {});
  if (draft.details) {
    if (path !== destination || draft.details.name !== undefined)
      setFolderDisplayName(settings, destination, details.name);
    if (Object.hasOwn(draft.details, "description")) {
      const descriptions = (settings.folderDescriptions ??= {});
      if (details.description) descriptions[destination] = details.description;
      else delete descriptions[destination];
    }
    if (Object.hasOwn(draft.details, "serviceId")) {
      const services = (settings.folderServices ??= {});
      if (details.serviceId) services[destination] = details.serviceId;
      else delete services[destination];
    }
  }
  applyDirectoryChanges(settings, destination, draft);
  return { ...moved, settings };
}

function confirmFolder(saved: RecordData, path: string, expected: RecordData) {
  return (
    activeFolderPaths(saved).has(path) &&
    sameProjectData(
      directoryScopeBasis(saved, path),
      directoryScopeBasis(expected, path),
    )
  );
}

async function createRetainedFolder(
  w: Workspace,
  current: RecordData,
  edit: DirectoryChange,
  active: () => boolean,
) {
  const { draft, destination, details } = edit;
  const { name, parent, description, serviceId } = details;
  const parentId = parent ? retainedFolder(current, parent)?.sourceId : "0";
  if (!parentId) throw Error("目标目录不属于活动继承图");
  if (serviceId) throw Error("原生继承目录使用项目服务");
  const layer = {
    auth: { mode: "inherit" },
    headers: [],
    query: [],
    cookies: [],
    form: [],
  };
  applyDirectoryChanges(
    { nativeInheritance: { folders: [{ path: name, layer }] } },
    name,
    draft,
  );
  const text = JSON.stringify({
    ...Object.fromEntries(directoryClipboardFields.map((key) => [key, []])),
    format: directoryClipboardFormat,
    version: 1,
    folders: [name],
    folderSettings: description
      ? { folderDescriptions: { [name]: description } }
      : {},
    nativeFolderLayers: { [name]: layer },
  });
  let added: RecordData;
  await w.commitDirectoryOperation(
    current,
    active,
    async (path, snapshot) => {
      const receipt = await w.api(path + "/directory-clipboard", "POST", {
        folder: parent,
        text,
        configRevision: snapshot.configRevision ?? snapshot.revision,
        fingerprint: snapshot._diskFingerprint,
      });
      added = receipt.added;
      return receipt.project;
    },
    (saved, before) => {
      const node = retainedFolder(saved, destination);
      const stored = directoryDetails(saved, destination);
      return (
        sameProjectData(added?.folders, [destination]) &&
        directoryClipboardFields.every((key) =>
          sameProjectData(added?.[key], []),
        ) &&
        !activeFolderPaths(before).has(destination) &&
        !!node?.sourceId &&
        node.parentId === parentId &&
        stored.name === name &&
        stored.description === description &&
        sameProjectData(node.layer, layer)
      );
    },
  );
}

export async function saveDirectoryScopes(
  w: Workspace,
  paths: string[] | undefined,
  hooks: DirectoryHooks,
) {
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
  for (const [path, draft] of edits) validateBasis(owner, path, draft);
  w.savingDirectoryScopes.set(true);
  const moves: DirectoryMove[] = [];
  const pathNow = (path: string) => rebaseDirectoryPath(path, moves);
  const applied = (change: DirectoryChange) => {
    if (change.path === change.destination) return;
    moves.push(change);
    hooks.rebase(change.path, change.destination);
  };
  try {
    if (!owner.settings?.nativeInheritance) {
      let candidate = owner;
      const changes: DirectoryChange[] = [];
      for (const [path, draft] of edits) {
        const rebase = (value: string) => rebaseDirectoryPath(value, changes);
        const details =
          draft.details?.parent === undefined
            ? draft.details
            : { ...draft.details, parent: rebase(draft.details.parent) };
        const change = prepare(
          candidate,
          rebase(path),
          { ...draft, details },
          hooks.canRebase,
        );
        candidate = applyOrdinary(candidate, change);
        changes.push(change);
      }
      await w.saveDirectoryProject(owner, {
        apply: (project) =>
          project === owner
            ? candidate
            : changes.reduce(applyOrdinary, project),
        verify: (saved) =>
          edits.every(([path]) =>
            confirmFolder(saved, rebaseDirectoryPath(path, changes), candidate),
          ),
      });
      if (w.project()?.id === owner.id) {
        for (const [path, draft] of edits) w.clearDirectoryScope(path, draft);
        for (const change of changes) applied(change);
      }
      return pathNow;
    }
    if (w.dirty()) await w.save();
    for (const [original] of edits) {
      const path = pathNow(original);
      const current = w.project();
      const draft = w.directoryScopeDrafts()[path];
      const active = () =>
        w.project() === current &&
        current?.id === owner.id &&
        w.directoryScopeDrafts()[path] === draft;
      if (!current || !active() || !draft)
        throw Error("原生目录或草稿已变化，请重新确认");
      const change = prepare(current, path, draft, hooks.canRebase);
      if (draft.creating) {
        await createRetainedFolder(w, current, change, active);
        if (w.project()?.id === owner.id) {
          w.clearDirectoryScope(path, draft);
          applied(change);
        }
        continue;
      }
      const source = retainedFolder(current, path);
      if (!source) throw Error("当前目录缺少原生继承绑定");
      const { destination, details } = change;
      const parentId = details.parent
        ? retainedFolder(current, details.parent)?.sourceId
        : "0";
      if (!parentId) throw Error("目标目录不属于活动继承图");
      const settings = copyProjectData(current.settings);
      applyDirectoryChanges(settings, path, draft);
      const layer = nativeFolderLayer(settings, path);
      await w.commitDirectoryOperation(
        current,
        active,
        (url, snapshot) =>
          w.api(url + "/native-inheritance-edit", "POST", {
            configRevision: snapshot.configRevision ?? snapshot.revision,
            operation: {
              type: "edit-folder",
              sourceId: source.sourceId,
              parentId,
              name: destination.split("/").at(-1),
              ...(destination !== path || draft.details?.name !== undefined
                ? { displayName: details.name }
                : {}),
              ...(draft.details?.description === undefined
                ? {}
                : { description: details.description }),
              layer,
            },
          }),
        (saved) => {
          const node = retainedFolder(saved, destination);
          const stored = directoryDetails(saved, destination);
          return (
            node?.sourceId === source.sourceId &&
            node.parentId === parentId &&
            stored.name === details.name &&
            stored.description === details.description &&
            sameProjectData(node.layer, layer)
          );
        },
      );
      if (w.project()?.id === owner.id) {
        w.clearDirectoryScope(path, draft);
        applied(change);
      }
    }
    w.say("已保存到本地");
    return pathNow;
  } finally {
    w.savingDirectoryScopes.set(false);
  }
}
