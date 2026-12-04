import { Picker, cleanup } from "nsh";
import { AlertDialog } from "nsh/base";
import { prepareFormTypeChange } from "../../public/form-field-types.js";
import { applySelectedFormFile } from "../../public/form-file-selection.js";
import type { RecordData, Workspace } from "./workspace";

export function formFileControls(w: Workspace) {
  let mounted = true;
  cleanup(() => {
    mounted = false;
  });
  const latest = new WeakMap<RecordData, object>();

  function target(index: number) {
    const request = w.current(),
      field = request?.form?.[index];
    if (!request || !field) return;
    const project = w.project()?.id,
      mode = w.mode(),
      parameter = w.parameter();
    const ticket = {};
    latest.set(field, ticket);
    const current = () =>
      mounted &&
      latest.get(field) === ticket &&
      w.pane() === "apis" &&
      w.project()?.id === project &&
      w.mode() === mode &&
      w.parameter() === parameter &&
      w.current()?.id === request.id &&
      w.current()?.bodyType === request.bodyType &&
      w.current()?.form?.[index] === field;
    return { field, bodyType: request.bodyType, current };
  }
  async function change(index: number, type: string) {
    const t = target(index);
    if (!t) return;
    const update = prepareFormTypeChange(t.field, type, t.bodyType);
    if (!update) return;
    if (update.confirm) {
      const choice = await AlertDialog.show({
        title: "更改字段类型",
        description: "切换类型将清除原字段值和文件。",
        actions: [
          { id: "cancel", label: "取消", role: "cancel" },
          { id: "change", label: "更改", role: "destructive" },
        ],
      });
      if (choice.action !== "change") return;
    }
    if (t.current()) w.replacePair("form", index, update.row);
  }
  async function pick(index: number) {
    const t = target(index);
    if (!t || t.bodyType !== "form-data" || t.field.type !== "file") return;
    const [picked] = await Picker.pickFiles({
      multiple: false,
      maxSize: 6 * 1024 * 1024,
    });
    if (!picked || !t.current()) return;
    if (picked.status === "tooLarge") throw Error("文件不能超过 6 MiB");
    if (!picked.file) throw Error("未能读取文件");
    const next = { ...t.field };
    await applySelectedFormFile(picked.file, next, t.current, () =>
      w.replacePair("form", index, next),
    );
  }
  return { change, pick };
}
