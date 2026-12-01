import { icon } from "./icons.js";

export function recycleBinEntries(project, projects) {
  const batches = (project.apiResourceTrash?.batches || []).filter(
    (batch) => !batch.restoredAt,
  );
  const graph = project.settings?.nativeInheritance;
  const nativeFolders = new Set(
    graph?.folderLifecycle?.records
      ?.filter((record) => record.state === "recycled")
      .map((record) => record.batchId),
  );
  const supportedBatches = batches.filter(
    (batch) => !graph || nativeFolders.has(batch.id),
  );
  const requestById = new Map(project.requests.map((item) => [item.id, item]));
  const batchedRequests = new Set(
    supportedBatches.flatMap((batch) => batch.requestIds),
  );
  return [
    ...supportedBatches.map((batch) => {
      const names = new Map(
        batch.documents.map((item) => [item.id, item.title]),
      );
      const labels = batch.selectedTargetIds.map((id) =>
        id.startsWith("folder:")
          ? id.slice(7)
          : names.get(id) || requestById.get(id)?.name || id,
      );
      const count = batch.requestIds.length + batch.documents.length;
      return {
        kind: "batch",
        id: batch.id,
        name: labels.join("、"),
        detail: count
          ? count + " 项 · " + dateLabel(batch.deletedAt)
          : dateLabel(batch.deletedAt),
      };
    }),
    ...project.requests
      .filter((item) => item.deletedAt && !batchedRequests.has(item.id))
      .map((item) => ({
        kind: "request",
        id: item.id,
        name: item.name,
        detail: dateLabel(item.deletedAt),
        method: item.method,
      })),
    ...projects
      .filter((item) => item.archived)
      .map((item) => ({
        kind: "project",
        id: item.id,
        name: item.name,
        detail: "归档项目",
      })),
  ];
}

function dateLabel(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("zh-CN", { hour12: false });
}

export function openRecycleBin(
  dialog,
  { opener, findOpener, entries, restore },
) {
  if (dialog.open) return;
  dialog.innerHTML = `<form method="dialog" class="empty-trash-form"><header><h2 id="empty-trash-heading">回收站</h2><button type="submit" value="close" class="icon-close-btn" aria-label="关闭" autofocus>${icon("close")}</button></header><div class="trash-items"></div><p class="trash-feedback field-error" role="alert" hidden></p></form>`;
  const body = dialog.querySelector(".trash-items");
  const feedback = dialog.querySelector(".trash-feedback");
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  let rows,
    pending = false;
  function draw() {
    rows = entries();
    if (!rows.length) {
      body.innerHTML = `<div class="empty-trash-content"><div>${icon("body-empty")}<p id="empty-trash-description">暂无可在此恢复的接口或归档项目</p></div></div>`;
      dialog.setAttribute("aria-describedby", "empty-trash-description");
      return;
    }
    dialog.removeAttribute("aria-describedby");
    const list = document.createElement("ul");
    for (const [index, entry] of rows.entries()) {
      const row = document.createElement("li");
      row.className = "trash-row";
      row.innerHTML = `<span class="trash-symbol" aria-hidden="true">${icon(entry.kind === "request" ? "protocol-http" : "folder")}</span><div><strong></strong><small></small></div><button type="button" data-trash-restore="${index}">恢复</button>`;
      row.querySelector("strong").textContent = entry.name;
      row.querySelector("small").textContent = [entry.method, entry.detail]
        .filter(Boolean)
        .join(" · ");
      const button = row.querySelector("button");
      button.setAttribute("aria-label", "恢复 " + entry.name);
      if (entry.kind === "request") button.dataset.restore = entry.id;
      if (entry.kind === "project") button.dataset.restoreProject = entry.id;
      list.append(row);
    }
    body.replaceChildren(list);
  }
  function close(event) {
    event.preventDefault();
    listeners.abort();
    dialog.close();
    (opener.isConnected ? opener : findOpener())?.focus({
      preventScroll: true,
    });
  }
  dialog.addEventListener("cancel", close, options);
  dialog.addEventListener("submit", close, options);
  body.addEventListener(
    "click",
    async (event) => {
      const button = event.target.closest("[data-trash-restore]");
      if (!button || pending) return;
      pending = true;
      feedback.hidden = true;
      for (const action of body.querySelectorAll("button"))
        action.disabled = true;
      try {
        await restore(rows[Number(button.dataset.trashRestore)]);
        if (listeners.signal.aborted) return;
        draw();
        const actions = [...body.querySelectorAll("button")];
        (
          actions[Number(button.dataset.trashRestore)] ||
          actions.at(-1) ||
          dialog.querySelector("header button")
        ).focus();
      } catch (error) {
        if (listeners.signal.aborted) return;
        feedback.textContent = error.message;
        feedback.hidden = false;
        for (const action of body.querySelectorAll("button"))
          action.disabled = false;
        button.focus();
      } finally {
        pending = false;
      }
    },
    options,
  );
  draw();
  dialog.showModal();
}
