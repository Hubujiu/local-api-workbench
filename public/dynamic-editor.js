import { uiHTML } from "./workbench-language.js";
export { parseDynamicEdits } from "./dynamic-value-model.js";
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function dynamicEditor(spec) {
  const source = spec?.source || "fixed";
  const select = (key, values, value) =>
    `<select data-dynamic-field="${key}">${values.map((v) => `<option ${v === value ? "selected" : ""}>${v}</option>`).join("")}</select>`;
  return uiHTML`<details class="step-dynamic"><summary>动态值${spec ? " · 已配置" : ""}</summary><label><input type="checkbox" data-dynamic-enabled ${spec ? "checked" : ""}>启用动态值</label><label>来源${select("source", ["fixed", "variable", "mock", "apipost-function", "apipost-header-function", "apipost-form-function", "apipost-body-function"], source)}</label><label>固定JSON / 变量名 / Mock表达式<textarea data-dynamic-field="value" spellcheck="false">${esc(source === "fixed" ? JSON.stringify(spec?.value ?? null) : spec?.value || "")}</textarea></label><label>依次处理函数（逗号分隔）<input data-dynamic-field="functions" value="${esc((spec?.functions || []).join(","))}"></label><div data-dynamic-mock ${source === "mock" ? "" : "hidden"}><label>Mock类型${select("type", ["string", "integer", "number", "boolean", "object", "array"], spec?.type || "string")}</label><label>Mock种子（可选）<input type="number" data-dynamic-field="seed" value="${esc(spec?.seed ?? "")}"></label></div><p class="muted">发送时读取前置脚本后的变量；这里只配置，不执行预览。文件字段不支持动态文本。apipost-function用于Query，apipost-header-function用于Header，apipost-form-function用于表单文本，apipost-body-function用于完整raw/JSON正文且须选择text原文输出；完整模板允许响应后置脚本及仅改变量的前置脚本，不支持前置请求修改，支持原样函数参数、安全点路径变量或引号原文起始；首函数抛错保留首段模板，后续抛错保留上一步值；支持无参数fn_及lower/upper/length/number及concat/lconcat原文拼接、substr有界整数截取、padstart/padend有界填充及URI编解码加工链；MD5/SHA、Base64文本及ISO日期加工暂不能与共享函数混用，Header/表单/正文可加前后缀及多个白名单变量/原文表达式（多表达式不支持共享函数），Query须单个完整表达式；不支持额外原生加工链。取消不修改快照。</p></details>`;
}
export function bindDynamicEditors(container) {
  for (const source of container.querySelectorAll(
    '[data-dynamic-field="source"]',
  )) {
    const update = () => {
      source
        .closest(".step-dynamic")
        .querySelector("[data-dynamic-mock]").hidden = source.value !== "mock";
    };
    source.onchange = update;
    update();
  }
}
