import { icon } from "./icons.js";
import { uiHTML, uiText } from "./workbench-language.js";

export function grpcMetadataEditorHTML(rows, esc, disabled) {
  const visible =
    rows.length < 100
      ? [...rows, { key: "", enabled: true, description: "" }]
      : rows;
  return uiHTML`<div id="grpc-metadata-editor">
    <div class="grpc-metadata-scroll">
    <table class="grpc-metadata-table" aria-label="请求 Metadata">
      <thead><tr>
        <th scope="col"><input id="grpc-metadata-select-all" type="checkbox" aria-label="切换全部 Metadata" ${rows.every(({ enabled }) => enabled) ? "checked" : ""} ${!rows.length || disabled ? "disabled" : ""}></th>
        <th scope="col"><span class="wire-visually-hidden">顺序</span></th>
        <th scope="col">参数名</th><th scope="col">参数值</th><th scope="col">描述</th>
        <th scope="col"><span class="wire-visually-hidden">操作</span></th>
      </tr></thead>
      <tbody>${visible
        .map((row, index) => {
          const added = index < rows.length;
          const label = (source) => esc(uiText(source, { index: index + 1 }));
          return `<tr data-grpc-metadata-row="${index}">
            <td><input id="grpc-meta-enabled-${index}" type="checkbox" data-grpc-meta-field="enabled" aria-label="${label("启用 Metadata {index}")}" ${row.enabled ? "checked" : ""} ${!added || disabled ? "disabled" : ""}></td>
            <td>${added ? `<button id="grpc-meta-move-${index}" class="ghost" type="button" data-grpc-meta-move draggable="true" aria-label="${label("移动 Metadata {index}")}" ${disabled}><span aria-hidden="true">⠿</span></button>` : ""}</td>
            <td><input id="grpc-meta-key-${index}" data-grpc-meta-field="key" aria-label="${label("Metadata 名称 {index}")}" value="${esc(row.key)}" maxlength="128" autocomplete="off" spellcheck="false" ${disabled}></td>
            <td><input id="grpc-meta-value-${index}" data-grpc-meta-field="value" aria-label="${label("Metadata 临时值 {index}")}" value="${esc(row.value ?? "")}" ${row.key.toLowerCase().endsWith("-bin") ? 'placeholder="Base64"' : ""} maxlength="8192" autocomplete="off" spellcheck="false" ${disabled}></td>
            <td><input id="grpc-meta-description-${index}" data-grpc-meta-field="description" aria-label="${label("Metadata 说明 {index}")}" value="${esc(row.description)}" maxlength="8192" ${disabled}></td>
            <td>${added ? `<button type="button" class="ghost" data-grpc-meta-remove aria-label="${label("移除 Metadata {index}")}" ${disabled}>${icon("close")}</button>` : ""}</td>
          </tr>`;
        })
        .join("")}</tbody>
    </table>
    </div>
    <p class="muted">名称、说明和勾选状态随方法保存。启用项的值在当前调用面板填写，离开面板即清除。</p>
  </div>`;
}

export function bindGrpcMetadataEditor(root, state, edit, { error, onChange }) {
  const panel = root.querySelector("#grpc-metadata-editor");
  if (!panel) return;
  const selectAll = panel.querySelector("#grpc-metadata-select-all");
  const document = root.ownerDocument;
  const indexOf = (control) =>
    Number(control.closest("[data-grpc-metadata-row]").dataset.grpcMetadataRow);
  const refresh = (focus) => {
    onChange?.(true);
    if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  };
  const handle = (fn) => {
    try {
      fn();
    } catch (failure) {
      error(failure);
    }
  };
  const apply = (control) => {
    const field = control.dataset.grpcMetaField;
    const index = indexOf(control);
    const rows = state.metadataRows.slice();
    const added = index === rows.length;
    if (added && (!control.value || rows.length >= 100)) return;
    const current = rows[index] ?? { key: "", description: "", enabled: true };
    rows[index] = {
      ...current,
      [field]: field === "enabled" ? control.checked : control.value,
    };
    edit(rows, added || field !== "value");
    if (added) refresh();
    else selectAll.checked = rows.every(({ enabled }) => enabled);
  };
  panel.oninput = (event) => {
    if (
      event.target.matches("input[data-grpc-meta-field]:not([type=checkbox])")
    )
      handle(() => apply(event.target));
  };
  panel.onchange = (event) => {
    if (event.target === selectAll) {
      handle(() => {
        const enabled = selectAll.checked;
        edit(
          state.metadataRows.map((row) => ({ ...row, enabled })),
          true,
        );
        for (const checkbox of panel.querySelectorAll(
          '[data-grpc-meta-field="enabled"]:enabled',
        ))
          checkbox.checked = enabled;
      });
    } else if (event.target.matches('[data-grpc-meta-field="enabled"]'))
      handle(() => apply(event.target));
  };
  panel.onclick = (event) => {
    const remove = event.target.closest("[data-grpc-meta-remove]");
    if (!remove) return;
    handle(() => {
      const index = indexOf(remove);
      edit(
        state.metadataRows.filter((_, i) => i !== index),
        true,
      );
      refresh("grpc-meta-key-" + index);
    });
  };
  const move = (from, to) => {
    if (to === from || to < 0 || to >= state.metadataRows.length) return;
    handle(() => {
      const rows = state.metadataRows.slice();
      const [row] = rows.splice(from, 1);
      rows.splice(to, 0, row);
      edit(rows, true);
      refresh("grpc-meta-move-" + to);
    });
  };
  panel.onkeydown = (event) => {
    if (
      !event.target.matches("[data-grpc-meta-move]") ||
      !["ArrowUp", "ArrowDown"].includes(event.key)
    )
      return;
    event.preventDefault();
    const index = indexOf(event.target);
    move(index, index + (event.key === "ArrowUp" ? -1 : 1));
  };
  let dragging;
  panel.ondragstart = (event) => {
    const handle = event.target.closest("[data-grpc-meta-move]");
    if (!handle || handle.disabled) return;
    dragging = indexOf(handle);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", handle.id);
  };
  panel.ondragover = (event) => {
    const row = event.target.closest("[data-grpc-metadata-row]");
    if (
      row &&
      dragging !== undefined &&
      indexOf(row) < state.metadataRows.length
    )
      event.preventDefault();
  };
  panel.ondrop = (event) => {
    const row = event.target.closest("[data-grpc-metadata-row]");
    if (!row || dragging === undefined) return;
    event.preventDefault();
    move(dragging, indexOf(row));
    dragging = undefined;
  };
  panel.ondragend = () => {
    dragging = undefined;
  };
}
