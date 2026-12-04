import { uiHTML } from "./workbench-language.js";
import { parsePlanStepJSON, planStepSummary } from "./plan-step-types.js";
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
import {
  conditionOps,
  isControlStep,
  sources,
  controlNodes as nodes,
  controlKey as key,
  visualControlValues,
  applyVisualControls,
} from "./plan-control-model.js";
export {
  conditionOps,
  isControlStep,
  visualCondition,
  visualControlValues,
  applyVisualControls,
} from "./plan-control-model.js";

const optionList = (choices, value) =>
  Object.entries(choices)
    .map(
      ([k, label]) =>
        `<option value="${esc(k)}" ${k === value ? "selected" : ""}>${esc(label)}</option>`,
    )
    .join("");
function renderVisual(step) {
  const values = visualControlValues(step);
  const input = (path, field, label, type = "text") =>
    type === "text"
      ? `<label>${esc(label)}<textarea rows="2" data-control-key="${key(path, field)}">\n${esc(values[key(path, field)])}</textarea></label>`
      : `<label>${esc(label)}<input data-control-key="${key(path, field)}" type="${type}" ${type === "checkbox" ? (values[key(path, field)] ? "checked" : "") : `value="${esc(values[key(path, field)])}"`}></label>`;
  const select = (path, field, label, choices) =>
    `<label>${esc(label)}<select data-control-key="${key(path, field)}">${optionList(choices, values[key(path, field)])}</select></label>`;
  return nodes(step)
    .map(({ node, path }) => {
      const summary = planStepSummary(node);
      let html =
        `<fieldset data-control-node="${path.join(".") || "root"}"><legend>${esc(path.length ? path.map((x) => x + 1).join(".") : "当前步骤")} · ${esc(summary.kind)}</legend>` +
        input(path, "name", "名称") +
        input(path, "enabled", "启用此步骤", "checkbox");
      if (node.type === "repeat") {
        html += Object.hasOwn(values, key(path, "count"))
          ? input(path, "count", "最多循环次数（1–100）", "number")
          : uiHTML(
              '<p class="notice">数据行数量、来源和上限保留原定义，请在 JSON 模式中编辑；不会转为固定次数循环。</p>',
            );
        html += input(
          path,
          "intervalMs",
          "轮次间隔（毫秒，0–10000）",
          "number",
        );
      }
      if (isControlStep(node)) {
        const field = node.type === "if" ? "condition" : "untilCondition";
        if (Object.hasOwn(values, key(path, "op"))) {
          if (node.type === "repeat")
            html += input(
              path,
              "untilEnabled",
              "每轮后满足条件则提前结束",
              "checkbox",
            );
          html += `<fieldset data-control-condition="${path.join(".") || "root"}" ${node.type === "repeat" && !values[key(path, "untilEnabled")] ? "disabled" : ""}><legend>${node.type === "if" ? "执行条件" : "提前结束条件"}</legend>`;
          for (const side of ["left", "right"])
            html +=
              select(
                path,
                `${side}.kind`,
                `${side === "left" ? "左" : "右"}侧来源/类型`,
                sources,
              ) +
              input(
                path,
                `${side}.value`,
                "文本、数字或变量名（布尔/null无需填写）",
              );
          html += select(path, "op", "比较方式", conditionOps) + "</fieldset>";
        } else
          html += uiHTML(
            '<p class="notice">此条件包含当前表单不支持的字段，已完整保留。请切换 JSON 模式编辑。</p>',
          );
      } else
        html += `<p class="subtle">${esc(summary.detail)}。协议、请求及其他字段不在此表单修改，完整定义保留在 JSON 模式中。</p>`;
      return html + "</fieldset>";
    })
    .join("");
}
export function controlEditor(step) {
  return uiHTML`<div class="step-editor"><p class="notice">可视化修改已有循环/条件及嵌套步骤名称和启用状态。尚不支持可视化新建、移动或删除子步骤；数据行和协议详情请用 JSON。未修改字段和步骤 ID 保留，保存由服务端校验，不会执行请求。</p><label>编辑模式<select data-control-mode><option value="visual">可视化</option><option value="json">完整 JSON</option></select></label><p data-control-error role="alert" hidden></p><div data-control-fields>${renderVisual(step)}</div><label data-control-json hidden>完整步骤 JSON<textarea data-step-json spellcheck="false" rows="18">${esc(JSON.stringify(step, null, 2))}</textarea></label></div>`;
}
export function bindControlEditor(container, step) {
  let draft = structuredClone(step),
    mode = "visual";
  const modeSelect = container.querySelector("[data-control-mode]"),
    fields = container.querySelector("[data-control-fields]"),
    json = container.querySelector("[data-step-json]"),
    jsonHolder = container.querySelector("[data-control-json]"),
    error = container.querySelector("[data-control-error]");
  const readValues = () => {
    const values = {};
    for (const field of fields.querySelectorAll("[data-control-key]"))
      values[field.dataset.controlKey] =
        field.type === "checkbox" ? field.checked : field.value;
    return values;
  };
  // HTML controls normalize line endings. Capture what the browser actually
  // displays, not a re-serialization of canonical data; untouched fields must
  // keep the exact original bytes even across JSON/visual mode changes.
  let baseline = readValues();
  const collect = () => {
    if (mode === "json") return parsePlanStepJSON(step, json.value);
    const edits = {};
    for (const [key, value] of Object.entries(readValues()))
      if (Object.hasOwn(baseline, key) && value !== baseline[key])
        edits[key] = value;
    return applyVisualControls(draft, edits);
  };
  modeSelect.addEventListener("change", () => {
    const next = modeSelect.value;
    try {
      const value = collect();
      draft = value;
      mode = next;
      if (next === "json") json.value = JSON.stringify(draft, null, 2);
      else {
        fields.innerHTML = renderVisual(draft);
        baseline = readValues();
      }
      fields.hidden = next === "json";
      jsonHolder.hidden = next !== "json";
      error.hidden = true;
    } catch (e) {
      modeSelect.value = mode;
      error.textContent = e.message;
      error.hidden = false;
    }
  });
  fields.addEventListener("change", (event) => {
    const key = event.target.dataset.controlKey;
    if (!key?.endsWith(":untilEnabled")) return;
    const path = key.split(":")[0];
    fields.querySelector(`[data-control-condition="${path}"]`).disabled =
      !event.target.checked;
  });
  return collect;
}
