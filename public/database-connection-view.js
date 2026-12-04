import { uiHTML } from "./workbench-language.js";

const sshEngines = new Set(["postgres", "mysql", "goldendb", "redis"]);

export function databaseConnectionHTML() {
  return uiHTML`<div class="page database-connection-page">
    <section class="database-connection-config" aria-labelledby="database-connection-heading">
      <header class="database-connection-heading">
        <h1 id="database-connection-heading">数据库连接</h1>
        <button type="button" class="ghost" data-page="database-manager">数据库管理</button>
      </header>
      <div class="form-grid database-connection-engine">
        <label for="db-type">数据库类型</label><select id="db-type"><option value="sqlite">SQLite</option><option value="postgres">PostgreSQL</option><option value="mysql">MySQL</option><option value="goldendb">GoldenDB（MySQL 协议，只读）</option><option value="clickhouse">ClickHouse（HTTP只读）</option><option value="redis">Redis（默认只读）</option><option value="mongodb">MongoDB（find只读）</option></select>
      </div>
      <p class="database-connection-safety">连接凭据仅本次使用，不自动保存。仅连接你有权访问的数据库；只读事务不能保证数据库自定义函数无外部副作用。</p>
      <section class="database-connection-parameters" aria-labelledby="database-connection-parameters-heading">
        <h2 id="database-connection-parameters-heading">连接配置</h2>
        <div class="form-grid database-connection-fields">
          <label for="db-host">主机</label><input id="db-host" value="127.0.0.1">
          <label for="db-port">端口</label><input id="db-port" placeholder="5432 / 3306 / 6379">
          <label for="db-user">用户名</label><input id="db-user" autocomplete="off">
          <label for="db-password">密码</label><input id="db-password" type="password" autocomplete="off">
          <label for="db-name">数据库名 / Redis数据库索引</label><input id="db-name">
          <label for="db-auth-source">MongoDB认证库</label><input id="db-auth-source" value="admin">
          <label for="db-tls">TLS</label><input id="db-tls" type="checkbox">
          <label for="db-ca">自定义CA（PEM，可选）</label><textarea id="db-ca" placeholder="留空使用系统信任的证书"></textarea>
          <label for="db-client-cert">达梦客户端证书链（PEM，双向 TLS）</label><textarea id="db-client-cert" spellcheck="false" autocomplete="off"></textarea>
          <label for="db-client-key">达梦客户端私钥（PEM，双向 TLS）</label><textarea id="db-client-key" spellcheck="false" autocomplete="off"></textarea>
          <label for="db-server-dn">服务端证书 DN</label><input id="db-server-dn" placeholder="CN=db.example.com">
          <label for="db-relations">授权表（每行一个 SCHEMA.TABLE，有效期 15 分钟）</label><textarea id="db-relations" placeholder="APP.ITEMS"></textarea>
          <label for="db-path">SQLite 文件路径</label><input id="db-path" placeholder="C:\\data\\app.db 或 /data/app.db">
        </div>
      </section>
      <section id="db-ssh-settings" class="database-connection-parameters" aria-label="SSH 隧道" hidden>
        <label class="database-ssh-toggle"><input id="db-ssh-enabled" type="checkbox" aria-controls="db-ssh-fields">通过 SSH 连接</label>
        <div id="db-ssh-fields" class="form-grid database-connection-fields" hidden>
          <label for="db-ssh-host">SSH 主机</label><input id="db-ssh-host" autocomplete="off" spellcheck="false">
          <label for="db-ssh-port">SSH 端口</label><input id="db-ssh-port" inputmode="numeric" value="22">
          <label for="db-ssh-user">SSH 用户名</label><input id="db-ssh-user" autocomplete="off" spellcheck="false">
          <label for="db-ssh-fingerprint">SSH 主机指纹（SHA256）</label><input id="db-ssh-fingerprint" placeholder="SHA256:…" autocomplete="off" spellcheck="false">
          <label for="db-ssh-auth">SSH 认证方式</label><select id="db-ssh-auth"><option value="password">密码</option><option value="privateKey">私钥</option></select>
          <label for="db-ssh-password">SSH 密码</label><input id="db-ssh-password" type="password" autocomplete="off">
          <label for="db-ssh-key-file">SSH 私钥文件</label><input id="db-ssh-key-file" type="file">
          <label for="db-ssh-key">SSH 私钥</label><textarea id="db-ssh-key" autocomplete="off" spellcheck="false"></textarea>
          <label for="db-ssh-passphrase">SSH 私钥口令（可选）</label><input id="db-ssh-passphrase" type="password" autocomplete="off">
        </div>
      </section>
      <p id="db-goldendb-notice" class="notice" hidden>GoldenDB 使用 MySQL 协议，只读兼容连接已接入。GoldenDB 实库待验证。</p>
      <div class="database-connection-test" hidden><button type="button" id="db-test">测试连接</button> <span id="db-test-status" role="status"></span></div>
      <p id="db-sqlserver-notice" class="notice" hidden>SQL Server 只读预览。必须验证 TLS，目标数据库须为 READ_ONLY。仅显式 schema.table 列查询，参数使用 @p0，最多返回 1000 行。写入和 SSH 暂不可用。已在 Linux SQL Server Developer 实例验证只读查询。</p>
    </section>
    <section class="database-query-section" aria-labelledby="database-query-heading">
      <div class="database-query-heading"><h2 id="database-query-heading">数据库查询</h2><span class="muted">默认只读 · 最多返回 1000 行</span></div>
      <div class="form-grid database-query-fields">
          <label for="db-sql">SQL / Redis命令JSON数组（如 ["GET","key"]）</label><textarea id="db-sql">SELECT name FROM sqlite_master WHERE type = 'table'</textarea>
          <label for="db-params">绑定参数 JSON</label><input id="db-params" value="[]">
      </div>
      <p><label id="db-write-label"><input id="db-write" type="checkbox"><span id="db-write-description">仅本次允许SQLite写入（INSERT / UPDATE / DELETE）</span></label></p>
      <div class="database-query-actions"><button type="button" id="db-query" class="primary">执行只读查询</button> <button type="button" id="db-register">授权为本项目会话连接</button> <button type="button" id="db-connections">管理会话连接</button></div>
      <pre id="db-result"></pre>
    </section>
  </div>`;
}

export function updateDatabaseSSH(find, type, engineChanged = false) {
  const enabled = find("#db-ssh-enabled");
  const auth = find("#db-ssh-auth");
  const supported = sshEngines.has(type);
  if (engineChanged || !supported) {
    enabled.checked = false;
    auth.value = "password";
    find("#db-ssh-port").value = "22";
    for (const field of ["host", "user", "fingerprint"])
      find("#db-ssh-" + field).value = "";
  }
  const active = supported && enabled.checked;
  const useKey = auth.value === "privateKey";
  find("#db-ssh-settings").hidden = !supported;
  find("#db-ssh-fields").hidden = !active;
  for (const [field, visible] of [
    ["password", active && !useKey],
    ["key-file", active && useKey],
    ["key", active && useKey],
    ["passphrase", active && useKey],
  ]) {
    const input = find("#db-ssh-" + field);
    input.hidden = input.previousElementSibling.hidden = !visible;
    if (!visible) input.value = "";
  }
}

export async function loadDatabaseSSHKey(fileInput, keyInput) {
  const file = fileInput.files[0];
  if (!file) return;
  const previous = keyInput.value;
  const current = () =>
    fileInput.isConnected &&
    !fileInput.hidden &&
    fileInput.files[0] === file &&
    keyInput.value === previous;
  try {
    if (!file.size || file.size > 65536)
      throw Error("请选择不超过 64 KiB 的 SSH 私钥文件");
    let content;
    try {
      content = new TextDecoder("utf-8", { fatal: true }).decode(
        await file.arrayBuffer(),
      );
    } catch {
      throw Error("无法读取 SSH 私钥文件。请选择 UTF-8 文本。");
    }
    if (!content.trim()) throw Error("SSH 私钥为空");
    if (current()) keyInput.value = content;
  } catch (error) {
    if (current()) throw error;
  } finally {
    if (fileInput.files[0] === file) fileInput.value = "";
  }
}

export function readDatabaseSSH(find, type) {
  if (!sshEngines.has(type) || !find("#db-ssh-enabled").checked)
    return undefined;
  const value = (field) => find("#db-ssh-" + field).value;
  const useKey = value("auth") === "privateKey";
  if (useKey && find("#db-ssh-key-file").files.length)
    throw Error("正在读取 SSH 私钥文件");
  const portInput = value("port").trim();
  const port = portInput ? Number(portInput) : 22;
  if ((portInput && !/^\d{1,5}$/.test(portInput)) || port < 1 || port > 65535) {
    find("#db-ssh-port").focus();
    throw Error("SSH 端口无效");
  }
  return {
    host: value("host").trim(),
    port,
    username: value("user").trim(),
    hostKeySHA256: value("fingerprint").trim(),
    ...(useKey
      ? {
          privateKey: value("key"),
          ...(value("passphrase") ? { passphrase: value("passphrase") } : {}),
        }
      : { password: value("password") }),
  };
}
