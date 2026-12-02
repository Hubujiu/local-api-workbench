import { uiHTML, uiText } from "./workbench-language.js";
import { icon } from "./icons.js";
import { folderDisplayPath } from "./folder-tree.js";

export function recycleBinEntries(project, projects) {
  const history = project.apiResourceTrash?.batches || [];
  const batches = history.filter((batch) => !batch.restoredAt);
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
  const latestBatch = new Map(
    history.flatMap((batch) =>
      (batch.requestIds || []).map((id) => [id, batch]),
    ),
  );
  const batchedRequests = new Set(
    supportedBatches.flatMap((batch) =>
      batch.requestIds.filter(
        (id) =>
          latestBatch.get(id) === batch &&
          requestById.get(id)?.deletedAt === batch.deletedAt,
      ),
    ),
  );

  return [
    ...supportedBatches.map((batch) => {
      const names = new Map([
        ...batch.documents.map((item) => [item.id, item.title]),
        ...(batch.protocolDefinitions || []).map(({ definition }) => [
          definition.id,
          definition.name,
        ]),
      ]);
      const folderSettings = {
        folderDisplayNames: {
          ...project.settings?.folderDisplayNames,
          ...batch.folderSettings?.folderDisplayNames,
        },
      };
      const labels = batch.selectedTargetIds.map((id) =>
        id.startsWith("folder:")
          ? folderDisplayPath(id.slice(7), folderSettings)
          : names.get(id) || requestById.get(id)?.name || id,
      );
      const count =
        batch.requestIds.length +
        batch.documents.length +
        (batch.protocolDefinitions?.length || 0);
      const children = (batch.protocolDefinitions || [])
        .filter(
          ({ tcpWorkspaces }) =>
            tcpWorkspaces?.parentId &&
            batch.selectedTargetIds.includes(tcpWorkspaces.parentId),
        )
        .map(({ definition }) => definition.name);
      return {
        ...(children.length ? { children } : {}),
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
        detail: "归档项目 · 仅可恢复",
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
  { opener, findOpener, entries, restore, purge },
) {
  if (dialog.open) return;
  dialog.innerHTML = uiHTML`<form method="dialog" class="empty-trash-form">
    <header><h2 id="empty-trash-heading">回收站</h2><button type="submit" value="close" class="icon-close-btn" aria-label="关闭" autofocus>${icon("close")}</button></header>
    <div class="trash-items">
      <section class="trash-browser" aria-label="回收站内容">
        <div class="trash-filters" hidden>
          <input type="search" id="trash-search" placeholder="搜索目录或接口" aria-label="搜索回收站">
          <label><input type="checkbox" id="trash-select-all" aria-label="全选本页"> 全选本页</label>
          <output id="trash-selection-count" aria-live="polite"></output>
        </div>
        <div class="trash-list"></div>
        <footer class="trash-actions" hidden>
          <nav aria-label="回收站分页" class="trash-pages"><span id="trash-page-info"></span><button type="button" id="trash-prev" aria-label="上一页">‹</button><button type="button" id="trash-next" aria-label="下一页">›</button><select id="trash-page-size" aria-label="每页条数"><option value="10">10 条/页</option><option value="20">20 条/页</option><option value="50">50 条/页</option><option value="100">100 条/页</option></select></nav>
          <button type="button" id="trash-clear">清空回收站</button>
          <button type="button" class="danger" id="trash-delete" disabled>彻底删除</button>
          <button type="button" class="primary" id="trash-restore-selection" disabled>恢复所选</button>
        </footer>
      </section>
      <section class="trash-confirm" role="alertdialog" aria-modal="true" aria-describedby="trash-confirm-message" aria-labelledby="trash-confirm-heading" hidden>
        <h3 id="trash-confirm-heading">恢复回收站资源</h3>
        <p id="trash-confirm-message"></p>
        <div><button type="button" id="trash-confirm-cancel">取消</button><button type="button" id="trash-confirm-submit" class="primary">确认恢复</button></div>
      </section>
    </div>
    <p class="trash-feedback field-error" role="alert" hidden></p>
  </form>`;
  const body = dialog.querySelector(".trash-items");
  const closeButton = dialog.querySelector("header button");
  const feedback = dialog.querySelector(".trash-feedback");
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const browser = body.querySelector(".trash-browser");
  const list = body.querySelector(".trash-list");
  const filters = body.querySelector(".trash-filters");
  const actions = body.querySelector(".trash-actions");
  const search = body.querySelector("#trash-search");
  const all = body.querySelector("#trash-select-all");
  const count = body.querySelector("#trash-selection-count");
  const restoreSelection = body.querySelector("#trash-restore-selection");
  const clear = body.querySelector("#trash-clear");
  const deleteSelected = body.querySelector("#trash-delete");
  const pageSize = body.querySelector("#trash-page-size");
  const previousPage = body.querySelector("#trash-prev");
  const nextPage = body.querySelector("#trash-next");
  const confirmation = body.querySelector(".trash-confirm");
  const cancel = body.querySelector("#trash-confirm-cancel");
  const confirm = body.querySelector("#trash-confirm-submit");
  const selection = new Set();
  const key = (entry) => entry.kind + ":" + entry.id;
  let rows = [],
    targets = [],
    confirmationOpener,
    pending = false,
    operation = "restore",
    pageNumber = 1;

  function updateSelection() {
    const checked = rows.filter((entry) => selection.has(key(entry))).length;
    all.disabled = !rows.length;
    all.checked = rows.length > 0 && checked === rows.length;
    all.indeterminate = checked > 0 && checked < rows.length;
    for (const input of list.querySelectorAll("[data-trash-select]"))
      input.checked = selection.has(
        key(rows[Number(input.dataset.trashSelect)]),
      );
    count.textContent = "已选 " + selection.size + " 项";
    restoreSelection.disabled = !selection.size;
    const removable = entries().filter((entry) => entry.kind !== "project");
    clear.disabled = !removable.length;
    deleteSelected.disabled = !removable.some((entry) =>
      selection.has(key(entry)),
    );
  }

  function draw() {
    const current = entries();
    const present = new Set(current.map(key));
    for (const id of selection) if (!present.has(id)) selection.delete(id);
    filters.hidden = actions.hidden = !current.length;
    if (!current.length) {
      rows = [];
      list.innerHTML = uiHTML`<div class="empty-trash-content"><div>${icon("body-empty")}<p id="empty-trash-description">暂无可在此恢复的接口或归档项目</p></div></div>`;
      dialog.setAttribute("aria-describedby", "empty-trash-description");
      updateSelection();
      return;
    }
    dialog.removeAttribute("aria-describedby");
    const query = search.value.trim().toLocaleLowerCase();
    const matching = current.filter((entry) =>
      entry.name.toLocaleLowerCase().includes(query),
    );
    const size = Number(pageSize.value);
    const pages = Math.max(1, Math.ceil(matching.length / size));
    pageNumber = Math.min(pageNumber, pages);
    rows = matching.slice((pageNumber - 1) * size, pageNumber * size);
    body.querySelector("#trash-page-info").textContent =
      `共 ${matching.length} 项 · ${pageNumber}/${pages}`;
    previousPage.disabled = pageNumber <= 1;
    nextPage.disabled = pageNumber >= pages;
    if (!rows.length) {
      list.innerHTML =
        uiHTML('<p class="trash-no-results" role="status">没有符合搜索的资源</p>');
      updateSelection();
      return;
    }
    const items = document.createElement("ul");
    for (const [index, entry] of rows.entries()) {
      const row = document.createElement("li");
      row.className = "trash-row";
      row.innerHTML = uiHTML`<input type="checkbox" data-trash-select="${index}"><span class="trash-symbol" aria-hidden="true">${icon(entry.kind === "request" ? "protocol-http" : "folder")}</span><div><strong></strong><small></small></div><button type="button" data-trash-restore="${index}">恢复</button>`;
      row
        .querySelector("input")
        .setAttribute("aria-label", "选择 " + entry.name);
      row.querySelector("strong").textContent = entry.name;
      row.querySelector("small").textContent = [entry.method, entry.detail]
        .filter(Boolean)
        .join(" · ");
      if (entry.children?.length) {
        const details = document.createElement("details");
        const summary = document.createElement("summary");
        summary.textContent =
          uiText("TCP 子方法") + " (" + entry.children.length + ")";
        details.append(summary);
        const children = document.createElement("ul");
        for (const name of entry.children) {
          const child = document.createElement("li");
          child.textContent = name;
          children.append(child);
        }
        details.append(children);
        row.querySelector("strong").parentElement.append(details);
      }
      const button = row.querySelector("button");
      button.setAttribute("aria-label", "恢复 " + entry.name);
      if (entry.kind === "request") button.dataset.restore = entry.id;
      if (entry.kind === "project") button.dataset.restoreProject = entry.id;
      items.append(row);
    }
    list.replaceChildren(items);
    updateSelection();
  }

  function askAction(items, trigger, action = "restore") {
    if (!items.length || pending) return;
    operation = action;
    targets = items;
    confirmationOpener = trigger;
    feedback.hidden = true;
    const destructive = action !== "restore";
    body.querySelector("#trash-confirm-heading").textContent =
      uiText(action === "clear"
        ? "确定清空吗？"
        : destructive
          ? "是否确定删除？"
          : "恢复回收站资源");
    confirm.textContent = uiText(destructive ? "确定" : "确认恢复");
    confirm.className = destructive ? "danger" : "primary";
    body.querySelector("#trash-confirm-message").textContent = destructive
      ? `将彻底删除当前项目${action === "clear" ? "回收站内全部" : "选中的"} ${items.length} 项资源。此操作不可撤销。`
      : items.length === 1
        ? "将恢复「" + items[0].name + "」。"
        : "将逐项恢复选中的 " + items.length + " 项资源。";
    browser.inert = true;
    closeButton.disabled = true;
    confirmation.hidden = false;
    (destructive ? confirm : cancel).focus({ preventScroll: true });
  }

  function backToList(refresh = false) {
    confirmation.hidden = true;
    browser.inert = false;
    closeButton.disabled = false;
    targets = [];
    if (refresh) draw();
    const focus =
      confirmationOpener?.isConnected && !confirmationOpener.disabled
        ? confirmationOpener
        : !filters.hidden
          ? search
          : closeButton;
    focus.focus({ preventScroll: true });
  }

  function close(event) {
    event.preventDefault();
    if (pending) return;
    if (!confirmation.hidden && event.type === "cancel") {
      backToList();
      return;
    }
    if (event.type === "submit" && event.submitter?.value !== "close") return;
    listeners.abort();
    dialog.close();
    (opener.isConnected ? opener : findOpener())?.focus({
      preventScroll: true,
    });
  }
  dialog.addEventListener("cancel", close, options);
  dialog.addEventListener("submit", close, options);
  function firstPage() {
    pageNumber = 1;
    draw();
  }
  search.addEventListener("input", firstPage, options);
  pageSize.addEventListener("change", firstPage, options);
  previousPage.addEventListener(
    "click",
    () => {
      pageNumber--;
      draw();
    },
    options,
  );
  nextPage.addEventListener(
    "click",
    () => {
      pageNumber++;
      draw();
    },
    options,
  );

  all.addEventListener(
    "change",
    () => {
      for (const entry of rows)
        if (all.checked) selection.add(key(entry));
        else selection.delete(key(entry));
      updateSelection();
    },
    options,
  );
  list.addEventListener(
    "change",
    (event) => {
      const input = event.target.closest("[data-trash-select]");
      if (!input) return;
      const id = key(rows[Number(input.dataset.trashSelect)]);
      if (input.checked) selection.add(id);
      else selection.delete(id);
      updateSelection();
    },
    options,
  );
  list.addEventListener(
    "click",
    (event) => {
      const button = event.target.closest("[data-trash-restore]");
      if (button)
        askAction([rows[Number(button.dataset.trashRestore)]], button);
    },
    options,
  );
  restoreSelection.addEventListener(
    "click",
    () => {
      askAction(
        entries().filter((entry) => selection.has(key(entry))),
        restoreSelection,
      );
    },
    options,
  );
  clear.addEventListener(
    "click",
    () => {
      askAction(
        entries().filter((item) => item.kind !== "project"),
        clear,
        "clear",
      );
    },
    options,
  );
  deleteSelected.addEventListener(
    "click",
    () => {
      askAction(
        entries().filter(
          (item) => item.kind !== "project" && selection.has(key(item)),
        ),
        deleteSelected,
        "delete",
      );
    },
    options,
  );
  cancel.addEventListener("click", () => backToList(), options);
  confirm.addEventListener(
    "click",
    async () => {
      if (pending || !targets.length) return;
      pending = confirm.disabled = cancel.disabled = true;
      closeButton.disabled = true;
      confirm.textContent = operation === "restore" ? "正在恢复…" : "正在删除…";
      try {
        if (operation !== "restore") {
          await purge(targets);
          feedback.setAttribute("role", "status");
          feedback.classList.remove("field-error");
          feedback.textContent =
            operation === "clear"
              ? "当前项目回收站已清空"
              : "已彻底删除 " + targets.length + " 项";
          feedback.hidden = false;
        } else
          for (const entry of targets) {
            await restore(entry);
            if (entries().some((item) => key(item) === key(entry))) break;
            selection.delete(key(entry));
          }
      } catch (error) {
        feedback.setAttribute("role", "alert");
        feedback.classList.add("field-error");
        feedback.textContent = error.message;
        feedback.hidden = false;
      } finally {
        pending = confirm.disabled = cancel.disabled = false;
        closeButton.disabled = false;
        backToList(true);
      }
    },
    options,
  );
  draw();
  dialog.showModal();
}
