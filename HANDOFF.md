# Apipost 单机版交互对齐交接

## 接续入口

- 仓库 `Hubujiu/local-api-workbench`
- 接续分支 `codex/apipost-ui-ux-handoff`
- 本轮工作从 `main` 的 `c172114b2fd3c827d82b92cac29f8a41b9c5fcc0` 继续。原对话的目标已暂停，由接手对话按用户指示继续。

以本机安装的 **Apipost 单机版**为交互参照。用 Computer Use 实测同一个入口、操作顺序、选中状态、反馈、取消和错误恢复，再在工作台验证结果。界面采用 Local API Workbench 自己的蓝灰视觉，覆盖浅色、深色、键盘焦点和窄窗口。暂缺后端的功能可先做可走通的界面，明确提示接入进度。整个应用的逐项对照和验收仍在进行。

## 当前实现

| 范围 | 当前行为 | 主要入口 |
| --- | --- | --- |
| APIs 工作区 | 资源树、目录菜单、标签页管理、HTTP 响应检查和示例编辑，独立的目录设置、参数与接口列表 | `public/app.js`、`public/api-sidebar-tree.js`、`public/api-wire-tab.js`、`public/workspace-tab-tools.js` |
| 目录与接口列表 | 右键菜单、目录移动与回收、恢复目录说明，按协议多选筛选，批量状态、移动与回收，按勾选导出 Apipost 或 Swagger | `public/api-row-menu.js`、`public/directory-workspace.js`、`src/api-resource-lifecycle.mjs`、`src/scoped-definition-export.mjs` |
| 接口状态 | 内联新建与选色、设默认、保护默认，删除其他状态时重分配。旧项目在未配置状态时隐式显示初始值，覆盖 Postman 导出兼容性 | `public/resource-view.js`、`public/settings-view.js`、`src/resources.mjs` |
| 文档和偏好 | 本地只读文档分享、分享范围与有效期、桌面主题和布局偏好在重启后可恢复 | `public/document-share-view.js`、`public/document-share-model.js`、`desktop/workbench-preferences.mjs` |
| 其他已更新范围 | 最近记录、字典、项目设置、回收站、执行计划界面及协议编辑器。各入口仍需逐项对照 | `public/recent-preview.js`、`public/dictionary-view.js`、`public/empty-trash.js`、`public/plan-view.js` |

## 从这里继续

1. 从目录菜单的「复制」「粘贴接口/文本」和接口列表「刷新」开始。原版已观察到菜单入口，复制结果及刷新对筛选、分页、勾选的影响待在隔离样例中实测。工作台的目录「复制」目前灰显，粘贴沿用导入入口，列表刷新目前重绘已加载的数据。关注目标目录、重名、嵌套项、选中项和未保存草稿。
2. 补齐标签写入、部分协议的批量动作和密码分享。全局代理、客户端证书、英语和托盘已有部分界面，实际行为待接入与复测。含必要依赖的定义导出目前增加范围确认，应按原版证据核对流程。
3. 按工作区入口逐项留证，覆盖打开、编辑、取消、保存、刷新、重启和窄窗口。删改、发送及跨项目操作使用独立测试数据。启动、MCP 和项目数据边界参考 `README.md`。

## 复验命令

使用 Node.js 24 LTS。根目录安装依赖后可用 `npm start` 打开网页工作台，桌面入口见 `README.md`。验证写入时可用 `LOCAL_API_DATA` 指向独立测试目录。

```sh
npm run check
node tests/directory-workspace-ui.mjs
node tests/document-share-ui.mjs
node tests/ui-smoke.mjs
npm test
```

浏览器脚本需要 Playwright 和 Chromium。CI 的安装方式见 `.github/workflows/ci.yml`。使用独立安装时可通过 `PLAYWRIGHT_PACKAGE` 指向 Playwright 包目录，通过 `NODE_PATH` 指向其 `node_modules`，通过 `CHROMIUM_PATH` 指向浏览器可执行文件。

上次实现验收输出包含 `DIRECTORY_WORKSPACE_UI_PASS`、`UI_SMOKE_PASS` 和 115 项相关 Node 测试通过。该证据针对已实现的流程。接手后按改动范围重新运行，并在原版与工作台两侧核对剩余路径。

## 交接提示词

> 请在 `Hubujiu/local-api-workbench` 的 `codex/apipost-ui-ux-handoff` 分支继续。先读根目录 `HANDOFF.md`，核对当前工作树和已有实现。用 Computer Use 对照我电脑上的 Apipost 单机版，从目录复制、粘贴和列表刷新开始，确认每个入口的步骤、数据范围、勾选、焦点、反馈和取消行为。保留工作台自己的视觉风格，逐项补齐全应用的交互细节。暂缺后端的功能先做完整界面并标明接入状态。在隔离项目上验证每个流程与回归测试，依据最新实测区分已通过和待验收项。
