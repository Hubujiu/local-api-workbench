import { uiHTML, uiText } from "./workbench-language.js";
import { formatProtocolEventTime } from "./protocol-tab-model.js";
import { prettyResponseJSON } from "./http-success-response.js";
import { protocolMessageListHTML } from "./protocol-message-list.js";
import {
  socketIOBinaryFormat,
  socketIOMessageArguments,
} from "./socketio-payload.js";
import {
  bindSocketIOListenerEditor,
  socketIOListenerHTML,
} from "./socketio-listeners.js";
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
import {
  createSocketIOController,
  socketIOCanSendTabMessage,
} from "./socketio-session-model.js";
export {
  createSocketIOState,
  selectSocketIO,
  invalidateSocketIO,
  createSocketIOController,
  socketIOCanSendTabMessage,
} from "./socketio-session-model.js";
export function syncSocketIOTabPayloadControls(root, state) {
  const format = state.tabPayloadFormat;
  const binary = socketIOBinaryFormat(format);
  root.querySelector("#socketio-payload-format").value = binary
    ? "Binary"
    : format;
  root.querySelector("#socketio-payload-encoding-label").hidden = !binary;
  root.querySelector("#socketio-payload-encoding").value = binary
    ? format
    : "Base64";
  root.querySelector("#socketio-send").disabled =
    !socketIOCanSendTabMessage(state);
}

function socketIOTab(state, tab) {
  const d = state.definition;
  const busy = !!(state.pending || state.stopPending);
  const disabled = busy ? "disabled" : "";
  const connected =
    state.session && ["connecting", "open"].includes(state.session.state);
  const panel = tab.param;
  const options = [
    ["message", "发送消息"],
    ["events", "事件"],
    ["headers", "请求头"],
    ["query", "请求参数"],
    ["cookies", "Cookie"],
    ["settings", "设置"],
  ];
  const text = (id, label, value) =>
    `<label class="wire-code">${label}<textarea id="socketio-${id}" spellcheck="false" ${disabled}>\n${esc(value)}</textarea></label>`;
  const input = (id, label, value, placeholder = "") =>
    `<label>${label}<input id="socketio-${id}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${disabled}></label>`;
  let fields;
  if (panel === "message") {
    const example = tab.messages[tab.messageIndex]?.response;
    const binary = socketIOBinaryFormat(state.tabPayloadFormat);
    const exampleEditor = uiHTML`<details id="socketio-example-editor" class="wire-response-example" ${tab.responseExampleOpen ? "open" : ""}>
      <summary id="socketio-example-toggle">响应示例</summary>
      <div class="wire-fields"><label>示例格式<select id="socketio-example-format" ${disabled}>${["Text", "JSON", "Binary"].map((format) => `<option${example?.format === format ? " selected" : ""}>${format}</option>`).join("")}</select></label><button id="socketio-example-schema" type="button" ${disabled || (example?.format === "JSON" ? "" : "disabled")}>数据结构</button><button id="socketio-example-generate" type="button" ${disabled || (example?.format === "JSON" ? "" : "disabled")}>生成响应示例</button></div>
      ${text("example-body", uiText("响应示例正文"), socketIOResponseExampleBody(example))}
    </details>`;
    const schemaDisabled =
      disabled || (state.tabPayloadFormat === "JSON" ? "" : "disabled");
    fields = uiHTML`<div class="wire-message">${protocolMessageListHTML(tab, esc, Boolean(disabled))}<div>${text("payload", "消息正文", state.tabPayload || "")}<div class="wire-fields">
      <label>格式<select id="socketio-payload-format" ${disabled}><option>Text</option><option ${state.tabPayloadFormat === "JSON" ? "selected" : ""}>JSON</option><option ${binary ? "selected" : ""}>Binary</option><option value="参数数组" ${state.tabPayloadFormat === "参数数组" ? "selected" : ""}>参数数组</option></select></label>
      <label id="socketio-payload-encoding-label" ${binary ? "" : "hidden"}>二进制编码<select id="socketio-payload-encoding" ${disabled}><option>Base64</option><option ${state.tabPayloadFormat === "Hexadecimal" ? "selected" : ""}>Hexadecimal</option></select></label>
      ${input("event", "事件名", state.event, "默认 message")}<label><input id="socketio-expectAck" type="checkbox" ${state.expectAck ? "checked" : ""} ${disabled}>Ack</label><button id="socketio-send" type="button" ${socketIOCanSendTabMessage(state) ? "" : "disabled"}>发送</button></div>
      <div class="wire-fields"><button id="socketio-payload-schema" type="button" ${schemaDisabled}>请求数据结构</button><button id="socketio-payload-generate" type="button" ${schemaDisabled}>从设计请求参数生成</button></div>${exampleEditor}</div></div>`;
  } else if (panel === "events") {
    fields = socketIOListenerHTML(state, esc, disabled);
  } else if (panel === "headers" || panel === "query") {
    fields = text(
      panel,
      panel === "headers" ? "请求头（JSON 对象）" : "请求参数（JSON 对象）",
      state[panel],
    );
  } else if (panel === "cookies") {
    let cookie = "";
    try {
      cookie = JSON.parse(state.headers).cookie || "";
    } catch {}
    fields = input("cookie", "Cookie 请求头", cookie, "name=value");
  } else {
    fields = uiHTML`<div class="wire-fields">${input("path", "Engine.IO 路径", d.path)}<label>协议版本<select id="socketio-version" ${disabled}>${[4, 2].map((value) => `<option ${d.version === value ? "selected" : ""}>${value}</option>`).join("")}</select></label><label>传输<select id="socketio-transport" ${disabled}>${["websocket", "polling", "auto"].map((value) => `<option ${d.transport === value ? "selected" : ""}>${value}</option>`).join("")}</select></label>${input("ackTimeoutMs", "Ack 超时（毫秒）", state.ackTimeoutMs)}</div>${text("auth", "连接认证（JSON 对象）", state.auth)}<details><summary>TLS</summary>${["ca", "cert", "key"].map((key) => text(key, key.toUpperCase(), state[key])).join("")}</details>`;
  }
  const events = state.session?.events || [];
  const response =
    tab.response === "actual" ? state.session?.definition : state.result;
  return uiHTML`<section id="socketio-workbench" class="api-wire-tab" aria-label="Socket.IO 请求">
    <header class="wire-title">${input("name", "会话名称", d.name)}<button type="button" id="socketio-save" ${disabled}>保存</button></header>
    <div class="wire-address">${input("url", "URL", d.url, "输入 Socket.IO URL")}<button type="button" id="socketio-${connected ? "stop" : "connect"}" class="primary" ${disabled || (!connected && state.uncertainStart ? "disabled" : "")}>${uiText(connected ? "断开连接" : "连接")}</button></div>
    <div class="wire-request"><div class="wire-panel-tabs" role="group" aria-label="请求参数">${options.map(([key, label]) => `<button type="button" class="ghost ${panel === key ? "active" : ""}" aria-pressed="${panel === key}" data-tabbed-protocol-panel="${key}">${label}</button>`).join("")}</div>${fields}</div>
    <section class="wire-response"><div class="wire-panel-tabs" role="group" aria-label="响应视图"><button type="button" class="ghost ${tab.response === "result" ? "active" : ""}" data-tabbed-protocol-response="result">实时响应</button><button type="button" class="ghost ${tab.response === "actual" ? "active" : ""}" data-tabbed-protocol-response="actual">实际请求</button></div><p id="socketio-notice" role="status">${esc(uiText(state.refreshError || state.notice || (state.session?.state === "open" ? "连接成功" : state.session?.state || "")))}</p>
    ${tab.response === "result" && events.length ? `<div class="wire-events"><ul id="socketio-events-result">${events.map((entry) => `<li><small>${esc(entry.event || entry.direction)}</small><code>${esc(JSON.stringify(entry.args ?? entry.data ?? ""))}</code><time>${esc(formatProtocolEventTime(entry.at))}</time></li>`).join("")}</ul></div>` : ""}
    ${response ? `<pre id="socketio-result">${esc(JSON.stringify(response, null, 2))}</pre>` : !events.length ? uiHTML('<div class="wire-empty">输入地址并连接后查看响应</div>') : ""}
    </section>
    <details><summary>会话记录与入站确认</summary>
      <div class="wire-fields"><button type="button" id="socketio-list" ${disabled}>列出已有会话</button><label>会话<select id="socketio-session" ${disabled}><option value="">请选择</option>${state.sessions.map((item) => `<option value="${esc(item.id)}" ${item.id === state.session?.id ? "selected" : ""}>${esc(item.definition.name + " · " + item.state)}</option>`).join("")}</select></label><button type="button" id="socketio-refresh" ${disabled}>刷新会话</button></div>
      <label>收到的事件<select id="socketio-incomingAckId"><option value="">请选择收到的事件</option>${events
        .filter((event) => event.ackId)
        .map(
          (event) =>
            `<option value="${esc(event.ackId)}" ${event.ackId === state.incomingAckId ? "selected" : ""}>${esc(event.event)}</option>`,
        )
        .join(
          "",
        )}</select></label>${text("incomingAckArgs", "回应 JSON 参数数组", state.incomingAckArgs)}<button type="button" id="socketio-ack" ${disabled}>回应入站确认</button>
      ${state.stopProblems.length ? uiHTML`<p>停止或记录保存仍需核对：${esc(state.stopProblems.join("、"))}</p>` : ""}
    </details>
  </section>`;
}

export function socketIOResponseExampleBody(example) {
  const body = example?.body ?? "";
  return example?.format === "JSON" ? (prettyResponseJSON(body) ?? body) : body;
}

export function renderSocketIO(state, definitions = [], { tab } = {}) {
  if (tab) return socketIOTab(state, tab);
  const d = state.definition,
    busy = !!(state.pending || state.stopPending),
    disabled = busy ? "disabled" : "";
  return uiHTML`<section id="socketio-workbench"><h1>Socket.IO 事件调试</h1><p>连接与发送只在明确点击后执行，不自动重连或重发。会话列表只读；页面刷新后须人工核对旧会话，不能假定旧连接不存在。</p><label>已保存定义<select id="socketio-definition" ${disabled}><option value="">新建定义</option>${definitions.map((x) => `<option value="${esc(x.id)}" ${x.id === d.id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>${["name", "url", "path"].map((k) => `<label>${{ name: "名称", url: "地址（含命名空间，无认证查询参数）", path: "Engine.IO传输路径" }[k]}<input id="socketio-${k}" value="${esc(d[k])}" ${disabled}></label>`).join("")}<label>协议版本<select id="socketio-version" ${disabled}>${[4, 2].map((x) => `<option value="${x}" ${(d.version ?? 4) === x ? "selected" : ""}>${x}</option>`).join("")}</select></label><label>传输<select id="socketio-transport" ${disabled}>${["websocket", "polling", "auto"].map((x) => `<option ${x === (d.transport || "websocket") ? "selected" : ""}>${x}</option>`).join("")}</select></label><label>监听事件 JSON数组或null（全部）<textarea id="socketio-events" ${disabled}>${esc(state.eventsText)}</textarea></label><button id="socketio-save" ${disabled}>保存定义（不含临时凭据）</button><details><summary>临时连接认证及TLS（离开面板清空）</summary>${["auth", "query", "headers", "ca", "cert", "key"].map((k) => `<label>${esc(k)}<textarea id="socketio-${k}" autocomplete="off" spellcheck="false" ${disabled}>${esc(state[k])}</textarea></label>`).join("")}</details><p>TLS保持证书验证。定义握手模板保持原样；临时认证不保存，但事件正文、ack及地址可能敏感，会进入会话及保存历史。入站确认仅显式回应一次；本地提交不代表远端业务成功。</p><button id="socketio-connect" ${disabled} ${state.uncertainStart ? "disabled" : ""}>显式连接</button><button id="socketio-list" ${disabled}>列出已有会话（不重连）</button><label>人工选择会话<select id="socketio-session" ${disabled}><option value="">请选择</option>${state.sessions.map((s) => `<option value="${esc(s.id)}" ${s.id === state.session?.id ? "selected" : ""}>${esc(s.id)} · ${esc(s.definition.name)} · ${esc(s.state)}</option>`).join("")}</select></label><button id="socketio-refresh" ${disabled}>只读刷新</button><p id="socketio-session-status">${state.session ? esc(state.session.id + " · " + state.session.state) : "尚未选择会话"}</p><label>事件名<input id="socketio-event" value="${esc(state.event)}" ${disabled}></label><label>参数JSON数组<textarea id="socketio-args" ${disabled}>${esc(state.args)}</textarea></label><label><input id="socketio-expectAck" type="checkbox" ${state.expectAck ? "checked" : ""} ${disabled}>等待对端ack</label><label>ack超时毫秒<input id="socketio-ackTimeoutMs" type="number" min="50" max="30000" value="${esc(state.ackTimeoutMs)}" ${disabled}></label><button id="socketio-send" ${disabled} ${state.uncertainStart || state.uncertainSessions.includes(state.session?.id) ? "disabled" : ""}>显式发送事件</button><label>入站确认ID（从当前事件选择）<select id="socketio-incomingAckId" ${disabled}><option value="">请选择收到的事件</option>${(
    state.session?.events || []
  )
    .filter((e) => e.direction === "received" && e.ackId)
    .map(
      (e) =>
        `<option value="${esc(e.ackId)}" ${e.ackId === state.incomingAckId ? "selected" : ""}>${esc(e.event)} · ${esc(e.ackId)}</option>`,
    )
    .join(
      "",
    )}</select></label><label>回应JSON参数数组<textarea id="socketio-incomingAckArgs" ${disabled}>${esc(state.incomingAckArgs)}</textarea></label><button id="socketio-ack" ${disabled}>显式回应入站确认</button><button id="socketio-stop" ${!state.session || state.stopPending || (state.pending && !["send", "ack"].includes(state.pending.kind)) ? "disabled" : ""}>停止并保存记录</button><p id="socketio-notice" role="status">${esc(state.notice)}</p>${state.uncertainStart ? uiHTML("<p>曾有未知连接结果；列表不能证明未创建连接，不能直接重试。</p>") : ""}${state.uncertainSessions.length ? uiHTML`<p>未知发送/停止记录：${esc(state.uncertainSessions.join("、"))}。只读刷新或停止不会证明远端未执行。</p>` : ""}${state.stopProblems.length ? uiHTML`<p id="socketio-stop-warning">停止或记录保存仍需核对：${esc(state.stopProblems.join("、"))}；后续发送ack不能消除此证据。</p>` : ""}<pre id="socketio-stop-result">${esc(state.session && state.stopReceipts[state.session.id] ? JSON.stringify(state.stopReceipts[state.session.id], null, 2) : "尚无停止保存回执")}</pre><pre id="socketio-result">${esc(state.result ? JSON.stringify(state.result, null, 2) : "尚无发送回执")}</pre><details><summary>实际会话冻结定义（发送目标）</summary><pre>${esc(state.session ? JSON.stringify(state.session.definition, null, 2) : "尚无会话")}</pre></details><pre id="socketio-events-result">${esc(state.session ? JSON.stringify(state.session.events, null, 2) : "尚无会话事件")}</pre>${state.lateResult ? uiHTML`<details><summary>迟到回执（需核对，可能敏感）</summary><pre>${esc(JSON.stringify(state.lateResult, null, 2))}</pre></details>` : ""}</section>`;
}
export function bindSocketIO(root, options) {
  const controller = createSocketIOController(options),
    q = (id) => root.querySelector("#socketio-" + id),
    error = (e) => {
      try {
        options.assertCurrent();
        options.state.notice = e.message;
        options.onChange?.();
      } catch {}
    };
  bindSocketIOListenerEditor(root, options.state, controller, {
    ...options,
    error,
  });
  for (const k of [
    "name",
    "url",
    "path",
    "events",
    "auth",
    "query",
    "headers",
    "ca",
    "cert",
    "key",
    "event",
    "args",
    "incomingAckId",
    "incomingAckArgs",
    "ackTimeoutMs",
  ]) {
    const el = q(k);
    if (el)
      el.oninput = () => {
        try {
          controller.edit(k, el.value);
          if (k === "event") options.onMessageEdit?.();
        } catch (e) {
          error(e);
        }
      };
  }
  for (const k of ["version", "transport", "expectAck", "incomingAckId"]) {
    const el = q(k);
    if (el)
      el.onchange = () => {
        try {
          controller.edit(k, k === "expectAck" ? el.checked : el.value);
          if (k === "expectAck") options.onMessageEdit?.();
        } catch (e) {
          error(e);
        }
      };
  }
  if (q("definition"))
    q("definition").onchange = () => {
      try {
        controller.select(q("definition").value);
      } catch (e) {
        error(e);
      }
    };
  if (q("session"))
    q("session").onchange = () => {
      try {
        controller.chooseSession(q("session").value);
      } catch (e) {
        error(e);
      }
    };
  for (const [id, fn] of Object.entries({
    save: controller.save,
    connect: controller.connect,
    list: controller.list,
    refresh: controller.poll,
    send: () => {
      const payload = q("payload");
      if (payload) {
        const args = socketIOMessageArguments(
          options.state.tabPayloadFormat,
          payload.value,
        );
        controller.edit("args", JSON.stringify(args));
      }
      return controller.send();
    },
    ack: controller.acknowledge,
    stop: controller.stop,
  })) {
    if (q(id)) q(id).onclick = () => Promise.resolve().then(fn).catch(error);
  }
  if (q("payload")) {
    q("payload").oninput = () => {
      options.state.tabPayload = q("payload").value;
      q("send").disabled = !socketIOCanSendTabMessage(options.state);
      options.onMessageEdit?.();
    };
    q("payload-format").onchange = () => {
      const format = q("payload-format").value;
      options.state.tabPayloadFormat = format === "Binary" ? "Base64" : format;
      syncSocketIOTabPayloadControls(root, options.state);
      options.onMessageEdit?.();
    };
    q("payload-encoding").onchange = () => {
      options.state.tabPayloadFormat = q("payload-encoding").value;
      options.onMessageEdit?.();
    };
  }
  if (q("cookie"))
    q("cookie").onchange = () => {
      try {
        const headers = JSON.parse(options.state.headers);
        if (q("cookie").value) headers.cookie = q("cookie").value;
        else delete headers.cookie;
        controller.edit("headers", JSON.stringify(headers));
      } catch (failure) {
        error(failure);
      }
    };
  return controller;
}
