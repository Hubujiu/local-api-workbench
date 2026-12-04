import { uiHTML, uiText } from "./workbench-language.js";
const input = (id, label, type = "text", placeholder = "") =>
  `<input id="${id}" type="${type}" aria-label="${uiText(label)}" placeholder="${uiText(placeholder)}" autocomplete="off">`;
const passwordControl = (id) =>
  uiHTML`<div class="workbench-secret-input"><input type="password" id="${id}" autocomplete="new-password"><button type="button" class="ghost" data-workbench-reveal="${id}" aria-pressed="false" aria-label="显示或隐藏密码">显示</button></div>`;
export function networkSettingsMarkup(panel, row) {
  const certificateFile = (id, label, types) =>
    row(
      label,
      uiHTML`<span class="workbench-file-picker"><span class="workbench-file-caption" aria-hidden="true">上传文件</span><input id="${id}" class="workbench-file-input" type="file" accept="${types}"></span>`,
      id,
    );

  return [
    panel(
      "proxy",
      "代理",
      uiHTML`<fieldset class="workbench-network-options"><legend>代理模式</legend><p class="muted">各项目手动发送 HTTP 接口时生效。接口自身的代理优先。</p><div>
      <label><input type="radio" name="global-proxy-mode" value="system">使用系统代理</label>
      <label><input type="radio" name="global-proxy-mode" value="environment">使用环境变量代理</label>
      <label><input type="radio" name="global-proxy-mode" value="off" checked>不使用代理</label>
      <label><input type="radio" name="global-proxy-mode" value="custom">自定义</label>
    </div></fieldset><div data-custom-proxy hidden>
    <fieldset class="workbench-network-options workbench-proxy-types"><legend>接口类型</legend><div>
      <label><input type="checkbox" name="global-proxy-target" value="https">HTTPS</label>
      <label><input type="checkbox" name="global-proxy-target" value="http" checked>HTTP</label>
    </div></fieldset>
    ${row("代理服务器", uiHTML`<div class="workbench-certificate-host">${input("global-proxy-host", "代理服务器", "text", "主机名或 IP")}<input id="global-proxy-port" aria-label="端口" type="number" min="1" max="65535" placeholder="8080"></div>`, "global-proxy-host")}
    ${row("身份验证", '<input id="global-proxy-auth" type="checkbox" role="switch" class="setting-toggle" aria-controls="global-proxy-credentials">', "global-proxy-auth")}
    <div id="global-proxy-credentials" hidden>
      ${row("用户名", input("global-proxy-user", "用户名"), "global-proxy-user")}
      ${row("密码", passwordControl("global-proxy-password"), "global-proxy-password")}
    </div>
    </div><p data-network-proxy-status role="status" class="muted"></p>`,
    ),
    panel(
      "certificate",
      "证书",
      uiHTML`<div data-certificate-list>
      ${row("CA 证书", '<input id="global-ca-toggle" type="checkbox" role="switch" class="setting-toggle" aria-controls="global-ca-upload">', "global-ca-toggle")}
      <div id="global-ca-upload" hidden>${certificateFile("global-ca-file", "CA 文件（PEM）", ".pem")}</div>
      <div class="workbench-certificate-control"><div><strong>客户端证书</strong><p class="muted">用于手动发送 HTTPS 接口，每个域名可配置一张证书。工作台始终验证服务器证书。</p></div><button type="button" data-certificate-edit>添加证书</button></div>
    <div data-network-client-rows></div></div><div data-certificate-form hidden>
      <button type="button" class="ghost" data-certificate-back>‹ 返回客户端证书</button>
      ${row("域名/Host", uiHTML('<div class="workbench-certificate-host"><span>https://</span><input id="global-client-host" aria-label="证书域名" placeholder="example.local"><input id="global-client-port" aria-label="证书端口" type="number" min="1" max="65535" placeholder="443"></div>'))}
      ${certificateFile("global-client-certificate", "TLS/SSL 证书（.crt/.pem）", ".crt,.pem")}
      ${certificateFile("global-client-key", "证书配对私钥（.key/.pem）", ".key,.pem")}
      ${certificateFile("global-client-chain", "证书链（.pfx/.p12）", ".pfx,.p12")}
      ${row("私钥密码", passwordControl("global-key-passphrase"), "global-key-passphrase")}
      <div class="workbench-certificate-actions"><button type="button" data-certificate-back>返回</button><button type="button" class="primary" data-save-client disabled>添加</button></div>
    </div><p role="status" class="muted" data-network-certificate-status></p>`,
    ),
  ].join("");
}

const apiPath = "/workbench/network";
// Reopening settings must observe any change dispatched just before closing.
const pendingWrites = new WeakMap();
function fileContent(file, binary = false) {
  if (file.size > (binary ? 147456 : 65536)) throw Error("所选文件过大");
  if (!binary) return file.text();
  return file.arrayBuffer().then((buffer) => {
    let data = "";
    for (const byte of new Uint8Array(buffer))
      data += String.fromCharCode(byte);
    return btoa(data);
  });
}
export function bindNetworkSettings(dialog, options, api) {
  const $ = (selector) => dialog.querySelector(selector);
  const all = (selector) => [...dialog.querySelectorAll(selector)];
  const field = (name) => $("#global-" + name);
  const proxy = $("#proxy-settings-panel");
  const certificate = $("#certificate-settings-panel");
  const list = $("[data-certificate-list]");
  const form = $("[data-certificate-form]");
  const add = $("[data-certificate-edit]");
  const save = $("[data-save-client]");
  const proxyStatus = $("[data-network-proxy-status]");
  const certificateStatus = $("[data-network-certificate-status]");
  const ca = field("ca-toggle");
  const reset = $("#network-settings-reset");
  let state,
    editing,
    submitting = false;
  function note(node, message) {
    if (!options.signal.aborted) node.textContent = uiText(message);
  }
  function update(input, node, success) {
    const task = (pendingWrites.get(api) || Promise.resolve())
      .then(async () => {
        const result = await api(apiPath, "POST", {
          ...input,
          revision: state.revision,
        });
        state = result;
        if (!options.signal.aborted) {
          success?.();
          syncReset();
        }
        note(node, "已保存");
      })
      .catch((error) => {
        note(node, error.message);
      });
    pendingWrites.set(api, task);
    return task;
  }
  const val = (name) => field(name).value.trim();
  const proxyMode = () => $('input[name="global-proxy-mode"]:checked').value;
  const proxyLayout = () => {
    $("[data-custom-proxy]").hidden = proxyMode() !== "custom";
    $("#global-proxy-credentials").hidden = !field("proxy-auth").checked;
  };
  function proxyChange() {
    proxyLayout();
    const mode = proxyMode();
    const input = { action: "proxy", mode };
    const password = field("proxy-password");
    if (
      password.dataset.edited &&
      password.dataset.endpoint !==
        JSON.stringify([
          val("proxy-host"),
          val("proxy-port"),
          field("proxy-user").value,
        ])
    ) {
      password.value = "";
      delete password.dataset.edited;
      password.placeholder = "";
    }
    if (mode === "custom") {
      Object.assign(input, {
        host: val("proxy-host"),
        port: val("proxy-port"),
        auth: field("proxy-auth").checked,
        http: proxy.querySelector('[value="http"]').checked,
        https: proxy.querySelector('[value="https"]').checked,
        user: field("proxy-user").value,
      });
      if (field("proxy-password").dataset.edited)
        input.password = field("proxy-password").value;
      if (!input.host || !field("proxy-port").validity.valid || !input.port) {
        note(proxyStatus, "填写服务器和端口后自动保存。");
        return;
      }
    }
    update(input, proxyStatus, () => {
      const password = field("proxy-password");
      if (input.password !== undefined && password.value === input.password) {
        password.value = "";
        delete password.dataset.edited;
      }
      password.placeholder = state.proxy.hasPassword ? uiText("已保存") : "";
    });
  }
  proxy.addEventListener("change", proxyChange, options);
  field("proxy-password").addEventListener(
    "input",
    (e) => {
      e.target.dataset.edited = "true";
      e.target.dataset.endpoint = JSON.stringify([
        val("proxy-host"),
        val("proxy-port"),
        field("proxy-user").value,
      ]);
    },
    options,
  );
  function conceal(toggle, input, visible) {
    input.type = visible ? "text" : "password";
    toggle.textContent = uiText(visible ? "隐藏" : "显示");
    toggle.setAttribute("aria-pressed", String(visible));
  }
  for (const toggle of all("[data-workbench-reveal]")) {
    const input = $("#" + toggle.dataset.workbenchReveal);
    toggle.addEventListener(
      "click",
      () => conceal(toggle, input, input.type === "password"),
      options,
    );
  }
  const certFiles = {
    cert: field("client-certificate"),
    key: field("client-key"),
    pfx: field("client-chain"),
  };
  const validClient = () => {
    const has = (key) => !!certFiles[key].files[0] || !!editing?.[key + "Name"];
    save.disabled =
      submitting ||
      !val("client-host") ||
      !field("client-port").validity.valid ||
      !(has("pfx") || (has("cert") && has("key")));
  };
  function fileCaption(input, savedName) {
    const caption = input.parentElement.querySelector(
      ".workbench-file-caption",
    );
    caption.textContent =
      input.files[0]?.name || savedName || uiText("上传文件");
  }
  function showClientFiles() {
    for (const [key, input] of Object.entries(certFiles))
      fileCaption(input, editing?.[key + "Name"]);
  }
  function clearForm() {
    for (const input of form.querySelectorAll("input")) input.value = "";
    conceal(
      form.querySelector("[data-workbench-reveal]"),
      field("key-passphrase"),
      false,
    );
    editing = null;
    form.hidden = true;
    list.hidden = false;
  }
  function edit(client) {
    clearForm();
    editing = client;
    form.hidden = false;
    list.hidden = true;
    note(certificateStatus, "");
    field("client-host").disabled = field("client-port").disabled = !!client;
    field("client-host").value = client?.host || "";
    field("client-port").value = client?.port || "";
    showClientFiles();
    save.textContent = uiText(client ? "保存" : "添加");
    validClient();
    (client ? certFiles.cert : field("client-host")).focus();
  }
  function displayClients() {
    const rows = $("[data-network-client-rows]");
    rows.replaceChildren();
    for (const client of state.clients) {
      const group = document.createElement("div");
      group.className = "workbench-setting-row";
      const title = document.createElement("strong");
      title.textContent = client.host + ":" + client.port;
      const actions = document.createElement("div");
      actions.className = "workbench-certificate-actions";
      for (const action of ["编辑", "删除"]) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = uiText(action);
        button.addEventListener(
          "click",
          () => {
            if (action === "编辑") return edit(client);
            button.disabled = true;
            update(
              { action: "deleteClient", id: client.id },
              certificateStatus,
              () => {
                displayClients();
                add.focus();
              },
            ).finally(() => {
              button.disabled = false;
            });
          },
          options,
        );
        actions.append(button);
      }
      group.append(title, actions);
      rows.append(group);
    }
  }
  add.addEventListener("click", () => edit(null), options);
  for (const back of form.querySelectorAll("[data-certificate-back]"))
    back.addEventListener(
      "click",
      () => {
        clearForm();
        add.focus();
        note(certificateStatus, "");
      },
      options,
    );
  form.addEventListener("input", validClient, options);
  form.addEventListener(
    "change",
    () => {
      showClientFiles();
      validClient();
    },
    options,
  );
  save.addEventListener(
    "click",
    async () => {
      const input = {
        action: "client",
        id: editing?.id,
        host: val("client-host"),
        port: val("client-port"),
      };
      const password = field("key-passphrase").value;
      if (!editing || password) input.passphrase = password;
      const files = Object.entries(certFiles).map(([key, control]) => [
        key,
        control.files[0],
      ]);
      submitting = true;
      validClient();
      try {
        if (files.some(([key, f]) => key === "pfx" && f))
          Object.assign(input, { cert: "", key: "" });
        if (files.some(([key, f]) => key !== "pfx" && f)) input.pfx = "";
        for (const [key, file] of files)
          if (file) {
            input[key + "Name"] = file.name;
            input[key] = await fileContent(file, key === "pfx");
          }
        if (options.signal.aborted || form.hidden) return;
        await update(input, certificateStatus, () => {
          clearForm();
          displayClients();
          add.focus();
        });
      } catch (error) {
        note(certificateStatus, error.message);
      } finally {
        submitting = false;
        validClient();
      }
    },
    options,
  );
  ca.addEventListener(
    "change",
    () => {
      $("#global-ca-upload").hidden = !ca.checked;
      if (!ca.checked) field("ca-file").value = "";
      update({ action: "ca", enabled: ca.checked }, certificateStatus);
    },
    options,
  );
  field("ca-file").addEventListener(
    "change",
    async () => {
      const file = field("ca-file").files[0];
      if (!file) return;
      try {
        const pem = await fileContent(file);
        if (
          options.signal.aborted ||
          field("ca-file").files[0] !== file ||
          !ca.checked
        )
          return;
        await update(
          { action: "ca", name: file.name, pem },
          certificateStatus,
          () => {
            fileCaption(field("ca-file"), state.ca.name);
          },
        );
      } catch (error) {
        note(certificateStatus, error.message);
      }
    },
    options,
  );
  function syncReset() {
    reset.disabled =
      state.proxy.mode === "off" &&
      !state.proxy.host &&
      !state.ca.name &&
      !state.ca.enabled &&
      !state.clients.length;
  }
  function sync() {
    const p = state.proxy;
    proxy.querySelector(
      '[name="global-proxy-mode"][value="' + p.mode + '"]',
    ).checked = true;
    field("proxy-host").value = p.host;
    field("proxy-port").value = p.port;
    field("proxy-auth").checked = p.auth;
    field("proxy-user").value = p.user;
    field("proxy-password").value = "";
    delete field("proxy-password").dataset.edited;
    field("proxy-password").placeholder = p.hasPassword ? uiText("已保存") : "";
    for (const scheme of ["http", "https"])
      proxy.querySelector('[value="' + scheme + '"]').checked = p[scheme];
    proxyLayout();
    ca.checked = state.ca.enabled;
    $("#global-ca-upload").hidden = !ca.checked;
    field("ca-file").value = "";
    fileCaption(field("ca-file"), state.ca.name);
    displayClients();
    syncReset();
  }
  reset.addEventListener(
    "click",
    () => {
      const status = proxy.hidden ? certificateStatus : proxyStatus;
      update({ action: "reset" }, status, () => {
        clearForm();
        sync();
        dialog.querySelector("[role=tab][aria-selected=true]").focus();
      });
    },
    options,
  );
  proxy.inert = certificate.inert = true;
  if (!api) return;
  (pendingWrites.get(api) || Promise.resolve())
    .then(() => api(apiPath))
    .then((result) => {
      if (options.signal.aborted) return;
      state = result;
      sync();
      proxy.inert = certificate.inert = false;
    })
    .catch((error) => {
      proxy.inert = certificate.inert = false;
      for (const input of dialog.querySelectorAll(
        "#proxy-settings-panel input, #certificate-settings-panel input, #certificate-settings-panel button",
      ))
        input.disabled = true;
      note(proxyStatus, error.message);
      note(certificateStatus, error.message);
    });
  options.signal.addEventListener(
    "abort",
    () => {
      clearForm();
      field("proxy-password").value = "";
      field("proxy-user").value = "";
      field("ca-file").value = "";
    },
    { once: true },
  );
}
