import { uiHTML, uiText } from "./workbench-language.js";
export const newHTTPTimeoutKey = "new-http-request-timeout-ms";
export const defaultNewHTTPTimeout = 10000;
export const readMockRecognition = (storage) =>
  storage.getItem("send-recognize-mock") !== "off";
const redirectKey = "new-http-redirect";

export function readNewHTTPRedirect(storage) {
  const maxHops = Number(storage.getItem(redirectKey));
  return Number.isInteger(maxHops) && maxHops >= 1 && maxHops <= 5
    ? { mode: "same-origin", maxHops }
    : undefined;
}

export function validateNewHTTPTimeout(input) {
  const value = String(input ?? "").trim();
  if (!/^\d{1,5}$/.test(value)) return null;
  const number = Number(value);
  return number >= 100 && number <= 60000 ? number : null;
}

export const readNewHTTPTimeout = (storage) =>
  validateNewHTTPTimeout(storage.getItem(newHTTPTimeoutKey)) ??
  defaultNewHTTPTimeout;

export function saveNewHTTPTimeout(storage, input) {
  const timeout = validateNewHTTPTimeout(input);
  if (timeout === null) return false;
  if (timeout === defaultNewHTTPTimeout) storage.removeItem(newHTTPTimeoutKey);
  else storage.setItem(newHTTPTimeoutKey, String(timeout));
  return true;
}

export function sendSettingsMarkup() {
  return uiHTML`<div class="appearance-content send-settings" id="send-settings-panel" role="tabpanel" aria-labelledby="send-settings-tab" hidden>
    <h3>发送设置</h3>
    <div class="send-settings-row">
      <div><label for="new-http-request-timeout">新建 HTTP 接口的默认超时</label><p id="send-timeout-help">只用于手动新建的空白接口，不修改现有或导入的接口。</p></div>
      <div class="send-timeout-control"><input type="number" id="new-http-request-timeout" min="100" max="60000" step="1" inputmode="numeric" aria-describedby="send-timeout-help send-timeout-error"><span>ms</span></div>
      <p id="send-timeout-error" role="status"></p>
    </div>
    <div class="workbench-setting-row"><label for="new-http-redirect">请求自动重定向（同源）</label><input type="checkbox" role="switch" class="setting-toggle" id="new-http-redirect"></div>
    <div class="workbench-setting-row"><label for="new-http-max-hops">最大自动重定向次数</label><input type="number" id="new-http-max-hops" min="1" max="5" step="1" inputmode="numeric"></div>
    <div class="workbench-setting-row"><label for="mock-variable-recognition">自动识别请求参数的 Mock 变量</label><input class="setting-toggle" type="checkbox" id="mock-variable-recognition" role="switch" checked></div>
    <div class="workbench-setting-row"><div><label for="send-jsonify">发送数据 JSON 化</label><p id="send-jsonify-help">转换规则待验证。JSON 模式校验语法，Raw 模式发送原文。</p></div><input class="setting-toggle" type="checkbox" id="send-jsonify" role="switch" aria-describedby="send-jsonify-help"></div>
  </div>`;
}

export function bindSendSettings(dialog, storage, options) {
  const input = dialog.querySelector("#new-http-request-timeout");
  const error = dialog.querySelector("#send-timeout-error");
  const reset = dialog.querySelector("#send-timeout-reset");
  const redirect = dialog.querySelector("#new-http-redirect");
  const hops = dialog.querySelector("#new-http-max-hops");
  const mock = dialog.querySelector("#mock-variable-recognition");
  const jsonify = dialog.querySelector("#send-jsonify");
  const clear = () => {
    input.removeAttribute("aria-invalid");
    error.textContent = "";
  };
  const sync = () => {
    input.value = String(readNewHTTPTimeout(storage));
    const current = readNewHTTPRedirect(storage);
    mock.checked = readMockRecognition(storage);
    jsonify.checked = storage.getItem("send-jsonify") === "on";
    reset.disabled =
      readNewHTTPTimeout(storage) === defaultNewHTTPTimeout &&
      !current &&
      mock.checked &&
      !jsonify.checked;
    redirect.checked = Boolean(current);
    hops.value = String(current?.maxHops ?? 5);
    hops.disabled = !redirect.checked;
    clear();
  };
  const commit = () => {
    if (!dialog.open) return;
    if (!saveNewHTTPTimeout(storage, input.value)) {
      input.setAttribute("aria-invalid", "true");
      error.textContent = uiText("请输入 100–60000 之间的整数（毫秒）。");
      reset.disabled = false;
      return;
    }
    sync();
  };
  input.addEventListener("input", clear, options);
  input.addEventListener("change", commit, options);
  input.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Enter" || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      commit();
    },
    options,
  );
  const commitRedirect = () => {
    const value = Number(hops.value);
    if (redirect.checked)
      storage.setItem(
        redirectKey,
        String(Number.isInteger(value) && value >= 1 && value <= 5 ? value : 5),
      );
    else storage.removeItem(redirectKey);
    sync();
  };
  redirect.addEventListener("change", commitRedirect, options);
  hops.addEventListener("change", commitRedirect, options);
  mock.addEventListener(
    "change",
    () => {
      if (mock.checked) storage.removeItem("send-recognize-mock");
      else storage.setItem("send-recognize-mock", "off");
      sync();
    },
    options,
  );
  jsonify.addEventListener(
    "change",
    () => {
      if (jsonify.checked) storage.setItem("send-jsonify", "on");
      else storage.removeItem("send-jsonify");
      sync();
    },
    options,
  );
  reset.addEventListener(
    "click",
    () => {
      if (!dialog.open || reset.disabled) return;
      saveNewHTTPTimeout(storage, defaultNewHTTPTimeout);
      storage.removeItem("send-recognize-mock");
      storage.removeItem("send-jsonify");
      storage.removeItem(redirectKey);
      sync();
      input.focus();
    },
    options,
  );
  sync();
}
