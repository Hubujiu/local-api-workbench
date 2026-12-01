import { highlightJSON } from "./code-format.js";
import { prettyResponseJSON } from "./http-success-response.js";
import { icon } from "./icons.js";
import {
  directoryDescriptionHTML,
  directoryListHTML,
  directoryParametersHTML,
} from "./directory-workspace.js";

const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

export const sseMethods = [
  "POST",
  "GET",
  "PUT",
  "PATCH",
  "DELETE",
  "COPY",
  "HEAD",
  "OPTIONS",
];
export const wireTabTitles = {
  sse: "未命名事件流",
  websocket: "未命名WS连接",
  tcp: "未命名TCP客户端",
  "tcp-method": "未命名TCP方法",
  socketio: "未命名Socket.IO会话",
  grpc: "新建gRPC",
  folder: "未命名目录",
};

export const wireTabBadges = {
  sse: "SSE",
  websocket: "WS",
  tcp: "TCP",
  "tcp-method": "TCP",
  socketio: "IO",
  grpc: "gRPC",
  folder: "目录",
};

export function formatProtocolEventTime(value) {
  const time = new Date(value);
  return Number.isNaN(time.valueOf())
    ? ""
    : time.toLocaleTimeString("zh-CN", { hour12: false });
}

const options = (entries, selected) =>
  entries
    .map((entry) => {
      const [value, label] = Array.isArray(entry) ? entry : [entry, entry];
      return `<option value="${esc(value)}"${value === selected ? " selected" : ""}>${esc(label)}</option>`;
    })
    .join("");

const field = (key, label, value, attributes = "") =>
  `<label>${label}<input data-wire-field="${key}" value="${esc(value)}" ${attributes}></label>`;
const area = (key, label, value, placeholder = "") =>
  `<label class="wire-code">${label}<textarea data-wire-field="${key}" spellcheck="false" placeholder="${esc(placeholder)}">\n${esc(value)}</textarea></label>`;
const select = (key, label, entries, selected) =>
  `<label>${label}<select data-wire-field="${key}">${options(entries, selected)}</select></label>`;

const sseParams = [
  ["headers", "Header"],
  ["query", "Query"],
  ["path", "Path"],
  ["body", "Body"],
  ["auth", "认证"],
  ["cookies", "Cookie"],
  ["before", "预执行操作"],
  ["after", "后执行操作"],
];
const wsParams = [
  ["message", "发送消息"],
  ["headers", "请求头"],
  ["query", "请求参数"],
  ["cookies", "Cookie"],
  ["settings", "设置"],
];
const sseResults = [
  ["result", "实时响应"],
  ["headers", "响应头"],
  ["cookies", "Cookie"],
  ["examples", "响应示例"],
  ["actual", "实际请求"],
  ["console", "控制台"],
];

function strip(entries, active, attribute, label) {
  return `<div class="wire-panel-tabs" role="group" aria-label="${label}">${entries.map(([key, name]) => `<button type="button" class="ghost ${active === key ? "active" : ""}" aria-pressed="${active === key}" ${attribute}="${key}">${name}</button>`).join("")}</div>`;
}

export function directoryOptions(project) {
  const paths = new Set();
  const entries = [
    ...(project.folders || []),
    ...[project.requests, project.documents, project.protocols,
      project.settings?.grpcDefinitions, project.settings?.socketioDefinitions]
      .flatMap((items) => (items || []).filter(({ deletedAt }) => !deletedAt).map(({ folder }) => folder)),
  ];
  for (const path of entries) {
    if (!path) continue;
    const parts = path.split("/");
    for (let depth = 1; depth <= parts.length; depth++)
      paths.add(parts.slice(0, depth).join("/"));
  }
  return [["", "根目录"], ...[...paths].sort((a, b) => a.localeCompare(b))];
}

export function renderDirectoryTab(tab, project) {
  const tabs = [
    ["settings", "目录设置"],
    ["parameters", "目录参数"],
    ["items", "接口列表"],
  ];
  const services = (project.servers || []).map((service) => [
    service.id,
    service.name,
  ]);
  if (tab.serviceId && !services.some(([id]) => id === tab.serviceId))
    services.push([tab.serviceId, "已删除服务（保留引用）"]);
  const settings = `<div class="wire-fields directory-settings">${select("serviceId", "服务（前置 URL）", [["", "继承父级"], ...services], tab.serviceId)}${select(
    "folder",
    "上级目录",
    directoryOptions(project).filter(
      (path) =>
        !tab.path ||
        Array.isArray(path) ||
        (path !== tab.path && !path.startsWith(tab.path + "/")),
    ),
    tab.folder,
  )}</div>${directoryDescriptionHTML(tab)}`;
  return frame(
    tab,
    strip(tabs, tab.param, "data-wire-param", "目录视图") +
      (tab.param === "settings"
        ? settings
        : tab.param === "parameters"
          ? directoryParametersHTML(project, tab)
          : directoryListHTML(tab)),
  );
}

function frame(tab, html, address = "") {
  return `<section class="api-wire-tab${tab.type === "folder" ? " api-directory-tab" : ""}" aria-label="${esc(wireTabBadges[tab.type])} 工作区"><header class="wire-title">${field("name", "名称", tab.name)}${tab.type === "tcp" ? '<button type="button" id="wire-new-method">新建TCP方法</button>' : ""}${tab.definition || (tab.type === "folder" && tab.path) ? '<button type="button" id="wire-share">分享</button>' : ""}<button type="button" id="wire-save" class="primary">保存</button></header>${address}${html}</section>`;
}

function addressBar(tab, target, status) {
  const sse = tab.type === "sse";
  const tcp = tab.type.startsWith("tcp");
  const controls =
    tab.type === "tcp"
      ? ""
      : `<button type="button" id="wire-send" class="primary"${tab.running || status?.phase === "stopping" ? " disabled" : ""}>${status?.canStop ? (sse ? "关闭连接" : "断开连接") : sse || tcp ? "发送" : "连接"}</button>`;
  return `<div class="wire-address">${sse ? select("method", "方法", sseMethods, tab.method) : tcp ? '<span class="method">TCP</span>' : ""}${field("address", tcp ? "服务器地址" : "URL", target.address, `placeholder="${tcp ? "127.0.0.1:12345" : sse ? "输入事件流 URL" : "ws:// 或 wss://"}" ${status?.canStop || tab.running ? "disabled" : ""}`)}${controls}${tab.running ? '<button type="button" id="wire-cancel">取消</button>' : ""}</div>`;
}

function tcpSettings(tab) {
  return `<div class="wire-fields">${field("timeout", "连接超时（秒）", tab.timeout, 'type="number" min="1" max="30"')}${select(
    "completion",
    "报文接收完成条件",
    [
      ["first-data", "收到数据"],
      ["end", "等待服务端关闭"],
      ["delimiter", "收到指定分隔符"],
    ],
    tab.completion,
  )}${tab.completion === "delimiter" ? field("delimiterHex", "分隔符（Hex）", tab.delimiterHex) : ""}</div>`;
}

function messageEditor(tab) {
  const message = tab.messages[tab.messageIndex];
  return `<div class="wire-message"><aside aria-label="消息列表">${tab.messages
    .map(
      (draft, index) =>
        `<button type="button" class="ghost ${index === tab.messageIndex ? "active" : ""}" data-wire-message="${index}">${esc(draft.name)}</button>`,
    )
    .join(
      "",
    )}<button type="button" id="wire-add-message">＋ 新增</button></aside><div>${area("message", "消息正文", message.body)}<div class="wire-fields">${select("messageFormat", "消息格式", ["Text", "JSON", "Hex", "Base64"], message.format)}<button type="button" id="wire-message-send"${tab.session?.canSend ? "" : " disabled"}>发送</button></div></div></div>`;
}

function requestPanel(tab, target) {
  switch (tab.param) {
    case "headers":
      return area("headers", "请求头（每行名称: 值）", tab.headers);
    case "query":
      return area("query", "请求参数（每行名称=值）", tab.query);
    case "path":
      return area("path", "路径参数（每行名称=值）", tab.path, "id=123");
    case "cookies":
      return area("cookies", "Cookie（每行名称=值）", tab.cookies);
    case "auth":
      return `<div class="wire-fields">${select(
        "authType",
        "认证类型",
        [
          ["none", "无认证"],
          ["bearer", "Bearer Token"],
          ["basic", "Basic Auth"],
        ],
        tab.authType,
      )}${tab.authType === "none" ? "" : field("authValue", tab.authType === "basic" ? "用户名:密码" : "Token", tab.authValue, 'type="password" autocomplete="off"')}</div>`;
    case "body":
      return `${select(
        "bodyType",
        "Body 类型",
        [
          ["none", "none"],
          ["form-data", "form-data"],
          ["urlencoded", "urlencoded"],
          ["binary", "binary"],
          ["msgpack", "msgpack"],
          ["text", "raw · Text"],
          ["json", "raw · JSON"],
          ["xml", "raw · XML"],
        ],
        tab.bodyType,
      )}${tab.bodyType === "none" ? '<div class="wire-empty">当前请求未包含 Body</div>' : area("body", "请求正文", tab.body, { "form-data": "name=value", urlencoded: "name=value", binary: "Base64", msgpack: "JSON" }[tab.bodyType] || "")}`;
    case "settings":
      return tab.type === "websocket"
        ? field(
            "subprotocols",
            "WebSocket 子协议（逗号分隔）",
            tab.subprotocols,
          )
        : tcpSettings(target);
    case "before":
    case "after":
      return area(
        tab.param,
        tab.param === "before"
          ? "前置脚本（JavaScript）"
          : "后置脚本（JavaScript）",
        tab[tab.param],
        "console.log(wire.request);",
      );
    default:
      return messageEditor(tab);
  }
}

const wireEventName = (event) =>
  event.sse?.event ||
  { sent: "发送", received: "接收", error: "错误" }[event.direction] ||
  event.direction;

function wireEventData(event) {
  if (!event.sse) return event.data;
  return event.data
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.replace(/^data: ?/, ""))
    .join("\n");
}

export function wireStatus(tab) {
  const session = tab.session;
  const result = session?.snapshot ?? tab.result;
  const uncertain = session?.phase.startsWith("uncertain");
  const failure =
    result?.error || (result?.status >= 400 && result.status < 600);
  const phase =
    tab.running || session?.phase === "starting"
      ? "等待响应"
      : session?.phase === "stopping"
        ? "正在断开"
        : "";
  const label = uncertain
    ? "待核对"
    : failure
      ? "请求失败"
      : phase ||
        {
          open: tab.type === "sse" ? "接收中" : "已连接",
          connecting: "正在连接",
          closed: "已结束",
        }[result?.state] ||
        (result?.timedOut
          ? "已超时"
          : result?.body !== undefined
            ? "已结束"
            : "");
  if (!label && !result?.status) return "";
  const tone = uncertain
    ? "caution"
    : failure
      ? "error"
      : result?.state === "open"
        ? "live"
        : "neutral";
  const duration =
    Date.parse(result?.finishedAt) - Date.parse(result?.createdAt);
  return `<span class="wire-status-indicator" data-tone="${tone}">${label ? `<span class="wire-status-label">${label}</span>` : ""}${result?.status ? `<span class="wire-status-code" data-tone="${failure ? "error" : "success"}"><span class="wire-visually-hidden">状态码 </span>${esc(result.status)}</span>` : ""}${Number.isFinite(duration) && duration >= 0 ? `<span class="wire-status-metric">${duration < 1000 ? duration + " ms" : (duration / 1000).toFixed(2) + " s"}</span>` : ""}</span>`;
}

function wireEventBadge(event) {
  return `<span class="wire-event-badge" data-direction="${esc(event.direction)}">${esc(wireEventName(event))}</span>`;
}

function wireEventTime(event) {
  return `<time datetime="${esc(event.at)}">${esc(formatProtocolEventTime(event.at))}</time>`;
}

function wireEventStream(tab, events) {
  const selected =
    events.find((event) => event.id === tab.selectedWireEvent) || events.at(-1);
  const data = events.map(wireEventData);
  const content = tab.aggregate
    ? data.filter((_, index) => events[index].direction === "received").join("")
    : wireEventData(selected);
  const pretty = prettyResponseJSON(content);
  return `<div class="wire-event-stream">
    <section class="wire-event-feed" aria-label="事件列表">
      <div class="wire-event-toolbar"><strong>事件列表</strong><span class="wire-event-count">${events.length} 条</span></div>
      <ul class="wire-event-list">${events.map((event, index) => `<li><button type="button" class="wire-event-row" data-wire-event-id="${esc(event.id)}"${!tab.aggregate && event === selected ? ' aria-current="true"' : ""}><span class="wire-event-row-head">${wireEventBadge(event)}${event.sse?.id ? `<span class="wire-event-id">#${esc(event.sse.id)}</span>` : ""}${wireEventTime(event)}</span><code class="wire-event-preview">${esc(data[index] || "空事件")}</code></button></li>`).join("")}</ul>
    </section>
    <section class="wire-event-detail" aria-label="事件正文">
      <div class="wire-event-toolbar">
        <div class="wire-view-switch" role="group" aria-label="正文视图">
          <button type="button" data-wire-live-view="event" aria-pressed="${!tab.aggregate}">事件详情</button>
          <button type="button" data-wire-live-view="aggregate" aria-pressed="${Boolean(tab.aggregate)}">消息聚合</button>
        </div>
        <span class="wire-content-format">${pretty === null ? "文本" : "JSON"}</span>
      </div>
      ${tab.aggregate ? "" : `<div class="wire-event-meta">${wireEventBadge(selected)}${selected.sse?.id ? `<span class="wire-event-id">ID ${esc(selected.sse.id)}</span>` : ""}${wireEventTime(selected)}${selected.truncated ? '<span class="wire-event-id">内容已截断</span>' : ""}</div>`}
      <div class="wire-event-code" tabindex="0" aria-label="${tab.aggregate ? "聚合正文" : "事件正文"}"><pre>${pretty === null ? esc(content) : highlightJSON(pretty)}</pre></div>
    </section>
  </div>`;
}

export function wireResponse(tab) {
  const result = tab.session?.snapshot ?? tab.result;
  const headers = result?.responseHeaders || [];
  const events = result?.events || [];
  const actual = tab.actual;
  if (tab.response === "examples") {
    const canSave =
      events.some((event) => event.direction === "received") ||
      result?.body !== undefined;
    return `<button type="button" id="wire-add-example"${canSave ? "" : " disabled"}>保存当前响应为示例</button>${tab.examples.map((example, index) => `<details><summary>示例 ${index + 1}</summary><pre>${esc(example)}</pre><button type="button" data-wire-remove-example="${index}">移除此示例</button></details>`).join("")}`;
  }
  if (tab.response === "headers" || tab.response === "cookies") {
    const rows =
      tab.response === "cookies"
        ? headers.filter(([name]) => name.toLowerCase() === "set-cookie")
        : headers;
    return rows.length
      ? `<dl class="wire-headers">${rows.map(([name, value]) => `<dt>${esc(name)}</dt><dd>${esc(value)}</dd>`).join("")}</dl>`
      : '<div class="wire-empty">暂无数据</div>';
  }
  if (tab.response === "actual" && actual)
    return `<pre>${esc(JSON.stringify(actual, null, 2))}</pre>`;
  if (tab.response === "console")
    return `<pre>${esc(
      [
        tab.session?.phase,
        tab.session?.warning,
        result?.error,
        result?.closeReason,
        ...(result?.scriptLogs || []).map((item) => JSON.stringify(item)),
      ]
        .filter(Boolean)
        .join("\n"),
    )}</pre>`;
  if (events.length && tab.response === "result") {
    if (tab.type === "sse") return wireEventStream(tab, events);
    return `<div class="wire-events"><ul>${events
      .map(
        (event) =>
          `<li>${wireEventBadge(event)}<code>${esc(event.data)}</code>${wireEventTime(event)}</li>`,
      )
      .join("")}</ul></div>`;
  }
  if (result?.body !== undefined || result?.error)
    return `<pre>${esc(result.error || result.body)}</pre>`;
  return `<div class="wire-empty wire-response-empty"><span class="wire-empty-icon" aria-hidden="true">${icon(tab.type === "sse" ? "protocol-sse" : "protocol-http")}</span><span>${tab.running || tab.session?.canStop ? "等待服务端响应" : result?.state === "closed" ? "连接已结束，未收到消息" : "输入地址并发送请求后查看响应"}</span></div>`;
}

export function renderWireTab(tab, target, project) {
  const sse = tab.type === "sse";
  if (tab.type === "tcp")
    return frame(
      tab,
      `<div class="wire-fields">${select("folder", "目录", directoryOptions(project), tab.folder)}${tcpSettings(tab)}</div>${directoryDescriptionHTML(tab)}${tab.children.map((item) => `<button type="button" class="wire-resource" data-open-extra-tab="${esc(item.id)}">${esc(item.name)}</button>`).join("")}`,
      addressBar(tab, tab),
    );
  const tabs = sse
    ? sseParams
    : tab.type === "websocket"
      ? wsParams
      : [
          ["message", "请求体"],
          ["after", "后执行操作"],
          ["settings", "设置"],
        ];
  const request =
    tab.type === "tcp-method" && tab.param === "message"
      ? tcpMessageEditor(tab.messages[0])
      : requestPanel(tab, target);
  const results = sse
    ? sseResults
    : tab.type === "websocket"
      ? sseResults.filter(([key]) => !["console", "examples"].includes(key))
      : [
          ["result", "实时响应"],
          ["examples", "响应示例"],
          ["actual", "实际请求"],
          ["console", "控制台"],
        ];
  return frame(
    tab,
    `<div class="wire-request">${strip(tabs, tab.param, "data-wire-param", "请求参数")}${request}</div><section class="wire-response" aria-label="响应"><div class="wire-response-top">${strip(results, tab.response, "data-wire-response", "响应视图")}<div id="wire-status" role="status">${wireStatus(tab)}</div></div><p id="wire-session-notice" class="wire-session-notice" role="status" hidden></p><div id="wire-result">${wireResponse(tab)}</div></section>`,
    addressBar(tab, target, tab.session),
  );
}

const tcpFormats = [
  ["XML", "raw · XML"],
  ["Text", "raw · Text"],
  ["JSON", "raw · JSON"],
  ["Hex", "raw · Hex"],
  ["Base64", "raw · Base64"],
  ["fixed", "定长报文"],
  ["delimited", "分隔符报文"],
  ["iso8583", "ISO 8583"],
];

function tcpMessageEditor(message) {
  const hints = {
    fixed: '[{"value":"ABC","width":5,"pad":" ","align":"left"}]',
    delimited: '{"fields":["A","B"],"delimiter":"|","trailing":false}',
    iso8583: '{"mti":"0200","fields":{},"profile":{}}',
  };
  const hint = hints[message.format] || "";
  return `<div class="wire-fields">${select("messageFormat", "请求体格式", tcpFormats, message.format)}</div>${area("message", hint ? "报文配置（JSON）" : "请求正文", message.body, hint)}`;
}

function pairs(text, separator) {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => {
      const delimiter = line.indexOf(separator);
      if (delimiter < 1 || !line.slice(0, delimiter).trim())
        throw Error("参数格式无效，每行应包含名称" + separator + "值");
      return [
        line.slice(0, delimiter).trim(),
        line.slice(delimiter + 1).trim(),
      ];
    });
}

export function wireMessage(draft) {
  if (draft.format === "Hex" || draft.format === "Base64")
    return { encoding: draft.format.toLowerCase(), data: draft.body };
  if (["fixed", "delimited", "iso8583"].includes(draft.format)) {
    const parsed = JSON.parse(draft.body);
    if (draft.format === "fixed") return { format: "fixed", fields: parsed };
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      throw Error("报文配置必须是 JSON 对象");
    return { ...parsed, format: draft.format };
  }
  if (draft.format === "JSON") JSON.parse(draft.body);
  return draft.body;
}

export function wireTarget(tab, target, forSave = false) {
  if (tab.type.startsWith("tcp")) {
    const match = target.address.trim().match(/^(\[[^\]]+\]|[^:/\s]+):(\d+)$/);
    if (!match || +match[2] < 1 || +match[2] > 65535)
      throw Error("请输入 TCP 地址和端口，例如 127.0.0.1:12345");
    return {
      type: "tcp",
      host: match[1].replace(/^\[|\]$/g, ""),
      port: +match[2],
      completion: target.completion,
      ...(target.completion === "delimiter"
        ? { delimiterHex: target.delimiterHex }
        : {}),
      ...(tab.type === "tcp-method"
        ? { message: wireMessage(tab.messages[0]) }
        : {}),
      duration: Number(target.timeout) * 1000,
    };
  }
  const sse = tab.type === "sse";
  const params = new Map(pairs(tab.path || "", "="));
  const address = tab.address
    .trim()
    .replace(/\{([^{}]+)\}/g, (key, name) =>
      params.has(name) ? encodeURIComponent(params.get(name)) : key,
    );
  let url;
  try {
    url = new URL(address);
    if (
      !(sse ? ["http:", "https:"] : ["ws:", "wss:"]).includes(url.protocol) ||
      url.username ||
      url.password ||
      url.hash
    )
      throw Error();
  } catch {
    throw Error(
      sse ? "请输入有效的 HTTP/HTTPS URL" : "请输入有效的 ws:// 或 wss:// 地址",
    );
  }
  for (const [name, value] of pairs(tab.query, "="))
    url.searchParams.append(name, value);
  const input = { type: tab.type, url: url.href };
  const headers = new Headers(forSave ? [] : pairs(tab.headers, ":"));
  if (!forSave) {
    for (const [name, value] of Object.entries(
      tab.definition?.handshake?.headers || {},
    ))
      if (!headers.has(name)) headers.set(name, value);
    const cookies = pairs(tab.cookies, "=");
    if (cookies.length)
      headers.set(
        "cookie",
        cookies
          .map(
            ([name, value]) =>
              encodeURIComponent(name) + "=" + encodeURIComponent(value),
          )
          .join("; "),
      );
    if (tab.authType === "bearer" && tab.authValue)
      headers.set("authorization", "Bearer " + tab.authValue);
    if (tab.authType === "basic" && tab.authValue)
      headers.set(
        "authorization",
        "Basic " +
          btoa(String.fromCharCode(...new TextEncoder().encode(tab.authValue))),
      );
    for (const name of tab.definition?.handshake?.requiredHeaders || [])
      if (!headers.get(name)?.trim())
        throw Error("缺少协议运行时 Header: " + name);
  }
  if (sse) {
    input.method = tab.method;
    if (!["GET", "HEAD"].includes(tab.method) && tab.bodyType !== "none") {
      if (["json", "msgpack"].includes(tab.bodyType)) JSON.parse(tab.body);
      if (
        tab.bodyType === "binary" &&
        !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
          tab.body,
        )
      )
        throw Error("请输入有效的 Base64 正文");
      input.bodyType = tab.bodyType;
      input.body =
        tab.bodyType === "urlencoded"
          ? new URLSearchParams(pairs(tab.body, "=")).toString()
          : tab.bodyType === "form-data"
            ? JSON.stringify(pairs(tab.body, "="))
            : tab.body;
    }
  } else if (forSave && tab.messages.some((message) => message.body)) {
    input.message = wireMessage(tab.messages[0]);
  }
  if (!forSave && [...headers].length)
    input.headers = Object.fromEntries(headers);
  if (!sse && !forSave && tab.subprotocols.trim())
    input.protocols = tab.subprotocols.split(",").map((part) => part.trim());
  return input;
}
