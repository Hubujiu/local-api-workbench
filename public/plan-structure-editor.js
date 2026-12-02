import { uiHTML } from "./workbench-language.js";
import { changePlanStructure } from "./plan-structure-model.js";
export { changePlanStructure } from "./plan-structure-model.js";
const control = (node) => ["repeat", "if"].includes(node?.type);
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function planStructureEditor() {
  return uiHTML(
    '<div data-plan-structure><p class="notice">结构编辑只修改草稿，不执行请求。新组必须选择一个已有接口作为首个快照；快照不复制接口脚本。仅支持同层移动，最后一个子步骤不能单独删除。预检不替代最终保存。</p><p data-structure-error role="alert" hidden></p><fieldset data-structure-fields></fieldset><details><summary>完整草稿 JSON（可复制）</summary><textarea data-structure-json readonly rows="12"></textarea></details></div>',
  );
}
export function bindPlanStructureEditor(
  container,
  plan,
  { requests, preview, assertCurrent },
) {
  let draft = structuredClone(plan),
    pending = false;
  const fields = container.querySelector("[data-structure-fields]"),
    error = container.querySelector("[data-structure-error]"),
    json = container.querySelector("[data-structure-json]");
  const pathKey = (path) => path.join(".");
  const sourceOptions = requests
    .filter((r) => !r.deletedAt)
    .map(
      (r) =>
        `<option value="${esc(r.id)}">${esc(r.method || "HTTP")} ${esc(r.name || r.url)}</option>`,
    )
    .join("");
  function render() {
    const list = (nodes, path = []) =>
      '<div class="structure-level">' +
      nodes
        .map((node, index) => {
          const here = [...path, index];
          return uiHTML`<fieldset><legend>${esc(here.map((i) => i + 1).join("."))} · ${esc(node.name || node.request?.name || node.type || "HTTP")}</legend><div class="row"><button type="button" data-structure-action="up" data-parent="${pathKey(path)}" data-index="${index}" ${index === 0 ? "disabled" : ""}>上移</button><button type="button" data-structure-action="down" data-parent="${pathKey(path)}" data-index="${index}" ${index === nodes.length - 1 ? "disabled" : ""}>下移</button><button type="button" data-structure-action="remove" data-parent="${pathKey(path)}" data-index="${index}" ${path.length && nodes.length === 1 ? "disabled" : ""}>移除${control(node) ? "整组" : "步骤"}</button></div>${control(node) ? list(node.steps, here) : `<p>${esc(node.request?.url || "保留原协议定义与引用")}</p>`}</fieldset>`;
        })
        .join("") +
      uiHTML`<div class="row"><label>新步骤<select data-new-kind="${pathKey(path)}"><option value="http">HTTP快照</option><option value="repeat">循环组（1次）</option><option value="if">条件组（true等于true）</option></select></label><label>首个接口快照<select data-new-request="${pathKey(path)}">${sourceOptions}</select></label><button type="button" data-structure-action="add" data-parent="${pathKey(path)}" ${sourceOptions ? "" : "disabled"}>添加到此层</button></div></div>`;
    fields.innerHTML = list(draft.steps);
    json.value = JSON.stringify(draft, null, 2);
  }
  fields.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-structure-action]");
    if (!button || !fields.contains(button) || pending || button.disabled)
      return;
    pending = true;
    fields.disabled = true;
    error.hidden = true;
    try {
      assertCurrent();
      const key = button.dataset.parent,
        parentPath = key === "" ? [] : key.split(".").map(Number);
      const change = {
        action: button.dataset.structureAction,
        parentPath,
        index: Number(button.dataset.index),
      };
      if (change.action === "add") {
        change.kind = fields.querySelector(`[data-new-kind="${key}"]`).value;
        change.request = requests.find(
          (r) =>
            r.id === fields.querySelector(`[data-new-request="${key}"]`).value,
        );
      }
      const candidate = changePlanStructure(draft, change);
      await preview(candidate);
      assertCurrent();
      if (!container.isConnected) throw Error("编辑器已关闭，未应用预检结果");
      draft = candidate;
      render();
    } catch (e) {
      if (container.isConnected) {
        error.textContent = e.message;
        error.hidden = false;
      }
    } finally {
      pending = false;
      fields.disabled = false;
    }
  });
  render();
  return () => {
    assertCurrent();
    if (pending) throw Error("结构预检尚未结束，请稍候");
    return structuredClone(draft);
  };
}
