import { uiHTML, uiText } from "./workbench-language.js";
import { writeWorkbenchClipboard } from "./workbench-clipboard.js";
import { folderDisplayPath, folderTree } from "./folder-tree.js";
import { icon } from "./icons.js";
import {
  documentSharePeriods,
  documentShareTypes,
  documentShareConfigured,
  readDocumentShares,
  selectedShareProject,
  shareAssets,
  sharePeriodLabel,
} from "./document-share-model.js";
import {
  exportDocumentation,
  requestDocumentationHTML,
} from "./document-export.js";
import { errorCodeHTML } from "./error-code-view.js";
import { renderMarkdown } from "./vendor/markdown-renderer.js";

const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
const names = new Map(documentShareTypes);
const assetIcons = {
  custom: "share",
  folder: "folder",
  http: "protocol-http",
  document: "protocol-markdown",
  websocket: "protocol-ws",
};
const assetIcon = (type) => icon(assetIcons[type] || "protocol-" + type);
const shareURL = (project, share) =>
  new URL(
    "/docs/share/" + encodeURIComponent(project.id) + "/" + share.id,
    location.origin,
  ).href;

export function documentSharePage() {
  return uiHTML`<section class="document-shares" aria-label="文档分享">
    <label class="document-shares-search">${icon("search")}<input type="search" aria-label="搜索分享名称" placeholder="请输入名称" autocomplete="off"></label>
    <div class="document-shares-toolbar">
      <div role="tablist" aria-label="分享类型" class="document-shares-types">${documentShareTypes
        .map(
          ([id, label]) =>
            `<button type="button" role="tab" id="document-share-type-${id}" data-share-type="${id}" aria-controls="document-share-panel">${uiText(label)}</button>`,
        )
        .join("")}</div>
      <div class="document-shares-actions"><button type="button" class="ghost" id="preview-docs" title="预览项目文档" aria-label="预览项目文档">${icon("▧")}</button><button type="button" class="ghost" id="export-docs">${icon("arrow-down")}导出文档</button><button type="button" class="primary" id="create-document-share">${icon("add")}新建分享</button></div>
      <div class="document-shares-batch" hidden><label><input type="checkbox" data-share-batch-check aria-label="全选当前分享"><span role="status"></span></label><button type="button" class="danger" data-share-command="remove-selected">批量删除</button><button type="button" data-share-command="clear">取消</button></div>
    </div>
    <div id="document-share-panel" role="tabpanel" class="document-shares-results"></div>
  </section>`;
}

export function projectDocumentationPreview(project) {
  const documents = (project.documents || []).filter(
    ({ deletedAt }) => !deletedAt,
  );
  const requests = project.requests.filter(({ deletedAt }) => !deletedAt);
  return uiHTML`<section class="page document-project-preview"><div class="page-head"><h1 id="project-docs-preview-heading" tabindex="-1">项目文档</h1><div class="toolbar"><button type="button" id="back-to-document-shares">返回分享</button><button type="button" id="export-docs" class="primary">导出文档</button></div></div>
    ${errorCodeHTML(project.settings?.statusCodes || [])}
    ${documents.map((item) => uiHTML`<article class="card markdown"><div class="row"><h3 class="grow">${esc(item.title)}</h3><button type="button" data-open-preview-document="${esc(item.id)}">在 APIs 中打开</button></div><div class="markdown-content">${renderMarkdown(item.content)}</div></article>`).join("")}
    ${requests.map((item) => `<article class="card markdown"><div class="row"><span class="method ${esc(item.method)}">${esc(item.method)}</span><h3>${esc(item.name)}</h3></div><pre>${esc(item.url)}</pre><div class="markdown-content">${renderMarkdown(item.description || "暂无描述")}</div>${requestDocumentationHTML(item, 4)}</article>`).join("")}
    ${!documents.length && !requests.length ? uiHTML('<div class="empty"><p>创建接口后自动生成文档</p></div>') : ""}
  </section>`;
}

function listRow(project, share, selected) {
  const access = share.access === "password" ? "密码" : "公开";
  const updated = new Date(share.updatedAt);
  const available = documentShareConfigured(share);
  const title = esc(share.name);
  return uiHTML`<li class="document-share-row${selected ? " selected" : ""}">
    <input type="checkbox" data-share-check="${share.id}" aria-label="选择 ${title}"${selected ? " checked" : ""}>
    <span class="share-kind-icon" data-kind="${share.kind}">${assetIcon(share.kind)}</span>
    <div class="share-row-title"><span class="share-access-label" data-access="${share.access}">${access}</span><span class="share-kind-label">${names.get(share.kind)}</span><button type="button" class="ghost" data-share-command="edit" data-id="${share.id}" title="${title}">${title}</button></div>
    <span class="share-row-time"><span class="share-local-mark">${icon("brand")}</span><time datetime="${updated.toISOString()}">最后更新于 ${updated.toLocaleString("zh-CN", { hour12: false })}</time></span>
    <span class="share-row-period">${sharePeriodLabel(share)}</span>
    <div class="share-row-actions">
      ${available ? uiHTML`<a href="${esc(shareURL(project, share))}" target="_blank" rel="noopener noreferrer" title="打开链接" aria-label="打开 ${title} 的链接">${icon("↗")}</a>` : ""}
      <button type="button" class="ghost" data-share-command="export" data-id="${share.id}" aria-label="导出 ${title}" title="导出 HTML">${icon("arrow-down")}</button>
      <button type="button" class="ghost" data-share-command="copy" data-id="${share.id}" aria-label="复制 ${title} 的链接" title="复制链接"${available ? "" : " disabled"}>${icon("copy-request")}</button>
      <button type="button" class="ghost" data-share-command="edit" data-id="${share.id}" aria-label="编辑 ${title}" title="编辑">${icon("protocol-markdown")}</button>
      <button type="button" class="ghost danger" data-share-command="remove" data-id="${share.id}" aria-label="删除 ${title}" title="删除">${icon("♲")}</button>
    </div>
  </li>`;
}

function dialogShell(title, body, footer = "") {
  return uiHTML`<header class="share-dialog-heading"><h2>${esc(uiText(title))}</h2><button type="button" class="icon-close-btn" aria-label="关闭" data-share-close autofocus>${icon("close")}</button></header>${body}${footer}`;
}

function showDialog(dialog, html, restoreFocus) {
  dialog.innerHTML = html;
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const close = () => {
    if (!dialog.open) return;
    listeners.abort();
    dialog.close();
    restoreFocus?.();
  };
  dialog
    .querySelector("[data-share-close]")
    .addEventListener("click", close, options);
  dialog.addEventListener(
    "cancel",
    (event) => {
      event.preventDefault();
      close();
    },
    options,
  );
  dialog.showModal();
  return { close, options };
}

const optionsHTML = (options) =>
  options
    .map(
      ([value, label]) =>
        `<option value="${esc(value)}">${esc(uiText(label))}</option>`,
    )
    .join("");

function chooseAssets(dialog, project, initial, drafts, restoreFocus, confirm) {
  const selection = new Set(initial);
  const assets = shareAssets(project, drafts);
  const branches = folderTree(
    [
      ...new Set([
        ...(project.folders || []),
        ...assets.map((item) => item.folder),
      ]),
    ],
    project.settings,
  );
  const closed = new Set();
  const { close, options } = showDialog(
    dialog,
    dialogShell(
      "自定义选择",
      uiHTML`
    <div class="share-picker-body">
      <div class="share-picker-filters"><label class="document-shares-search">${icon("search")}<input type="search" aria-label="搜索目录或接口" placeholder="目录/接口"></label><select aria-label="筛选接口类型">${optionsHTML(documentShareTypes.filter(([type]) => !["custom", "folder"].includes(type)))}</select></div>
      <label class="share-picker-all"><input type="checkbox" aria-label="全选筛选结果"><span role="status"></span></label>
      <div class="share-picker-tree"></div>
    </div>`,
      uiHTML(
        '<footer class="share-dialog-footer"><button type="button" class="primary" data-confirm-assets>确定</button></footer>',
      ),
    ),
    restoreFocus,
  );
  const filter = dialog.querySelector('input[type="search"]');
  const type = dialog.querySelector("select");
  const tree = dialog.querySelector(".share-picker-tree");
  const master = dialog.querySelector(".share-picker-all input");
  const count = dialog.querySelector(".share-picker-all span");
  const visible = () =>
    assets.filter(
      (asset) =>
        (type.value === "all" || asset.kind === type.value) &&
        [asset.name, folderDisplayPath(asset.folder || "", project.settings)]
          .join(" ")
          .toLocaleLowerCase()
          .includes(filter.value.trim().toLocaleLowerCase()),
    );
  const descendants = (path, pool) =>
    pool.filter(
      (item) => item.folder === path || item.folder?.startsWith(path + "/"),
    );
  const leaf = (item) =>
    `<label class="share-tree-leaf"><input type="checkbox" value="${esc(item.ref)}"><span aria-hidden="true" class="share-tree-type">${esc(item.label)}</span><span>${esc(item.name)}</span></label>`;
  function draw() {
    const pool = visible();
    const matchingFolder = (node) =>
      type.value === "all" &&
      folderDisplayPath(node.path, project.settings)
        .toLocaleLowerCase()
        .includes(filter.value.trim().toLocaleLowerCase());
    function branch(node) {
      const matches = descendants(node.path, pool);
      if (!matches.length && !matchingFolder(node)) return "";
      return uiHTML`<details data-share-tree-folder="${esc(node.path)}"${closed.has(node.path) && !filter.value ? "" : " open"}><summary><input type="checkbox" aria-label="选择目录 ${esc(node.name)}"${!matches.length ? " disabled" : ""}>${icon("folder")}<span>${esc(node.name)}</span><small>(${matches.length})</small></summary><div>${pool
        .filter((item) => item.folder === node.path)
        .map(leaf)
        .join("")}${node.children.map(branch).join("")}</div></details>`;
    }
    const roots = pool.filter((item) => !item.folder);
    tree.innerHTML =
      roots
        .filter(({ kind }) => kind === "document")
        .map(leaf)
        .join("") +
        branches.map(branch).join("") +
        roots
          .filter(({ kind }) => kind !== "document")
          .map(leaf)
          .join("") ||
      uiHTML('<p class="muted share-picker-empty">暂无数据</p>');
    sync();
  }
  function sync() {
    const pool = visible();
    function check(input, items) {
      const total = items.filter((item) => selection.has(item.ref)).length;
      input.checked = total > 0 && total === items.length;
      input.indeterminate = total > 0 && total < items.length;
    }
    for (const checkbox of tree.querySelectorAll("label input"))
      checkbox.checked = selection.has(checkbox.value);
    for (const folder of tree.querySelectorAll("details"))
      check(
        folder.querySelector("summary input"),
        descendants(folder.dataset.shareTreeFolder, pool),
      );
    check(master, pool);
    master.disabled = !pool.length;
    count.textContent = "已选择 " + selection.size + " 项";
  }
  filter.addEventListener("input", draw, options);
  type.addEventListener("change", draw, options);
  function setSelected(items, enabled) {
    for (const { ref } of items) {
      if (enabled) selection.add(ref);
      else selection.delete(ref);
    }
    sync();
  }
  master.addEventListener(
    "change",
    () => setSelected(visible(), master.checked),
    options,
  );
  tree.addEventListener(
    "change",
    (event) => {
      const checkbox = event.target;
      if (!checkbox.matches('input[type="checkbox"]')) return;
      const folder = checkbox.closest("summary")?.parentElement;
      const pool = visible();
      setSelected(
        folder
          ? descendants(folder.dataset.shareTreeFolder, pool)
          : pool.filter((item) => item.ref === checkbox.value),
        checkbox.checked,
      );
    },
    options,
  );
  tree.addEventListener(
    "toggle",
    (event) => {
      const folder = event.target;
      if (!folder.matches("details") || !folder.isConnected || filter.value)
        return;
      if (folder.open) closed.delete(folder.dataset.shareTreeFolder);
      else closed.add(folder.dataset.shareTreeFolder);
    },
    { ...options, capture: true },
  );
  dialog.querySelector("[data-confirm-assets]").addEventListener(
    "click",
    () => {
      close();
      confirm([...selection]);
    },
    options,
  );
  draw();
}

export function createDocumentShareWorkspace({
  getProject,
  getDrafts,
  persist,
  passwordAPI,
  download,
  confirmRemove,
  notify,
}) {
  let viewProject,
    currentRoot,
    filter = "all",
    query = "";
  const checked = new Set();

  const exportShare = (project, share) =>
    download(
      share.name + ".html",
      exportDocumentation(selectedShareProject(project, share), "html", {
        attributeKeys: share.attributes,
        language: document.documentElement.lang,
      }),
      "text/html",
    );
  const copyLink = async (project, share) => {
    if (!documentShareConfigured(share)) throw Error("分享链接当前不可用");
    await writeWorkbenchClipboard(shareURL(project, share));
    notify(uiText("已复制文档链接"));
  };
  const save = async (projectId, record) =>
    persist(projectId, (project) => {
      const available = new Set(shareAssets(project).map(({ ref }) => ref));
      if (
        !record.refs.some(
          (ref) => ref.startsWith("folder:") || available.has(ref),
        )
      )
        throw Error("所选资源尚未保存或已删除，请重新选择");
      const shares = readDocumentShares(project);
      const index = shares.findIndex(({ id }) => id === record.id);
      if (index < 0 && shares.length >= 100)
        throw Error("最多创建 100 条文档分享");
      if (index < 0) shares.unshift(record);
      else shares[index] = record;
      return shares;
    });

  function edit(openerQuery, existing, initialAsset) {
    const owner = getProject();
    const dialog = document.querySelector("#document-share-editor");
    if (dialog.open) return;
    const today = Date.now();
    existing ||=
      initialAsset &&
      readDocumentShares(owner).find(
        (share) =>
          share.kind === initialAsset.kind &&
          share.refs.length === 1 &&
          share.refs[0] === initialAsset.ref,
      );
    let record = existing || {
      id: crypto.randomUUID(),
      name: initialAsset?.name || "",
      kind: initialAsset?.kind || "custom",
      period: "permanent",
      access: "public",
      refs: initialAsset?.refs || (initialAsset ? [initialAsset.ref] : []),
      attributes: [],
      updatedAt: today,
      expiresAt: null,
    };
    let stored = Boolean(existing),
      saving = false;
    const isCustom = record.kind === "custom";
    const title = isCustom
      ? "自定义分享"
      : "分享" +
        (record.kind === "folder"
          ? "目录"
          : record.kind === "document"
            ? "文档"
            : "接口");
    const dialogOptions = showDialog(
      dialog,
      dialogShell(
        title,
        uiHTML`
      <div class="share-editor-body">
        <div class="share-editor-source"><span class="share-editor-kind">${assetIcon(record.kind)}${names.get(record.kind)}</span>${isCustom ? uiHTML('<button type="button" class="ghost" data-share-picker>选择接口</button>') : ""}<span role="status" data-share-count></span></div>
        <div class="share-editor-grid">
          <div class="share-editor-fields">
            <label>分享名称<input name="name" maxlength="120" placeholder="请输入" autocomplete="off"></label>
            <label>有效期<select name="period">${optionsHTML(documentSharePeriods)}</select></label>
            <label>访问限制<select name="access" aria-label="访问限制">${optionsHTML(
              [
                ["public", "公开"],
                ["password", "密码"],
              ],
            )}</select></label>
            <div class="share-password" data-share-password hidden>
              <label for="share-password-preview">访问密码</label>
              <div class="share-password-controls">
                <input id="share-password-preview" name="password" type="password" autocomplete="new-password" maxlength="64" aria-describedby="share-password-status">
                <button type="button" class="ghost" data-share-password-reveal aria-pressed="false" aria-label="显示或隐藏密码">显示</button>
                <button type="button" data-share-password-random>随机密码</button>
              </div>
              <p id="share-password-status" class="muted">访客需要输入密码才能查看所选文档。</p>
            </div>
            <div><span id="share-attribute-label">字段展示控制</span><details class="share-field-chooser"><summary aria-labelledby="share-attribute-label share-field-selection"><span id="share-field-selection"></span>${icon("chevron-down")}</summary><div>${(owner.settings?.attributes || []).map((field) => `<label><input type="checkbox" name="attributes" value="${esc(field.key)}"> ${esc(field.label || field.key)}</label>`).join("") || uiHTML('<span class="muted">暂无可选字段</span>')}</div></details></div>
          </div>
          <section class="share-delivery" aria-label="分享方式" hidden><p>分享方式</p><div data-share-delivery></div></section>
        </div>
        <p class="share-editor-feedback field-error" role="alert" hidden></p>
      </div>`,
      ),
      () => document.querySelector(openerQuery)?.focus({ preventScroll: true }),
    );
    const find = (selector) => dialog.querySelector(selector);
    const { options } = dialogOptions;
    const name = find('[name="name"]'),
      period = find('[name="period"]'),
      access = find('[name="access"]');
    const attributes = [...dialog.querySelectorAll('[name="attributes"]')];
    const feedback = find(".share-editor-feedback");
    const delivery = find(".share-delivery");
    const passwordPanel = find("[data-share-password]");
    const password = find("#share-password-preview");
    const reveal = find("[data-share-password-reveal]");
    const setPasswordVisibility = (visible) => {
      password.type = visible ? "text" : "password";
      reveal.textContent = uiText(visible ? "隐藏" : "显示");
      reveal.setAttribute("aria-pressed", String(visible));
    };
    let passwordChanged = false;
    const randomizePassword = () => {
      passwordChanged = true;
      const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
      password.value = Array.from(
        crypto.getRandomValues(new Uint8Array(6)),
        (byte) => alphabet[byte & 31],
      ).join("");
    };
    const paintPassword = () => {
      passwordPanel.hidden = access.value !== "password";
      if (passwordPanel.hidden) {
        password.value = "";
        passwordChanged = false;
        setPasswordVisibility(false);
      }
    };
    password.addEventListener(
      "input",
      () => {
        passwordChanged = true;
      },
      options,
    );
    options.signal.addEventListener(
      "abort",
      () => {
        password.value = "";
        setPasswordVisibility(false);
      },
      { once: true },
    );
    reveal.addEventListener(
      "click",
      () => setPasswordVisibility(password.type === "password"),
      options,
    );
    find("[data-share-password-random]").addEventListener(
      "click",
      () => {
        randomizePassword();
        void apply();
      },
      options,
    );
    name.value = record.name;
    period.value = record.period;
    access.value = record.access;
    for (const field of attributes)
      field.checked = record.attributes.includes(field.value);
    function paint() {
      find("[data-share-count]").textContent =
        "已选择 " + record.refs.length + " 项";
      paintPassword();
      const count = attributes.filter((field) => field.checked).length;
      find("#share-field-selection").textContent = count
        ? "已选择 " + count + " 个字段"
        : "选择字段后，文档将展示其内容";
      delivery.hidden = !record.refs.length;
      if (delivery.hidden) return;
      const panel = find("[data-share-delivery]");
      const available =
        stored &&
        !saving &&
        access.value === record.access &&
        period.value === record.period &&
        documentShareConfigured(record);
      const message = !stored
        ? "正在准备本机访问"
        : saving
          ? "正在更新分享"
          : available
            ? shareURL(owner, record)
            : record.access === "password" && !record.credential
              ? "请设置访问密码"
              : "分享已关闭或过期";
      panel.innerHTML = uiHTML`<div class="share-delivery-card"><strong>${icon("▧")}文档访问</strong><p class="share-delivery-url">${esc(message)}</p><div class="share-delivery-actions">
        ${available ? uiHTML`<a href="${esc(shareURL(owner, record))}" target="_blank" rel="noopener noreferrer">打开链接</a>` : uiHTML('<button type="button" disabled>打开链接</button>')}
        <button type="button" data-share-copy${available ? "" : " disabled"}>复制</button><button type="button" data-share-export>导出 HTML</button>
      </div></div>`;
    }
    const setError = (message) => {
      if (!dialog.open || options.signal.aborted) return notify(message);
      feedback.textContent = uiText(message);
      feedback.hidden = false;
    };
    async function apply(refs = record.refs) {
      if (saving) return;
      feedback.hidden = true;
      if (refs.length > 2000) return setError(uiText("最多选择 2000 项"));
      if (!refs.length) {
        if (stored) setError(uiText("至少选择一项内容"));
        return;
      }
      const now = Date.now();
      const next = {
        ...record,
        refs,
        name: name.value.trim() || "自定义分享",
        period: period.value,
        access: access.value,
        attributes: attributes
          .filter((field) => field.checked)
          .map((field) => field.value),
      };
      const updatePassword =
        next.access === "password" && (passwordChanged || !next.credential);
      const newPassword = password.value;
      if (updatePassword && !newPassword.length)
        return setError(uiText("请输入访问密码，或使用随机密码"));
      if (next.access === "public") delete next.credential;
      if (
        stored &&
        !updatePassword &&
        JSON.stringify(next) === JSON.stringify(record)
      )
        return;
      if (!stored || record.period !== next.period)
        next.expiresAt = Number(next.period)
          ? now + Number(next.period) * 86400000
          : null;
      next.updatedAt = now;
      saving = true;
      paint();
      for (const input of dialog.querySelectorAll(
        ".share-editor-fields :is(input,select,button),[data-share-picker]",
      ))
        input.disabled = true;
      try {
        if (updatePassword)
          next.credential = await passwordAPI(owner.id, next.id, newPassword);
        await save(owner.id, next);
        passwordChanged = false;
        record = next;
        stored = true;
        if (!options.signal.aborted) name.value = record.name;
      } catch (error) {
        setError(error.message);
      } finally {
        saving = false;
        if (!options.signal.aborted) {
          for (const input of dialog.querySelectorAll(
            ".share-editor-fields :is(input,select,button),[data-share-picker]",
          ))
            input.disabled = false;
          paint();
        }
      }
    }
    dialog.addEventListener(
      "change",
      (event) => {
        if (!event.target.name) return;
        if (event.target === access) {
          paintPassword();
          if (
            access.value === "password" &&
            !password.value &&
            !record.credential
          )
            randomizePassword();
        }
        void apply();
      },
      options,
    );
    dialog.addEventListener(
      "keydown",
      (event) => {
        if (
          [name, password].includes(event.target) &&
          event.key === "Enter" &&
          !event.isComposing &&
          !event.ctrlKey &&
          !event.metaKey
        )
          event.target.blur();
      },
      options,
    );
    find("[data-share-picker]")?.addEventListener(
      "click",
      (event) => {
        const trigger = event.currentTarget;
        chooseAssets(
          document.querySelector("#document-share-picker"),
          getProject(),
          record.refs,
          getDrafts(),
          () => trigger.focus({ preventScroll: true }),
          (refs) => {
            void apply(refs);
          },
        );
      },
      options,
    );
    delivery.addEventListener(
      "click",
      async (event) => {
        if (event.target.closest("[data-share-export]"))
          exportShare(getProject(), record);
        if (!event.target.closest("[data-share-copy]")) return;
        try {
          await copyLink(owner, record);
        } catch (error) {
          setError(error.message);
        }
      },
      options,
    );
    paint();
    if (stored && record.access === "password" && record.credential) {
      const initial = record.credential.hash;
      password.placeholder = uiText("已设置，输入新密码可更换");
      void passwordAPI(owner.id, record.id)
        .then(({ password: saved }) => {
          if (
            saved &&
            !passwordChanged &&
            !options.signal.aborted &&
            access.value === "password" &&
            record.credential?.hash === initial
          )
            password.value = saved;
        })
        .catch((error) => {
          if (!options.signal.aborted) setError(error.message);
        });
    }
    if (initialAsset && !stored) void apply();
  }

  function mount(root, project) {
    currentRoot = root;
    if (viewProject !== project.id) {
      viewProject = project.id;
      filter = "all";
      query = "";
      checked.clear();
    }
    const search = root.querySelector('input[type="search"]');
    search.value = query;
    const tabs = [...root.querySelectorAll("[data-share-type]")];
    const panel = root.querySelector("#document-share-panel");
    const master = root.querySelector("[data-share-batch-check]");
    const batch = root.querySelector(".document-shares-batch");
    const visible = () =>
      readDocumentShares(getProject()).filter(
        (share) =>
          (filter === "all" || share.kind === filter) &&
          share.name
            .toLocaleLowerCase()
            .includes(query.trim().toLocaleLowerCase()),
      );
    function draw() {
      if (!root.isConnected || currentRoot !== root) return;
      const items = visible();
      const visibleIds = new Set(items.map(({ id }) => id));
      for (const id of checked) if (!visibleIds.has(id)) checked.delete(id);
      for (const tab of tabs) {
        const selected = tab.dataset.shareType === filter;
        tab.setAttribute("aria-selected", selected);
        tab.tabIndex = selected ? 0 : -1;
      }
      panel.setAttribute("aria-labelledby", "document-share-type-" + filter);
      batch.hidden = !checked.size;
      root.classList.toggle("document-shares-selecting", !!checked.size);
      master.checked = checked.size === items.length && !!items.length;
      master.indeterminate = checked.size > 0 && !master.checked;
      batch.querySelector("[role=status]").textContent =
        "已选择 " + checked.size + " 项";
      panel.innerHTML = items.length
        ? `<ul>${items.map((share) => listRow(project, share, checked.has(share.id))).join("")}</ul>`
        : uiHTML`<div class="document-shares-empty"><span aria-hidden="true">${icon("body-empty")}</span><p>暂无数据</p></div>`;
    }
    search.addEventListener("input", () => {
      query = search.value;
      checked.clear();
      draw();
    });
    root
      .querySelector("#create-document-share")
      .addEventListener("click", () => edit("#create-document-share"));
    function selectTab(tab) {
      filter = tab.dataset.shareType;
      checked.clear();
      draw();
      tab.focus({ preventScroll: true });
    }
    for (const [index, tab] of tabs.entries()) {
      tab.addEventListener("click", () => selectTab(tab));
      tab.addEventListener("keydown", (event) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (!step && !["Home", "End"].includes(event.key)) return;
        event.preventDefault();
        selectTab(
          event.key === "Home"
            ? tabs[0]
            : event.key === "End"
              ? tabs.at(-1)
              : tabs[(index + step + tabs.length) % tabs.length],
        );
      });
    }
    root.addEventListener("change", (event) => {
      const input = event.target;
      if (input === master) {
        checked.clear();
        if (input.checked) for (const share of visible()) checked.add(share.id);
        draw();
      } else if (input.dataset.shareCheck) {
        const id = input.dataset.shareCheck;
        if (input.checked) checked.add(id);
        else checked.delete(id);
        draw();
        panel
          .querySelector('[data-share-check="' + id + '"]')
          ?.focus({ preventScroll: true });
      }
    });
    root.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-share-command]");
      if (!button) return;
      const command = button.dataset.shareCommand;
      if (command === "clear") {
        checked.clear();
        draw();
        root
          .querySelector('[aria-selected="true"]')
          ?.focus({ preventScroll: true });
        return;
      }
      const share = readDocumentShares(getProject()).find(
        ({ id }) => id === button.dataset.id,
      );
      if (command === "remove-selected" || (command === "remove" && share)) {
        const ids =
          command === "remove-selected"
            ? new Set(checked)
            : new Set([share.id]);
        confirmRemove(ids.size, async () => {
          await persist(project.id, (owner) =>
            readDocumentShares(owner).filter(({ id }) => !ids.has(id)),
          );
          for (const id of ids) checked.delete(id);
        });
      } else if (command === "edit" && share)
        edit('[data-share-command="edit"][data-id="' + share.id + '"]', share);
      else if (command === "export" && share) exportShare(getProject(), share);
      else if (command === "copy" && share) {
        try {
          await copyLink(project, share);
        } catch (error) {
          notify(error.message);
        }
      }
    });
    draw();
  }
  return { edit, mount };
}
