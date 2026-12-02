import { uiHTML, uiText } from "./workbench-language.js";
import { icon } from "./icons.js";

const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const defaultInterfaceStatuses = [
  { id: "developing", name: "开发中", color: "#3858df", isDefault: true },
  { id: "ready", name: "已完成", color: "#199779" },
  { id: "needs-changes", name: "需修改", color: "#ba7522" },
  { id: "deprecated", name: "已废弃", color: "#c24c62" },
];
export const interfaceStatuses = (settings) =>
  settings?.statuses ?? defaultInterfaceStatuses;
export const interfaceDefaultStatus = (statuses) =>
  statuses.find(({ isDefault }) => isDefault) || statuses[0];

export function normalizeInterfaceTags(tags) {
  if (tags === undefined) return undefined;
  if (
    !Array.isArray(tags) ||
    tags.length > 100 ||
    tags.some(
      (tag) =>
        typeof tag !== "string" ||
        !tag.trim() ||
        tag.length > 100 ||
        !tag.isWellFormed() ||
        /[\r\n\0]/.test(tag),
    )
  )
    throw Error("接口最多可保存 100 个标签，每个标签最多 100 字");
  return [...new Set(tags.map((tag) => tag.trim()))];
}

export function requestStatusOptions(settings, statusId) {
  const statuses = settings?.statuses;
  const emptyName =
    statuses === undefined ? defaultInterfaceStatuses[0].name : "未设置状态";
  return (
    `<option value="">${esc(emptyName)}</option>` +
    (statuses || [])
      .map(
        ({ id, name }) =>
          `<option value="${esc(id)}"${id === statusId ? " selected" : ""}>${esc(name)}</option>`,
      )
      .join("")
  );
}

export function interfaceStatusPanel(project) {
  const statuses = interfaceStatuses(project.settings);
  const defaultId = interfaceDefaultStatus(statuses)?.id;
  const rows = statuses
    .map(({ id, name, color }) => {
      const current = id === defaultId;
      const safeColor = /^#[0-9a-f]{6}$/i.test(color) ? color : "#7083a8";
      return uiHTML`<tr>
      <td><div class="interface-status-name"><span class="interface-status-dot" data-status-color="${safeColor}" aria-hidden="true"></span><span>${esc(name)}</span>
        ${current ? uiHTML('<span class="interface-status-default">默认</span>') : uiHTML`<button type="button" class="ghost interface-status-set-default" data-interface-status-default="${esc(id)}" aria-label="将 ${esc(name)} 设为默认状态">默认</button>`}</div></td>
      <td><button type="button" class="ghost interface-status-trash" data-interface-status-remove="${esc(id)}" aria-label="删除 ${esc(name)}"${current ? ' disabled title="默认状态受保护"' : ""}>${icon("♲")}</button></td>
    </tr>`;
    })
    .join("");
  return uiHTML`<section class="page settings-content interface-status-page" aria-labelledby="interface-status-title">
    <header class="page-head"><h1 id="interface-status-title">接口状态</h1><button id="interface-status-add" type="button" class="primary">新建</button></header>
    <ol class="notice interface-status-help"><li>新建接口会使用默认状态。</li><li>默认状态不能删除。</li><li>删除其他状态后，使用该状态的接口会切换到默认状态。</li></ol>
    <div class="interface-status-table"><table aria-label="接口状态"><thead><tr><th scope="col">接口状态</th><th scope="col">操作</th></tr></thead><tbody>${rows}
      <tr data-interface-status-draft hidden><td><div class="interface-status-entry"><input type="color" aria-label="状态颜色" value="#e87b28"><input type="text" aria-label="状态名称" placeholder="请输入状态名称" autocomplete="off"><button type="button" class="ghost" data-interface-status-save disabled>保存</button></div></td><td><button type="button" class="ghost interface-status-trash" data-interface-status-discard aria-label="取消新建状态">${icon("♲")}</button></td></tr>
    </tbody></table></div>
  </section>`;
}

export function bindInterfaceStatusDraft(root, create, notify) {
  for (const dot of root.querySelectorAll("[data-status-color]"))
    dot.style.setProperty("--status-color", dot.dataset.statusColor);
  const row = root.querySelector("[data-interface-status-draft]");
  const input = row.querySelector('input[type="text"]');
  const color = row.querySelector('input[type="color"]');
  const save = row.querySelector("[data-interface-status-save]");
  const add = root.querySelector("#interface-status-add");
  let pending = false;
  const update = () => {
    save.disabled = pending || !input.value.trim();
  };
  const submit = async () => {
    if (save.disabled) return;
    pending = true;
    update();
    try {
      await create({ name: input.value.trim(), color: color.value });
    } catch (error) {
      notify(error.message);
      input.focus();
    } finally {
      pending = false;
      update();
    }
  };
  add.addEventListener("click", () => {
    row.hidden = false;
    input.focus();
  });
  const discard = () => {
    if (pending) return;
    row.hidden = true;
    input.value = "";
    color.value = "#e87b28";
    update();
    add.focus();
  };
  row
    .querySelector("[data-interface-status-discard]")
    .addEventListener("click", discard);
  input.addEventListener("input", update);
  save.addEventListener("click", submit);
  input.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    const action = { Enter: submit, Escape: discard }[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  });
}

export const resources = {
  parameterDescriptions: {
    name: "参数说明库",
    sample: [{ key: "account_id", description: "账户标识" }],
    help: "仅在参数定义中明确选择后采用说明，不修改值或类型。",
  },
  functions: {
    name: "自定义函数",
    sample: [{ name: "double", body: "return args[0] * 2;" }],
    help: "通过 utils.函数名(...) 调用。函数体使用 args 数组，运行于同一隔离沙箱；计划保存函数快照。",
  },
  statusCodes: {
    name: "状态码字典",
    sample: [
      { code: 0, label: "业务成功" },
      { code: "AUTH_EXPIRED", label: "登录过期" },
    ],
    help: "维护业务错误码与描述；字符串、0、负数和普通整数均可。httpHint:true 可选用于100至599的HTTP状态提示。",
  },
  attributes: {
    name: "接口属性",
    sample: [{ key: "owner", label: "负责人", type: "string" }],
    help: "支持 string / number / select / multiselect / date / url / email，兼容 boolean；选择类型使用 options 数组。属性默认不导出，分享时选择。",
  },
  statuses: {
    name: "接口状态",
    sample: defaultInterfaceStatuses,
    help: "在接口工具栏选择项目维护的生命周期状态。",
  },
};
export function resourcePanels(project, only) {
  return Object.entries(resources)
    .filter(([key]) => !only || key === only)
    .map(
      ([key, spec]) =>
        '<section class="card" id="resource-' +
        key +
        '"><div class="row"><h3 class="grow">' +
        spec.name +
        '</h3><button data-edit-resource="' +
        key +
        '">编辑' +
        spec.name +
        '</button></div><p class="muted">' +
        spec.help +
        "</p><pre>" +
        esc(JSON.stringify(project.settings?.[key] || [], null, 2)) +
        "</pre></section>",
    )
    .join("");
}
export function settingsSidebar(
  active = "settings-basic",
  collapsed = new Set(),
) {
  const link = (id, title, glyph) =>
    `<button type="button" data-settings-anchor="${id}" class="${active === id ? "active" : ""}"${active === id ? ' aria-current="page"' : ""}>${glyph ? icon(glyph) : ""}${uiText(title)}</button>`;
  const group = (id, title, glyph, content) =>
    `<details data-settings-group="${id}"${collapsed.has(id) ? "" : " open"}><summary>${icon(glyph)}<span>${uiText(title)}</span>${icon("chevron-down")}</summary><div>${content}</div></details>`;
  return uiHTML`<nav class="settings-nav" aria-label="项目配置">
    ${link("settings-basic", "基本设置", "⚙")}
    ${group("mock", "Mock 服务", "helper-mock", link("settings-mock", "Mock 设置") + link("settings-mock-fields", "智能 Mock 匹配"))}
    ${group(
      "resources",
      "公共资源维护",
      "dictionary",
      [
        ["resource-functions", "自定义函数"],
        ["resource-statusCodes", "状态码字典"],
        ["resource-attributes", "接口属性"],
        ["resource-statuses", "接口状态"],
        ["resource-parameterDescriptions", "参数说明库"],
      ]
        .map(([id, title]) => link(id, title))
        .join(""),
    )}
    ${group("transfer", "导入 / 导出", "import-file", link("settings-import", "导入项目（手动）") + uiHTML('<button type="button" id="export">导出项目</button>'))}
    ${link("settings-mcp", "MCP 连接", "⇄")}
    ${group("more", "更多配置", "more", link("settings-environments", "环境与服务") + link("settings-global-parameters", "全局请求参数") + uiHTML('<button type="button" data-page="database">数据库连接</button>'))}
  </nav>`;
}
