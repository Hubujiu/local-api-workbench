import { uiHTML } from "./workbench-language.js";
export {
  waitDraftError,
  isHTTPPreWait,
  supportsHTTPPreWait,
  validateHTTPPreWaits,
  addHTTPPreWait,
  createHTTPPreWaitDrafts,
} from "./http-pre-wait-model.js";

export function httpPreWaitHTML(operation, index, length, draft, esc) {
  return uiHTML`<div class="http-pre-wait-card" data-operation-index="${index}" data-pre-wait-row>
    <div class="http-pre-wait-bar">
      <input type="checkbox" role="switch" class="http-pre-wait-toggle" data-pre-wait-toggle="${index}" aria-label="启用等待" ${operation.enabled ? "checked" : ""}>
      <span class="http-pre-wait-title">等待</span>
      <label class="http-pre-wait-duration"><input data-pre-wait-ms="${index}" type="text" inputmode="numeric" aria-label="等待时长（毫秒）" aria-describedby="http-pre-wait-error-${index}" aria-invalid="${Boolean(draft)}" maxlength="6" value="${esc(draft?.raw ?? operation.milliseconds)}"><span aria-hidden="true">ms</span></label>
      <div class="http-pre-wait-tools"><button type="button" class="ghost" data-move-operation="${index}:-1" ${index === 0 ? "disabled" : ""}>上移</button><button type="button" class="ghost" data-move-operation="${index}:1" ${index === length - 1 ? "disabled" : ""}>下移</button><button type="button" class="ghost" data-remove-operation="${index}" aria-label="删除等待">×</button></div>
    </div>
    <p id="http-pre-wait-error-${index}" class="http-pre-wait-error" aria-live="polite" ${draft ? "" : "hidden"}>${esc(draft?.message || "")}</p>
  </div>`;
}
