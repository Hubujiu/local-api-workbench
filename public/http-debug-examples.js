import { uiHTML } from "./workbench-language.js";
import {
  debugExampleChoices,
  editableDebugExample,
  editableDebugExamplePreset,
  editableMedia,
  ordinaryExampleDraft,
} from "./http-debug-example-model.js";
export {
  captureAfterSendExample,
  createDebugExampleDrafts,
  debugExampleChoices,
  editableDebugExample,
  editableDebugExamplePreset,
  ordinaryExampleDraft,
  prepareDebugExampleMetadata,
  validateDebugExampleBody,
} from "./http-debug-example-model.js";

export function debugExamplesHTML(request, selected, drafts, esc) {
  const { choices, current } = debugExampleChoices(request, selected);
  const canAuthor = ordinaryExampleDraft(request);
  const row = current?.row,
    editable = editableDebugExample(request, row),
    editablePreset = !row && editableDebugExamplePreset(request, current?.key);
  const invalid = drafts.read(row);
  const format = editable
    ? editableMedia(row) === "json"
      ? "JSON"
      : "纯文本"
    : "";
  const status = row?.status;
  return uiHTML`<section class="http-debug-examples" aria-label="响应示例编辑区">
    <div class="http-debug-example-tools"><div class="http-debug-example-choices" role="group" aria-label="示例列表">${choices.map(({ key, name, row: stored }) => `<button type="button" data-debug-example-choice="${key}" class="ghost" aria-pressed="${key === current?.key}"${stored ? "" : ' title="未保存的示例预设"'}>${esc(name)}</button>`).join("")}</div>
    ${canAuthor && current && (!row || editable) ? uiHTML('<button id="debug-example-edit" type="button" class="ghost" aria-haspopup="dialog" aria-expanded="false" aria-controls="debug-example-settings">编辑</button>') : ""}
    ${canAuthor ? uiHTML('<button id="debug-example-add" type="button" class="ghost" aria-haspopup="dialog" aria-expanded="false" aria-controls="debug-example-settings"><span aria-hidden="true">＋</span> 新建期望</button>') : ""}
    <small class="http-debug-example-format"${format ? "" : " hidden"}>${format ? `${format} · ${esc(status)}` : ""}</small></div>
    <textarea id="debug-example-body" aria-label="响应示例正文" spellcheck="false" aria-invalid="${Boolean(invalid)}" aria-describedby="debug-example-error"${editable || editablePreset ? "" : " readonly"} placeholder="${row ? "" : editablePreset ? "输入正文以创建示例草稿（纯文本）。" : canAuthor ? "响应示例已达到数量上限。" : "没有可显示的示例。"}">\n${esc(invalid?.body ?? (typeof row?.body === "string" ? row.body : ""))}</textarea>
    <p id="debug-example-error" role="status" ${invalid ? "" : "hidden"}>${esc(invalid?.message ?? "")}</p>
    ${row && !editable ? uiHTML('<p class="muted">此示例只读。请在原响应定义或 Mock 页编辑，以保留来源和媒体信息。</p>') : ""}
    ${canAuthor ? uiHTML('<form id="debug-example-settings" popover="auto" role="dialog" aria-label="响应示例设置"><label>名称<input id="debug-example-name" maxlength="8192" required></label><label>状态码<input id="debug-example-status" inputmode="numeric" maxlength="3" required></label><div><button id="debug-example-cancel" type="button" class="ghost">取消</button><button type="submit" class="primary">确定</button></div></form>') : ""}
  </section>`;
}
