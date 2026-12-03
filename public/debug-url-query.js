import { literalQueryEffectiveURL } from "./literal-query-rows.js";
import { uiHTML, uiText } from "./workbench-language.js";
import {
  canEditDebugURLQuery,
  debugURLQueryBlankState,
  projectedRows,
  prepareLiteralQueryRows,
  inspectDebugURLQuery,
  changeDebugURLQueryValue,
} from "./debug-url-query-model.js";
export {
  inspectDebugURLQuery,
  canEditDebugURLQuery,
  changeDebugURLQueryValue,
  debugURLQueryBlankState,
  setDebugURLQueryBlankEquality,
  expireLiteralURLQueryRows,
  pruneLiteralURLQueryRows,
} from "./debug-url-query-model.js";

const blankEqualityAction = (state) =>
  state === "true" ? "省略 URL 查询空值的等号" : "保留 URL 查询空值的等号";
const notice = "未启用项保留在本地项目，但不进入实际 URL；不影响下方参数表。";

export function debugURLQueryContents(project, request, esc) {
  const parsed = projectedRows(project, request);
  const issue = project?.literalQueryEditorIssue;
  const diagnosis = issue
    ? uiHTML(
        '<p class="muted" role="status">本地保留的未启用查询项暂不可读；有效 URL 和普通参数仍可编辑。</p>',
      )
    : "";
  if (!parsed) return diagnosis;
  if (parsed.opaque)
    return (
      diagnosis +
      uiHTML(
        '<p class="muted">此 URL 查询无法安全拆分，请直接编辑请求地址。</p><h3>另加的参数表</h3>',
      )
    );
  const editable = canEditDebugURLQuery(project, request);
  const togglable = editable && !issue;
  const blank = debugURLQueryBlankState({
    rows: parsed.rows.filter((row) => row.enabled),
  });
  const enabled = parsed.rows.filter((row) => row.enabled).length;
  const all = enabled === parsed.rows.length;
  const aggregate = togglable
    ? uiHTML`<input type="checkbox" class="debug-literal-query-select-all" aria-label="启用全部 URL 查询项" ${all ? "checked" : ""}>`
    : "";
  return uiHTML`<div class="debug-literal-query-heading"><h3>URL 中的查询</h3>${editable ? uiHTML`<button class="ghost debug-literal-query-equality" type="button" aria-pressed="${blank ?? "false"}" title="${blankEqualityAction(blank)}"${blank === null ? " hidden" : ""}>URL 空值等号</button>` : ""}</div>${diagnosis}<p class="muted">${editable ? notice : "此 URL 查询仅供查看。原有定义及参数表不会改写。"}</p>
  <table class="pairs-table request-pairs-table debug-literal-query-table" aria-label="URL 中的查询"><thead><tr><th scope="col">${aggregate} 参数名</th><th scope="col">编码值</th></tr></thead><tbody>${parsed.rows
    .map(
      ({ key, value, equals, enabled }, index) =>
        `<tr${enabled ? "" : ' class="debug-literal-query-unchecked"'}><td>${togglable ? `<label><input type="checkbox" data-debug-literal-query-enabled="${index}" aria-label="启用 URL 查询项 ${index + 1}：${esc(key)}" ${enabled ? "checked" : ""}><span>${esc(key)}</span></label>` : esc(key)}</td><td><input type="text" spellcheck="false" autocapitalize="off" autocomplete="off" data-debug-literal-query-value="${index}" aria-label="URL 查询值 ${index + 1}：${esc(key)}" aria-describedby="debug-literal-query-error" value="${esc(value)}"${editable && enabled ? "" : " readonly"}>${!equals ? uiHTML('<small class="muted">无等号</small>') : ""}</td></tr>`,
    )
    .join(
      "",
    )}</tbody></table><p id="debug-literal-query-error" role="status" hidden></p><h3>另加的参数表</h3>`;
}

export function bindDebugURLQuery(
  region,
  { project, request, urlField, owns, esc, changed, reject },
) {
  let snapshot = request.url;
  let layout = projectedRows(project, request);
  let pending = null;
  let composing = null;
  function refresh() {
    if (!owns()) return;
    snapshot = request.url;
    layout = projectedRows(project, request);
    pending = null;
    composing = null;
    region.innerHTML = debugURLQueryContents(project, request, esc);
    region.hidden = !region.firstElementChild;
    reflectCheckboxes();
  }
  function reflectCheckboxes() {
    const all = region.querySelector(".debug-literal-query-select-all");
    if (!all) return;
    const count = layout.rows.filter((row) => row.enabled).length;
    all.checked = count === layout.rows.length;
    all.indeterminate = count > 0 && count < layout.rows.length;
  }
  const ownsSnapshot = () =>
    snapshot === request.url &&
    urlField.value === snapshot &&
    layout?.entry === projectedRows(project, request)?.entry;
  function publishRows(rows) {
    let update;
    try {
      update = prepareLiteralQueryRows(project, request, rows);
    } catch (error) {
      reject(error.message);
      return false;
    }
    if (!update) return false;
    const next = update.url;
    if (update.editor) project.literalQueryEditor = update.editor;
    request.url = urlField.value = next;
    snapshot = next;
    layout = projectedRows(project, request);
    changed();
    return true;
  }
  reflectCheckboxes();
  function isProjectedField(node) {
    return (
      owns() &&
      node.closest(".debug-literal-query-origin") === region &&
      node.isConnected &&
      node.matches("[data-debug-literal-query-value]")
    );
  }
  function isEditor(node) {
    return (
      isProjectedField(node) &&
      !node.readOnly &&
      canEditDebugURLQuery(project, request)
    );
  }
  function report(node, invalid) {
    node.setAttribute("aria-invalid", String(invalid));
    const error = region.querySelector("#debug-literal-query-error");
    error.hidden = !invalid;
    error.textContent = invalid
      ? "需输入有效的 URL 编码值，例如 %2B；未应用此输入。"
      : "";
  }
  function reflectBlankEquality(changedIndex) {
    const control = region.querySelector(".debug-literal-query-equality");
    if (!control) return;
    const parsed = { rows: layout.rows.filter((row) => row.enabled) };
    const state = debugURLQueryBlankState(parsed);
    control.hidden = state === null;
    control.setAttribute("aria-pressed", state ?? "false");
    control.title = blankEqualityAction(state);
    const selector =
      changedIndex === undefined
        ? "[data-debug-literal-query-value]"
        : `[data-debug-literal-query-value="${changedIndex}"]`;
    for (const node of region.querySelectorAll(selector)) {
      const row = layout?.rows?.[Number(node.dataset.debugLiteralQueryValue)];
      if (!row) continue;
      const label = node.parentElement.querySelector("small");
      if (row.equals) label?.remove();
      else if (!label) {
        const marker = node.ownerDocument.createElement("small");
        marker.className = "muted";
        marker.textContent = uiText("无等号");
        node.after(marker);
      }
    }
  }
  function edit(event) {
    const node = event.target;
    if (
      !isEditor(node) ||
      event.isComposing ||
      composing === node ||
      !ownsSnapshot()
    )
      return;
    const index = Number(node.dataset.debugLiteralQueryValue);
    const row = layout?.rows?.[index];
    if (!row?.enabled) return;
    const full = literalQueryEffectiveURL(snapshot, layout.rows, true);
    const next = changeDebugURLQueryValue(full, index, node.value);
    pending = next === null ? node : null;
    report(node, pending !== null);
    if (next === null || next === full) return;
    const token = inspectDebugURLQuery(next).tokens[index];
    const rows = layout.rows.map((item, offset) => ({
      token: offset === index ? token : item.token,
      enabled: item.enabled,
    }));
    if (publishRows(rows)) reflectBlankEquality(index);
    else {
      pending = node;
      report(node, true);
    }
  }
  function cancel(node) {
    if (!isEditor(node) || pending !== node) return;
    const row = layout?.rows?.[Number(node.dataset.debugLiteralQueryValue)];
    if (row) node.value = row.value;
    report(node, false);
    pending = null;
  }
  function ownsBlankControl(node) {
    return (
      owns() &&
      node.isConnected &&
      !node.hidden &&
      node.matches(".debug-literal-query-equality") &&
      node.closest(".debug-literal-query-origin") === region &&
      canEditDebugURLQuery(project, request)
    );
  }
  region.addEventListener("click", ({ target }) => {
    const control = target.closest(".debug-literal-query-equality");
    if (
      !control ||
      !ownsBlankControl(control) ||
      pending ||
      composing ||
      !ownsSnapshot()
    )
      return;
    const state = debugURLQueryBlankState({
      rows: layout.rows.filter((row) => row.enabled),
    });
    if (state === null) return;
    const rows = layout.rows.map((row) => ({
      token:
        row.enabled && row.value === ""
          ? row.key + (state === "true" ? "" : "=")
          : row.token,
      enabled: row.enabled,
    }));
    if (publishRows(rows)) reflectBlankEquality();
  });
  const ownsCheckbox = (node) =>
    owns() &&
    !project.literalQueryEditorIssue &&
    node.isConnected &&
    node.matches(
      ".debug-literal-query-select-all, [data-debug-literal-query-enabled]",
    ) &&
    node.closest(".debug-literal-query-origin") === region &&
    canEditDebugURLQuery(project, request);
  region.addEventListener("change", ({ target }) => {
    if (!ownsCheckbox(target)) return;
    const selector = target.matches(".debug-literal-query-select-all")
      ? ".debug-literal-query-select-all"
      : `[data-debug-literal-query-enabled="${Number(target.dataset.debugLiteralQueryEnabled)}"]`;
    if (!ownsSnapshot() || pending || composing) {
      refresh();
      return;
    }
    const index = target.matches(".debug-literal-query-select-all")
      ? -1
      : Number(target.dataset.debugLiteralQueryEnabled);
    const rows = layout.rows.map((row, offset) => ({
      token: row.token,
      enabled: index === -1 || offset === index ? target.checked : row.enabled,
    }));
    if (
      rows.some((row, i) => row.enabled !== layout.rows[i].enabled) &&
      publishRows(rows)
    ) {
      refresh();
      region.querySelector(selector)?.focus({ preventScroll: true });
    } else {
      if (index >= 0) target.checked = layout.rows[index].enabled;
      reflectCheckboxes();
    }
  });
  region.addEventListener("input", edit);
  region.addEventListener("compositionstart", ({ target }) => {
    if (isEditor(target)) composing = target;
  });
  region.addEventListener("compositionend", (event) => {
    if (composing === event.target) composing = null;
    edit(event);
  });
  region.addEventListener("focusout", (event) => cancel(event.target));
  region.addEventListener("keydown", (event) => {
    const control =
      ownsBlankControl(event.target) || ownsCheckbox(event.target);
    if (!control && !isProjectedField(event.target)) return;
    if (
      (event.ctrlKey || event.metaKey) &&
      (event.key === "Enter" ||
        (event.key.toLowerCase() === "s" &&
          (event.isComposing ||
            event.target === pending ||
            event.target === composing)))
    ) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (control) return;
    if (
      !isEditor(event.target) ||
      event.isComposing ||
      event.target === composing
    )
      return;
    if (event.key === "Escape" && event.target === pending) {
      event.preventDefault();
      event.stopPropagation();
      cancel(event.target);
    }
    if (event.key === "Enter" && !(event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      edit(event);
    }
  });
  return refresh;
}
