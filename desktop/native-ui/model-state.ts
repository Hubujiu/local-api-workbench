import { signal } from "nsh";
import { AlertDialog } from "nsh/base";
import { assertModelSchema, saveModel } from "../../public/model-edit.js";
import { copyProjectData } from "../../public/project-data-copy.js";
import type { Workspace, RecordData } from "./workspace";

type Draft = {
  owner: string;
  base: RecordData | null;
  name: string;
  folderId: string;
  schema: any;
  pending: { id: string; name: string }[];
  changed: boolean;
};
export function createModelState() {
  const draft = signal<Draft | null>(null);
  function change(patch: Partial<Draft>) {
    const current = draft();
    if (current) draft.set({ ...current, ...patch, changed: true });
  }
  function apply(w: Workspace) {
    const current = draft(),
      project = w.project();
    if (!current || !project || current.owner !== project.id)
      throw Error("模型草稿所属项目已变化");
    if (current.pending.length) throw Error("请先确认或取消正在添加的字段");
    const list: RecordData[] = project.dictionary || [];
    const i = current.base
      ? list.findIndex((v) =>
          v.id ? v.id === current.base!.id : v.name === current.base!.name,
        )
      : -1;
    if (
      current.base &&
      (i < 0 || JSON.stringify(list[i]) !== JSON.stringify(current.base))
    )
      throw Error("数据模型已有修改，请重新打开编辑器");
    assertModelSchema(current.schema);
    const next = { ...project };
    saveModel(next, i < 0 ? undefined : i, current, crypto.randomUUID());
    w.updateProject({
      dictionary: next.dictionary,
      ...(next.openapiComponents !== project.openapiComponents
        ? { openapiComponents: next.openapiComponents }
        : {}),
    });
    draft.set(null);
    w.say("模型已更新");
  }
  async function discard() {
    const current = draft();
    if (!current) return true;
    if (current.changed) {
      const result = await AlertDialog.show({
        title: "关闭模型草稿",
        description: "放弃尚未应用的模型修改？",
        actions: [
          { id: "back", label: "继续编辑", role: "cancel" },
          { id: "discard", label: "放弃修改", role: "destructive" },
        ],
      });
      if (result.action !== "discard" || draft() !== current) return false;
    }
    draft.set(null);
    return true;
  }
  async function begin(w: Workspace, model: RecordData | null = null) {
    const owner = w.project()?.id;
    if (!owner) return false;
    const previous = draft();
    if (
      previous &&
      previous.owner === owner &&
      (model?.id ? previous.base?.id === model.id : previous.base === model)
    )
      return true;
    if (previous && !(await discard())) return false;
    if (owner !== w.project()?.id) return false;
    draft.set({
      owner,
      base: model,
      name: model?.name || "",
      folderId: model?.folderId || "",
      schema: copyProjectData(
        model?.schema ?? { type: "object", properties: {} },
      ),
      pending: [],
      changed: false,
    });
    return true;
  }
  return { draft, change, apply, discard, begin };
}
export type NativeModelState = ReturnType<typeof createModelState>;
