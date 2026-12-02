import { uiHTML, uiText } from "./workbench-language.js";
import { workspaceTreeItems } from "./api-sidebar-tree.js";
import { folderDisplayPath } from "./folder-tree.js";
import { documentCounts } from "./workspace-document.js";
import { markdownEdit, markdownTools } from "./design-markdown.js";
import { insertTextareaText } from "./textarea-edit-history.js";
import { workspaceMarkdownIcon } from "./workspace-markdown-icons.js";
import { bindWorkspaceDocumentScroll } from "./workspace-document-scroll.js";
import { bindLocalDocumentImage } from "./document-local-image.js";
import { authPanel } from "./auth-view.js";
import { directoryParameterTypes, validateGlobalParameters } from "./global-parameters.js";
import { renderMarkdown } from "./vendor/markdown-renderer.js";
import { icon } from "./icons.js";
import { interfaceDefaultStatus, interfaceStatuses } from "./resource-view.js";

const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

function iconButton(symbol, label, attributes) {
  return `<button type="button" class="ghost" aria-label="${uiText(label)}" title="${uiText(label)}" ${attributes}>${icon(symbol)}</button>`;
}

export function directoryDescriptionHTML(tab) {
  const tools = markdownTools
    .map(
      ([key, , label]) =>
        `<button type="button" class="ghost" data-directory-markdown="${key}" title="${uiText(label)}" aria-label="${uiText(label)}">${workspaceMarkdownIcon(key)}</button>` +
        (key === "link"
          ? uiHTML`<button type="button" class="ghost" id="directory-image" title="插入本地图片" aria-label="插入本地图片">${workspaceMarkdownIcon("image")}</button>`
          : ""),
    )
    .join("");
  const views = [
    ["source", "helper-pane-right", "仅编辑"],
    ["both", "helper-rail-left", "双栏"],
    ["preview", "▧", "仅预览"],
  ];
  return uiHTML`<section class="directory-description workspace-document-editor" data-description-view="${tab.descriptionView || "both"}" aria-label="目录说明">
    <div class="workspace-document-toolbar" role="group" aria-label="目录 Markdown 工具">${tools}<div class="directory-description-views">${views
      .map(([mode, symbol, label]) =>
        iconButton(symbol, label, `data-description-view-mode="${mode}"`),
      )
      .join(
        "",
      )}${iconButton("editor-expand", "全屏编辑", 'id="directory-zoom" aria-pressed="false"')}</div></div>
    <input id="directory-image-file" type="file" accept="image/png,image/jpeg" hidden>
    <div class="workspace-document-panes">
      <textarea data-wire-field="description" aria-label="目录 Markdown 正文" spellcheck="false">\n${esc(tab.description)}</textarea>
      <article class="markdown-content workspace-document-preview" id="directory-description-preview" aria-label="说明预览" tabindex="0">${renderMarkdown(tab.description || "")}</article>
    </div>
    <footer class="workspace-document-footer"><small id="directory-description-count">${documentCounts(tab.description || "")}</small><div class="workspace-document-scroll-actions"><label><input id="directory-description-sync" type="checkbox"${tab.descriptionSync === false ? "" : " checked"}> 同步滚动</label><button type="button" class="ghost" id="directory-description-top">回到顶部</button></div></footer>
  </section>`;
}

export function bindDirectoryDescription(
  editor,
  tab,
  { prepareLinks, notify },
) {
  const find = (selector) => editor.querySelector(selector);
  const input = find('[data-wire-field="description"]');
  const preview = find("#directory-description-preview");
  const sync = find("#directory-description-sync");
  const zoom = find("#directory-zoom");
  const active = () => editor.isConnected;
  const scroll = bindWorkspaceDocumentScroll(input, preview, {
    active,
    enabled: () => sync.checked && editor.dataset.descriptionView === "both",
  });
  const updateView = (mode) => {
    tab.descriptionView = mode;
    editor.dataset.descriptionView = mode;
    for (const button of editor.querySelectorAll(
      "[data-description-view-mode]",
    ))
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.descriptionViewMode === mode),
      );
  };
  updateView(tab.descriptionView || "both");
  prepareLinks(preview);
  bindLocalDocumentImage({
    picker: find("#directory-image-file"),
    trigger: find("#directory-image"),
    input,
    active: () => active() && editor.dataset.descriptionView !== "preview",
    notify,
  });
  input.addEventListener("input", () => {
    preview.innerHTML = renderMarkdown(input.value);
    prepareLinks(preview);
    find("#directory-description-count").textContent = documentCounts(
      input.value,
    );
    scroll.refreshPreview();
  });
  sync.addEventListener("change", () => {
    tab.descriptionSync = sync.checked;
    if (sync.checked) scroll.refreshPreview();
  });
  const setZoom = (expanded) => {
    editor.classList.toggle("directory-description-expanded", expanded);
    zoom.setAttribute("aria-pressed", String(expanded));
  };
  editor.addEventListener("keydown", (event) => {
    if (
      event.key === "Escape" &&
      editor.classList.contains("directory-description-expanded")
    ) {
      setZoom(false);
      zoom.focus();
    }
  });
  editor.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button === zoom)
      return setZoom(
        !editor.classList.contains("directory-description-expanded"),
      );
    if (button.id === "directory-description-top") return scroll.top();
    if (button.dataset.descriptionViewMode) {
      updateView(button.dataset.descriptionViewMode);
      if (tab.descriptionView === "both") scroll.refreshPreview();
      return;
    }
    const action = button.dataset.directoryMarkdown;
    if (!action) return;
    if (tab.descriptionView === "preview") updateView("both");
    const edit = markdownEdit(
      action,
      input.value,
      input.selectionStart,
      input.selectionEnd,
    );
    if (!edit || !insertTextareaText(input, edit)) return;
    input.setSelectionRange(edit.anchor, edit.anchor + edit.length);
    input.focus({ preventScroll: true });
  });
}

const columns = [
  ["name", "接口名称"],
  ["method", "请求类型"],
  ["url", "接口路径"],
  ["folder", "接口目录"],
  ["creator", "创建人"],
  ["createdAt", "创建时间"],
  ["editor", "最后修改人"],
  ["updatedAt", "修改时间"],
  ["status", "状态"],
  ["tags", "标签"],
];
const filterFields = new Map(
  columns.filter(([key]) =>
    ["method", "folder", "creator", "editor", "status", "tags"].includes(key),
  ),
);
const directoryRequestTypes = new Map([
  ["http", "HTTP"],
  ["sse", "SSE"],
  ["websocket", "Websocket"],
  ["grpc", "gRPC"],
  ["document", "Markdown"],
  ["graphql", "GraphQL"],
  ["socketio", "Socket.IO"],
]);
const batchActions = [
  ["trash", "♲", "删除选中接口"],
  ["status", "batch-status", "修改状态"],
  ["tag-add", "tag-add", "增加标签"],
  ["tag-remove", "tag-remove", "移除标签"],
  ["export", "batch-export", "导出选中接口"],
  ["move", "folder-move", "移动选中接口"],
];
const batchCommands = new Set(batchActions.map(([command]) => command));
const localTime = (value) => {
  if (!value) return "";
  const time = new Date(value);
  return Number.isNaN(time.getTime())
    ? ""
    : time.toLocaleString("zh-CN", { hour12: false }).replaceAll("/", "-");
};

function directoryRows(tab, project, drafts) {
  if (!tab.path) return [];
  const configured = interfaceStatuses(project.settings);
  const statuses = new Map(configured.map((status) => [status.id, status]));
  const fallback =
    project.settings?.statuses === undefined
      ? interfaceDefaultStatus(configured)
      : undefined;
  return workspaceTreeItems(project, "", "all", drafts)
    .filter(
      (item) =>
        item.kind !== "document" &&
        (item.folder === tab.path || item.folder?.startsWith(tab.path + "/")),
    )
    .map((item) => ({
      ...item,
      rowKey: item.kind + ":" + item.id,
      folderLabel: folderDisplayPath(item.folder || "", project.settings),
      method: item.method || item.label,
      requestType:
        directoryRequestTypes.get(
          item.graphqlEditorVersion === 1 ? "graphql" : item.kind,
        ) || item.label,
      creator: typeof item.createdBy === "string" ? item.createdBy : "local",
      editor: typeof item.updatedBy === "string" ? item.updatedBy : "local",
      createdAt: localTime(item.createdAt),
      updatedAt: localTime(item.updatedAt),
      status: (statuses.get(item.statusId) || fallback)?.name || "",
      statusColor: (statuses.get(item.statusId) || fallback)?.color,
      tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
    }));
}

export function directoryListHTML(tab) {
  return uiHTML`<section class="directory-list" aria-label="目录接口列表">
    <div class="directory-list-toolbar">
      <label class="directory-list-search"><span aria-hidden="true">${icon("search")}</span><input type="search" placeholder="搜索接口名称/URL" aria-label="搜索接口名称或 URL" value="${esc(tab.directoryList?.search)}"></label>
      <details class="directory-list-menu"><summary>${icon("☷")}筛选</summary><div class="directory-list-filters"><p>同一条件内匹配任意选项，多个条件需同时满足。</p><div data-directory-filter-rows></div><div class="directory-filter-actions"><button type="button" data-directory-command="add-filter">添加条件</button><button type="button" data-directory-command="clear-filters">清空条件</button></div></div></details>
      <div class="directory-list-actions">
        ${iconButton("share", "分享选中接口", 'data-directory-command="share" hidden')}
        ${iconButton("restart", "刷新接口列表", 'data-directory-command="refresh"')}
        <div class="directory-list-selection" role="group" aria-label="批量操作" hidden>
          <span data-directory-selected></span>
          ${batchActions.map(([key, mark, label]) => iconButton(mark, label, `data-directory-command="${key}"`)).join("")}
        </div>
        <details class="directory-list-menu directory-columns"><summary aria-label="表格设置" title="表格设置">${icon("⚙")}</summary><div><label><input type="search" aria-label="搜索显示字段" placeholder="搜索显示字段"></label>${columns.map(([key, label]) => `<label data-directory-column-label><input type="checkbox" data-directory-column="${key}" checked${key === "name" ? " disabled" : ""}>${uiText(label)}</label>`).join("")}</div></details>
      </div>
    </div>
    <span class="directory-sr-only" data-directory-refresh-status role="status"></span>
    <div class="directory-table-wrap" tabindex="0" role="region" aria-label="接口表格"><table class="directory-table" aria-label="接口"><thead></thead><tbody></tbody></table></div>
    <div class="directory-list-pager" aria-label="接口列表分页">
      <span data-directory-total role="status"></span>
      ${iconButton("arrow-right", "上一页", 'data-directory-command="previous"')}
      <output class="directory-sr-only" aria-label="当前页" data-directory-page></output>
      <div data-directory-page-buttons></div>
      ${iconButton("arrow-right", "下一页", 'data-directory-command="next"')}
      <select aria-label="每页条数"><option value="10">10 条/页</option><option value="20">20 条/页</option><option value="50">50 条/页</option><option value="100">100 条/页</option></select>
    </div>
  </section>`;
}

export function bindDirectoryList(
  root,
  tab,
  project,
  { drafts, refresh, notify, openItem, shareItems, batchAction },
) {
  const state = (tab.directoryList ??= {
    search: "",
    page: 1,
    size: 10,
    filters: [],
    hidden: new Set(),
    selected: new Set(),
    sort: null,
  });
  const find = (selector) => root.querySelector(selector);
  const head = find("thead");
  const body = find("tbody");
  const filters = find("[data-directory-filter-rows]");
  const size = find(".directory-list-pager select");
  const search = find(".directory-list-search input");
  const columnSearch = find(".directory-columns input[type=search]");
  const table = find(".directory-table-wrap");
  const refreshStatus = find("[data-directory-refresh-status]");
  let rows = directoryRows(tab, project, drafts);
  let folderSettings = project.settings;
  const choiceLabel = (field, value) =>
    field === "folder" ? folderDisplayPath(value, folderSettings) : value;
  const filterValue = (row, key) => {
    if (key === "tags") return row.tags;
    return [key === "method" ? row.requestType : row[key]];
  };
  const pruneSelection = () => {
    const rowKeys = new Set(rows.map(({ rowKey }) => rowKey));
    for (const key of state.selected)
      if (!rowKeys.has(key)) state.selected.delete(key);
  };
  let pageRows = [];
  let lastPage = 1;
  size.value = String(state.size);
  for (const checkbox of root.querySelectorAll("[data-directory-column]"))
    checkbox.checked = !state.hidden.has(checkbox.dataset.directoryColumn);

  const filterSummary = (field, options, index) =>
    `<span class="directory-filter-chips">${options.size ? [...options].map((choice) => {
      const label = esc(choiceLabel(field, choice));
      return `<button type="button" class="ghost directory-filter-chip" data-directory-remove-choice="${index}" data-directory-choice="${esc(choice)}" aria-label="移除筛选值 ${label}">${label}${icon("close")}</button>`;
    }).join("") : "请选择选项"}</span>${icon("chevron-down")}`;
  const renderFilters = () => {
    const requestTypes = [
      ...new Set([
        ...directoryRequestTypes.values(),
        ...rows.map(({ requestType }) => requestType).filter(Boolean),
      ]),
    ];
    filters.innerHTML = state.filters
      .map(({ field, options }, index) => {
        const choices =
          field === "method"
            ? requestTypes
            : field
              ? [
                  ...new Set(
                    rows
                      .flatMap((row) => filterValue(row, field))
                      .filter(Boolean),
                  ),
                ].sort()
              : [];
        return uiHTML`<div class="directory-filter-row"><select data-directory-filter-field="${index}" aria-label="筛选字段"><option value="">请选择字段</option>${[...filterFields].map(([key, label]) => `<option value="${key}"${field === key ? " selected" : ""}>${uiText(label)}</option>`).join("")}</select><span>包含</span><details data-directory-filter-picker="${index}"><summary>${filterSummary(field, options, index)}</summary><div>${choices.length ? choices.map((choice) => `<label><input type="checkbox" value="${esc(choice)}" data-directory-filter-value="${index}"${options.has(choice) ? " checked" : ""}>${esc(choiceLabel(field, choice))}</label>`).join("") : uiHTML("<p>暂无选项</p>")}</div></details>${iconButton("close", "移除条件", `data-directory-remove-filter="${index}"`)}</div>`;
      })
      .join("");
  };

  const updateSelection = () => {
    const checkbox = head.querySelector("input");
    const checked = pageRows.filter((row) =>
      state.selected.has(row.rowKey),
    ).length;
    checkbox.checked = checked > 0 && checked === pageRows.length;
    checkbox.indeterminate = checked > 0 && checked < pageRows.length;
    for (const input of body.querySelectorAll("[data-directory-select]")) {
      input.checked = state.selected.has(input.dataset.directorySelect);
      input.closest("tr").classList.toggle("selected", input.checked);
    }
    find(".directory-list-selection").hidden = !state.selected.size;
    find('[data-directory-command="share"]').hidden = !state.selected.size;
    find("[data-directory-selected]").textContent =
      "已选 " + state.selected.size;
  };
  const drawPage = () => {
    const query = state.search.trim().toLocaleLowerCase();
    const filtered = rows.filter(
      (row) =>
        (row.name + " " + (row.url || ""))
          .toLocaleLowerCase()
          .includes(query) &&
        state.filters.every(
          ({ field, options }) =>
            !options.size ||
            filterValue(row, field).some((value) => options.has(value)),
        ),
    );
    const { sort } = state;
    if (sort)
      filtered.sort(
        (a, b) =>
          String(a[sort.key === "folder" ? "folderLabel" : sort.key] || "").localeCompare(
            String(b[sort.key === "folder" ? "folderLabel" : sort.key] || ""),
            "zh-CN",
          ) * sort.direction,
      );
    lastPage = Math.max(1, Math.ceil(filtered.length / state.size));
    state.page = Math.min(lastPage, Math.max(1, state.page));
    pageRows = filtered.slice(
      (state.page - 1) * state.size,
      state.page * state.size,
    );
    const shown = columns.filter(([key]) => !state.hidden.has(key));
    head.innerHTML = uiHTML`<tr><th scope="col"><input type="checkbox" data-directory-select-page aria-label="选择当前页"${pageRows.length ? "" : " disabled"}></th>${shown.map(([key, label]) => `<th scope="col" aria-sort="${sort?.key === key ? (sort.direction > 0 ? "ascending" : "descending") : "none"}"><button type="button" class="ghost" data-directory-sort="${key}">${uiText(label)}<span aria-hidden="true">${sort?.key === key ? (sort.direction > 0 ? "↑" : "↓") : "↕"}</span></button></th>`).join("")}</tr>`;
    body.innerHTML = pageRows.length
      ? pageRows
          .map((row) => {
            const cell = (key) => {
              if (key === "name")
                return `<button type="button" class="ghost directory-item-name" data-directory-open="${esc(row.rowKey)}">${esc(row.name)}</button>`;
              if (key === "method")
                return `<span class="method ${esc(row.badge || row.method)}">${esc(row.method)}</span>`;
              if (
                key === "status" &&
                row.status &&
                /^#[0-9a-f]{6}$/i.test(row.statusColor)
              )
                return `<span class="directory-table-status" title="${esc(row.status)}"><span class="interface-status-dot" data-status-color="${row.statusColor}" aria-hidden="true"></span>${esc(row.status)}</span>`;
              const value =
                key === "folder"
                  ? "根目录/" + row.folderLabel
                  : String(row[key] || "");
              return `<span title="${esc(value)}">${esc(value || "—")}</span>`;
            };
            return `<tr><td><input type="checkbox" data-directory-select="${esc(row.rowKey)}" aria-label="选择 ${esc(row.name)}"></td>${shown.map(([key]) => `<td>${cell(key)}</td>`).join("")}</tr>`;
          })
          .join("")
      : uiHTML`<tr><td colspan="${shown.length + 1}"><div class="directory-table-empty">${icon("body-empty")}<span>暂无数据</span></div></td></tr>`;
    for (const dot of body.querySelectorAll("[data-status-color]"))
      dot.style.setProperty("--status-color", dot.dataset.statusColor);
    find("[data-directory-total]").textContent =
      "共 " + filtered.length + " 条数据";
    find("[data-directory-page]").textContent = state.page;
    const pages = [
      ...new Set([
        1,
        ...[state.page - 1, state.page, state.page + 1].filter(
          (value) => value > 0 && value <= lastPage,
        ),
        lastPage,
      ]),
    ];
    find("[data-directory-page-buttons]").innerHTML = pages
      .map(
        (page, index) =>
          (index && pages[index - 1] + 1 < page
            ? '<span aria-hidden="true">…</span>'
            : "") +
          `<button type="button" class="ghost" aria-label="第 ${page} 页" data-directory-goto="${page}"${page === state.page ? ' aria-current="page"' : ""}>${page}</button>`,
      )
      .join("");
    find('[data-directory-command="previous"]').disabled = state.page === 1;
    find('[data-directory-command="next"]').disabled = state.page === lastPage;
    updateSelection();
  };

  const refreshPage = async (button) => {
    if (button.getAttribute("aria-disabled") === "true") return;
    button.setAttribute("aria-disabled", "true");
    table.setAttribute("aria-busy", "true");
    refreshStatus.textContent = uiText("正在刷新接口列表");
    try {
      const loaded = await refresh(button);
      if (!loaded || !root.isConnected) return;
      rows = directoryRows(tab, loaded);
      folderSettings = loaded.settings;
      pruneSelection();
      renderFilters();
      drawPage();
      refreshStatus.textContent = uiText("接口列表已刷新");
    } catch (error) {
      if (!root.isConnected) return;
      refreshStatus.textContent = "";
      notify(error.message);
    } finally {
      table.removeAttribute("aria-busy");
      button.removeAttribute("aria-disabled");
    }
  };

  search.addEventListener("input", () => {
    state.search = search.value;
    state.page = 1;
    drawPage();
  });
  columnSearch.addEventListener("input", () => {
    for (const label of root.querySelectorAll("[data-directory-column-label]"))
      label.hidden = !label.textContent.includes(columnSearch.value.trim());
  });
  root.addEventListener("change", (event) => {
    const control = event.target;
    const {
      directorySelect,
      directoryColumn,
      directoryFilterField,
      directoryFilterValue,
    } = control.dataset;
    if (directorySelect !== undefined) {
      if (control.checked) state.selected.add(directorySelect);
      else state.selected.delete(directorySelect);
      return updateSelection();
    }
    if (control.hasAttribute("data-directory-select-page")) {
      for (const { rowKey } of pageRows)
        if (control.checked) state.selected.add(rowKey);
        else state.selected.delete(rowKey);
      return updateSelection();
    }
    if (directoryColumn) {
      if (control.checked) state.hidden.delete(directoryColumn);
      else state.hidden.add(directoryColumn);
    } else if (directoryFilterField !== undefined) {
      state.filters[directoryFilterField] = {
        field: control.value,
        options: new Set(),
      };
      renderFilters();
      find(`[data-directory-filter-field="${directoryFilterField}"]`)?.focus();
    } else if (directoryFilterValue !== undefined) {
      const { field, options } = state.filters[directoryFilterValue];
      if (control.checked) options.add(control.value);
      else options.delete(control.value);
      control.closest("details").querySelector("summary").innerHTML =
        filterSummary(field, options, directoryFilterValue);
    } else if (control === size) {
      state.size = Number(control.value);
      state.page = 1;
    } else return;
    drawPage();
  });
  root.addEventListener("pointerdown", (event) => {
    for (const menu of root.querySelectorAll(".directory-list-menu[open]"))
      if (!menu.contains(event.target)) menu.open = false;
  });
  root.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const open = event.target.closest("details[open]");
    if (!open) return;
    event.preventDefault();
    event.stopPropagation();
    open.open = false;
    open.querySelector("summary").focus({ preventScroll: true });
  });
  root.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const {
      directoryCommand,
      directoryGoto,
      directoryOpen,
      directoryRemoveChoice,
      directoryRemoveFilter,
      directorySort,
    } = button.dataset;
    if (directoryCommand === "refresh") return void refreshPage(button);
    if (directoryGoto) {
      state.page = Number(directoryGoto);
      drawPage();
      find(`[data-directory-goto="${directoryGoto}"]`)?.focus({
        preventScroll: true,
      });
      return;
    }
    if (directoryOpen)
      return openItem(rows.find(({ rowKey }) => rowKey === directoryOpen));
    if (directorySort) {
      state.sort = {
        key: directorySort,
        direction:
          state.sort?.key === directorySort ? -state.sort.direction : 1,
      };
      drawPage();
      find(`[data-directory-sort="${directorySort}"]`)?.focus();
      return;
    }
    if (directoryRemoveChoice !== undefined) {
      event.preventDefault();
      const choice = button.dataset.directoryChoice;
      const picker = button.closest("details");
      const { field, options } = state.filters[directoryRemoveChoice];
      options.delete(choice);
      for (const input of picker.querySelectorAll("input[type=checkbox]"))
        if (input.value === choice) input.checked = false;
      const summary = picker.querySelector("summary");
      summary.innerHTML = filterSummary(field, options, directoryRemoveChoice);
      summary.focus({ preventScroll: true });
    } else if (directoryRemoveFilter !== undefined) {
      state.filters.splice(Number(directoryRemoveFilter), 1);
      renderFilters();
    } else if (directoryCommand === "add-filter") {
      state.filters.push({ field: "", options: new Set() });
      renderFilters();
      find(
        `[data-directory-filter-field="${state.filters.length - 1}"]`,
      )?.focus();
      return;
    } else if (directoryCommand === "clear-filters") {
      state.filters = [];
      renderFilters();
    } else if (directoryCommand === "share") {
      return shareItems(
        rows.filter(({ rowKey }) => state.selected.has(rowKey)),
        button,
      );
    } else if (batchCommands.has(directoryCommand)) {
      return batchAction(
        directoryCommand,
        rows.filter(({ rowKey }) => state.selected.has(rowKey)),
        button,
      );
    } else if (directoryCommand === "previous") state.page--;
    else if (directoryCommand === "next") state.page++;
    drawPage();
  });
  pruneSelection();
  renderFilters();
  drawPage();
}

export function directoryPickerHTML(
  label,
  choices,
  { multiple = false, creatable = false } = {},
) {
  return uiHTML`<div class="directory-picker">
    ${multiple ? uiHTML('<div class="directory-picker-chips" aria-label="已选标签" hidden></div>') : ""}
    <input type="search" aria-label="${esc(label)}" aria-controls="directory-picker-options" aria-expanded="false" placeholder="${uiText(creatable ? "搜索或输入标签" : "请选择")}" maxlength="100" autocomplete="off">
    <div id="directory-picker-options" class="directory-picker-options" role="group" aria-label="${esc(label)}选项" hidden>
      ${choices.map(({ value, name }) => `<label><input type="${multiple ? "checkbox" : "radio"}" name="directory-picker-value" value="${esc(value)}"><span>${esc(name)}</span></label>`).join("")}
      ${creatable ? '<button type="button" class="ghost" data-directory-picker-create hidden></button>' : ""}
      <p data-directory-picker-empty>暂无数据</p>
    </div>
  </div>`;
}

export function bindDirectoryPicker(root, onSelect) {
  const search = root.querySelector('input[type="search"]');
  const options = root.querySelector(".directory-picker-options");
  const chips = root.querySelector(".directory-picker-chips");
  const create = root.querySelector("[data-directory-picker-create]");
  const labels = [...options.querySelectorAll("label")];
  const selected = () => [...options.querySelectorAll("input:checked")];
  const empty = options.querySelector("[data-directory-picker-empty]");
  const setOpen = (open) => {
    options.hidden = !open;
    search.setAttribute("aria-expanded", String(open));
  };
  const filter = (value = search.value) => {
    const query = value.trim().toLocaleLowerCase();
    for (const label of labels)
      label.hidden = !label.textContent.toLocaleLowerCase().includes(query);
    if (create) {
      const name = value.trim();
      create.hidden =
        !name ||
        !name.isWellFormed() ||
        /[\r\n\0]/.test(name) ||
        labels.some((label) => label.firstElementChild.value === name);
      create.textContent = "添加「" + name + "」";
    }
    empty.hidden =
      labels.some((label) => !label.hidden) ||
      Boolean(create && !create.hidden);
  };
  const updateSelection = () => {
    const values = selected().map((input) => input.value);
    if (chips) {
      chips.hidden = !values.length;
      chips.innerHTML = values
        .map(
          (name) =>
            `<button type="button" class="ghost" data-directory-remove-tag="${esc(name)}" aria-label="取消选择 ${esc(name)}">${esc(name)}${icon("close")}</button>`,
        )
        .join("");
    }
    onSelect(values);
  };
  const addTag = () => {
    if (!create || create.hidden) return;
    const name = search.value.trim();
    const label = document.createElement("label");
    label.innerHTML = `<input type="checkbox" name="directory-picker-value" value="${esc(name)}" checked><span>${esc(name)}</span>`;
    create.before(label);
    labels.push(label);
    search.value = "";
    filter();
    setOpen(false);
    search.focus();
    updateSelection();
  };
  const reopen = () => {
    const choice = options.querySelector('input[type="radio"]:checked');
    filter(choice ? "" : search.value);
    setOpen(true);
  };
  search.addEventListener("click", reopen);
  search.addEventListener("input", () => {
    const choice = options.querySelector('input[type="radio"]:checked');
    if (choice && search.value !== choice.nextElementSibling.textContent) {
      choice.checked = false;
      onSelect([]);
    }
    setOpen(true);
    filter();
  });
  search.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !options.hidden && chips) {
      event.preventDefault();
      if (create && !create.hidden) addTag();
      else {
        const first = options.querySelector("label:not([hidden]) input");
        if (first) {
          first.checked = true;
          search.value = "";
          filter();
          setOpen(false);
          updateSelection();
        }
      }
      return;
    }
    if (event.key !== "ArrowDown") return;
    event.preventDefault();
    reopen();
    (
      options.querySelector("label:not([hidden]) input") ||
      (create?.hidden === false ? create : null)
    )?.focus();
  });
  root.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || options.hidden) return;
    event.preventDefault();
    event.stopPropagation();
    setOpen(false);
    search.focus();
  });
  options.addEventListener("change", (event) => {
    if (event.target.type === "radio") {
      search.value = event.target.nextElementSibling.textContent;
      setOpen(false);
      search.focus();
    } else if (chips) {
      search.value = "";
      filter();
      search.focus();
    }
    updateSelection();
  });
  create?.addEventListener("click", addTag);
  chips?.addEventListener("click", (event) => {
    const chip = event.target.closest("[data-directory-remove-tag]");
    if (!chip) return;
    const tag = selected().find(
      (input) => input.value === chip.dataset.directoryRemoveTag,
    );
    if (tag) tag.checked = false;
    updateSelection();
    search.focus();
  });
  filter();
}

export function directoryExportHTML(httpCount, selectedCount, copyToApipost) {
  return uiHTML`<section class="directory-export">
    <p class="notice">导出文件可包含接口中保存的凭据。使用最新版 Apipost 导入可减少版本兼容问题。</p>
    <fieldset><legend>导出类型</legend><div class="directory-export-formats">
      <label>${icon("folder-badge")}<span>Apipost</span><input type="radio" name="directory-export-format" value="apipost" checked></label>
      <label>${icon("protocol-http")}<span>Swagger</span><input type="radio" name="directory-export-format" value="openapi"${httpCount ? "" : " disabled"}></label>
      <label title="批量导出暂不可用">${icon("protocol-graphql")}<span>Postman 2.1</span><input type="radio" name="directory-export-format" value="postman" disabled></label>
      ${copyToApipost ? uiHTML`<label>${icon("copy-request")}<span>Apipost 剪贴板</span><input type="radio" name="directory-export-format" value="apipost-clipboard"></label>` : ""}
    </div></fieldset><fieldset id="directory-swagger-options" hidden><legend>Swagger 版本</legend>
      <label><input type="radio" name="directory-swagger-version" value="openapi31"> OpenAPI 3.1</label>
      <label><input type="radio" name="directory-swagger-version" value="openapi" checked> OpenAPI 3.0</label>
      <label><input type="radio" name="directory-swagger-version" value="swagger2"> Swagger 2.0</label>
      ${httpCount < selectedCount ? `<p class="muted">${uiText("Swagger 将导出 {http} 个 HTTP 接口，另有 {other} 个协议资源仅支持 Apipost 格式。", { http: httpCount, other: selectedCount - httpCount })}</p>` : ""}
    </fieldset><p data-directory-dialog-error class="field-error" role="alert" hidden></p>
  </section>`;
}

const parameterTabs = [
  ["headers", "Header"],
  ["form", "Body"],
  ["query", "Query"],
  ["auth", "认证"],
  ["cookies", "Cookie"],
  ["beforeScript", "预执行操作"],
  ["afterScript", "后执行操作"],
];
const parameterNames = new Map(parameterTabs);
const folderSetting = (project, tab, map) =>
  tab.path && Object.hasOwn(project.settings?.[map] || {}, tab.path)
    ? project.settings[map][tab.path]
    : undefined;
const nativeFolderLayer = (settings, path) =>
  settings?.nativeInheritance?.folders.find((item) => item.path === path)?.layer;
const nativeFolderAuth = (settings, path) => {
  const auth = nativeFolderLayer(settings, path)?.auth;
  return auth?.mode === "none" ? { type: "none" } : auth?.value;
};
const readAuth = (project, tab) =>
  Object.hasOwn(tab.directoryChanges || {}, "auth")
    ? tab.directoryChanges.auth
    : nativeFolderAuth(project.settings, tab.path) || folderSetting(project, tab, "folderAuth");
const readScripts = (project, tab) =>
  tab.directoryChanges?.scripts ||
  nativeFolderLayer(project.settings, tab.path)?.scripts ||
  folderSetting(project, tab, "folderScripts") || {
    enabled: false,
    beforeScript: "",
    afterScript: "",
  };
const readParameters = (project, tab, section) =>
  tab.directoryChanges?.parameters[section] ||
  nativeFolderLayer(project.settings, tab.path)?.[section] ||
  folderSetting(project, tab, "folderParameters")?.[section] ||
  [];

function directoryParamRow(row, index, section) {
  const prefix = parameterNames.get(section);
  const blank = !row;
  row ||= { key: "", value: "", enabled: true };
  return uiHTML`<tr${blank ? " data-directory-param-empty" : ""}>
    <td><input type="checkbox" aria-label="启用参数 ${index + 1}" data-directory-param="enabled" data-directory-index="${index}"${row.enabled !== false ? " checked" : ""}></td>
    <td><input aria-label="${prefix} 参数名 ${index + 1}" data-directory-param="key" data-directory-index="${index}" value="${esc(row.key)}" maxlength="200" autocomplete="off"></td>
    <td><select aria-label="${prefix} 参数类型 ${index + 1}" data-directory-param="schemaType" data-directory-index="${index}">${directoryParameterTypes.map((type) => `<option value="${type}"${type === (row.schema?.type || "string") ? " selected" : ""}>${type}</option>`).join("")}</select></td>
    <td><input aria-label="${prefix} 参数值 ${index + 1}" data-directory-param="value" data-directory-index="${index}" value="${esc(row.value)}" autocomplete="off"></td>
    <td><input aria-label="${prefix} 参数说明 ${index + 1}" data-directory-param="description" data-directory-index="${index}" value="${esc(row.description)}" maxlength="10000" autocomplete="off"></td>
    <td>${blank ? "" : iconButton("close", "移除参数 " + (index + 1), `data-directory-remove-param="${index}"`)}</td>
  </tr>`;
}

export function directoryParametersHTML(project, tab) {
  const section = tab.directoryParameterTab || "headers";
  const navigation = uiHTML`<div class="wire-panel-tabs directory-parameter-nav" role="group" aria-label="目录参数类型">${parameterTabs.map(([key, label]) => `<button type="button" class="ghost${key === section ? " active" : ""}" aria-pressed="${key === section}" data-directory-parameter-tab="${key}">${uiText(label)}</button>`).join("")}</div>`;
  let panel;
  if (section === "auth") {
    const auth = readAuth(project, tab);
    panel = uiHTML`<div class="directory-scope-form"><label><input id="directory-auth-enabled" type="checkbox"${auth ? " checked" : ""}> 覆盖上级认证</label>${auth ? authPanel(auth, { acquire: false, shared: "directory" }) : uiHTML('<p class="muted">继承父级认证</p>')}</div>`;
  } else if (section === "beforeScript" || section === "afterScript") {
    const scripts = readScripts(project, tab);
    panel = uiHTML`<div class="directory-scope-form"><label><input id="directory-scripts-enabled" type="checkbox"${scripts.enabled !== false ? " checked" : ""}> 启用目录脚本</label><textarea id="directory-script" spellcheck="false" aria-label="${parameterNames.get(section)}">\n${esc(scripts[section])}</textarea></div>`;
  } else {
    const rows = readParameters(project, tab, section);
    panel = uiHTML`<div class="directory-scope-form"><p class="muted">公共参数（${parameterNames.get(section)}）</p><table class="directory-parameter-table" aria-label="目录公共参数"><thead><tr><th><input type="checkbox" id="directory-parameter-check-all" aria-label="启用全部参数"${rows.length ? "" : " disabled"}></th><th scope="col">参数名</th><th scope="col">类型</th><th scope="col">参数值</th><th scope="col">说明</th><th scope="col"><span class="directory-sr-only">操作</span></th></tr></thead><tbody>${rows.map((row, index) => directoryParamRow(row, index, section)).join("")}${rows.length < 100 ? directoryParamRow(undefined, rows.length, section) : ""}</tbody></table></div>`;
  }
  return uiHTML`<section class="directory-parameters" aria-label="目录参数">${navigation}${panel}</section>`;
}

export function bindDirectoryParameters(
  root,
  project,
  tab,
  { render, markDirty },
) {
  const section = tab.directoryParameterTab || "headers";
  const changes = () => (tab.directoryChanges ??= { parameters: {} });
  const rows = () =>
    (changes().parameters[section] ??= structuredClone(
      readParameters(project, tab, section),
    ));
  const scripts = () =>
    (changes().scripts ??= structuredClone(readScripts(project, tab)));
  const checkAll = root.querySelector("#directory-parameter-check-all");
  const syncCheckAll = () => {
    if (!checkAll) return;
    const values = readParameters(project, tab, section);
    const enabled = values.filter((row) => row.enabled !== false).length;
    checkAll.disabled = !values.length;
    checkAll.checked = values.length > 0 && enabled === values.length;
    checkAll.indeterminate = enabled > 0 && enabled < values.length;
  };
  const rerender = (selector) => {
    render();
    if (selector)
      document.querySelector(selector)?.focus({ preventScroll: true });
  };
  root.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const { directoryParameterTab, directoryRemoveParam } = button.dataset;
    if (directoryParameterTab) {
      tab.directoryParameterTab = directoryParameterTab;
      rerender(`[data-directory-parameter-tab="${directoryParameterTab}"]`);
    } else if (directoryRemoveParam !== undefined) {
      rows().splice(Number(directoryRemoveParam), 1);
      markDirty();
      rerender(
        '[data-directory-param="key"][data-directory-index="' +
          Math.min(Number(directoryRemoveParam), rows().length) +
          '"]',
      );
    }
  });
  const editParam = (control) => {
    const field = control.dataset.directoryParam;
    const index = Number(control.dataset.directoryIndex);
    const values = rows();
    const wasEmpty = index === values.length;
    if (wasEmpty) values.push({ key: "", value: "", enabled: true });
    if (field === "schemaType") values[index].schema = { type: control.value };
    else values[index][field] = field === "enabled" ? control.checked : control.value;
    if (wasEmpty) {
      const row = control.closest("tr");
      delete row.dataset.directoryParamEmpty;
      row.lastElementChild.innerHTML = iconButton(
        "close",
        "移除参数 " + (index + 1),
        `data-directory-remove-param="${index}"`,
      );
      if (values.length < 100)
        row.insertAdjacentHTML(
          "afterend",
          directoryParamRow(undefined, values.length, section),
        );
    }
    markDirty();
    syncCheckAll();
  };
  root.addEventListener("input", (event) => {
    const control = event.target;
    if (control.dataset.directoryParam && control.type !== "checkbox" && control.tagName !== "SELECT")
      editParam(control);
    else if (control.id === "directory-script") {
      scripts()[section] = control.value;
      markDirty();
    } else if (control.dataset.directoryAuth && control.tagName !== "SELECT") {
      changes().auth = {
        ...readAuth(project, tab),
        [control.dataset.directoryAuth]: control.value,
      };
      markDirty();
    }
  });
  root.addEventListener("change", (event) => {
    const control = event.target;
    if (control === checkAll) {
      for (const row of rows()) row.enabled = control.checked;
      for (const input of root.querySelectorAll(
        'tr:not([data-directory-param-empty]) [data-directory-param="enabled"]',
      ))
        input.checked = control.checked;
      markDirty();
      syncCheckAll();
    } else if (["enabled", "schemaType"].includes(control.dataset.directoryParam)) editParam(control);
    else if (
      control.id === "directory-auth-enabled" ||
      control.id === "directory-auth-type"
    ) {
      changes().auth =
        control.id === "directory-auth-enabled"
          ? control.checked
            ? { type: "none" }
            : null
          : { type: control.value };
      markDirty();
      rerender("#" + control.id);
    } else if (control.dataset.directoryAuth && control.tagName === "SELECT") {
      changes().auth = {
        ...readAuth(project, tab),
        [control.dataset.directoryAuth]: control.value,
      };
      markDirty();
    } else if (control.id === "directory-scripts-enabled") {
      scripts().enabled = control.checked;
      markDirty();
    }
  });
  syncCheckAll();
}

export function applyDirectoryChanges(settings, path, edits) {
  if (!edits) return;
  const layer = nativeFolderLayer(settings, path);
  if (layer) {
    if (edits.scripts) {
      if (edits.scripts.beforeScript || edits.scripts.afterScript)
        layer.scripts = structuredClone(edits.scripts);
      else delete layer.scripts;
    }
    for (const [kind, rows] of Object.entries(edits.parameters))
      layer[kind] = rows.filter((row) => row.key.trim() || row.value);
    if (Object.hasOwn(edits, "auth"))
      layer.auth = edits.auth ? edits.auth.type === "none" ? { mode: "none" } :
        { mode: "own", value: structuredClone(edits.auth) } : { mode: "inherit" };
    return;
  }
  if (Object.keys(edits.parameters).length) {
    const paths = (settings.folderParameters ??= {});
    const current = { ...paths[path] };
    for (const [kind, rows] of Object.entries(edits.parameters))
      current[kind] = rows.filter((row) => row.key.trim() || row.value);
    paths[path] = validateGlobalParameters(current, { folder: true });
  }
  if (Object.hasOwn(edits, "auth")) {
    const paths = (settings.folderAuth ??= {});
    if (edits.auth) paths[path] = structuredClone(edits.auth);
    else delete paths[path];
  }
  if (edits.scripts)
    (settings.folderScripts ??= {})[path] = structuredClone(edits.scripts);
}
