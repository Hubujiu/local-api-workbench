# Apipost 单机版交互对齐交接

## 接续位置

- 仓库 `Hubujiu/local-api-workbench`
- 分支 `codex/apipost-ui-ux-handoff`
- 2026-12-02 代码验收提交 [0dfcb995](https://github.com/Hubujiu/local-api-workbench/commit/0dfcb9959b7a04d2e166c43348d6c9e932d4456f)

全应用双侧验收仍在进行。目前以 Linux 上实际运行的 Apipost 单机版 2.0.1 为参照。接续时先拉取分支并核对工作树，随后在隔离项目里切换原版与工作台，逐项核对入口、操作顺序、数据范围、焦点、反馈、取消和落盘。工作台延续自己的蓝灰视觉，并保留浅色、深色、键盘和窄窗口体验。按实际双侧结果更新验收表。[应用逐项验收](docs/visual/APIPOST-UX-ACCEPTANCE.md)

## 已复验的主要流程

| 范围 | 进度 |
| --- | --- |
| 目录与接口列表 | 原版子树经系统剪贴板粘贴进指定目录，已读回嵌套、空目录、接口、Markdown 以及父层参数。两侧复验了同名目录、刷新、跨页勾选、批量标签与状态、移动及取消。工作台保持每份同名目录的独立身份，且可分别回收和恢复。 |
| HTTP 与文档 | 响应编码切换复用已收到的响应。发送后可按选项填充响应示例。工作台已接通手动 HTTP 的代理与客户端证书，验证连接、取消及重启。密码分享经独立访客页验证，轮换、撤销、到期和重启均复验。 |
| Socket.IO 监听 | 两侧使用回环服务，在同一连接内关闭再重新开启监听，核对关闭期间的 Ack、未列出事件、行顺序、说明、删除与焦点。工作台按会话返回的监听范围更新显示。 |
| Socket.IO 消息与示例 | 已复验 Text、JSON 请求消息和 Text、JSON、Binary 响应示例。基础响应数据结构可用 Raw JSON 编辑，已核对无效输入、取消、保存重载、字段顺序、类型及必填状态。JSON 显示使用缩进，剪贴板保留示例原文。 |
| Socket.IO 回迁 | Apipost 2.0.1 手动导入自己导出的文件也会跳过 Socket.IO。工作台的导出预览提示该差异。目录接口列表勾选一条 Socket.IO 后，选择「Apipost 剪贴板」，可通过原版目标目录的「粘贴接口/文本」回迁。Linux 打包版已复验取消、原剪贴板、焦点和目标目录范围。 |
| gRPC 与 GraphQL | 原版单文件 gRPC 的命名请求和 GraphQL 的命名查询、变量，经系统剪贴板保存并在回环服务验证。工作台可为 gRPC 选择含子目录的依赖目录，解析、调用及重载已测。 |
| MCP、回收站与桌面 | 两侧用标准 SDK 分别调用了 30 个本地 MCP 工具，并用两个项目复验撤权。永久删除和清空已接通。Linux 实测系统剪贴板、托盘、关闭取消、正常退出和重启。数据库各引擎的实库覆盖见专项记录。 |

更细的结果和兼容边界见 [MCP 工具验收](docs/visual/APIPOST-MCP-TOOLS-ACCEPTANCE.md) 和 [数据库验收](docs/visual/APIPOST-DATABASE-ACCEPTANCE.md)。

## 下一次先接 gRPC Metadata

原版的实测已到请求侧 Metadata 表。进入 gRPC 的「设计」，打开 Proto 中的具体方法，再选左侧 Metadata。右侧同名标签显示响应 Metadata。这一步已经在隔离项目中打开表格并确认空白行和全选状态。普通行的保存与实发、未勾选行、刷新和取消仍需逐项核对。

1. 用本机回环 gRPC 服务添加一条普通启用行和一条停用行。记录名称、值、说明、顺序、缺省勾选及编辑后的焦点。保存后重开，从原版复制这条接口，核对落盘格式，并让回环服务确认收到的 Metadata。
2. 对照工作台的 gRPC 编辑器和原版 Metadata 转换。当前调试入口使用临时 JSON 数组。完整项目导入保留必需的键并去除源值。单条剪贴板遇到启用的 Metadata 会拒绝粘贴。复验时保持已有的凭据处理、项目隔离及显式调用约束。[gRPC 编辑器](public/grpc-unary-workbench.js) · [原版 Metadata 转换](src/apipost-grpc-metadata.mjs)
3. 然后补验 gRPC 自定义响应示例及多文件独立导出、GraphQL 缓存 Schema 和响应示例、同名目录的 Apipost 文件往返、项目绑定配置和发送数据 JSON 化。Socket.IO 仍有字段表编辑、模型引用、生成规则及事件名模板。英语组合诊断和实库缺口按逐项验收记录继续。

## 启动与回归

使用 Node.js 24 LTS。工作台的隔离数据目录可在启动时指定，桌面构建和安装步骤见 [README](README.md)。

```sh
npm ci
LOCAL_API_DATA="$(mktemp -d)" npm start
```

在另一个终端运行相关专项。浏览器专项需要 Playwright 和 Chromium，使用系统 Chromium 时设置 `CHROMIUM_PATH`。桌面专项需要本平台 Electron 构建、可用的桌面和系统剪贴板。

```sh
npm run check
node tests/directory-clipboard-ui.mjs
node tests/directory-workspace-ui.mjs
node tests/directory-protocol-batch-ui.mjs
node tests/socketio-listeners-ui.mjs
node tests/socketio-listeners-ui.mjs --desktop
node tests/desktop-folder-clipboard-ui.mjs
node tests/document-share-ui.mjs
node tests/http-response-encoding-ui.mjs
node tests/workbench-network-settings-ui.mjs
node tests/workbench-language-ui.mjs
node tests/ui-smoke.mjs
npm test
```

- 最新 Socket.IO 监听、Raw JSON 数据结构、三种响应示例及系统剪贴板专项在 Chromium 和 Linux 打包版通过。145 项相关 Node 测试通过。
- 加入基础响应数据结构后的 Chromium 端到端冒烟通过，回执为 `UI_SMOKE_PASS`。
- 全量 Node 运行在回归修复前启动。已修复脚本编译引入运行时依赖和 cURL 测试适配两个问题，并复跑通过相关用例。XML 边界和 HTTP/2 stdio 组合用例串行复跑通过。当前交接仍需确认修复后全量结果。
- 隔离项目、截图、回执和打包产物由执行机生成。重新检出后可按上述命令重建并复验。仓库内的验收表记录了可复验的行为和覆盖范围。
