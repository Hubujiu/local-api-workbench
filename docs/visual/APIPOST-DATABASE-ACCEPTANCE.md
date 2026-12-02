# 数据库双侧验收

使用 Linux 上的 Apipost 单机版 2.0.1 和本分支工作台。原版从「字典 → 数据库管理 → 新建」打开连接表单，依次测试连接、保存具名配置，再在 HTTP 接口的「预执行操作 → 添加操作项 → 数据库」选择配置。本次发送的 HTTP 请求只到本机合成服务。工作台从「字典 → 数据库管理 → 配置连接」测试、执行查询，分别核对界面回执与实际数据。

原版下拉框列出九种数据库。表中另列工作台的 SQLite。MySQL 8.4、ClickHouse 25.8、Redis 7 和 MongoDB 7 使用只发布在本机回环地址的独立容器。PostgreSQL 与 SQLite 的结果来自本轮交接前已有的隔离环境测试。[前次执行记录](APIPOST-UX-ACCEPTANCE.md)

| 数据库 | Apipost 单机版 | 工作台与验收范围 |
| --- | --- | --- |
| MySQL | 测试连接成功，保存后可在预执行操作选中。发送后 HTTP 200，控制台列出 SQL 和折叠的结果，MySQL general log 包含原语句。 | 独立连接测试成功，在界面执行同一行查询返回 `db-live-mysql`。 |
| ClickHouse | 测试连接成功。预执行操作发送后 HTTP 200，控制台显示 SQL 和结果条目，ClickHouse query_log 记录了追加 `FORMAT JSON` 的实际 SQL。 | 使用 HTTP 只读入口取得 `db-live-clickhouse`，独立连接测试另行成功。 |
| Redis | 测试连接成功。预执行操作选中 GET、输入含键名的 JSON，再发送，控制台显示实际值 `db-live-redis`。 | PING 连接测试成功，GET 在界面读回相同值。对另一个合成键发起 SET，取消确认后通过 redis-cli 核对键仍不存在，确认后读回新值，原键内容相同。原版此项实测执行的是 GET。 |
| MongoDB | 表单可保存、选择集合和 `findone`。测试连接及发送后的控制台都返回 `Unsupported mongodb database operations.`。本机 HTTP 请求仍返回 200，数据库 profiling 没有对应的 find。 | 对同一 MongoDB 的 ping 成功，在界面执行限定集合、条件和条数的 find，读回 `db-live-mongo`。 |
| GoldenDB | 默认端口 3306，表单有主机、端口、用户、密码、数据库和 SSH 页签。用隔离 MySQL 8.4 实测正确密码成功，错密显示 GoldenDB 鉴权错误。取消新建后列表没有该配置。重新保存后，预执行操作可选 GoldenDB，发送返回 HTTP 200。MySQL general log 包含带专用别名 `ux_golden` 的 SQL。 | GoldenDB 入口保留驱动名称，复用 MySQL 协议的只读查询。界面实测连接成功、读取合成行、授权并从本项目会话列表读回名称和类型、错密提示，以及连接等待时取消后重试成功。原厂 GoldenDB 实例、版本兼容性和 SSH 双侧握手仍待验，界面标明实库状态。 |
| PostgreSQL | 保存本机配置，HTTP 前置操作执行 SQL，PostgreSQL 服务日志记录该语句。 | 配置页对同一本机 PostgreSQL 查得合成行。 |
| SQL Server | 核对新建连接的驱动入口。 | 服务端报告可用时显示只读预览，要求 TLS 和只读数据库。当前没有本轮两侧共同连接的 SQL Server 实例。 |
| Oracle | 核对新建连接的驱动入口。 | 服务端报告可用时显示只读预览，要求 TLS、服务端证书 DN 和授权表。本轮没有实际 Oracle 双侧查询回执。 |
| 达梦 DM8 | 核对新建连接的驱动入口。 | 服务端报告可用时显示只读预览，要求 TLS 和授权表。本轮没有实际 DM8 双侧查询回执。 |
| SQLite | 原版此次观察的九种驱动中没有 SQLite。 | Linux 桌面实际选择隔离 SQLite 文件，授予本项目会话权限，重启后重新授权并执行。 |

工作台的「测试连接」发送固定只读探测。Redis 使用 PING，MongoDB 使用 ping，其他已接入普通远程驱动使用常量 SELECT。测试时可取消，成功回执不新增会话授权。会话授权另有显式确认，凭据只在应用进程中使用。原版可持久保存具名配置及按环境设置，工作台的会话授权在重启时清除。当前两侧的连接配置生命周期仍有差异。

SQL Server、Oracle、DM8 的专用驱动和本地协议测试与真实产品实例分开记录。仓库已有独立的厂商实库测试路径，SQL Server 容器要求接受 Microsoft EULA，企业驱动测试入口要求显式确认相应产品开发测试条款。本次未代用户接受厂商条款或接入业务数据库。[企业数据库验证条件](../ENTERPRISE-DATABASE-PREVIEW.md)

补验核对了工作台的历史 CI 日志。SQL Server Developer 和 Oracle Database Free 的独立实库任务在 `d89cc05c` 通过，当前接续分支仍包含该提交，此轮工作区的对应驱动文件未发生变化。该记录覆盖工作台读取和 TLS，Apipost 的同库回执仍待实测。[历史实库运行](https://github.com/Hubujiu/local-api-workbench/actions/runs/44284284067)

原版再次打开三个企业驱动表单并观察默认端口。SQL Server 为 1433，Oracle 为 1521，达梦为 5236。输入合成名称后取消，连接列表保持为空。工作台复跑了 Oracle、SQL Server 与 DM8 的浏览器表单、预览门控和临时授权。实库以表中的连接回执为准。
