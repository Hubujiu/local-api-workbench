# Apipost 单机版双侧验收

验收使用 Linux 上运行的 Apipost 单机版 2.0.1。最新一轮从 GitHub 的 `codex/apipost-ui-ux-handoff` 分支提交 `556a04a206f77cd20a0f371baf411d69dc5c1668` 接续。工作台的网页交互在 Chromium 中验证，桌面启动、退出和重启使用从当前工作树构建的 Linux Electron 包。

两侧分别使用隔离项目。接口发送、压测、协议会话和查询使用本机合成数据及本地服务。原版较早的逐页面观察见[原生视觉验收索引](APIPOST-NATIVE-VISUAL-MATRIX.md)。下表按首轮操作及可验证的结果记录。当前状态见文末的本轮补验。

## 项目、编辑与数据

| 流程 | 原版 | 工作台 |
| --- | --- | --- |
| 项目创建、搜索及切换 | 创建合成项目，搜索无匹配，带草稿切换时观察取消、不保存、保存并继续。切到默认项目后合成目录不出现，切回可读已保存的改名。 | 实测相同三种决定、旧标签和筛选清理、目标读取消、超时和失败，返回原项目验证草稿与保存结果。`project-switch-*-ui.mjs` |
| 目录复制、粘贴及列表刷新 | 复制嵌套目录、空目录、HTTP 和 Markdown，在指定目录粘贴。验证同名重复粘贴、非目录文本、跨页勾选、筛选、排序、页码、焦点和未保存说明。 | 导入了原版实际剪贴板并打开 Markdown 核对正文。读取受限时有文本输入和取消。刷新保留有效勾选及草稿，失败时保留现有列表。同名目录的后续结果见补验表。`directory-clipboard-ui.mjs`、`directory-workspace-ui.mjs` |
| HTTP 列表批量标签 | 跨页勾选后增加自定义标签，核对所选范围。 | 实测添加、取消和仅移除所选标签。协议资源的批量动作逐类型核对仍需要补足。 |
| 最近保存与发送历史 | 用实际保存和本机请求验证当天分组、保存记录和发送记录。发送成功、失败和取消使用同一个测试项目。 | 实际发送后打开最近记录，另复测保存版本、折叠、搜索、窄窗及失效读取。定位当天记录时查询限定在当前选中的历史面板。`recent-history-ui.mjs`、`recent-saved-versions-ui.mjs` |
| 回收站 | 合成 HTTP 先取消删除再确认，进入非空回收站勾选，取消恢复后条目仍在，再确认恢复并在接口树重开。 | 加入搜索、当前结果全选和恢复确认，保留行内恢复入口。430 px 隔离项目实测跨筛选选中两项，取消后数据及勾选保留，确认后逐项落盘且他项目不变。永久删除和清空已标注待接入。`empty-trash-ui.mjs`、`request-trash-confirmation-ui.mjs`、`recent-saved-trash-ui.mjs` |
| 定义导入、导出与备份 | Swagger 文件预览显示 4 个接口。关闭后树未写入，重新选择及确认后树出现 4 个入口。Apipost 导出对文件选择器取消后仍保留勾选，重新保存的 JSON 只包含选中的 1 个接口。 | 手动导入先核对未保存草稿的拦截，再验证预览、取消、取消勾选、更新预览和按勾选落盘。桌面实测无效文件返回拒绝回执，项目不变，重读后导入有效定义，继而备份、还原和重启。`openapi-file-selection-ui.mjs`、`scoped-export-surface-ui.mjs`、`desktop-restart-journey.mjs` |
| HTTP 发送与取消 | 对本机合成服务观察 200、403、响应和发送中取消。 | 对同一测试服务实测 200、403 与取消。浏览器检查设计、Path 编辑、JSON 格式化、认证、前后执行操作和环境。 |
| 接口用例 | 创建独立用例，保存后重开，发请求得到 HTTP 200。 | 创建时取消草稿保存，确认字段未丢失。保存草稿并保存用例，运行并确认通过 1 / 1。 |
| Markdown 与字典 | 导入 Markdown，项目树重开核对正文。创建合成数据字段并在字典列表读回。 | 文档编辑实时预览，保存并切回预览。另复测文档历史、双栏滚动、分享范围与字典写入。`workspace-document-ui.mjs`、`document-share-ui.mjs`、`dictionary-entry-ui.mjs` |
| 执行计划 | 添加本机 HTTP 步骤、保存，把原接口地址改为 `/fail` 后执行计划，步骤仍指向保存时的 `/ok`，执行记录显示通过。 | 用同一本地服务保存、执行并从历史查看 200、步骤及快照摘要。另复测步骤选择、计划结构和只读检查。`plan-structure-ui.mjs`、`plan-step-picker-ui.mjs`、`plan-inspection-ui.mjs` |
| 一键压测 | 本机实际完成 2 次，报告显示 2 次成功、0 次失败，运行中出现终止按钮。 | 本机实际完成 2 次并返回结果，另用慢请求验证手动取消。430 px 下压测表单留有可用空间，运行反馈与停止按钮仅出现在所属接口。`load-workspace-ui.mjs`、`load-result-ownership-ui.mjs` |
| SSE | 新建 POST 事件流，保存后发送，看到事件列表，关闭连接。 | 对同一服务创建并保存 POST 事件流，接收事件、查看详情、关闭连接。另通过采集回执和跨项目隔离回归。`sse-capture-owner-ui.mjs` |
| WebSocket、TCP、GraphQL | WebSocket 连接、往返与断开，TCP 客户端与方法收到原始报文回显，GraphQL 编辑 Query 后调用。 | 通过同样的本机目标完成这三种往返，检查收到的正文和会话状态。 |
| Socket.IO | 实际连到本机服务，选择事件名 `sample`、开启 Ack、发送并收到应答，显式断开。 | 实际连接、事件、Ack、停止、保存历史和回执恢复的浏览器回归通过。`ui-smoke.mjs` |
| gRPC | 导入本机 Proto 文件，选择方法，单次请求得到回显，服务端流收到两条响应。 | 浏览器回归实测单次和三类流式调用，包括反射、取消、关闭后核对及保存记录。`ui-smoke.mjs` |

## 服务与桌面

| 流程 | 本次确认 |
| --- | --- |
| MCP | 原版与工作台均只授权合成源项目。原版用界面复制的官方 stdio 配置发现 30 个工具并读取项目列表，关闭后原配置无法读取源项目。工作台以 HTTP SDK 验证只读项目范围和撤销，并通过生产依赖下的 stdio 冒烟。 |
| 数据库 | 原版保存本机 PostgreSQL 连接，在 HTTP 前置操作执行查询。数据库日志记录了该 SQL。工作台通过配置页在同一 PostgreSQL 查询合成行，从打包桌面授权 SQLite 并在第二次启动重新授权和执行。 |
| Mock | 原版的本地 Mock 地址返回 HTTP 200 和空对象。工作台保存合成响应示例，切到 Mock 调试，发送后返回该示例。 |
| Git | 两侧的 Git 按钮实际打开所选隔离项目的终端。工作台还用独立 Git 仓库完成克隆、重开及接口恢复。`project-git-roundtrip.test.mjs` |
| 桌面 | Linux 产物冒烟及正常重启通过。新进程使用新连接，重启未重发请求。备份还原后，项目、接口和历史单独核对。gRPC、Socket.IO 草稿退出测试使用真实 Electron 关闭流程，由测试适配器返回取消选择。 |
| 设置与界面预览 | 浅色、深色、字体缩放、窄窗、焦点和后执行展示通过界面回归。工作台密码验证、全局代理和证书运行接入、托盘接口仍有可见的待接入状态。 |

## 判定与运行记录

- 双侧主流程按上表完成实际操作。MCP 工具发现和授权实测覆盖项目读取与撤销。数据库双侧使用 PostgreSQL，工作台另测试 SQLite 的重启重授权。其他数据库和 MCP 工具组合没有逐项执行。
- 原版复杂继承关系的剪贴板与迁移、非 HTTP 资源的逐类批量标签和状态、英语界面仍有差异或缺实测。验收以各行已列的操作、结果及待接入状态为准。
- `npm run check`、全量 Chromium 冒烟、生产依赖下的 MCP stdio、Linux Electron 冒烟和重启均通过。浏览器冒烟之后完成的回收站、脚本栏和深色欢迎页调整分别运行了专项验证。
- `npm test` 的全量运行共 7,337 项，7,319 项通过、13 项跳过、5 项失败。5 项均用当前分支按原测试名串行复跑通过，失败的全量运行仍保留原判定。

## 2026-12-02 补验

测试使用各自独立的 Apipost 2.0.1 和工作台项目。下表补充本次实际操作以及同一功能已接通的范围。

| 流程 | 双侧操作与结果 |
| --- | --- |
| 目录剪贴板与参数继承 | 从原版菜单复制带两级目录、空目录、Header 覆盖、Query、Cookie、参数类型和说明的已保存子树。工作台从系统剪贴板粘贴，两侧向同一个本机服务发请求，收到相同的实际参数。回到工作台修改父层再发送，子接口跟随变化。两侧还实测目录预执行脚本。工作台验证改名、取消回收、确认回收、还原及重新加载后保留脚本。工作台另在保留来源图的项目中粘贴、重开、再次复制和粘贴，以新身份核对两棵树。 |
| 回收站永久删除与清空 | 原版无勾选时禁用永久删除。单选后取消确认，按钮恢复焦点，确认仅删除所选条目。清空另有确认。工作台在 430 px 下跨页与跨搜索勾选两项，确认只删除这两项。清空余下 10 项时保留活动接口、草稿、其他项目与归档项目，项目内提交受版本检查。 |
| 文档密码分享 | 原版可生成六位随机密码，错误密码停留在验证界面，输入正确密码只显示分享范围。工作台实测访客输错、解锁、刷新和轮换。轮换、撤销及到期会使旧授权失效。正常退出后重新启动 Electron，原绝对链接仍可打开，访客需再次输入密码。 |
| 全局代理与客户端证书 | 原版通过修改设置在本机切换直接 HTTP 和代理请求。两侧实际完成 CONNECT 和 mTLS。工作台加载 CA，按精确主机及端口匹配客户端证书，验证 PFX 编辑、删除、重启和不匹配情况。适用于手动 HTTP 调试。证书校验始终开启，配置作用域见应用设置。 |
| 协议列表批量操作与导出 | SSE、WebSocket、TCP、Socket.IO、gRPC 和 GraphQL 的原版已保存资源可读回实际写入的标签和状态。工作台复测批量标签、移除、状态、移动、取消、回收和按条恢复。两侧批量移动、加标签和改状态后清除勾选，取消保留勾选。原版非 HTTP 标签移除列表显示「暂无数据」，已保存标签可从副本读回。TCP 父客户端回收、恢复涵盖所属方法，未选中的 gRPC 条目仍留在回收站。移动过的项目项在原版恢复到项目根目录，工作台恢复到回收前的目录。混选 Apipost 导出后导回原版，看到 HTTP 和所选协议。Swagger 3.1、3.0 与 2.0 导出仅保存所选 HTTP 路径，并在导出界面明示。两侧的 Postman 批量导出选项都处于禁用状态。 |
| 数据库 | 两侧实际从 MySQL、ClickHouse、Redis、PostgreSQL、Oracle Free、SQL Server Developer 和原厂 DM8 读回隔离数据。Oracle 和 SQL Server 使用同一厂商实例、测试账号和表分别查询并核对精确小数。Windows 工作台直读 DM8 保留小数精度，原版用 `TO_CHAR` 读回完整值。原版 MongoDB 连接与查询返回不支持，工作台在同一实例读取成功。GoldenDB 通过 MySQL 兼容线路完成连接、查行、错密和取消。工作台的授权是项目临时会话，原版可跨重启保留具名配置。[数据库逐项验收](APIPOST-DATABASE-ACCEPTANCE.md) |
| 英语和持久化 | 原版选择英语后重载界面，重启进程后仍使用英语。工作台中英可互切，验证主要导航、HTTP、目录、配置、协议及英文设置。验证窄窗、深色模式、焦点、同名的用户数据与草稿留存。工作台独立访客页跟随访客浏览器语言，后续复验了英语密码挑战、输错、解锁和分享范围。 |
| MCP | 两侧实际通过配置授权，标准 SDK 分别调用 30 个本地工具。六类删除均复测取消确认与确认执行，关闭服务后旧配置不能访问。在四组 OpenAPI 3 导入路径选项中，后续执行地址取自所选环境，再到达同一本机服务。[逐工具结果](APIPOST-MCP-TOOLS-ACCEPTANCE.md) |
| 响应字符编码 | 两侧用本机字节响应复测 UTF-8、GBK、Latin-1、404、复制和最近发送。切换使用本次响应，无目标服务重发。工作台补齐菜单 27 项，保留复制和历史的初始正文，旧记录与二进制按可用数据决定能否转码。 |
| 发送设置与 Mock 变量 | 两侧对同一本机服务分别发送开启和关闭 Mock 的请求，核对 Query、Header、URL 编码表单及 JSON 正文。工作台开关实时生效，历史记录展示实际发出的字节。原版「发送数据 JSON 化」开关两态在本次样本的目标服务端收到相同字节。工作台可保存和重置偏好，转换待验证。 |
| 响应示例自动填充 | 原版在发送后设置选择成功或失败示例。用 HTTP 200 验证可填到所选的失败示例，显式保存后检查项目文件。工作台真实收到 200 与 422，分别填充选定的失败与成功示例，保留另一示例的内容，确认后随项目保存。 |
| 桌面关闭与托盘 | 原版先处理未保存修改，再给出「最小到托盘／退出／不再提醒」，取消保留窗口。在本次 Linux/Xfce 上原版确认选「最小到托盘」后进程退出。工作台同一环境实测托盘出现、后台窗口隐藏，以及面板图标重开同一窗口。另测 Esc 保留草稿和编辑器焦点、记忆选项、退出与落盘。 |

### 后续复验

| 流程 | 实测结果 |
| --- | --- |
| 混合协议剪贴板 | 原版从目录菜单实际复制含 HTTP、SSE、TCP 客户端、WebSocket、Socket.IO 和 gRPC 的子树。工作台从系统剪贴板粘贴到指定目录，重开验证 WebSocket 的文本和十六进制消息、gRPC 服务和方法。工作台打开 gRPC 时复测目录菜单、再次复制粘贴和焦点返回，移动副本时核对了 gRPC 和 Socket.IO 仍在目的目录。原版目录复制的实际数据包含 TCP 客户端，子方法即使单独保存后仍未出现在这份剪贴板中。含父客户端及方法的合成剪贴板在工作台回归中验证重新分配身份和重建链接。 |
| 混合协议列表刷新 | 两侧分别勾选 TCP 方法和 WebSocket，再搜索以隐藏 TCP 方法。刷新保留搜索值和可见勾选，清除搜索后 TCP 方法仍勾选。工作台以键盘操作刷新，焦点返回刷新按钮。 |
| gRPC 单条复制 | 原版分别用中文和英文新建并保存单文件 Proto，然后从接口菜单复制。剪贴板是接口对象，包含当前语言的空白默认消息及响应示例。工作台分别在浏览器和打包版读取并重开，核对服务、方法和本机地址。 |
| 同名目录 | 原版重复粘贴后显示两份同名目录。分别复制时各自包含独立的目录和请求 ID。原版再新建第三份同名目录，并把两份同名目录移到同一个上级目录。工作台保留相同的显示名称，回归覆盖分别复制、取消移动、移动的子项范围、单独回收和恢复。同一项目中另一份目录及未保存说明保持原样。 |
| 同名目录文件 | 工作台按选区导出 Apipost 文件，原版选择 Apipost 格式作为新项目导入，逐支展开读回名称、说明及独立父子关系。再从原版实际导出文件，工作台预览后取消，核对零写入。重新预览并确认，全量导入得到两条独立路径及说明。取消第一条的勾选后更新预览，只写入第二条、对应目录说明和上级目录。Chromium 和 Linux 打包版均复验了后者。 |
| 项目基本设置 | 原版在隔离项目取消描述草稿，保存描述和更名，切项目再返回后读回。原版能保存仅含空格的名称，工作台对此给出必填反馈。工作台复验输入焦点、名称和描述保存、取消、位置读取与复制、其他项目不受影响，以及英语描述编辑。 |
| 项目服务与环境绑定 | 原版对同一服务保存两套前置 URL，编辑器显示所选环境的 URL。两侧的相对路径调用都到达两套回环地址。原版切换后有一次仍打到旧地址，等切换稳定后命中新地址。工作台另复验服务弹窗取消及焦点、无效地址留在编辑器、保存绑定和其他项目不受影响。 |
| Socket.IO 已保存消息 | 原版在隔离项目保存两条命名消息，分别采用 Text 和 JSON。粘贴后保留最后保存时选中的消息，切换消息共享事件名和 Ack。工作台读入原版剪贴板，编辑器保留两条原文，回环服务读回 Text 和这份语法无效的 JSON 的原文，Ack 均按设置发送。有效 JSON 的后续结论见下方。 |
| Socket.IO 监听 | 两侧验证新增行默认关闭、可填写事件名与说明、调整顺序和立即移除。连接打开后，回环服务逐次发送不同的标记，确认关闭后停止显示，重新开启后继续显示，会话连接数始终不变。原版刚切换时的一条消息仍可能沿用旧状态，工作台在状态回执后显示生效范围。工作台也验证了关闭期间可发送并收到 Ack、未列出的事件不会显示、删除后的焦点、取消关闭保留草稿及保存后重载。 |
| Socket.IO 含双花括号的事件名 | 原版选中已保存 `wb_event` 的环境，发送 `{{wb_event}}` 并开启同名监听。回环服务记录原文事件名，原版收到同名 Ack 和监听消息。工作台从保留该事件名的剪贴板导入，在 Chromium 和打包版复验发送、监听、Ack、保存和导出。 |
| Socket.IO 定义回迁 | 原版监听行和消息经系统剪贴板粘贴到工作台。工作台选中单条导出时保留事件名、说明、开关、顺序和 Text、JSON 消息。原版 2.0.1 在「作为新项目」及「导入当前项目」均会跳过自己的 Socket.IO 文件条目，且报告导入成功。工作台导出界面提示该差异。Linux 打包版使用「Apipost 剪贴板」将单条定义粘贴回原版指定目录，两行监听、说明、Ack 及消息模式均读回。取消确认后工作台保留勾选、焦点和剪贴板。 |
| Socket.IO 响应示例 | 原版命名消息保存多行 Text、JSON 与 Binary 响应示例。工作台实际粘贴原版定义，修改 Text 并切换消息，确认 JSON 保持原内容。取消关标签保留示例草稿，保存后重载读回。打包版复制到原版指定目录后二次复制，三种响应格式和原始正文逐条一致。两侧打开 JSON 示例时都以缩进格式显示。Binary 示例按原版保存示例文本，切换格式后保留既有数据结构。 |
| Socket.IO 基础响应数据结构 | 原版在字段表保存字符串、整数和必填标记，剪贴板带有独立的字段顺序。原版 Raw 窗口输入无效 JSON 时仍可继续编辑，取消保留原结构。工作台通过 Raw JSON 打开同一份结构，复测无效输入、取消后的焦点和保存重载，再加布尔字段。打包版经系统剪贴板迁移回原版，原版字段表显示同一顺序和类型，重新复制核对了必填状态。 |
| Socket.IO 响应字段表 | 工作台从字段表新增字段、改名、删除、切换类型、勾选必填及填写说明。切到 Raw 后核对类型、字段顺序和内容，保存重开读回。用系统剪贴板粘贴回原版隔离目录，原版字段表和二次复制均读回新增布尔字段、说明及必填状态。 |
| Socket.IO Mock 与生成示例 | 原版在响应数据结构中保存 `@integer(7,7)`，两次生成均得到 `7`。布尔字面量 `true` 能从原版副本读回，生成结果有变化。工作台从同一结构生成整数 `7` 和布尔 `true`，在预览取消后保留示例和返回焦点，确认只更新当前命名消息。 |
| Socket.IO 响应模型引用 | 原版选择本项目的模型，搜索、勾选和取消后重新打开，勾选已清空。确认后显示被引用字段，解除关联保留字段并改为可编辑。原版实际剪贴板只携带引用，仍含两条新增后的临时空行。工作台忽略空行并保留已保存引用，实测两个隔离项目的模型列表、取消、焦点、展开、保存重开、解除关联和生成。Linux 打包版复制回具有同 ID 模型的原版项目，原版显示引用字段并读回相同的引用及响应正文。 |
| Socket.IO 模型字段设置 | 原版从同一模型的三个独立接口实测说明、默认值和隐藏，二次复制分别读回 `description`、`default` 和 `null`。原版自粘贴及工作台回迁时，说明覆盖和响应正文均保留。原版字段表可能隐藏带覆盖说明的字段，同项目未覆盖的对照字段和模型本身仍可读。工作台保持显示有效字段，显式隐藏时从生成结果移除。Chromium 与打包版复验无效默认值、取消与焦点、单项恢复、隐藏重开、生成和项目内模型保持原值。 |
| Socket.IO 高级字段覆盖 | 原版同一接口的三个具名消息分别保存枚举、Format 和 Mock。工作台以原版实际剪贴板检查类型校验、取消、单项恢复、保存重开及生成。在隔离项目中把枚举、日期格式和 Mock 保存于同一字段。原版粘贴打包版结果后，二次复制读回各条消息的完整覆盖。结构表仍可能隐藏被覆盖字段。 |
| Socket.IO 组合结构 | 原版 Raw 写入 `anyOf`、`allOf`、`oneOf` 后显示组合节点。添加子级节点会追加对象分支，复制读回顺序和默认值。两个选择组合多次生成得到不同分支，`allOf` 每次包含两支字段。工作台字段表接通新增、删除、类型修改、取消、保存重开及按消息生成。生成前可预览，确认后写入当前消息。原版粘贴打包版并二次复制后读回新增分支、结构及示例。 |
| Socket.IO 跨项目模型恢复 | 原版单条剪贴板中项目 ID 为 `-1`，保留模型引用 ID。原版模型侧栏菜单提供移动与删除。工作台把该剪贴板粘贴到缺少原模型的隔离项目，搜索并选择当前项目的兼容模型。Esc 取消后保留缺失引用和焦点，确认后按原槽位接上新模型，旧字段覆盖保留。 |
| Socket.IO 文件模型依赖 | 在原版移除本轮创建的临时 SSH 测试连接后，重新导出所选 Socket.IO 接口。原文件含目录、所选接口和引用模型。工作台使用原文件实测预览、取消、确认、重载和项目隔离。以资源集合核对勾选，展示分组顺序可独立调整。保存时按目标 ID 重新绑定模型。Chromium 仅选协议定义时也带入必要模型，保留单条消息的覆盖。 |
| Socket.IO 请求结构与生成 | 原版编辑具名消息的请求字段和默认值，切到调试后生成直接替换该条正文，焦点停在按钮，另一条消息保持原值。工作台粘贴原版的请求结构，复验字段表、Raw 编辑、无效输入、取消后焦点、按消息修改、生成、显式发送、保存和导出。生成动作未发出协议请求。 |
| Socket.IO JSON 发送类型 | 原版手动输入及结构生成的有效 JSON 对象都作为对象送达。实际核对了数组、加引号的字符串、数字、布尔值、null、无效 JSON 和包含 JSON 外形的 Text。无效 JSON 和 Text 作为原文发送，空白正文禁用发送。工作台按相同规则发送，剪贴板保留原始正文。样本整数 `9007199254740993` 在两侧均按 Number 精度送出 `9007199254740992`。 |
| Socket.IO 二进制请求 | 原版的 Binary 可选 Base64 或 Hexadecimal，切换编码保留现有文本。两种编码样本在回环服务读到同样的 `00 FF 01 80`。在两个具名消息分别保存后，原版二次复制得到各自的模式和原始文本。工作台接通两种编码的真实发送、无效十六进制提示、按消息切换、保存重开和导出。 |
| Socket.IO 请求与二进制回迁 | 从 Linux 打包版复制单条定义，原版在隔离目录粘贴。打开两个 Binary 消息并逐条发送，接收端两次读到同样的 `00 FF 01 80`。原版从回迁的请求结构生成 JSON，发送后收到字段和默认值。二次复制读回相同的请求结构、两种编码和值。 |
| gRPC 命名请求 | 原版从单文件 Proto 保存两个带正文的命名请求并分别调用。工作台粘贴后分别调用，回环服务读到相同内容。原版未填的请求可以调用并取得默认值。命名请求按所选方法独立编辑。 |
| gRPC Metadata | 两侧保存重开后读回两行的名称、说明和勾选。关闭草稿的取消、不保存和保存并关闭三种选择均实测。工作台另复验全选、增删、鼠标和键盘排序、焦点、缺值反馈及显式取消。原版两次调用到达回环服务，自定义 Metadata 为空。工作台发送启用行的临时值，停用行未发出。临时值在关闭或离开调用面板后清除，导入和导出均保留行结构。 |
| gRPC 二进制与模板 Metadata | 原版把 `x-proof-bin` 拖到第一行，保存后二次复制读回新顺序、`AP8BgA==` 和另一行的 `{{wb_event}}`。选择无绑定和有该变量的两个环境分别调用，回环服务正常响应，两次自定义 Metadata 均为空。工作台粘贴原版副本，保留行顺序、说明和勾选，值在调用面板填写。回环服务实际读到 `00 FF 01 80` 与本次填入的文本。打包版复制回原版后重开四行，临时值为空。 |
| gRPC 单条回迁 | 工作台勾选一条单文件 gRPC，确认「Apipost 剪贴板」后粘贴回原版隔离目录，原版读回方法、行名称、说明与勾选。Metadata 的值保持空白。取消复制保留剪贴板、勾选和返回焦点。 |
| gRPC 实时响应与保存 | 原版设计页执行 `Probe`，Response 显示合成字段值。点击保存后复制该定义，请求示例保留字段值，两个默认响应示例的正文仍为空。响应区仅观察到 Response 和 Metadata 入口。 |
| gRPC 流和断开 | 原版服务端流实际显示两条消息及调用完成。使用同一个延迟服务，在两侧收到第一帧后断开。两侧界面保留第一帧。原版显示「断开连接」，服务端仍走到正常结束。工作台保存取消回执，服务端检测到取消。普通请求标签在取消回执中也同时显示状态和已收帧。原版客户端流和双向流点击「调用」均显示「暂不支持」，服务端无相应连接。工作台浏览器回归通过客户端流、双向流、半关闭及恢复。 |
| Linux 系统剪贴板 | 工作台打包版右键打开目录菜单，按 Esc 取消时回到原目录且保留剪贴板，确认复制才写入系统剪贴板。打包版粘贴原版录下的协议消息，在各自的回环服务发送、编辑和保存，正常退出后重启并读回。重开与保存过程中回环服务未收到额外消息。 |
| GraphQL 命名查询 | 原版保存了两个同名查询，其中一条有 JSON 变量。工作台打包版从实际剪贴板粘贴，保留两条查询和变量，按原顺序选中第一条。切到第二条再回到第一条并发送，同一本机服务收到的 Query 和变量与原版一致。 |
| GraphQL Schema 与响应示例 | 原版从回环服务取得 Schema，展开字段并发送具名查询。把响应保存到指定查询时，原版可在示例弹窗预览、取消或确定。工作台从实际剪贴板读回 Schema 和示例，实测字段展开、搜索、在线刷新、取消和焦点。保存重载后读回缓存和对应查询的示例，另一次保存覆盖菜单所选查询。独立 Schema 请求没有新增业务执行记录。 |
| GraphQL 字段选择与参数 | 原版勾选普通字段生成 Query，勾选父字段包含子字段，取消参数弹层保留当前 Query，确认 `$id` 后写入对应字段。两侧反选全部后保留操作声明和变量。工作台可把生成的内容应用到当前查询，取消参数回到原按钮，然后对回环服务显式调用。 |
| GraphQL 单条回迁 | 工作台在目录勾选一条定义，确认后复制到系统剪贴板。取消保留勾选、焦点和原剪贴板。原版粘贴到指定隔离目录，打开两条查询并复制读回。Schema、Query、变量及两条独立响应示例与工作台导出相同。 |
| gRPC 依赖目录 | 原版试验平铺和含子目录两种布局，仍停在导入窗口。用仅含依赖文件的独立目录重试，原版提示「云端参数错误」，取消后返回编辑器。工作台载入含子目录的样本，保存并调用本机服务，接收端收到 `9223372036854775807`，重载后能打开已保存的方法。 |
| gRPC 多文件剪贴板回迁 | 工作台在目录勾选一条含本地依赖的 gRPC，取消后保留原剪贴板、选中项和焦点。确认后按编译后的描述符校验同包依赖合并前后一致。原版粘贴、打开方法、调用并二次复制，回环服务收到普通整数 `42`。`uint64` 边界样本的剪贴板文本为 `9223372036854775807`，工作台调用传入该值，原版调用传入 `9223372036854775808`。 |
| 数据库 SSH | 工作台选错主机指纹时接收端无转发，正确指纹后从隔离 MySQL 兼容实例读回合成行。确认授权前后核对项目会话范围。私钥文件认证通过，接收端验证签名。原版 GoldenDB 保留保存后的 SSH 密码界面值，接收端实际收到空密码。[数据库专项](APIPOST-DATABASE-ACCEPTANCE.md#ssh-隧道补验) |
| MCP 逐项目撤权 | 两侧用两个独立项目验证撤权草稿、取消、保存、旧连接及使用原配置重连。仅保存后的被撤项目失去访问，另一项目持续可读。工作台保存后回到授权入口，连接配置需主动打开。[逐项目回执](APIPOST-MCP-TOOLS-ACCEPTANCE.md#两个项目的独立撤权) |
| 发送数据 JSON 化 | 原版复验厂商 MIME 的 JSON、按文本发送的 JSON、URL 编码表单、XML 和 multipart。两态的 Content-Type 和正文相同，multipart 对比归一化 boundary。另以 `application/json` 复验长整数、小数、转义、重复键、JSON 字符串及无效 JSON，两态仍送出相同原文。工作台两态保留有效 JSON 的字节，JSON 模式拦下无效语法，Raw 模式可在相同 MIME 下发送原文。界面保留转换规则待验证提示。 |
| 英语访客 | Chromium 英语访客实际验证默认焦点、空密码禁用提交、错误后选择原输入、正确密码解锁。页面只显示已分享定义，使用 English 文档栏目并保留中文 Markdown 原文。另有中文访客与撤销回归。 |
| 系统关闭提示 | 在打包版选英语后，用 Electron 触发退出。Linux 系统对话框显示英文未保存提示，选择留在工作台保留原草稿。再关闭窗口并按 Esc 同样保留草稿，显式保存后正常退出。 |

### 复验凭据

验收截图、回执与 Linux 产物保存在执行机的 `dist/`，属于本地生成文件。重新克隆后使用根目录交接中的命令重建产物并复跑。以下文件名可用于同一执行机查找近期结果。

| 流程 | `dist/apipost-followup-2026-12-02/` 中的文件 |
| --- | --- |
| 同名目录 | `native-same-folder-native-move-second.png`、`workbench-desktop-same-folder-independent-pastes.png` |
| 同名目录文件 | `workbench-same-name-native-file-scope.png`、`native-same-name-project-export.json`、`workbench-desktop-apipost-file-preview.png`、`workbench-same-name-native-return-readback.png` |
| 项目基本设置 | `native-project-config-native-description-saved.png`、`native-project-config-native-name-saved.png`、`workbench-project-config-saved.png` |
| 项目服务绑定 | `native-project-binding-native-default-address.png`、`native-project-binding-native-alternate-address.png`、`workbench-service-binding-addresses.png`、`environment-binding-wire.jsonl` |
| JSON 发送设置 | `native-json-preference-precise-on-unchanged.png`、`native-json-preference-precise-off-unchanged.png`、`body-json-preference-wire.jsonl`、`send-json-workbench.log` |
| Socket.IO 监听和剪贴板 | `native-socketio-live-switch-settled.png`、`workbench-desktop-socketio-listeners.png`、`native-listener-desktop-clipboard-restored.png` |
| Socket.IO 原文事件名 | `native-socketio-template-native-wire-case.png`、`socketio-template-wire.jsonl`、`socketio-literal-event-desktop.log` |
| Socket.IO 响应示例和数据结构 | `workbench-desktop-socketio-response-raw.png`、`native-socketio-response-structure-desktop-copy-restored.png`、`native-socketio-binary-response-desktop-copy-restored.png`、`socketio-response-schema-native-readback.json` |
| Socket.IO 响应字段表 | `workbench-desktop-socketio-visual-fields.png`、`native-socketio-visual-fields-native-readback.png`、`native-socketio-visual-fields-readback.json` |
| Socket.IO Mock 与生成示例 | `native-socketio-native-bounded-mock-rule.png`、`native-socketio-mock-rule.json`、`workbench-desktop-socketio-mock-fields.png` |
| Socket.IO 响应模型引用 | `native-socketio-native-model-checked-cancel.png`、`workbench-desktop-socketio-model-picker.png`、`native-socketio-workbench-model-return-linked.png`、`native-socketio-model-workbench-return.json` |
| Socket.IO 模型字段设置 | `native-socketio-model-overrides.json`、`native-socketio-model-default-trial.json`、`native-socketio-model-hidden-trial.json`、`workbench-desktop-socketio-model-field-settings.png`、`socketio-native-self-copy-ui.log` |
| Socket.IO 请求结构与生成 | `native-socketio-request-structure.json`、`native-socketio-native-request-generated.png`、`workbench-desktop-socketio-request-structure.png`、`socketio-request-structure-wire.jsonl` |
| Socket.IO 发送类型和二进制请求 | `native-socketio-wire-type-input.json`、`native-socketio-binary-request-modes.json`、`native-socketio-native-binary-hexadecimal-wire.png`、`socketio-request-structure-wire.jsonl`、`socketio-request-binary-core.log` |
| Socket.IO 请求与二进制回迁 | `workbench-socketio-request-binary-desktop.json`、`native-socketio-workbench-request-binary-readback.json`、`native-socketio-native-workbench-request-binary-return.png` |
| gRPC 命名请求 | `native-grpc-saved-wire.png`、`workbench-desktop-grpc-edit-save-reopen.png` |
| gRPC Metadata | `native-grpc-metadata-cancelled-close.png`、`native-grpc-metadata-save-and-close.png`、`workbench-desktop-grpc-metadata.png`、`native-grpc-metadata-return.json` |
| gRPC 二进制与模板 Metadata | `native-grpc-native-advanced-metadata-reordered.png`、`native-grpc-advanced-metadata-readback.json`、`grpc-advanced-metadata-wire.jsonl`、`native-grpc-advanced-workbench-return.json` |
| gRPC 实时响应 | `native-grpc-native-response-after-real-reply.png`、`native-grpc-response-readback.json` |
| GraphQL Schema 与响应示例 | `native-graphql-native-schema-fetched.png`、`native-graphql-native-example-before-cancel.png`、`workbench-desktop-graphql-cache.png` |
| GraphQL 字段与参数 | `native-graphql-native-selected-argument.png`、`workbench-desktop-graphql-field-selection.png` |
| GraphQL 单条回迁 | `native-graphql-workbench-return-open.png`、`native-graphql-workbench-return-second-query.png`、`native-graphql-cache-workbench-return.json` |
| Socket.IO 高级覆盖与组合 | `native-advanced-socketio-readback.json`、`native-advanced-workbench-readback.json`、`workbench-advanced-socketio-desktop.png`、`native-composition-readback.json`、`native-composition-samples.json` |
| Socket.IO 项目文件模型依赖 | `native-linked-model-clean-export.json`、`workbench-model-file-protocol-selection.png`、`workbench-model-file-desktop-preview.png`、`native-model-clean-subset.log`、`native-model-clean-desktop.log` |
| gRPC 多文件回迁和整数精度 | `workbench-portable-grpc-export.png`、`native-portable-grpc-readback.json`、`native-completion-portable-grpc-native-wire-small.png`、`portable-grpc-wire.jsonl` |
| gRPC 流和断开 | `native-completion-native-grpc-watch-received.png`、`native-completion-native-grpc-stream-cancelled.png`、`native-completion-native-grpc-client-stream-ui.png`、`native-completion-native-grpc-bidi-unsupported.png`、`workbench-grpc-watch-cancelled.png`、`native-slow-stream-wire.jsonl` |
| 数据库 SSH | `workbench-goldendb-ssh-live.png`、`workbench-mysql-ssh-key.log`、`mysql-ssh-native-wire.jsonl`、`mysql-ssh-native-key-wire.jsonl` |

本次补验凭据收录于 `dist/apipost-completion-2026-12-02/`。测试项目、服务和凭据均为隔离样本。

### 仍需的证据与兼容差异

- gRPC 自定义响应示例的原版编辑入口仍待确认。对已收到的响应打开编辑器右键菜单，提供编辑器命令和复制。已实测可合并的同包本地依赖，用项目备份保留原多文件布局。多包、文件级设置、内置依赖及无法等价合并的图仍待接入独立 Apipost 导出。
- gRPC 原版二进制 Metadata 和模板行的排序与写入已确认，实际模板求值仍无接收端证据。原版预览页显示「开发中」，设计页的响应区有 Response 和 Metadata。
- Socket.IO 的 Apipost 剪贴板支持字面量监听事件、Text、JSON 和两种 Binary 请求编码、三种响应示例及基础请求和响应结构。自定义传输和监听全部事件设置暂仅在工作台使用。原版 2.0.1 的文件导入问题可在同一版的原版导出文件复现。`native-listener-native-self-import-preview.png` · `native-listener-native-self-import-result.png`
- 以 `allOf` 为根节点的数据模型在两侧 Socket.IO 模型选择器均处于禁选状态。在原版切换模型字段的可空和必填后，当前样本的剪贴板没有对应的持久化覆盖。单条剪贴板携带模型引用，原版目标项目需有同 ID 的模型。原版项目文件可把引用模型导入工作台。
- 原版「发送数据 JSON 化」开关的实际转换条件尚未确认。补验使用合法的双层 JSON 字符串。每次发送前重开设置确认状态。服务端两次收到相同的 Content-Type 和正文字节，正文解析一次仍是字符串。再用预执行脚本 `apt.setRequestBody` 替换为含嵌套对象和 JSON 字符串的正文，服务端确认替换生效，两态的正文字节仍相同。官方设置说明列出该选项，未给出转换输入和输出。 `json-wire.jsonl` · `json-script-wire.jsonl` [官方设置说明](https://wiki.apipost.cn/docs/system/) · [脚本说明](https://wiki.apipost.cn/docs/1000/)
- gRPC 请求和结果页的调用、保存、取消和示例提示已补英语，并复验在原页面切换语言后重新显示已收到的结果。其他页面仍有部分动态诊断使用中文。
- Windows 11 x64 的每用户候选 MSI、从 0.1.0 升级、安装版重启和通知区域图标已实测。macOS 安装及托盘、Windows 正式签名介质的验收仍待完成。[Windows 实测记录](APIPOST-WINDOWS-ACCEPTANCE.md)
- 原厂 GoldenDB 集中式在线体验会转到登录页，默认使用手机号验证码。分布式试用需要厂商审核。双侧查询还缺原厂介质或可直连的隔离实例。原厂 DM8 已完成双侧查行。Apipost 2.0.1 的达梦表单连接双向 TLS 实例时仍报缺少 `sslPath`，工作台在同一实例通过了双向 TLS 验证。[数据库逐项验收](APIPOST-DATABASE-ACCEPTANCE.md)

### 本轮回归

- 最近整库隔离快照运行了 7,372 项，7,348 项通过、5 项失败、19 项跳过。五项失败均随后通过针对性复跑，其中数项在整库执行中报告脚本超时。该结果采用整库快照原判定。最后的 gRPC 请求页取消及文件模型依赖改动另有专项。 `latest-full-node.log` · `replay-mcp-sdk.log` · `replay-header-assertions.log` · `replay-text-and-variable.log` · `replay-xml-assertions.log`
- Socket.IO 高级覆盖、组合结构、重新绑定缺失模型及原版项目文件导入，在 Chromium 和 Linux 打包版复验通过。gRPC 多文件剪贴板及请求页取消、GoldenDB 兼容线路的密码和私钥认证、英语切换及文件导入回归也通过。最终工作区相关 Node 专项 161 项通过，最终 Linux 打包冒烟输出 `PACKAGED_DESKTOP_SMOKE_PASS`。 `last-focused-node.log` · `final-model-desktop-smoke.log` · `workbench-grpc-request-tab-cancel.log`

- gRPC Metadata 在 Chromium 和 Linux 打包版通过专项，43 项相关 Node 测试通过。`grpc-metadata-export-browser.log` · `grpc-metadata-export-desktop.log` · `grpc-metadata-core.log`
- gRPC 二进制和模板行迁移两端专项通过，相关 Node 测试 29 项通过。`grpc-advanced-metadata-browser-final.log` · `grpc-advanced-metadata-desktop-final.log` · `grpc-advanced-metadata-final-core.log`
- 同名目录文件专项通过原版导入及导出、Chromium 与 Linux 打包版的预览取消和选区导入。手动导入和原版协议的 76 项 Node 回归通过。GraphQL 剪贴板、取消与局部写入在 Chromium 和 Linux 打包版通过，45 项相关 Node 测试通过。`apipost-file-preview-browser.log` · `apipost-file-preview-desktop.log` · `apipost-file-preview-core.log` · `graphql-native-cache-core.log`
- GraphQL 字段和参数、Socket.IO 可视字段表各自在 Chromium 与 Linux 打包版通过。相关 Node 专项分别有 46 项和 26 项通过。`graphql-fields-desktop.log` · `socketio-fields-desktop.log`
- GraphQL 剪贴板反向迁移专项在 Chromium 与 Linux 打包版通过，并实测原版粘贴与二次复制。`graphql-cache-export-browser.log` · `graphql-cache-export-desktop.log`
- Socket.IO Mock 字段、生成预览、取消、局部应用和保存重开在 Chromium 与 Linux 打包版通过。`socketio-mock-fields-browser.log` · `socketio-mock-fields-desktop.log`
- Socket.IO 响应模型引用在 Chromium 与 Linux 打包版通过，另复跑了监听、字段和示例专项。31 项相关 Node 测试通过。`socketio-models-browser.log` · `socketio-models-desktop.log` · `models-and-directory-focused-node.log`
- Socket.IO 模型字段默认值、隐藏与恢复，以及请求结构和生成在 Chromium 与 Linux 打包版通过。相关 Node 回归 174 项通过。`socketio-model-native-default-desktop.log` · `socketio-model-native-hidden-desktop.log` · `socketio-native-request-structure-browser.log` · `socketio-native-request-structure-desktop.log` · `socketio-field-and-request-core.log`
- Socket.IO 有效 JSON 的类型、无效输入、空白按钮状态、两种 Binary 编码和实际回迁均复验通过。最后一轮 Socket.IO Node 专项 174 项通过，Chromium 整站冒烟通过。`socketio-request-binary-browser.log` · `socketio-request-binary-desktop-replay.log` · `socketio-request-binary-core.log` · `socketio-request-binary-final-ui-smoke.log`
- 最新 Linux 包的完整桌面冒烟通过。桌面测试在 NTLM 响应回执应用后再打开下一项 JWT 表单，两步均通过。43 个已改动的包内应用文件与当前工作树逐一比对一致。`current-accepted-desktop-smoke.log` · `current-accepted-desktop-source.log`
- 隔离快照的全量串行 Node 回归共 7,369 项，7,343 项通过、7 项失败、19 项跳过。修正同名路径冲突后复跑通过。其余 6 项逐项复跑通过。随后在当前工作树运行协议和导入专项，317 项全部通过。`final-serial-node.log` · `serial-checkpoint-failures-replay.log` · `serial-expected-expansion-replay.log` · `serial-mock-quota-replay.log` · `current-protocol-and-import-regression.log`
- Socket.IO 监听、消息示例和剪贴板回迁专项在 Chromium 和 Linux 打包版通过，相关 Node 回归 197 项通过，最后针对界面文字、展示和编辑另复跑 73 项。五项相关 Chromium 专项及 Chromium 端到端冒烟通过。`socketio-examples-full-ui-smoke.log` · `socketio-examples-export-regression.log`
- 补上基础响应数据结构与 Binary 后，隔离项目的 Chromium 和 Linux 打包专项，以及 145 项相关 Node 测试通过。独立脚本编译验证不加载 Socket.IO 运行时，cURL 预览回归使用新的剪贴板适配器。`socketio-response-schema-core.log`
- 同名目录、协议消息与相关生命周期专项的 258 个 Node 用例通过。目录剪贴板、目录列表、协议批量操作、回收站、接口菜单、文档分享、步骤选择、中英文及关闭协议草稿的九项 Chromium 专项通过。
- Chromium 端到端冒烟首次在动态函数预览处超时。串行复跑通过完整流程，最后返回 `UI_SMOKE_PASS`。`same-name-protocol-ui-smoke-serial.log`
- 打包版复跑了目录右键系统剪贴板、协议消息重启、托盘、正常关停、项目重启和桌面冒烟。最后构建与工作树中 173 个已改动的应用文件逐一比对。
- 补验复跑的 107 个 Chromium 专项均有通过回执。最近记录的深色焦点检查在首次运行中把半透明过渡色当作实色。按底色合成后复跑通过。Chromium 端到端冒烟通过。
- Linux 打包端的托盘、正常关停、重启和桌面冒烟通过。托盘另用 Xfce 系统面板验证图标和同窗恢复。最终包中的 gRPC 和 GraphQL 粘贴均实测成功。
- 关闭窗口时选择保存并继续，可保存当前项目内已验证的 gRPC 和 Socket.IO 定义，包括后台标签。无效定义留在原窗口并显示校验错误。浏览器回归核对了项目的两次预期的保存写入、无效输入时零写入，以及零协议发送。
- 最终 Linux 包中 168 个已修改的应用文件与工作树逐一比对一致。原版、工作台和本机服务均使用隔离数据。
- 核心三分片覆盖 1,048 个文件。原始运行共 7,359 项，其中 7,337 项通过、9 项失败、13 项跳过。为请求回收专项的独立测试补上协议标签环境后，8 个受影响文件串行复跑共 77 项通过。三分片与串行回执均保留。后续 GraphQL 粘贴及相关回收回归另有 38 项通过。
