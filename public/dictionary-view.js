import { uiHTML, uiText } from "./workbench-language.js";
import { icon } from "./icons.js";
import {
  dictionaryParameterTypes,
  normalizeDictionaryHints,
} from "./dictionary-schema.js";

const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const dictionaryIcon = icon("dictionary");
const emptyIcon = icon("body-empty");
const dictionaryTabs = [
  ["custom", "自定义"],
  ["builtin", "系统内置"],
];

export function dictionarySidebar(manager = false) {
  const dictionary = manager
    ? 'data-page="dictionary"'
    : 'data-dictionary-jump="dictionary-surface-heading" aria-current="location"';
  const model = manager
    ? 'data-page="dictionary" data-dictionary-target="dictionary-models-heading"'
    : 'data-dictionary-jump="dictionary-models-heading"';
  const managerButton = uiHTML`<button type="button" data-page="database-manager"${manager ? ' aria-current="page"' : ""}>${icon("▥")}数据库管理</button>`;
  return uiHTML`<nav class="dictionary-side-nav" aria-label="字典导航"><button type="button" ${dictionary}>${dictionaryIcon}数据字典</button>${managerButton}<button type="button" ${model}>${icon("model")}数据模型</button>${manager ? "" : uiHTML`<details class="dictionary-model-create"><summary>＋ 新建</summary><div><button type="button" data-open-model-workspace>新建数据模型</button><button type="button" data-new-model-workspace-folder>新建模型目录</button></div></details>`}</nav>`;
}

export function dictionaryPanel(project, temporary = [], model = {}) {
  const custom = project.parameterDictionary || [];
  const panel = (key, label) => {
    const isCustom = key === "custom";
    const entries = isCustom ? custom : builtinParameters;
    const rows = entries
      .map(
        (entry) =>
          `<tr data-dictionary-row><td><div class="dictionary-name-line"><span data-dictionary-match>${esc(entry.key)}</span><span class="dictionary-type">${esc(entry.type)}</span></div>${isCustom && entry.note ? `<small class="muted">${esc(entry.note)}</small>` : ""}</td><td data-dictionary-match>${esc(entry.description)}</td>${isCustom ? uiHTML`<td>${esc(JSON.stringify(dictionaryValue(entry)))}</td><td><div class="dictionary-row-actions"><button type="button" data-edit-parameter-entry="${esc(entry.id)}">编辑</button><button type="button" data-delete-parameter-entry="${esc(entry.id)}">删除</button></div></td>` : ""}</tr>`,
      )
      .join("");
    return uiHTML`<section id="dictionary-panel-${key}" data-dictionary-panel="${key}" role="tabpanel" aria-labelledby="dictionary-tab-${key}"${isCustom ? "" : " hidden"}><div class="dictionary-controls"><label class="dictionary-search"><span class="search-field-icon" aria-hidden="true">${icon("search")}</span><input type="search" data-dictionary-search aria-label="搜索${label}参数名称或描述" placeholder="搜索参数名称或参数描述" autocomplete="off"></label>${isCustom ? uiHTML('<div class="dictionary-actions"><button type="button" id="save-temporary-dictionary" title="将所有临时数据保存为永久数据">保存临时数据</button><button type="button" id="import-parameter-dictionary">导入字典</button><button type="button" id="new-parameter-entry" class="primary">新增参数</button></div>') : uiHTML`<label class="dictionary-builtin-option"><input id="builtin-dictionary" type="checkbox"${project.settings?.builtinDictionary ? " checked" : ""}>启用内置常用参数</label>`}</div><div class="dictionary-table-wrap"${rows ? "" : " hidden"}><table class="dictionary-table" aria-label="${label}参数"><thead><tr><th scope="col">参数名称</th><th scope="col">参数描述</th>${isCustom ? uiHTML('<th scope="col">默认值 / 示例</th><th scope="col">操作</th>') : ""}</tr></thead><tbody>${rows}</tbody></table></div><div class="dictionary-empty" role="status"${rows ? " hidden" : ""}>${emptyIcon}<span data-dictionary-empty-text>暂无数据</span></div>${isCustom && temporary.length ? uiHTML`<section class="dictionary-temporary"><h2>临时捕获 · 刷新后消失</h2>${temporary.map((entry, index) => uiHTML`<div class="row"><span class="grow">${esc(entry.key)} · ${esc(entry.description)}</span><button type="button" data-save-temporary-parameter="${index}">保存至字典</button></div>`).join("")}</section>` : ""}</section>`;
  };
  return uiHTML`<section class="dictionary-surface" aria-labelledby="dictionary-surface-heading"><header class="dictionary-title-strip"><h1 id="dictionary-surface-heading" tabindex="-1">${dictionaryIcon}数据字典</h1><button type="button" class="ghost dictionary-model-shortcut" data-dictionary-jump="dictionary-models-heading">数据模型</button><button type="button" class="ghost dictionary-model-shortcut" data-page="database-manager">数据库管理</button><button type="button" class="ghost dictionary-model-shortcut" data-open-model-workspace>新建模型</button>${model.tab || ""}</header><div class="dictionary-content"${model.active ? " hidden" : ""}><div class="dictionary-tabs" role="tablist" aria-label="数据字典">${dictionaryTabs.map(([key, label], index) => `<button type="button" id="dictionary-tab-${key}" data-dictionary-tab="${key}" role="tab" aria-selected="${!index}" aria-controls="dictionary-panel-${key}" tabindex="${index ? -1 : 0}">${uiText(label)}</button>`).join("")}</div>${dictionaryTabs.map(([key, label]) => panel(key, label)).join("")}</div>${model.editor || ""}</section>`;
}

const dictionaryInput = (id, label, value, attributes = "") =>
  `<div><label for="dict-${id}">${label}</label><input id="dict-${id}" value="${esc(value)}" ${attributes}></div>`;
const dictionaryToggle = (id, label, checked, control = "") =>
  `<label class="dictionary-rule-switch"><span>${label}</span><input class="setting-toggle" type="checkbox" role="switch" id="dict-${id}"${checked ? " checked" : ""}${control ? ` aria-controls="dict-${control}"` : ""}></label>`;
const shownValue = (value) =>
  typeof value === "string" ? value : JSON.stringify(value);
const dictionaryNumberRules = {
  string: [
    ["minLength", "最小长度"],
    ["maxLength", "最大长度"],
  ],
  numeric: [
    ["minimum", "最小值"],
    ["maximum", "最大值"],
    ["multipleOf", "倍数"],
  ],
  array: [
    ["minItems", "最少元素"],
    ["maxItems", "最多元素"],
  ],
};
const dictionaryFormats = {
  string: [
    "date",
    "date-time",
    "time",
    "email",
    "hostname",
    "uuid",
    "uri",
    "ipv4",
    "ipv6",
  ],
  integer: ["int32", "int64"],
  number: ["float", "double"],
};

export function dictionaryEntryEditor(entry) {
  const hints = entry.hints || {};
  const ruleRows = Object.entries(dictionaryNumberRules).map(
    ([family, fields]) =>
      `<div class="dictionary-entry-core${family === "numeric" ? " dictionary-entry-three" : ""}" data-dict-family="${family}" hidden>${fields.map(([key, label]) => dictionaryInput(key, label, hints[key], 'type="number" step="any"')).join("")}</div>`,
  );
  return uiHTML`<div class="dictionary-entry-editor">
    <div class="dictionary-entry-core">${dictionaryInput("key", "参数名称", entry.key, 'maxlength="200" autocomplete="off"')}${dictionaryInput("note", "备注名", entry.note)}</div>
    <select id="dict-type" aria-label="参数类型">${dictionaryParameterTypes.map((type) => `<option value="${type}"${type === entry.type ? " selected" : ""}>${type}</option>`).join("")}</select>
    <div class="dictionary-rule-row">${dictionaryToggle("allow-null", "允许为空", hints.nullable)}</div>
    <div class="dictionary-entry-extras dictionary-rule-row">${dictionaryToggle("use-enum", "枚举", Array.isArray(entry.enum), "enum-fields")}${dictionaryToggle("use-constant", "常量", hints.constant !== undefined, "constant-fields")}</div>
    <div id="dict-enum-fields" hidden><label for="dict-enum">枚举值</label><textarea id="dict-enum" rows="2" placeholder="每行一个值，或输入 JSON 数组" spellcheck="false">\n${esc(entry.enum === undefined ? "" : JSON.stringify(entry.enum))}</textarea></div>
    <div id="dict-constant-fields" hidden>${dictionaryInput("constant", "常量值", shownValue(hints.constant))}</div>
    ${dictionaryInput("mock", "Mock", hints.mock, 'placeholder="Mock" maxlength="2000"')}
    ${dictionaryInput("example", "示例值", shownValue(entry.example))}
    <div class="dictionary-entry-core">${dictionaryInput("default", "默认值", shownValue(entry.default), 'placeholder="未设置"')}${dictionaryInput("format", "Format", hints.format, 'list="dict-format-choices" placeholder="请选择或输入" maxlength="2000"')}<datalist id="dict-format-choices"></datalist></div>
    ${ruleRows.join("")}
    <div data-dict-family="string" hidden>${dictionaryInput("pattern", "Pattern", hints.pattern, 'maxlength="2000"')}</div>
    <div data-dict-family="precision" hidden>${dictionaryInput("precision", "保留小数位数", hints.precision, 'type="number" min="0" step="1"')}</div>
    <div><label for="dict-description">字段描述</label><textarea id="dict-description" rows="2">\n${esc(entry.description)}</textarea></div>
  </div>`;
}

function typedDictionaryValue(raw, type, label) {
  if (type === "string") return raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed === null) return null;
    if (type === "array" && Array.isArray(parsed)) return parsed;
    if (
      type === "object" &&
      typeof parsed === "object" &&
      !Array.isArray(parsed)
    )
      return parsed;
    if (type === "boolean" && typeof parsed === "boolean") return parsed;
    if (type === "number" && Number.isFinite(parsed)) return parsed;
    if (type === "integer" && Number.isSafeInteger(parsed)) return parsed;
  } catch {}
  throw Error(label + "与所选参数类型不匹配");
}

export function bindDictionaryEntryEditor(root, entry) {
  const find = (key) => root.querySelector("#dict-" + key);
  const type = find("type");
  const enumToggle = find("use-enum");
  const constantToggle = find("use-constant");
  const updateType = () => {
    const active = new Set([type.value]);
    if (["integer", "number"].includes(type.value)) active.add("numeric");
    if (type.value === "number") active.add("precision");
    for (const group of root.querySelectorAll("[data-dict-family]")) {
      group.hidden = !active.has(group.dataset.dictFamily);
      for (const field of group.querySelectorAll("input"))
        field.disabled = group.hidden;
    }
    find("format-choices").replaceChildren(
      ...(dictionaryFormats[type.value] || []).map((value) => {
        const option = document.createElement("option");
        option.value = value;
        return option;
      }),
    );
  };
  const updateToggles = () => {
    find("enum-fields").hidden = !enumToggle.checked;
    find("constant-fields").hidden = !constantToggle.checked;
  };
  type.addEventListener("change", updateType);
  enumToggle.addEventListener("change", updateToggles);
  constantToggle.addEventListener("change", updateToggles);
  updateType();
  updateToggles();
  function valueOf(key, label, original) {
    const field = find(key);
    if (type.value === entry.type && field.defaultValue === field.value)
      return original;
    if (field.value === "") return;
    return typedDictionaryValue(field.value, type.value, label);
  }
  return () => {
    const value = {
      key: find("key").value.trim(),
      note: find("note").value,
      type: type.value,
      description: find("description").value,
    };
    for (const [field, label] of [
      ["default", "默认值"],
      ["example", "示例值"],
    ]) {
      const resolved = valueOf(field, label, entry[field]);
      if (resolved !== undefined) value[field] = resolved;
    }
    if (enumToggle.checked) {
      const content = find("enum").value.trim();
      if (content.startsWith("[")) {
        try {
          value.enum = JSON.parse(content);
        } catch {
          throw Error("枚举值须为有效的 JSON 数组");
        }
        if (!Array.isArray(value.enum)) throw Error("枚举值须为数组");
      } else
        value.enum = content
          ? content
              .split(/\r?\n/)
              .filter((line) => line.trim())
              .map((line) => typedDictionaryValue(line, type.value, "枚举值"))
          : [];
    }
    const hints = {
      nullable: find("allow-null").checked,
      mock: find("mock").value,
      format: find("format").value,
    };
    if (!find("pattern").disabled) hints.pattern = find("pattern").value;
    if (constantToggle.checked) {
      const constant = valueOf("constant", "常量值", entry.hints?.constant);
      if (constant === undefined) throw Error("请输入常量值");
      hints.constant = constant;
    }
    for (const key of [
      ...Object.values(dictionaryNumberRules)
        .flat()
        .map(([field]) => field),
      "precision",
    ]) {
      const field = find(key);
      if (!field.disabled && field.value !== "")
        hints[key] = field.valueAsNumber;
    }
    const normalized = normalizeDictionaryHints(hints);
    if (normalized) value.hints = normalized;
    return value;
  };
}

export function matchesDictionarySearch(entry, query) {
  const text = query.trim().toLowerCase();
  return [entry.key, entry.description].some((value) =>
    (value ?? "").toLowerCase().includes(text),
  );
}

export function dictionaryViewPosition(page, projectId) {
  if (page?.dataset.dictionaryProject !== projectId) return;
  return {
    scrollTop: page.scrollTop,
    section: page
      .closest(".shell")
      .querySelector(".dictionary-side-nav [aria-current]")?.dataset
      .dictionaryJump,
    tab: page.querySelector('[role="tab"][aria-selected="true"]')?.dataset
      .dictionaryTab,
    queries: Object.fromEntries(
      [...page.querySelectorAll("[data-dictionary-panel]")].map((panel) => [
        panel.dataset.dictionaryPanel,
        panel.querySelector("[data-dictionary-search]").value,
      ]),
    ),
  };
}

export function bindDictionaryView(page, position) {
  const links = [
    ...page.closest(".shell").querySelectorAll("[data-dictionary-jump]"),
  ];
  const markSection = (id) => {
    for (const link of links) {
      if (link.dataset.dictionaryJump === id)
        link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  };
  for (const link of links)
    link.addEventListener("click", () => {
      const id = link.dataset.dictionaryJump;
      const heading = page.querySelector("#" + id);
      if (!heading) return;
      markSection(id);
      heading.scrollIntoView({ block: "start", inline: "nearest" });
      heading.focus({ preventScroll: true });
    });
  markSection(position?.section ?? "dictionary-surface-heading");
  page.scrollTop = position?.scrollTop ?? 0;

  const tabs = [...page.querySelectorAll("[data-dictionary-tab]")];
  const panels = [...page.querySelectorAll("[data-dictionary-panel]")];
  const select = (key) => {
    for (const tab of tabs) {
      const selected = tab.dataset.dictionaryTab === key;
      tab.setAttribute("aria-selected", selected);
      tab.tabIndex = selected ? 0 : -1;
    }
    for (const panel of panels)
      panel.hidden = panel.dataset.dictionaryPanel !== key;
  };
  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener("click", () => select(tab.dataset.dictionaryTab));
    tab.addEventListener("keydown", (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
        return;
      const target = {
        Home: 0,
        End: tabs.length - 1,
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
      }[event.key];
      if (!Number.isInteger(target)) return;
      event.preventDefault();
      select(tabs[target].dataset.dictionaryTab);
      tabs[target].focus();
    });
  }
  select(position?.tab === "builtin" ? "builtin" : "custom");
  for (const panel of panels) {
    const search = panel.querySelector("[data-dictionary-search]");
    const rows = [...panel.querySelectorAll("[data-dictionary-row]")].map(
      (row) => {
        const [key, description] = row.querySelectorAll(
          "[data-dictionary-match]",
        );
        return {
          row,
          key: key.textContent,
          description: description.textContent,
        };
      },
    );
    const wrapper = panel.querySelector(".dictionary-table-wrap");
    const empty = panel.querySelector(".dictionary-empty");
    const message = empty.querySelector("[data-dictionary-empty-text]");
    const filter = () => {
      let count = 0;
      for (const { row, key, description } of rows) {
        row.hidden = !matchesDictionarySearch(
          { key, description },
          search.value,
        );
        if (!row.hidden) count++;
      }
      wrapper.hidden = count === 0;
      empty.hidden = count > 0;
      message.textContent = uiText(search.value.trim() ? "未找到匹配参数" : "暂无数据");
    };
    search.value = position?.queries[panel.dataset.dictionaryPanel] ?? "";
    search.addEventListener("input", filter);
    filter();
  }
}

export const builtinParameters = [
  {
    id: "builtin-id",
    key: "id",
    type: "integer",
    description: "唯一标识",
    example: 1,
    note: "内置",
  },
  {
    id: "builtin-name",
    key: "name",
    type: "string",
    description: "名称",
    example: "示例",
    note: "内置",
  },
  {
    id: "builtin-email",
    key: "email",
    type: "string",
    description: "电子邮箱",
    example: "user@example.com",
    note: "内置",
  },
  {
    id: "builtin-page",
    key: "page",
    type: "integer",
    description: "页码",
    default: 1,
    note: "内置",
  },
  {
    id: "builtin-pageSize",
    key: "pageSize",
    type: "integer",
    description: "每页条数",
    default: 20,
    note: "内置",
  },
];
export function effectiveParameterDictionary(project) {
  const custom = project.parameterDictionary || [];
  return [
    ...custom,
    ...(project.settings?.builtinDictionary
      ? builtinParameters.filter(
          (entry) =>
            !custom.some(
              (item) => item.key === entry.key && item.type === entry.type,
            ),
        )
      : []),
  ];
}

// Refuse ambiguous edits: only insert a new own property in a JSON object.
export function insertDictionaryField(body, entry) {
  let object;
  try {
    object = JSON.parse(body.trim() || "{}");
  } catch {
    throw Error("请先修正请求体 JSON，再插入字典字段");
  }
  if (!object || typeof object !== "object" || Array.isArray(object))
    throw Error("字典字段只能插入 JSON 对象");
  if (Object.hasOwn(object, entry.key))
    throw Error("请求体已有同名字段，未覆盖现有值");
  const value = dictionaryValue(entry);
  Object.defineProperty(object, entry.key, {
    value,
    enumerable: true,
    configurable: true,
    writable: true,
  });
  return JSON.stringify(object, null, 2);
}

export function dictionaryValue(entry) {
  if (entry.hints?.constant !== undefined) return entry.hints.constant;
  if (entry.default !== undefined) return entry.default;
  if (entry.example !== undefined) return entry.example;
  if (entry.enum?.length) return entry.enum[0];
  return (
    {
      string: "",
      integer: 0,
      number: 0,
      boolean: false,
      object: {},
      array: [],
    }[entry.type] ?? null
  );
}
