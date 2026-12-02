import { icon } from "./icons.js";
import { uiHTML, uiText } from "./workbench-language.js";

export function socketIOListenerRows(events, stored = []) {
  const selected = new Set(events ?? []);
  const rows = stored.map((row) => ({
    ...row,
    enabled: row.enabled && (events == null || selected.has(row.name)),
  }));
  const represented = new Set(socketIOListenerNames(rows));
  for (const name of selected) {
    if (represented.has(name)) continue;
    const row = rows.find((entry) => entry.name === name);
    if (row) row.enabled = true;
    else rows.push({ name, description: "", enabled: true });
  }
  return rows;
}

export function socketIOListenerNames(rows) {
  return [
    ...new Set(
      rows
        .filter((row) => row.enabled && row.name.trim())
        .map((row) => row.name),
    ),
  ];
}

export function sameSocketIOListeners(left, right) {
  return (
    left === right ||
    (Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((event) => right.includes(event)))
  );
}

export function socketIOListenerHTML(state, esc, disabled) {
  const all = state.eventsText === "null";
  const rows = state.listenerRows;
  const visible =
    rows.length < 200
      ? [...rows, { name: "", description: "", enabled: false }]
      : rows;
  const session = state.session;
  const live =
    session?.state === "open" && Object.hasOwn(session, "listeningEvents");
  const applying = state.pending?.kind === "watch";
  const applied =
    live &&
    sameSocketIOListeners(
      session.listeningEvents,
      JSON.parse(state.eventsText),
    );
  const listening = !live
    ? ""
    : session.listeningEvents === null
      ? uiText("当前连接监听全部事件")
      : uiText("当前连接监听 {count} 个事件", {
          count: session.listeningEvents.length,
        });

  return uiHTML`<div id="socketio-listeners" class="wire-listener-editor">
    <div class="wire-listener-controls">
      <label><input id="socketio-listen-all" type="checkbox" ${all ? "checked" : ""} ${disabled}>监听全部事件</label>
      ${live ? uiHTML`<span role="status">${esc(applying ? uiText("正在切换监听") : listening)}</span>` : ""}
      ${live ? uiHTML`<button id="socketio-apply-listeners" type="button" ${applied ? "hidden" : ""} ${disabled}>应用到当前连接</button>` : ""}
    </div>
    <table class="wire-listeners-table" aria-label="Socket.IO 监听事件">
      <thead><tr><th scope="col"><span class="wire-visually-hidden">顺序</span></th><th scope="col">事件名</th><th scope="col">监听</th><th scope="col">事件描述</th><th scope="col"><span class="wire-visually-hidden">操作</span></th></tr></thead>
      <tbody>${visible
        .map((row, index) => {
          const number = index + 1;
          const label = esc(uiText("监听事件 {index}", { index: number }));
          const remove = esc(uiText("移除事件 {index}", { index: number }));
          const reorder = esc(uiText("移动事件 {index}", { index: number }));
          const moveHelp = esc(uiText("拖动行，或使用上下方向键"));
          const name = esc(uiText("事件名 {index}", { index: number }));
          const description = esc(
            uiText("事件描述 {index}", { index: number }),
          );
          return `<tr data-socketio-listener="${index}">
          <td>${index < rows.length ? `<button id="socketio-listener-move-${index}" data-listener-move type="button" class="ghost" draggable="true" aria-label="${reorder}" title="${moveHelp}" ${disabled}><span aria-hidden="true">⠿</span></button>` : ""}</td>
          <td><input id="socketio-listener-name-${index}" data-listener-field="name" aria-label="${name}" value="${esc(row.name)}" maxlength="128" autocomplete="off" ${disabled}></td>
          <td><input id="socketio-listener-enabled-${index}" data-listener-field="enabled" type="checkbox" role="switch" class="setting-toggle" aria-label="${label}" ${row.enabled ? "checked" : ""} ${all || !row.name.trim() || disabled ? "disabled" : ""}></td>
          <td><textarea id="socketio-listener-note-${index}" data-listener-field="description" aria-label="${description}" rows="1" maxlength="8192" ${disabled}>\n${esc(row.description)}</textarea></td>
          <td>${index < rows.length ? `<button id="socketio-listener-remove-${index}" data-listener-remove type="button" class="ghost" aria-label="${remove}" title="${remove}" ${disabled}>${icon("close")}</button>` : ""}</td>
        </tr>`;
        })
        .join("")}</tbody>
    </table>
  </div>`;
}

export function bindSocketIOListenerEditor(
  root,
  state,
  controller,
  { error, onChange, assertCurrent },
) {
  const panel = root.querySelector("#socketio-listeners");
  if (!panel) return;
  const all = panel.querySelector("#socketio-listen-all");
  const applyButton = panel.querySelector("#socketio-apply-listeners");
  const indexOf = (control) =>
    Number(
      control.closest("[data-socketio-listener]").dataset.socketioListener,
    );
  function update(control) {
    const index = indexOf(control);
    const field = control.dataset.listenerField;
    const value = field === "enabled" ? control.checked : control.value;
    const previous = state.listenerRows;
    const row = previous[index] ?? {
      name: "",
      description: "",
      enabled: false,
    };
    const next = previous.slice();
    next[index] = { ...row, [field]: value };
    controller.editListeners(next, all.checked);
    return index === previous.length;
  }

  async function apply(change, focusId) {
    try {
      change();
      await controller.applyListeners();
    } catch (failure) {
      error(failure);
    } finally {
      try {
        assertCurrent();
        const doc = root.ownerDocument;
        if (doc.activeElement === doc.body) {
          const target = doc.getElementById(focusId);
          (target && !target.hidden
            ? target
            : doc.getElementById(all.id)
          )?.focus({ preventScroll: true });
        }
      } catch {}
    }
  }

  all.onchange = () =>
    void apply(
      () => controller.editListeners(state.listenerRows, all.checked),
      all.id,
    );
  for (const control of panel.querySelectorAll("[data-listener-field]")) {
    if (control.dataset.listenerField === "enabled") {
      control.onchange = () => void apply(() => update(control), control.id);
      continue;
    }
    control.oninput = () => {
      try {
        if (update(control)) return onChange?.(true);
        if (control.dataset.listenerField === "name")
          control.closest("tr").querySelector("[role=switch]").disabled =
            all.checked || !control.value.trim();
        if (applyButton)
          applyButton.hidden = sameSocketIOListeners(
            state.session?.listeningEvents,
            JSON.parse(state.eventsText),
          );
      } catch (failure) {
        error(failure);
      }
    };
  }
  function move(from, to) {
    if (to === from || to < 0 || to >= state.listenerRows.length) return;
    try {
      const rows = state.listenerRows.slice();
      const [row] = rows.splice(from, 1);
      rows.splice(to, 0, row);
      controller.editListeners(rows, all.checked);
      onChange?.();
      root.ownerDocument
        .getElementById("socketio-listener-move-" + to)
        ?.focus();
    } catch (failure) {
      error(failure);
    }
  }
  let dragging;
  for (const handle of panel.querySelectorAll("[data-listener-move]")) {
    const index = indexOf(handle);
    handle.ondragstart = (event) => {
      dragging = index;
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", handle.id);
    };
    handle.ondragend = () => {
      dragging = undefined;
    };
    handle.onkeydown = (event) => {
      if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      move(index, index + (event.key === "ArrowUp" ? -1 : 1));
    };
  }
  for (const row of panel.querySelectorAll("[data-socketio-listener]")) {
    const index = indexOf(row);
    row.ondragover = (event) => {
      if (dragging !== undefined && index < state.listenerRows.length)
        event.preventDefault();
    };
    row.ondrop = (event) => {
      if (dragging === undefined) return;
      event.preventDefault();
      move(dragging, index);
      dragging = undefined;
    };
  }
  for (const remove of panel.querySelectorAll("[data-listener-remove]")) {
    const index = indexOf(remove);
    remove.onclick = () =>
      void apply(
        () =>
          controller.editListeners(
            state.listenerRows.filter((_, i) => i !== index),
            all.checked,
          ),
        "socketio-listener-name-" +
          Math.min(index, state.listenerRows.length - 1),
      );
  }
  if (applyButton)
    applyButton.onclick = () => void apply(() => {}, applyButton.id);
}
