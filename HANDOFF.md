# Apipost 单机版交互对齐交接

## 接续位置

- 仓库 `Hubujiu/local-api-workbench`
- 分支 `codex/apipost-ui-ux-handoff`
- 最近一次拉取的交接提交为 [44296180](https://github.com/Hubujiu/local-api-workbench/commit/442961809c20ac1fc1b7109110319b3c201e8e3c)，Windows 候选安装包对应产品修复 `64d2dddd`。[Windows 实测记录](docs/visual/APIPOST-WINDOWS-ACCEPTANCE.md)

全应用双侧验收仍在进行。交互对照主要来自 Linux 上的 Apipost 单机版 2.0.1，Windows 11 已补验原版通知区域行为和工作台安装版。接续时先拉取分支并核对工作树，随后在隔离项目里切换原版与工作台，逐项核对入口、操作顺序、数据范围、焦点、反馈、取消和落盘。工作台延续自己的蓝灰视觉，并保留浅色、深色、键盘和窄窗口体验。按实际双侧结果更新验收表。[应用逐项验收](docs/visual/APIPOST-UX-ACCEPTANCE.md)

## 已复验的主要流程

| 范围 | 进度 |
| --- | --- |
| 目录与接口列表 | 原版子树经系统剪贴板粘贴进指定目录，已读回嵌套、空目录、接口、Markdown 以及父层参数。两侧复验了同名目录、刷新、跨页勾选、批量标签与状态、移动及取消。工作台保持每份同名目录的独立身份，且可分别回收和恢复。 |
| HTTP 与文档 | 响应编码切换复用已收到的响应。发送后可按选项填充响应示例。工作台已接通手动 HTTP 的代理与客户端证书，验证连接、取消及重启。密码分享经独立访客页验证，轮换、撤销、到期和重启均复验。 |
| Socket.IO 监听 | 两侧使用回环服务，在同一连接内关闭再重新开启监听，核对关闭期间的 Ack、未列出事件、行顺序、说明、删除与焦点。工作台按会话返回的监听范围更新显示。 |
| Socket.IO 事件名 | 原版在所选环境保存 `wb_event` 后，仍按原文发送及监听 `{{wb_event}}`。工作台的导入、会话和导出均保留该事件名，回环服务和 Ack 复验通过。 |
| Socket.IO 消息与示例 | 已复验 Text、JSON 请求消息和 Text、JSON、Binary 响应示例。响应数据结构从字段表与 Raw JSON 均可编辑。新增、改名、删除、类型、说明和必填经保存重开及原版回迁读回。JSON 显示使用缩进，剪贴板保留示例原文。 |
| Socket.IO 示例生成 | 原版与工作台从响应结构生成示例时，整数规则 `@integer(7,7)` 均得到 `7`。原版保存了布尔规则字面量 `true`，实测生成值有变化。工作台支持类型匹配的 JSON 字面量，在预览确认时只更新当前命名消息。 |
| Socket.IO 模型引用 | 两侧从新增字段入口选择本项目模型。取消清空选择。解除关联把模型字段转成当前结构的字段。工作台可为缺失引用指定本项目的兼容模型，保留字段覆盖。打包版回迁到有同 ID 模型的原版项目，读回引用与响应正文。 |
| Socket.IO 模型字段设置 | 原版剪贴板读回说明、默认值、隐藏、枚举、Format 和 Mock。工作台接通字段级编辑、取消、恢复、校验及重开。打包版回迁后原版二次复制保留覆盖数据。原版可能隐藏被覆盖的字段，复制时有对应提示。 |
| Socket.IO 组合结构 | 原版用 Raw 写入 `anyOf`、`allOf` 和 `oneOf`，从字段表添加对象分支后保存。两侧会从有效的选择分支生成示例，`allOf` 样本包含两支的字段。工作台字段表可以增删和修改分支，提供生成预览和取消。 |
| Socket.IO 项目文件 | 原版在目录接口列表勾选一条 Socket.IO，导出的文件包含所选项和关联模型。Chromium 与 Linux 打包版从原文件预览、取消、确认、重开。工作台按目标 ID 重新绑定模型。浏览器另验只勾协议定义时带入必要模型和字段覆盖。 |
| Socket.IO 请求结构 | 原版保存具名 JSON 消息的字段和默认值，从设计参数直接生成当前请求正文。工作台接通字段表、Raw 编辑和生成。已复验无效 Raw、取消与焦点、独立消息和剪贴板回迁。原版从打包版回迁的结构生成正文并实际发出。 |
| Socket.IO 发送正文 | 两侧用回环服务核对 JSON 对象、数组、字符串、数字、布尔值和 null。有效 JSON 按解析后的类型发送，无效 JSON 和 Text 保留原文。空白正文禁用发送。Binary 的 Base64 和十六进制分别随具名消息保存，切换编码保留编辑器原文，两种样本实际发出相同的四个字节。 |
| Socket.IO 回迁 | Apipost 2.0.1 手动导入自己导出的文件也会跳过 Socket.IO。工作台的导出预览提示该差异。目录接口列表勾选一条 Socket.IO 后，选择「Apipost 剪贴板」，可通过原版目标目录的「粘贴接口/文本」回迁。Linux 打包版已复验取消、原剪贴板、焦点和目标目录范围。 |
| gRPC 与 GraphQL | 原版单文件 gRPC 的命名请求和 GraphQL 的命名查询、变量，经系统剪贴板保存并在回环服务验证。工作台可加载含子目录的 Proto 依赖，复制时可将同包、同语法的本地依赖合并。原版粘贴后打开方法、调用并读回请求。 |
| 数据库实库与 SSH | Oracle Free 与 SQL Server Developer 在 Linux 两侧实际查询了同一厂商实例并读回精确小数。Windows 两侧已查询原厂 DM8。工作台经双向 TLS 保留精度，原版走普通回环连接时用 `TO_CHAR` 读回完整小数。工作台接通 PostgreSQL、MySQL、GoldenDB 和 Redis 的 SSH 表单。GoldenDB 兼容线路完成密码和私钥认证，错指纹在转发前被拒绝。原版 MySQL 与 GoldenDB 在 SSH 接收端均送出空密码。原版 GoldenDB 选择私钥后也未发起公钥认证。[数据库专项](docs/visual/APIPOST-DATABASE-ACCEPTANCE.md) |
| gRPC Metadata | 两侧复验了勾选、关闭时的三种选择和保存重开。原版拖动 `-bin` 行后，剪贴板保留顺序、名称、说明、勾选、Base64 及模板原文。原版在两个所选环境各调用一次，接收端均未收到自定义 Metadata。工作台的剪贴板迁移保留行结构，调用时填写临时值，`-bin` 行以 Base64 输入并发出字节。 |
| gRPC 流 | 两侧服务端流均收到连续消息。第一条消息后取消时，两侧界面均保留已收消息。工作台的回环服务收到取消，原版这次调用在服务端继续到正常结束。工作台的客户端流、双向流及半关闭通过浏览器实测；原版点击这两种调用均显示「暂不支持」。 |
| 同名目录文件 | 工作台选区导出后，原版作为新项目导入并读回独立 ID、说明与子接口。原版实际导出的文件也已在工作台预览、取消及导入。只选择第二条接口时，保存结果只包含它的目录、说明和上级目录。 |
| 项目基本设置 | 两侧复验名称、描述、取消及项目切换。工作台另复验拒绝空白名称、输入焦点、读取和复制当前项目位置，以及英语描述编辑。 |
| 项目服务绑定 | 两侧为同一服务设置两个环境地址，使用相同的相对路径在两个回环服务读回。工作台复验取消、无效地址提示、焦点、项目隔离和保存后执行。原版在一次快速切换时沿用了前一个环境，稳定后到达所选地址。 |
| 发送数据 JSON 化 | 两侧对同一回环服务核对有效 JSON 的长整数、转义、重复键和 JSON 字符串。原版两态均实际发送无效 JSON，合法双层 JSON 和脚本替换后的 JSON 也分别收到相同字节。工作台的 JSON 模式先校验语法，Raw 模式用 JSON MIME 可发送同样的原文。原版开关的实际转换条件待确认。 |
| GraphQL Schema 与示例 | 工作台读入原版实际剪贴板的 Schema 与每条查询的响应示例，可展开、搜索和勾选字段。实测父字段选中子字段，取消参数修改保留 Query，确认后带上 `$id`。手动刷新 Schema 及取消、查询调用、按查询保存响应示例和重载均已在打包版复验。 |
| GraphQL 单条回迁 | 工作台勾选一条 GraphQL 复制到系统剪贴板。原版在指定目录粘贴后打开两条查询，二次复制核对 Query、变量、Schema 和两条独立响应示例。工作台取消时保留原剪贴板、勾选和焦点。 |
| MCP、回收站与桌面 | 两侧用标准 SDK 分别调用了 30 个本地 MCP 工具，并用两个项目复验撤权。永久删除和清空已接通。Linux 实测系统剪贴板、托盘、关闭取消、正常退出和重启。数据库各引擎的实库覆盖见专项记录。 |

更细的结果和兼容边界见 [MCP 工具验收](docs/visual/APIPOST-MCP-TOOLS-ACCEPTANCE.md) 和 [数据库验收](docs/visual/APIPOST-DATABASE-ACCEPTANCE.md)。

## 待继续核对

Windows 11 x64 已完成候选 MSI、0.1.0 升级与通知区域实测。Socket.IO 示例在会话刷新后仍可应用到当前编辑器，gRPC 的结果与取消提示已补英语。Windows 正式签名发行和 macOS 安装、托盘仍待验收。[Windows 实测记录](docs/visual/APIPOST-WINDOWS-ACCEPTANCE.md)

原版和工作台的 Socket.IO 模型选择器均禁选本次以 `allOf` 为根节点的模型。原版可空、必填覆盖的保存条件和「发送数据 JSON 化」的转换条件仍需核对。原厂 GoldenDB 等待获准直连的隔离实例或试用介质。Windows 原版 Apipost 的达梦表单连接双向 TLS 实例时报缺少证书目录。其他页面仍有少数英语动态诊断待补。[剩余范围](docs/visual/APIPOST-UX-ACCEPTANCE.md#仍需的证据与兼容差异)

gRPC 原版预览页显示「开发中」。设计页测试并保存后，方法的剪贴板仍只有空白的成功和失败响应示例，编辑入口待确认。原版直接载入本机多文件依赖时报「云端参数错误」。同包本地依赖可经工作台合并为单文件，再从剪贴板回迁。跨包、文件级选项及内置依赖可保存在工作台项目，独立 Apipost 导出仍待接入。原版保留剪贴板中的 `uint64` 精确文本，实际调用 `9223372036854775807` 时接收端读到 `9223372036854775808`。[gRPC 编辑器](public/grpc-unary-workbench.js) · [Proto 转换](src/apipost-grpc-source.mjs)

## 启动与回归

使用 Node.js 24 LTS。工作台的隔离数据目录可在启动时指定，桌面构建和安装步骤见 [README](README.md)。

```sh
npm ci
LOCAL_API_DATA="$(mktemp -d)" npm run start:server
```

在另一个终端运行相关专项。浏览器专项需要 Playwright 和 Chromium，使用系统 Chromium 时设置 `CHROMIUM_PATH`。桌面专项通过 NSH 工具链运行，需要桌面和系统剪贴板时使用对应平台的原生目标。

```sh
npm run check
node tests/directory-clipboard-ui.mjs
node tests/directory-workspace-ui.mjs
node tests/directory-protocol-batch-ui.mjs
node tests/apipost-file-preview-ui.mjs
node tests/apipost-file-preview-ui.mjs --desktop
node tests/socketio-listeners-ui.mjs
node tests/socketio-listeners-ui.mjs --desktop
node tests/socketio-models-ui.mjs
node tests/socketio-models-ui.mjs --desktop
node tests/grpc-metadata-ui.mjs
node tests/grpc-metadata-ui.mjs --desktop
node tests/graphql-native-cache-ui.mjs
node tests/graphql-native-cache-ui.mjs --desktop
node tests/desktop-folder-clipboard-ui.mjs
node tests/document-share-ui.mjs
node tests/http-response-encoding-ui.mjs
node tests/workbench-network-settings-ui.mjs
node tests/workbench-language-ui.mjs
node tests/ui-smoke.mjs
npm test
```

- 最新 Socket.IO 监听、Raw JSON 数据结构、三种响应示例及系统剪贴板专项在 Chromium 和 Linux 打包版通过。145 项相关 Node 测试通过。
- Socket.IO 模型引用和字段设置在 Chromium 和 Linux 打包版通过。用原版剪贴板复测了说明、默认值、隐藏、恢复、取消、重开、生效范围和生成。
- Socket.IO 请求结构、正文类型及二进制专项使用原版实际复制的定义。生成保留其他消息及响应示例，点击发送才到达回环服务。相关 Node 专项 174 项通过。
- gRPC Metadata 的 Chromium 与 Linux 打包专项均通过，覆盖粘贴、勾选、焦点、调用、取消、关标签、重载及反向剪贴板。43 项相关 Node 测试通过。
- 补验的 gRPC 二进制与模板 Metadata 专项在 Chromium 和 Linux 打包版通过，相关 Node 测试 29 项通过。回迁原版后四行顺序、说明和勾选一致，临时值为空。
- 本轮新验收以原版 2.0.1 和打包工作台的实际剪贴板文件、回环请求及界面截图为凭据。需要复跑原版输入时，可按验收表中的文件名设置 `SOCKETIO_NATIVE_REQUEST_SCHEMA`、`SOCKETIO_NATIVE_BINARY_REQUEST`、`GRPC_NATIVE_METADATA_CLIPBOARD` 与 `GRPC_NATIVE_ADVANCED_METADATA_CLIPBOARD`。
- GraphQL 缓存、屏幕字段、在线刷新、取消和按查询保存响应示例的 Chromium 与 Linux 打包专项均通过。缓存重开和单次调用见逐项验收表。
- Apipost 文件预览和同名目录按选区导入在 Chromium 与 Linux 打包版通过。两侧使用原版实际导出的文件复验。
- 加入基础响应数据结构后的 Chromium 端到端冒烟通过，回执为 `UI_SMOKE_PASS`。
- 最新构建的 Linux 打包版冒烟通过，回执为 `PACKAGED_DESKTOP_SMOKE_PASS`。已改动的 43 个应用源码文件与包内文件逐一比对一致。
- 较新的全量 Node 运行记录为 7,352 项通过、3 项失败、13 项跳过。失败的 gRPC 脚本、Mock 隔离和脚本配额用例已分别复跑通过。全量运行期间继续修改了 GraphQL 和同名目录，最新变更另有专项回归。
- 隔离快照的串行全量 Node 运行共 7,369 项，7,343 项通过、7 项失败、19 项跳过。修正了同名路径冲突和对旧行为的断言。其余 6 项逐项复跑通过。当前协议和手动导入专项 317 项通过。[本轮回归记录](docs/visual/APIPOST-UX-ACCEPTANCE.md#本轮回归)
- 本次进入工作区时的隔离快照共 7,367 项，7,346 项通过、2 项失败、19 项跳过。OpenAPI 文件预览测试改为调用现有读入入口，随后复跑通过。SSE 行超时用例所在文件单独复跑 28 项通过。新变更的整库结果及双侧证据见本轮记录。[本轮回归记录](docs/visual/APIPOST-UX-ACCEPTANCE.md#本轮回归)
- 后续隔离快照的整库回归共 7,372 项，7,348 项通过、5 项失败、19 项跳过。失败的 MCP SDK、Header、Text、变量和 XML 断言随后逐项复跑通过。最终工作区的 161 项专项通过，覆盖此快照之后的 gRPC 取消回执和项目文件模型导入修复。最终 Linux 构建和打包版冒烟通过。[本轮回归记录](docs/visual/APIPOST-UX-ACCEPTANCE.md#本轮回归)
- 隔离项目、截图、回执和打包产物由执行机生成。重新检出后可按上述命令重建并复验。仓库内的验收表记录了可复验的行为和覆盖范围。
