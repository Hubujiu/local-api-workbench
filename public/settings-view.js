import { uiHTML, uiText } from "./workbench-language.js";
import { parameterDescriptionsPanel } from "./parameter-descriptions.js";
import { mcpSettingsPanel } from "./mcp-settings-view.js";
import { globalParametersPanel } from "./global-parameters-view.js";
import { functionPanel } from "./function-view.js";
import { attributePanel } from "./attribute-view.js";
import { errorCodePanel } from "./error-code-view.js";
import { mockFieldPanel } from "./mock-field-view.js";
import { environmentExtras } from "./environment-view.js";
import {
  interfaceStatusPanel,
  resourcePanels,
  resources,
} from "./resource-view.js";
import { icon } from "./icons.js";
import { localProjectImportMarkup } from "./local-project-import.js";
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function settingsPanel(
  project,
  active = "settings-basic",
  parameterFolder = "",
  mcp = {},
  projects = [],
  location = "",
) {
  if (active === "resource-statuses") return interfaceStatusPanel(project);
  if (active === "settings-basic") {
    return uiHTML`<section class="page settings-content settings-basic-page" aria-labelledby="project-basic-heading">
      <div class="page-head"><h1 id="project-basic-heading">基本设置</h1><details class="project-basic-actions"><summary class="ghost" aria-label="更多项目操作" title="更多项目操作">${icon("more")}</summary><button id="archive-project" type="button" class="danger">归档项目</button></details></div>
      <div class="project-identity"><span class="project-folder-mark" aria-hidden="true">${icon("folder-badge")}</span><strong>${esc(project.name)}</strong><button type="button" class="ghost project-edit-name" data-edit-project-field="name" aria-label="编辑项目名称" title="编辑项目名称">${icon("protocol-markdown")}</button></div>
      <section class="project-basic-row" aria-labelledby="project-description-heading"><div><h2 id="project-description-heading">项目描述</h2>${project.description ? `<p>${esc(project.description)}</p>` : ""}</div><button type="button" data-edit-project-field="description" aria-label="编辑项目描述">编辑</button></section>
      <section class="project-basic-row" aria-labelledby="project-storage-heading"><div><h2 id="project-storage-heading">存储位置</h2><p id="project-storage-path" class="muted">${esc(location || "正在读取位置…")}</p></div><button type="button" data-open-project-location>${icon("folder")}打开位置</button></section>
    </section>`;
  }
  if (active === "settings-import") {
    return uiHTML`<section class="page settings-content settings-import-page" aria-labelledby="manual-import-title">
      <h1 id="manual-import-title" tabindex="-1">导入项目（手动）</h1>
      ${localProjectImportMarkup({ filesOnly: true })}
      <div class="manual-import-actions"><button id="manual-import-submit" type="button" class="primary">导入</button></div>
    </section>`;
  }
  let title = "",
    content = "";
  if (active === "settings-global-parameters") {
    title = "全局请求参数";
    content = globalParametersPanel(project, parameterFolder);
  } else if (active === "settings-environments") {
    title = "环境与服务";
    content =
      uiHTML(
        '<div class="page-head"><h2>环境管理</h2><button id="clear-session">清空调试临时变量</button><button id="add-env">＋ 新建环境</button></div>',
      ) +
      project.environments
        .map(
          (e) =>
            '<div class="card"><div class="row"><strong class="grow">' +
            esc(e.name) +
            '</strong><button data-debug-env="' +
            esc(e.id) +
            '">运行时变量</button><button data-edit-variable-definitions="' +
            esc(e.id) +
            '">初始值 / 当前值</button><button data-edit-env="' +
            esc(e.id) +
            '">编辑变量</button><button data-delete-env="' +
            esc(e.id) +
            '" class="danger">删除</button></div><pre>' +
            esc(JSON.stringify(e.variables, null, 2)) +
            "</pre></div>",
        )
        .join("") +
      environmentExtras(project);
  } else if (active === "resource-parameterDescriptions") {
    title = "参数说明库";
    content = parameterDescriptionsPanel(project);
  } else if (active === "resource-functions") {
    title = "自定义函数";
    content = functionPanel(project);
  } else if (active === "resource-attributes") {
    title = "接口属性";
    content = attributePanel(project);
  } else if (active === "resource-statusCodes") {
    title = "状态码字典";
    content = errorCodePanel(project);
  } else if (active.startsWith("resource-") && resources[active.slice(9)]) {
    const key = active.slice(9);
    title = resources[key].name;
    content = resourcePanels(project, key);
  } else if (active === "settings-mock") {
    title = "Mock 服务";
    content =
      '<section id="settings-mock" class="card"><label><input id="mock-enabled" type="checkbox" ' +
      (project.settings?.mockEnabled !== false ? "checked" : "") +
      uiHTML(
        '>启用本项目本地 Mock</label><p class="muted">在接口的 Mock 页维护响应示例与条件响应期望。规则从上到下匹配，一条规则内所有条件必须满足。</p></section>',
      );
  } else if (active === "settings-mock-fields") {
    title = "智能 Mock 匹配";
    content = mockFieldPanel(project);
  } else if (active === "settings-mcp") {
    title = "MCP 连接";
    content = mcpSettingsPanel(project, projects, mcp);
  }
  return (
    '<div class="page settings-content ' +
    (active === "settings-mcp" ? "settings-mcp-page" : "") +
    '"><div class="page-head"><div><h1>' +
    uiText(title) +
    '</h1><span class="muted">' +
    (active === "settings-mcp"
      ? uiText("让本机 AI 工具读取已授权的项目与接口，权限由你独立控制。")
      : uiText("项目配置") + " · " + esc(project.name)) +
    "</span></div>" +
    (active === "settings-mcp"
      ? ""
      : uiHTML(
          '<div class="toolbar"><button id="archive-project" class="danger">归档项目</button><button id="save" class="primary">保存配置</button></div>',
        )) +
    "</div>" +
    content +
    "</div>"
  );
}
