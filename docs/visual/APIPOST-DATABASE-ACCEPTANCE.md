# 数据库双侧验收

最初在 Linux 上对照 Apipost 单机版 2.0.1 和本分支工作台，随后在 Windows 11 上补验原厂达梦 DM8。原版从「字典 → 数据库管理 → 新建」打开连接表单，依次测试连接、保存具名配置，再在 HTTP 接口的「预执行操作 → 添加操作项 → 数据库」选择配置。发送的 HTTP 请求只到本机合成服务。工作台从「字典 → 数据库管理 → 配置连接」执行查询，核对实际返回的行。

原版下拉框列出九种数据库。表中另列工作台的 SQLite。MySQL 8.4、ClickHouse 25.8、Redis 7 和 MongoDB 7 使用只发布在本机回环地址的独立容器。PostgreSQL 与 SQLite 的结果来自本轮交接前已有的隔离环境测试。[前次执行记录](APIPOST-UX-ACCEPTANCE.md)

| 数据库 | Apipost 单机版 | 工作台与验收范围 |
| --- | --- | --- |
| MySQL | 测试连接成功，保存后可在预执行操作选中。发送后 HTTP 200，控制台列出 SQL 和折叠的结果，MySQL general log 包含原语句。 | 独立连接测试成功，在界面执行同一行查询返回 `db-live-mysql`。 |
| ClickHouse | 测试连接成功。预执行操作发送后 HTTP 200，控制台显示 SQL 和结果条目，ClickHouse query_log 记录了追加 `FORMAT JSON` 的实际 SQL。 | 使用 HTTP 只读入口取得 `db-live-clickhouse`，独立连接测试另行成功。 |
| Redis | 测试连接成功。预执行操作选中 GET、输入含键名的 JSON，再发送，控制台显示实际值 `db-live-redis`。 | PING 连接测试成功，GET 在界面读回相同值。对另一个合成键发起 SET，取消确认后通过 redis-cli 核对键仍不存在，确认后读回新值，原键内容相同。原版此项实测执行的是 GET。 |
| MongoDB | 表单可保存、选择集合和 `findone`。测试连接及发送后的控制台都返回 `Unsupported mongodb database operations.`。本机 HTTP 请求仍返回 200，数据库 profiling 没有对应的 find。 | 对同一 MongoDB 的 ping 成功，在界面执行限定集合、条件和条数的 find，读回 `db-live-mongo`。 |
| GoldenDB | 默认端口 3306，表单有主机、端口、用户、密码、数据库和 SSH 页签。用隔离 MySQL 8.4 实测正确密码成功，错密显示 GoldenDB 鉴权错误。取消新建后列表没有该配置。重新保存后，预执行操作可选 GoldenDB，发送返回 HTTP 200。MySQL general log 包含带专用别名 `ux_golden` 的 SQL。 | GoldenDB 入口保留驱动名称，复用 MySQL 协议的只读查询。界面实测连接成功、读取合成行、授权并从本项目会话列表读回名称和类型、错密提示，以及连接等待时取消后重试成功。工作台也通过 SSH 查询了隔离数据。原厂 GoldenDB 和原版 SSH 连通仍缺成功回执。 |
| PostgreSQL | 保存本机配置，HTTP 前置操作执行 SQL，PostgreSQL 服务日志记录该语句。 | 配置页对同一本机 PostgreSQL 查得合成行。 |
| SQL Server Developer 16.0.4225.2 | 保存具名配置，从 HTTP 接口的数据库预执行操作查询。展开控制台，读回 `workbench-sqlserver-real-gate` 和 `9007199254740993.123456789012345678`。 | 在同一官方实例、同一只读账号下用验证过证书的 TLS 查询，读回同一行及精确小数。实库门禁测试通过，拒绝在 READ_WRITE 数据库提交业务查询。 |
| Oracle AI Database Free 23.26.1.0.0 | 默认启动报 `DPI-1047`。给隔离进程提供官方 Instant Client 后，以 `FREEPDB1` 服务名保存配置，从 HTTP 接口的数据库预执行操作读回 `9007199254740993.123456789012345678`。 | 在同一官方实例上通过 TCPS 读取同一行，保持 NUMBER 精度。实库测试通过，并核对授权表、项目会话撤销与错误证书 DN。 |
| 达梦 DM8 | Windows 原版通过普通回环连接查询到测试行。控制台显示的原始 DECIMAL 丢失精度，SQL 中使用 `TO_CHAR` 后读回完整值。启用双向 TLS 时表单报缺少 `sslPath`。 | Windows 浏览器和打包版均通过双向 TLS 从同一实例读取精确小数与二进制，随后核对项目授权和撤销。[Windows DM8 实测](#windows-达梦-dm8-实测) |
| SQLite | 原版此次观察的九种驱动中没有 SQLite。 | Linux 桌面实际选择隔离 SQLite 文件，授予本项目会话权限，重启后重新授权并执行。 |

工作台的「测试连接」发送固定只读探测。Redis 使用 PING，MongoDB 使用 ping，其他已接入普通远程驱动使用常量 SELECT。测试时可取消，成功回执不新增会话授权。会话授权另有显式确认，凭据只在应用进程中使用。原版可持久保存具名配置及按环境设置，工作台的会话授权在重启时清除。当前两侧的连接配置生命周期仍有差异。

SQL Server、Oracle、DM8 的专用驱动和本地协议测试与真实产品实例分开记录。用户确认接受 Microsoft EULA 后，使用官方 SQL Server Developer 镜像启动回环实例。Oracle 与 SQL Server 错开启动以留出内存。两库使用本次生成的只读账号和合成表。[企业数据库验证条件](../ENTERPRISE-DATABASE-PREVIEW.md)

工作台的 SQL Server Developer 和 Oracle Database Free 独立实库任务已在 `d89cc05c` 通过，当前分支仍包含该提交。该次 CI 覆盖工作台读取和 TLS。上表记录本轮同库实测结果。[历史实库运行](https://github.com/Hubujiu/local-api-workbench/actions/runs/44284284067)

原版表单的默认端口分别是 SQL Server 1433、Oracle 1521 和达梦 5236。输入合成名称后取消，连接列表保持为空。工作台复跑了 Oracle、SQL Server 与 DM8 的浏览器表单、预览门控和临时授权。实库以表中的连接回执为准。

Oracle 原版在 Linux 明确尝试 `/usr/local/lib/libclntsh.so`。只设置 `LD_LIBRARY_PATH` 后仍得到相同错误。将校验过摘要的 Instant Client Basic Light 23.26.4.0.0 通过 PRoot 映射到该隔离进程所需路径后，原版经 TCP 查询成功。工作台使用同一服务器的 TCPS 监听。SQL Server 的原版连接测试产生了双向网络流量，随后在预执行操作和控制台取得查询回执。本机证据在 `dist/apipost-db-followup-2026-12-02`。[Oracle Instant Client](https://www.oracle.com/database/technologies/instant-client/linux-x86-64-downloads.html)

## Windows 达梦 DM8 实测

2026-12-02 在 Windows 11 x64 运行工作台浏览器版、打包版 `LocalAPI.exe` 和 Apipost 单机版 2.0.1。DM8 服务与厂商 DISQL 在本机 WSL2 中运行，使用官方 Linux x86_64 开发镜像内的程序。824,758,272 字节的归档通过仓库固定的 SHA-256 校验。`V$VERSION` 返回 `DM Database Server 64 V8`，构建号为 `03134284336-20250117-257733-20132`。三个 Windows 客户端使用同一实例、同一只读账号和同一行数据。[达梦官方下载](https://eco.dameng.com/download/) · [镜像摘要与复验条件](../ENTERPRISE-DATABASE-PREVIEW.md)

| 客户端与连接 | 实际结果 |
| --- | --- |
| 厂商 DISQL，双向 TLS | `WORKBENCH.READ_FIXTURE` 的 `ID` 为 1，`AMOUNT` 为 `12345678901234567890.125`，`RAWTOHEX(PAYLOAD)` 为 `0001FF`。 |
| 工作台浏览器与 Windows 打包版，双向 TLS | 在数据库表单以逆序命名参数查询，两个界面均返回完整的小数字符串和 Base64 `AAH/`（字节 `00 01 FF`）。缺少客户端证书时查询失败。具名项目连接授权后可见，撤销后列表为空。Windows 实库回归另验证了错误 CA、不受信任的客户端证书、项目与 MCP 的授权隔离及各自撤权后拒绝读取。 |
| Apipost 2.0.1，双向 TLS | 达梦表单有「常规」与「SSH」页签，未提供证书目录字段。点击「测试连接」到达同一服务后，驱动返回 `[20012] 初始化SSL环境失败` 和 `sslPath can not be empty`。厂商驱动将 `sslPath` 定义为客户端证书、私钥及 CA 所在目录。[达梦 Node.js 驱动手册](https://eco.dameng.com/document/dm/zh-cn/pm/nodejs-rogramming-guide.html) |
| Apipost 2.0.1，普通回环 TCP | 在隔离实例临时关闭强制 TLS，连接测试返回 `success`。启用预执行操作的「控制台打印结果」后，展开结果数组，原始 `AMOUNT` 显示为 `12345678901234570000`。同一行的 `TO_CHAR(AMOUNT)` 返回 `12345678901234567890.125`，`RAWTOHEX(PAYLOAD)` 返回 `0001FF`。控制台还返回了只写入数据库的本轮随机标记。 |

原版查询后恢复了 `ENABLE_ENCRYPT=1`，以 TLS 1.2 为最低版本，重新通过 Windows 实库回归和两种工作台界面测试。实库回归 1 项通过，数据库驱动与授权相关回归另有 86 项通过，均为零跳过。本机证据包为 `test-results/enterprise-vendor-mx65ip2a/windows-vendor-database-evidence.zip`，其中 `dm8-version-and-native-query.txt` 为厂商输出，`apipost-dm8-result.png` 为原版展开的查询行，`dm8-windows-final.tap` 为恢复双向 TLS 后的回执。

## 原厂 GoldenDB 试用入口

2026-12-02 从 Windows 浏览器打开集中式 GoldenDB 在线体验，在「连接与用户」点击「开始体验」后进入手机号验证码登录页。公开页面未提供可供 Windows 客户端直连的测试地址或账号。分布式 GoldenDB 另有云上实验室试用申请，需由厂商审核开通。当前缺少已获准使用的原厂介质或可直连的测试实例，双侧原厂 SQL 查询仍待验收。此前的 MySQL 8.4 结果仅覆盖兼容协议。入口截图为 `goldendb-experience-login.png` 和 `goldendb-trial-application.png`，保存在同一证据目录。[集中式在线体验](https://www.goldendb.com/#/onlineExperience) · [分布式试用申请](https://www.goldendb.com/#/ProbationaryApplication/top)

## SSH 隧道补验

工作台在 PostgreSQL、MySQL、GoldenDB 和 Redis 的新建连接中接通 SSH 隧道表单。测试连接、查询和项目会话授权使用同一配置，可以选择密码或从本机选取私钥文件。启用后应填写可信来源的 SHA256 主机指纹。切换认证方式时清除已隐藏的凭据，改用其他引擎时重置隧道表单。

GoldenDB 线路测试使用回环 SSH 服务，将专用的 `db-acceptance.invalid:3306` 转发到隔离 MySQL 8.4。工作台填错指纹时未发出转发请求。填入正确指纹后，连接测试通过，参数化查询读回 `goldendb-ssh-loopback`。取消授权后项目内无会话，确认后仅当前项目可见，项目文件不含测试密码。另从界面选择隔离 RSA 私钥，服务端验证签名并转发连接测试。

Apipost 2.0.1 的 GoldenDB 表单在密码模式下能保存并重开配置。复测中 SSH 服务收到正确用户名和空密码，原版弹出认证失败。公钥模式用 Linux 系统文件选择器选中同一测试私钥，接收端仍只收到密码认证，未收到公钥或转发。这条线路使用 MySQL 兼容实例，原厂数据库的验收仍需相应实例。

补验用同一个回环 SSH 服务切换原版的 MySQL 与 GoldenDB 驱动。两次测试前均确认表单有 27 位合成密码，接收端两次读到正确用户名与零长度密码。连接停在 SSH 认证阶段，未进入数据库握手。工作台在前次兼容线路完成了密码认证和私钥签名认证。原版客户端内部丢失认证信息的环节尚未确认。 `ssh-compare-ui.log` · `ssh-compare-wire.jsonl`
