import { uiHTML } from "./workbench-language.js";
export const afterSendExampleKey = "after-send-example";
export function readAfterSendExample(storage) {
  const value = storage.getItem(afterSendExampleKey);
  return ["success", "failure"].includes(value) ? value : "off";
}
export const afterSendResponseKey = "after-send-open-response";
const presentationKeys = {
  pretty: "after-send-pretty-response",
  assertions: "after-send-show-assertions",
};

export const readAfterSendResponse = (storage) =>
  storage.getItem(afterSendResponseKey) === "on";

export function saveAfterSendResponse(storage, enabled) {
  if (enabled) storage.setItem(afterSendResponseKey, "on");
  else storage.removeItem(afterSendResponseKey);
}

export const readAfterSendPresentation = (storage, key) =>
  storage.getItem(presentationKeys[key]) === "on";

export function saveAfterSendPresentation(storage, key, enabled) {
  if (enabled) storage.setItem(presentationKeys[key], "on");
  else storage.removeItem(presentationKeys[key]);
}

export function afterSendSettingsMarkup() {
  return uiHTML`<div class="appearance-content after-send-settings" id="after-send-settings-panel" role="tabpanel" aria-labelledby="after-send-settings-tab" hidden>
    <h3>发送后设置</h3>
    <div class="workbench-setting-row after-send-example-policy"><label for="after-send-example-policy">将响应保存为示例</label><select id="after-send-example-policy"><option value="off">不保存（默认）</option><option value="success">自动保存到成功示例</option><option value="failure">自动保存到失败示例</option></select></div>
    <div class="after-send-setting-row">
      <div><label for="after-send-open-response">发送后切换到实时响应</label>
      <p id="after-send-setting-help">仅用于手动 HTTP 调试。等待期间手动切换标签或离开当前请求时，不自动切换。</p></div>
      <input type="checkbox" role="switch" id="after-send-open-response" aria-describedby="after-send-setting-help">
    </div>
    <div class="workbench-setting-row"><label for="after-send-pretty">发送后自动切换至美化面板</label><input type="checkbox" id="after-send-pretty" role="switch" class="setting-toggle"></div>
    <div class="workbench-setting-row"><label for="after-send-assertions">默认展示断言与校验结果</label><input type="checkbox" id="after-send-assertions" role="switch" class="setting-toggle"></div>
  </div>`;
}

export function createManualResponseView() {
  let owner,
    requestId,
    view = 0,
    choice = 0;
  return {
    observe(nextOwner, nextRequestId) {
      if (owner !== nextOwner || requestId !== nextRequestId) view++;
      owner = nextOwner;
      requestId = nextRequestId;
    },
    selected() {
      choice++;
    },
    capture(enabled, expectedOwner, expectedRequestId) {
      if (
        !enabled ||
        !owner ||
        owner !== expectedOwner ||
        requestId !== expectedRequestId
      )
        return null;
      return { view, choice };
    },
    shouldReveal(ticket, enabled, result) {
      return Boolean(
        ticket &&
          enabled &&
          ticket.view === view &&
          ticket.choice === choice &&
          Number.isInteger(result?.status) &&
          result.status >= 100 &&
          result.status <= 599,
      );
    },
  };
}
