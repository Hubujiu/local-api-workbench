import {
  responseEncodings,
  textPreviewBase64,
} from "./http-response-encodings.js";
import { uiHTML, uiText } from "./workbench-language.js";
import { writeWorkbenchClipboard } from "./workbench-clipboard.js";
import { highlightJSON } from "./code-format.js";
import { icon } from "./icons.js";
import { mountVisualization } from "./visualizer-view.js";
import { assertionCounts, assertionState } from "./assertion-state.js";

const parseLimit = 256 * 1024;
const renderLimit = 512 * 1024;
const tokenLimit = 16000;
const lineLimit = 4096;
const encoder = new TextEncoder();
const presentation = new WeakMap();

export function isPopulatedHTTPResponse(response) {
  return Boolean(
    response &&
      Number.isInteger(response.status) &&
      response.status >= 200 &&
      response.status <= 599 &&
      !response.error &&
      response.codecError === undefined &&
      response.rawBodyBase64 === undefined &&
      typeof response.body === "string" &&
      response.body.length,
  );
}

// JSON.parse only admits syntax; the representation is built from original
// tokens, never from parsed values (duplicates, precision and escapes survive).
export function prettyResponseJSON(raw) {
  if (
    typeof raw !== "string" ||
    raw.length > parseLimit ||
    encoder.encode(raw).byteLength > parseLimit
  )
    return null;
  try {
    JSON.parse(raw);
  } catch {
    return null;
  }
  const tokens = [];
  const scalar =
    /-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?|true|false|null/y;
  for (let at = 0; at < raw.length; ) {
    const ch = raw[at];
    if (" \t\r\n".includes(ch)) {
      at++;
      continue;
    }
    const start = at;
    if ("{}[]:,".includes(ch)) at++;
    else if (ch === '"') {
      at++;
      while (at < raw.length) {
        const next = raw[at++];
        if (next === "\\") at++;
        else if (next === '"') break;
      }
    } else {
      scalar.lastIndex = at;
      if (!scalar.test(raw)) return null;
      at = scalar.lastIndex;
    }
    tokens.push(raw.slice(start, at));
    if (tokens.length > tokenLimit) return null;
  }
  let depth = 0,
    size = 0,
    lines = 1;
  const parts = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i],
      prev = tokens[i - 1],
      next = tokens[i + 1];
    let chunk = t,
      newline = false;
    if (t === "{" || t === "[") {
      if (++depth > 64) return null;
      if (next !== "}" && next !== "]") {
        chunk += "\n" + " ".repeat(depth * 4);
        newline = true;
      }
    } else if (t === "}" || t === "]") {
      depth--;
      if (prev !== "{" && prev !== "[") {
        chunk = "\n" + " ".repeat(depth * 4) + t;
        newline = true;
      }
    } else if (t === ",") {
      chunk += "\n" + " ".repeat(depth * 4);
      newline = true;
    } else if (t === ":") chunk += " ";
    size += chunk.length;
    if (newline) lines++;
    if (size > renderLimit || lines > lineLimit) return null;
    parts.push(chunk);
  }
  return parts.join("");
}

const formats = [
  ["auto", "Auto"],
  ["json", "JSON"],
  ["xml", "XML"],
  ["html", "HTML"],
  ["text", "Text"],
];
const escapes = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => escapes[character]);
const tagPattern =
  /<!--[^]*?-->|<!\[CDATA\[[^]*?\]\]>|<\/?[A-Za-z][^<>]{0,2000}>/g;

export function httpSuccessResponseHTML(
  exampleChoices = [],
  { named = false } = {},
) {
  return uiHTML`<section class="http-success-response" aria-label="实时响应正文">
  <div class="http-success-response-toolbar" role="group" aria-label="响应显示格式">
    <div class="http-response-mode-group">
      <button type="button" data-http-success-format="pretty" aria-pressed="false">美化</button>
      <button type="button" data-http-success-format="raw" aria-pressed="false">原生</button>
      <button type="button" data-http-success-format="preview" aria-pressed="false">预览</button>
      <button type="button" data-http-success-format="visualize" aria-pressed="false">可视化</button>
    </div>
    <label class="http-response-language"><select aria-label="响应格式">${formats.map(([value, name]) => `<option value="${value}">${name}</option>`).join("")}</select></label>
    <label class="http-response-encoding"><select aria-label="响应字符编码">${responseEncodings.map((name) => `<option>${name}</option>`).join("")}</select></label>
    <button class="ghost response-code-tool" type="button" data-copy-http-body aria-label="复制响应正文" title="复制响应正文">${icon("copy-request")}</button>
    <button class="ghost response-code-tool" type="button" data-wrap-http-body aria-pressed="false" aria-label="自动换行" title="自动换行">${icon("⇄")}</button>
    <details class="http-response-to-example"><summary>保存为响应示例</summary>
      <div class="http-response-example-menu">
        ${exampleChoices.map(({ key, name, status }) => `<button type="button" data-capture-example="${esc(key)}"><span>${esc(name)}</span>${status === undefined ? "" : `<small>(${esc(status)})</small>`}</button>`).join("")}
        ${named ? "" : uiHTML`<button type="button" data-capture-example="new">${icon("add")}新增响应示例</button>`}
      </div>
    </details>
  </div>
  <div class="http-success-response-code" tabindex="0" role="region" aria-label="响应正文"><div class="http-success-response-gutter" aria-hidden="true"></div><pre id="http-response-text"></pre></div>
  <div class="http-success-response-preview" hidden></div>
  <aside class="http-response-inspector">
    <button type="button" class="ghost" data-inspect-http-result aria-expanded="false" aria-controls="http-result-inspection">${icon("helper-rail-left")}<span>断言与校验</span></button>
    <div id="http-result-inspection" hidden></div>
  </aside></section>`;
}

function highlightMarkup(source) {
  if (source.length > parseLimit) return esc(source);
  let from = 0,
    html = "";
  for (const tag of source.matchAll(tagPattern)) {
    html +=
      esc(source.slice(from, tag.index)) +
      '<span class="syntax-key">' +
      esc(tag[0]) +
      "</span>";
    from = tag.index + tag[0].length;
  }
  return html + esc(source.slice(from));
}

function detectedFormat(response, pretty) {
  const type = String(response.headers?.["content-type"] || "").toLowerCase();
  if (type.includes("html")) return "html";
  if (type.includes("xml")) return "xml";
  if (pretty !== null || type.includes("json")) return "json";
  return "text";
}

function lineNumbers(source) {
  let count = 1;
  const breaks = /\r\n?|\n/g;
  while (breaks.test(source)) {
    if (++count > lineLimit) return null;
  }
  return Array.from({ length: count }, (_, i) => i + 1).join("\n");
}

export function bindHTTPSuccessResponse(
  root,
  response,
  owns,
  {
    preferred,
    change,
    notify,
    capture,
    showAssertions,
    preferredEncoding,
    changeEncoding,
    decode,
  } = {},
) {
  if (!root || !isPopulatedHTTPResponse(response)) return;
  let state = presentation.get(response);
  if (!state || state.initialBody !== response.body) {
    const pretty = prettyResponseJSON(response.body);
    state = {
      initialBody: response.body,
      raw: response.body,
      encoding: "UTF-8",
      pretty,
      view: preferred || (pretty === null ? "raw" : "pretty"),
      format: detectedFormat(response, pretty),
      wrap: false,
      assertionsOpen: Boolean(showAssertions),
    };
    presentation.set(response, state);
  }
  const controls = [...root.querySelectorAll("[data-http-success-format]")];
  const encoding = root.querySelector(".http-response-encoding select");
  const language = root.querySelector(".http-response-language select");
  const region = root.querySelector(".http-success-response-code");
  const preview = root.querySelector(".http-success-response-preview");
  const gutter = root.querySelector(".http-success-response-gutter");
  const code = root.querySelector("#http-response-text");
  const copy = root.querySelector("[data-copy-http-body]");
  const wrap = root.querySelector("[data-wrap-http-body]");
  const example = root.querySelector(".http-response-to-example");
  const inspector = root.querySelector("[data-inspect-http-result]");
  const results = root.querySelector("#http-result-inspection");
  const doc = root.ownerDocument;
  function renderPreview(format) {
    const visualization = state.view === "visualize";
    const html = visualization
      ? response.visualization
      : format === "html"
        ? state.raw
        : null;
    preview.replaceChildren();
    if (typeof html === "string") {
      try {
        const frame = doc.createElement("iframe");
        frame.title = uiText(visualization ? "响应可视化" : "HTML 响应预览");
        mountVisualization(frame, html, doc);
        preview.append(frame);
      } catch (error) {
        const message = doc.createElement("p");
        message.className = "muted";
        message.textContent = error.message;
        preview.append(message);
      }
      return;
    }
    const content = doc.createElement(visualization ? "p" : "pre");
    content.className = visualization ? "muted" : "";
    content.textContent = visualization
      ? "当前响应暂无可视化内容"
      : (state.pretty ?? state.raw);
    preview.append(content);
  }
  const visibleText = () =>
    state.view === "raw" || !["json", "auto"].includes(state.format)
      ? state.raw
      : (state.pretty ?? state.raw);
  const draw = () => {
    const raw = state.view === "raw";
    const graphical = state.view === "preview" || state.view === "visualize";
    const format =
      state.format === "auto"
        ? detectedFormat(response, state.pretty)
        : state.format;
    controls.forEach((control) => {
      control.setAttribute(
        "aria-pressed",
        String(control.dataset.httpSuccessFormat === state.view),
      );
    });
    language.value = state.format;
    language.disabled = raw || state.view === "visualize";
    copy.disabled = state.view === "visualize";
    wrap.disabled = graphical;
    wrap.setAttribute("aria-pressed", String(state.wrap));
    region.classList.toggle("response-wrap", state.wrap);
    region.hidden = graphical;
    preview.hidden = !graphical;
    if (graphical) {
      renderPreview(format);
      return;
    }
    if (preview.hasChildNodes()) preview.replaceChildren();
    const contents = visibleText();
    if (!raw && format === "json" && state.pretty !== null)
      code.innerHTML = highlightJSON(contents);
    else if (!raw && ["xml", "html"].includes(format))
      code.innerHTML = highlightMarkup(contents);
    else code.textContent = contents;
    const numbers = state.wrap ? null : lineNumbers(contents);
    gutter.hidden = !numbers;
    gutter.textContent = numbers ?? "";
  };
  const showInspection = () => {
    inspector.setAttribute("aria-expanded", String(state.assertionsOpen));
    results.hidden = !state.assertionsOpen;
    if (!state.assertionsOpen || results.hasChildNodes()) return;
    const assertions = response.assertions || [];
    const counts = assertionCounts(assertions);
    results.innerHTML = uiHTML`<strong>断言与校验</strong><p class="http-assertion-summary">通过 ${counts.passed} · 失败 ${counts.failed} · 跳过 ${counts.skipped}</p>${
      assertions.length
        ? `<ul>${assertions
            .map((item) => {
              const type = assertionState(item);
              const badge =
                { passed: "通过", failed: "失败", skipped: "跳过" }[type] ||
                "结果";
              return `<li><span data-state="${type}">${badge}</span> ${esc(item.name || item.message || item.target || "断言")}</li>`;
            })
            .join("")}</ul>`
        : uiHTML('<p class="muted">当前响应没有断言结果</p>')
    }`;
  };
  let decodeVersion = 0;
  const available =
    response.textPreviewBytes !== undefined && typeof decode === "function";
  encoding.disabled = !available;
  encoding.title = available
    ? "选择响应显示编码"
    : "此响应没有可用于切换编码的原始文本字节";
  encoding.value = state.encoding;
  async function showEncoding(next) {
    const version = ++decodeVersion;
    const stillCurrent = () =>
      version === decodeVersion && root.isConnected && owns();
    encoding.value = next;
    region.setAttribute("aria-busy", "true");
    try {
      let text = response.body;
      if (next !== "UTF-8") {
        const base64 = textPreviewBase64(response);
        if (base64 === null) throw Error("响应的原始字节不完整");
        const decoded = await decode(next, base64);
        if (typeof decoded?.text !== "string") throw Error("响应解码结果无效");
        text = decoded.text;
      }
      if (!stillCurrent()) return;
      state.raw = text;
      state.pretty = prettyResponseJSON(text);
      state.encoding = next;
      changeEncoding?.(next);
      draw();
    } catch (error) {
      if (!stillCurrent()) return;
      encoding.value = state.encoding;
      notify?.(error.message);
    } finally {
      if (stillCurrent()) region.setAttribute("aria-busy", "false");
    }
  }
  encoding.addEventListener("change", () => {
    if (available && owns()) void showEncoding(encoding.value);
  });
  draw();
  if (
    available &&
    responseEncodings.includes(preferredEncoding) &&
    preferredEncoding !== state.encoding
  )
    void showEncoding(preferredEncoding);
  showInspection();
  inspector.addEventListener("click", () => {
    if (!owns()) return;
    state.assertionsOpen = !state.assertionsOpen;
    showInspection();
  });
  for (const control of controls)
    control.addEventListener("click", () => {
      if (!root.isConnected || !owns() || control.disabled) return;
      state.view = control.dataset.httpSuccessFormat;
      draw();
      change?.(state.view);
    });
  language.addEventListener("change", () => {
    if (!owns()) return;
    state.format = language.value;
    draw();
  });
  wrap.addEventListener("click", () => {
    if (!owns()) return;
    state.wrap = !state.wrap;
    draw();
  });
  copy.addEventListener("click", async () => {
    if (!owns()) return;
    try {
      await writeWorkbenchClipboard(
        state.encoding === "UTF-8" ? visibleText() : response.body,
        doc.defaultView,
      );
      notify?.("已复制响应正文");
    } catch (error) {
      notify?.(error.message);
    }
  });
  example.addEventListener("click", (event) => {
    const button = event.target.closest("[data-capture-example]");
    if (!button || !owns()) return;
    example.open = false;
    try {
      capture?.(button.dataset.captureExample);
    } catch (error) {
      notify?.(error.message);
    }
  });
  example.addEventListener("focusout", (event) => {
    if (event.relatedTarget && !example.contains(event.relatedTarget))
      example.open = false;
  });
  example.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !example.open) return;
    event.preventDefault();
    event.stopPropagation();
    example.open = false;
    example.querySelector("summary").focus();
  });
}
