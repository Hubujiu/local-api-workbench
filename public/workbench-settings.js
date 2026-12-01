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
  `<section class="appearance-content workbench-preferences" id="${id}-settings-panel" role="tabpanel" aria-labelledby="${id}-settings-tab" hidden><h3>${name}</h3>${body}</section>`;
const row = (label, control, id = "") =>
  `<div class="workbench-setting-row">${id ? `<label for="${id}">${label}</label>` : `<span>${label}</span>`}${control}</div>`;
const input = (id, label, type = "text", placeholder = "") =>
  `<input id="${id}" type="${type}" aria-label="${label}" placeholder="${placeholder}" autocomplete="off">`;

export function workbenchSettingsMarkup() {
  return [
    panel(
      "proxy",
      "代理",
      `<fieldset class="workbench-network-options"><legend>代理模式</legend><p class="muted">全局代理待接入。各接口可使用自己的代理配置。</p><div>
      <label><input type="radio" name="global-proxy-mode" value="system">使用系统代理</label>
      <label><input type="radio" name="global-proxy-mode" value="off" checked>不使用代理</label>
      <label><input type="radio" name="global-proxy-mode" value="custom">自定义</label>
    </div></fieldset><div data-custom-proxy hidden>
    ${row("代理类型", '<select id="global-proxy-type"><option>HTTP</option><option>HTTPS</option><option>SOCKS5</option></select>', "global-proxy-type")}
    ${row("代理服务器", input("global-proxy-host", "代理服务器", "text", "主机名或 IP"), "global-proxy-host")}
    ${row("端口", input("global-proxy-port", "端口", "number", "8080"), "global-proxy-port")}
    ${row("用户名", input("global-proxy-user", "用户名"), "global-proxy-user")}
    ${row("密码", '<input type="password" id="global-proxy-password" autocomplete="off" disabled>', "global-proxy-password")}
    </div>`,
    ),
    panel(
      "certificate",
      "证书",
      `<div data-certificate-list>
      ${row("CA 证书", '<input id="global-ca-toggle" type="checkbox" role="switch" class="setting-toggle" disabled>', "global-ca-toggle")}
      <div class="workbench-certificate-control"><div><strong>客户端证书</strong><p class="muted">为各域名管理 SSL 证书。全局证书待接入。</p></div><button type="button" data-certificate-edit>添加证书</button></div>
    </div><div data-certificate-form hidden>
      <button type="button" class="ghost" data-certificate-back>‹ 返回客户端证书</button>
      ${row("域名/Host", '<div class="workbench-certificate-host"><span>https://</span><input aria-label="证书域名" placeholder="example.local"><input aria-label="证书端口" type="number" min="1" max="65535" placeholder="443"></div>')}
      ${row("TLS/SSL 证书（.crt/.pem）", '<button type="button" disabled>上传文件</button>')}
      ${row("证书配对私钥（.key/.pem）", '<button type="button" disabled>上传文件</button>')}
      ${row("证书链（.pfx/.p12）", '<button type="button" disabled>上传文件</button>')}
      ${row("私钥密码", '<input id="global-key-passphrase" type="password" autocomplete="off" disabled>', "global-key-passphrase")}
      <div class="workbench-certificate-actions"><button type="button" data-certificate-back>返回</button><button type="button" class="primary" disabled>添加</button></div>
    </div>`,
    ),
    panel(
      "extension",
      "扩展设置",
      Object.entries(preferences)
        .map(([key, { label, options }]) => {
          const id = "workbench-pref-" + key;
          const control = options
            ? `<select id="${id}" data-workbench-pref="${key}">${options.map(([value, option]) => `<option value="${value}">${option}</option>`).join("")}</select>`
            : `<input id="${id}" data-workbench-pref="${key}" type="checkbox" role="switch" class="setting-toggle">`;
          return row(label, control, id);
        })
        .join("") +
        row(
          "桌面端关闭按钮",
          '<select id="workbench-close-behavior"><option>退出应用</option><option disabled>最小化到托盘（待接入）</option></select>',
          "workbench-close-behavior",
        ),
    ),
  ].join("");
}

export function bindWorkbenchSettings(dialog, storage, options) {
  const controls = [...dialog.querySelectorAll("[data-workbench-pref]")];
  const button = dialog.querySelector("#extension-settings-reset");
  const sync = () => {
    const current = readWorkbenchSettings(storage);
    button.disabled = Object.entries(preferences).every(
      ([key, { fallback }]) => current[key] === fallback,
    );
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
      sync();
      controls[0].focus();
    },
    options,
  );
  for (const radio of dialog.querySelectorAll('[name="global-proxy-mode"]'))
    radio.addEventListener(
      "change",
      () => {
        dialog.querySelector("[data-custom-proxy]").hidden =
          radio.value !== "custom";
      },
      options,
    );
  const list = dialog.querySelector("[data-certificate-list]");
  const form = dialog.querySelector("[data-certificate-form]");
  const add = list.querySelector("[data-certificate-edit]");
  add.addEventListener(
    "click",
    () => {
      list.hidden = true;
      form.hidden = false;
      form.querySelector("input").focus();
    },
    options,
  );
  for (const back of form.querySelectorAll("[data-certificate-back]"))
    back.addEventListener(
      "click",
      () => {
        form.hidden = true;
        list.hidden = false;
        add.focus();
      },
      options,
    );
  sync();
}
