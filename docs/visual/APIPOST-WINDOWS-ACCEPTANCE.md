# Windows 11 实测记录

2026-12-02 在 Windows 11 专业版 x64（22621.4751）的普通权限会话实测。GitHub 交接分支起点为 `44296180`，本地修复后的产品代码为 `64d2dddd`。工作台版本为 0.1.1，Electron 44.9.3。回归使用 Node.js 24.22.3 和 Playwright 1.64.1。

## 安装与项目恢复

Windows 上重新编译达梦助手、构建桌面程序并生成清单。WSL 仅用于按仓库固定的工具链编制和检查 MSI。Windows Installer 在当前用户下安装独立产品系列，首次注册状态为 5。候选 MSI 大小 223,436,800 字节，SHA-256 为 `46a802bc25612698c315dd926dd454530b88cba0a2ec53f6c5f134747f3e222d`。包内清单 SHA-256 为 `05b66ddb01c6d4e91fa1f2e7cb0f088d7d1bb3a2f5fff0935376ff5a538c8e72`。

从安装目录启动，导入测试项目，访问回环 HTTP 服务，运行冻结计划并读取执行历史。正常退出重开、结束测试进程后重开均通过。重启后旧会话令牌失效，重新授权 SQLite 后可继续执行。每次使用新建的测试配置目录。

Windows Installer 首装、卸载、重装和最终卸载的退出码均为 0。安装版的 18,509 个清单文件逐个通过 SHA-256 核对。59 个项目文件在每次安装器操作前后哈希一致。重装后使用原配置目录打开已保存的 `Journey request`，在界面中按原运行 ID 读回 `Journey frozen plan` 的通过记录。最终卸载后，测试产品注册和安装目录均已移除。

另用仓库锁定的 0.1.0 基线 `f59b11ac` 测试直接升级。校验原始便携包 SHA-256 后，将旧版编制为与本轮候选同一隔离产品系列的 MSI。在旧安装版中创建项目、导入请求、向回环服务执行计划。重载旧版项目后，从历史面板导出已落盘的记录。升级到 0.1.1 后，Windows Installer 已注销旧版并注册新版，38 个项目文件哈希一致。从新安装版打开同一请求并导出同一运行 ID 的证据，两个版本的历史导出 JSON 逐字段一致。回环服务全程只收到旧版执行计划时的一次请求。即时运行回执另含保存状态字段，此处核对的是已保存的历史记录。结束后已卸载测试产品。[固定旧版的来源和摘要](../../packaging/windows-msi/windows-baseline-lock.json)

## 通知区域

- **Apipost 单机版 2.0.1** 在本机现有偏好下按 Alt+F4，窗口隐藏、进程保留。从 Windows「显示隐藏的图标」激活 Apipost，恢复了同一窗口句柄。
- **安装版工作台** 按 Esc 取消关闭后，输入框保留草稿和焦点。选择「保存并继续」「最小化到托盘」「不再提醒」后窗口隐藏。通过 Explorer 通知区域的 Workbench 图标返回同一编辑器，能读回保存的内容。再次隐藏后，从同一路径启动第二个进程也能恢复原窗口。改为「退出应用」后进程正常退出，偏好已写入磁盘。

要复验 Windows 通知区域，需要交互式 Explorer 桌面和 PowerShell 7。使用 `node tests/desktop-tray.mjs --windows-shell` 可检查便携程序，追加 `--package-root "已安装程序的绝对目录"` 可检查 MSI 安装版。测试先记录已有图标，只激活本次新出现的 Workbench 图标。

## 接口工作区

| 流程 | Windows 实测结果 |
| --- | --- |
| Socket.IO 响应示例 | 维持真实回环连接，在生成预览打开时等待后台刷新替换编辑器，再确认。修复前页面显示旧正文。修复后，Chromium 和 Electron 都能立即显示确认的字段，并完成保存和剪贴板读回。 |
| Socket.IO 模型 | 内置独立样例使用 JSON 响应。已走通缺失模型重绑、字段覆盖、组合结构、生成、取消、保存重开和系统剪贴板。外部提供的原版样例仍按输入格式读取。 |
| gRPC | 真实回环服务收到请求和临时 Metadata。浏览器和打包版均在取消后切换了中英文，页面保留同一条结果，调用数保持为 2。两种 gRPC 视图的单元检查也验证了服务端原文的转义。 |
| GraphQL 与目录 | 打包版复验命名查询、Schema、文件预览、目录复制和取消。浏览器另验目录批量操作、文档分享、响应编码、代理和证书设置。 |
| 浏览器冒烟 | 完整 UI 流程退出码为 0。生成 117 张截图、7 段录像和 Playwright 跟踪，跟踪 ZIP 的 7,161 个条目均通过 CRC 校验。默认输出到系统临时目录，也可通过 `UI_SMOKE_EVIDENCE` 指定位置。 |

本轮使用未签名的隔离候选 MSI。正式发行的发布者签名、时间戳、从上一公开签名版本升级、故障注入回滚和清洁机信誉提示仍待发行验收。[Windows 正式发行](../WINDOWS-RELEASE.md)

## 整库回归

`npm run check` 通过。锁定依赖后，仓库的 12 个核心测试分片均以 0 退出。逐个合并分片清单并与 `tests/*.test.mjs` 对照，共覆盖 1,048 个文件，每个文件运行一次。

| Windows 回归 | 总数 | 通过 | 失败 | 跳过 |
| --- | ---: | ---: | ---: | ---: |
| 首轮完整运行 | 7,376 | 7,350 | 1 | 25 |
| 核对锁文件并加入 gRPC 语言回归后，完整重跑 | 7,377 | 7,352 | 0 | 25 |

首轮中，SDK 无效 XML 断言用例收到脚本超时提示。保持原有脚本时限，该用例单独复跑通过，随后所在分片也通过。25 项跳过涉及 POSIX shell 和信号、文件权限、当前账号创建符号链接的能力，以及未配置的 DM8、Oracle 和 SQL Server 实库。

随后单独启用了原厂 DM8 开发实例，Windows 实库用例 1 项通过、零跳过。工作台浏览器版、打包版和 Apipost 2.0.1 分别从同一实例查到了测试行。上表保留整库运行当时的计数。[DM8 双侧实测](APIPOST-DATABASE-ACCEPTANCE.md#windows-达梦-dm8-实测)

## 在 Windows 复跑

使用 Node.js 24，在仓库根目录的 PowerShell 中安装锁定依赖。以下命令从仓库已有的独立锁文件取得 Playwright，保留根项目依赖的版本。桌面专项另需按 CI 的 `desktop` 作业构建本机便携程序。[桌面构建步骤](../../.github/workflows/ci.yml)

```powershell
npm.cmd ci --ignore-scripts
npm.cmd ci --ignore-scripts --prefix packaging/windows-msi/journey-tools
$journeyModules = (Resolve-Path 'packaging/windows-msi/journey-tools/node_modules').Path
foreach ($name in 'playwright', 'playwright-core') {
    Copy-Item -LiteralPath (Join-Path $journeyModules $name) -Destination (Join-Path 'node_modules' $name) -Recurse
}
node node_modules/playwright/cli.js install chromium
npm.cmd run check
node tests/socketio-listeners-ui.mjs
node tests/socketio-listeners-ui.mjs --desktop
node tests/socketio-models-ui.mjs --desktop
node tests/grpc-metadata-ui.mjs --desktop
node tests/desktop-tray.mjs --windows-shell
node tests/ui-smoke.mjs
```

以下命令在 PowerShell 中串行运行全部 12 个分片。每个分片都将文件清单、进度和 TAP 结果保存到 `test-results`。

```powershell
foreach ($shard in 1..12) {
    node scripts/run-core-tests.mjs "--shard=$shard/12" --label=windows-local
    if ($LASTEXITCODE -ne 0) { throw "核心测试分片 $shard 失败" }
}
```
