import { uiHTML } from "./workbench-language.js";
import { escapeCode as esc, highlightJSON } from "./code-format.js";
import { httpResponseHeaderRows } from "./http-response-headers.js";
import { prettyResponseJSON } from "./http-success-response.js";
import { icon } from "./icons.js";
import { mockURL } from "./mock-target.js";

const empty = () =>
  uiHTML`<div class="recent-preview-empty muted">${icon("body-empty")}<p>暂无数据</p></div>`;
const text = (value) =>
  typeof value === "object" && value !== null
    ? JSON.stringify(value, null, 2)
    : String(value ?? "");

function body(value) {
  const raw = text(value);
  if (!raw) return empty();
  const pretty = prettyResponseJSON(raw);
  return `<pre class="recent-preview-code">${pretty === null ? esc(raw) : highlightJSON(pretty)}</pre>`;
}

function pairs(value) {
  if (Array.isArray(value))
    return value
      .filter((item) => item && item.enabled !== false && item.key)
      .map((item) => [item.key, item.value]);
  return value && typeof value === "object" ? Object.entries(value) : [];
}

function pairTable(rows, label, columns) {
  if (!rows.length) return empty();
  return `<div class="recent-preview-table-scroll" role="region" aria-label="${esc(label)}" tabindex="0"><table aria-label="${esc(label)}">${columns ? `<thead><tr>${columns.map((name) => `<th scope="col">${esc(name)}</th>`).join("")}</tr></thead>` : ""}<tbody>${rows.map(([key, value]) => `<tr><th scope="row">${esc(key)}</th><td>${esc(Array.isArray(value) ? value.join("\n") : text(value))}</td></tr>`).join("")}</tbody></table></div>`;
}

function tabs(id, label, items) {
  if (!items.length) return empty();
  return `<div class="recent-preview-tabs"><div class="recent-preview-tablist" role="tablist" aria-label="${esc(label)}">${items.map(([name], index) => `<button type="button" role="tab" id="${id}-tab-${index}" aria-controls="${id}-panel-${index}" aria-selected="${index === 0}" tabindex="${index === 0 ? 0 : -1}">${esc(name)}</button>`).join("")}</div>${items.map(([, content], index) => `<div id="${id}-panel-${index}" role="tabpanel" aria-labelledby="${id}-tab-${index}"${index ? " hidden" : ""}>${content}</div>`).join("")}</div>`;
}

const method = (name) =>
  `<span class="method ${/^[A-Z]+$/.test(name) ? name : ""}">${esc(name)}</span>`;
const heading = (mark, label) => `<h3>${icon(mark)}${label}</h3>`;

export function savedPreviewContent({
  definition,
  updated,
  status,
  origin,
  projectId,
}) {
  const auth = definition.auth?.type;
  const requestParams = [
    ["Header", pairs(definition.headers)],
    ["Query", pairs(definition.query)],
    ["Path", pairs(definition.path)],
    ["Cookies", pairs(definition.cookies)],
  ].filter(([, entries]) => entries.length);
  const examples = (definition.examples || []).map((example) => [
    [
      example.name,
      example.status === undefined ? "" : `(${example.status})`,
    ].join("") || "响应示例",
    (Object.keys(example.headers || {}).length
      ? pairTable(pairs(example.headers), "示例响应头")
      : "") + body(example.body),
  ]);
  return uiHTML`<div class="recent-preview-title"><h2>${esc(definition.name || "未命名接口")}</h2>${status ? `<span class="recent-preview-chip">${esc(status)}</span>` : ""}</div>
    <div class="recent-preview-address">${method(definition.method || "")}<span>${esc(definition.url)}</span></div>
    <p class="recent-preview-meta muted">更新时间 <time datetime="${esc(updated)}">${esc(new Date(updated).toLocaleString("zh-CN", { hour12: false }))}</time></p>
    ${definition.description ? `<p class="recent-preview-description">${esc(definition.description)}</p>` : ""}
    <section class="recent-preview-section">${heading("env-settings", "请求参数")}
      <p class="recent-preview-auth">认证方式 <span class="recent-preview-chip">${esc(auth && auth !== "none" ? auth : definition.inheritAuth ? "继承上级配置" : "无需认证")}</span></p>
      ${requestParams.map(([name, entries]) => `<h4>${name}</h4>${pairTable(entries, name)}`).join("")}
      ${definition.bodyType && definition.bodyType !== "none" ? `<h4>Body</h4>${["urlencoded", "form-data"].includes(definition.bodyType) ? pairTable(pairs(definition.form), "请求体") : body(definition.body)}` : ""}
    </section>
    <section class="recent-preview-section">${heading("curl-code", "响应示例")}${tabs("recent-examples", "响应示例", examples)}</section>
    <section class="recent-preview-section">${heading("helper-mock", "Mock 地址")}${pairTable([["本地 Mock", mockURL(origin, projectId, definition.id)]], "Mock 地址", ["Mock 类型", "Mock 地址"])}</section>`;
}

export function sentPreviewContent(record) {
  const response = record.response || {};
  const request = response.request || record.request || {};
  const requestHeaders = pairs(request.headers);
  const responseHeaders =
    httpResponseHeaderRows(response) ?? pairs(response.headers);
  const cookies = responseHeaders.filter(
    ([name]) => String(name).toLowerCase() === "set-cookie",
  );
  const { status, duration, size, protocol } = response;
  const metrics = [
    Number.isFinite(duration)
      ? `${duration} ms`
      : Number.isFinite(record.durationMs)
        ? `${record.durationMs} ms`
        : "",
    Number.isFinite(size) ? `${size} B` : "",
    protocol ? `HTTP/${protocol}` : "",
  ].filter(Boolean);
  const headerLabel = (headers) =>
    headers.length ? `Header (${headers.length})` : "Header";
  const requestBody = ["urlencoded", "form-data"].includes(request.bodyType)
    ? pairTable(pairs(request.form), "请求体")
    : body(request.body);
  return uiHTML`<div class="recent-preview-address">${method(request.method || "")}<span>${esc(request.url || record.name)}</span></div>
    <div class="recent-preview-meta muted">${Number.isInteger(status) && status > 0 ? `<span class="recent-preview-chip ${status < 400 ? "success" : "failed"}">${status}</span>` : ""}${metrics.map((metric) => `<span>${esc(metric)}</span>`).join("")}</div>
    ${response.error || (!response.status && record.failure) ? `<p class="failed">${esc(response.error || text(record.failure))}</p>` : ""}
    <details class="recent-preview-section" open><summary>请求详情</summary>
      ${tabs("recent-request", "请求详情", [
        [headerLabel(requestHeaders), pairTable(requestHeaders, "请求头")],
        ["Body", requestBody],
      ])}
    </details>
    <details class="recent-preview-section" open><summary>响应详情</summary>
      ${tabs("recent-response", "响应详情", [
        ["Body", body(response.body ?? response.rawBodyBase64)],
        [headerLabel(responseHeaders), pairTable(responseHeaders, "响应头")],
        ["Cookies", pairTable(cookies, "响应 Cookie")],
        ["控制台", body(record.logs?.length ? record.logs : "")],
      ])}
    </details>`;
}

export async function openRecentPreview(
  dialog,
  { kind, opener, render, exportRecord },
) {
  if (dialog.open) return;
  const content = dialog.querySelector(".recent-preview-content");
  const close = dialog.querySelector("[data-recent-preview-close]");
  const download = dialog.querySelector("[data-recent-preview-download]");
  const controller = new AbortController();
  const { signal } = controller;
  dialog.dataset.kind = kind;
  download.hidden = !exportRecord;
  download.onclick = exportRecord || null;
  content.innerHTML = uiHTML(
    '<p role="status" class="muted">正在读取预览…</p>',
  );
  dialog.addEventListener(
    "close",
    () => {
      controller.abort();
      download.onclick = null;
      content.replaceChildren();
      if (opener.isConnected) opener.focus({ preventScroll: true });
    },
    { once: true },
  );
  close.addEventListener("click", () => dialog.close(), { signal });
  dialog.addEventListener(
    "click",
    (event) => {
      if (event.target === dialog) {
        const box = dialog.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right)
          dialog.close();
      }
    },
    { signal },
  );
  dialog.showModal();
  close.focus();
  try {
    const html = await render(signal);
    if (signal.aborted || !dialog.open) return;
    content.innerHTML = html;
  } catch (error) {
    if (signal.aborted || !dialog.open) return;
    content.innerHTML = `<p role="alert" class="failed">${esc(error.message)}</p>`;
    return;
  }
  for (const group of content.querySelectorAll(".recent-preview-tabs")) {
    const buttons = [...group.querySelectorAll('[role="tab"]')];
    const panels = [...group.querySelectorAll('[role="tabpanel"]')];
    const select = (index, focus = false) => {
      buttons.forEach((button, position) => {
        const selected = position === index;
        button.setAttribute("aria-selected", String(selected));
        button.tabIndex = selected ? 0 : -1;
        panels[position].hidden = !selected;
      });
      if (focus) buttons[index].focus();
    };
    buttons.forEach((button, index) => {
      button.addEventListener("click", () => select(index));
      button.addEventListener("keydown", (event) => {
        const next = {
          ArrowLeft: (index + buttons.length - 1) % buttons.length,
          ArrowRight: (index + 1) % buttons.length,
          Home: 0,
          End: buttons.length - 1,
        }[event.key];
        if (typeof next !== "number") return;
        event.preventDefault();
        select(next, true);
      });
    });
  }
}
