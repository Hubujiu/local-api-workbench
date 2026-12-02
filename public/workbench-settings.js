import { uiHTML, uiText } from "./workbench-language.js";
import { networkSettingsMarkup, bindNetworkSettings } from "./workbench-network-settings.js";
const settingsKey = "local-api-workbench-defaults";

export const endpointMethods = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
];
const preferences = {
  requestMode: {
    label: "新建或打开接口的默认标签页",
    fallback: "debug",
    options: [
      ["design", "设计"],
      ["debug", "调试"],
    ],
  },
  requestMethod: {
    label: "新建接口默认请求方法",
    fallback: "POST",
    options: endpointMethods.map((method) => [method, method]),
  },
  requestBody: {
    label: "新建接口默认请求正文",
    fallback: "none",
    options: [
      "none",
      "form-data",
      "urlencoded",
      "binary",
      "msgpack",
      "raw",
      "json",
    ].map((format) => [format, format === "json" ? "raw · JSON" : format]),
  },
  queryAddEqual: { label: "Query 值为空时添加等号", fallback: true },
  cookieEncoding: {
    label: "新建接口的 Cookie 值处理方式",
    fallback: "apipost",
    options: [
      ["apipost", "编码处理"],
      ["apipost-name", "仅编码名称"],
      ["raw", "不编码"],
    ],
  },
  folderClick: {
    label: "目录点击设置",
    fallback: "expand-open",
    options: [
      ["open", "打开标签"],
      ["expand", "折叠或展开目录"],
      ["expand-open", "展开并打开标签"],
    ],
  },
  openClone: { label: "克隆后自动跳转至新标签", fallback: false },
};

export function readWorkbenchSettings(storage) {
  let raw;
  try {
    raw = JSON.parse(storage.getItem(settingsKey));
  } catch {
    raw = {};
  }
  return Object.fromEntries(
    Object.entries(preferences).map(([key, { fallback, options }]) => {
      const value = raw?.[key];
      const valid = options
        ? options.some(([option]) => value === option)
        : typeof value === "boolean";
      return [key, valid ? value : fallback];
    }),
  );
}

const panel = (id, name, body) =>
  `<section class="appearance-content workbench-preferences" id="${id}-settings-panel" role="tabpanel" aria-labelledby="${id}-settings-tab" hidden><h3>${uiText(name)}</h3>${body}</section>`;
const row = (label, control, id = "") =>
  `<div class="workbench-setting-row">${id ? `<label for="${id}">${uiText(label)}</label>` : `<span>${uiText(label)}</span>`}${control}</div>`;
export function workbenchSettingsMarkup() {
  return [
    networkSettingsMarkup(panel, row),
    panel(
      "extension",
      "扩展设置",
      Object.entries(preferences)
        .map(([key, { label, options }]) => {
          const id = "workbench-pref-" + key;
          const control = options
            ? `<select id="${id}" data-workbench-pref="${key}">${options.map(([value, option]) => `<option value="${value}">${uiText(option)}</option>`).join("")}</select>`
            : `<input id="${id}" data-workbench-pref="${key}" type="checkbox" role="switch" class="setting-toggle">`;
          return row(label, control, id);
        })
        .join("") +
        row(
          "桌面端关闭按钮",
          uiHTML('<select id="workbench-close-behavior"><option value="tray">最小化到托盘</option><option value="quit">退出应用</option></select>'),
          "workbench-close-behavior",
        ),
    ),
  ].join("");
}

export function bindWorkbenchSettings(dialog, storage, options, networkApi) {
  const controls = [...dialog.querySelectorAll("[data-workbench-pref]")];
  const button = dialog.querySelector("#extension-settings-reset");
  const closeMode = dialog.querySelector("#workbench-close-behavior");
  const desktop = Boolean(globalThis.window?.desktop?.completeClose);
  if (!desktop) {
    closeMode.replaceChildren(new Option(uiText("仅桌面端可用"), ""));
    closeMode.disabled = true;
  }
  closeMode.addEventListener("change", () => {
    storage.setItem("desktop-close-mode", closeMode.value);
    sync();
  }, options);
  const sync = () => {
    if (desktop) closeMode.value = storage.getItem("desktop-close-mode") || "tray";
    const current = readWorkbenchSettings(storage);
    button.disabled = Object.entries(preferences).every(
      ([key, { fallback }]) => current[key] === fallback,
    );
    if (desktop && (closeMode.value !== "tray" || storage.getItem("desktop-close-remember") === "true")) button.disabled = false;
    for (const control of controls) {
      const value = current[control.dataset.workbenchPref];
      if (control.type === "checkbox") control.checked = value;
      else control.value = value;
    }
  };
  for (const control of controls)
    control.addEventListener(
      "change",
      () => {
        const current = readWorkbenchSettings(storage);
        current[control.dataset.workbenchPref] =
          control.type === "checkbox" ? control.checked : control.value;
        storage.setItem(settingsKey, JSON.stringify(current));
        sync();
      },
      options,
    );
  button.addEventListener(
    "click",
    () => {
      storage.removeItem(settingsKey);
      if (desktop) {
        storage.removeItem("desktop-close-mode");
        storage.removeItem("desktop-close-remember");
      }
      sync();
      controls[0].focus();
    },
    options,
  );
  bindNetworkSettings(dialog, options, networkApi);
  sync();
}
