import { Picker, View, cleanup, signal, windowSize, type JSX } from "nsh";
import { AlertDialog, Checkbox } from "nsh/base";
import { Button, Choice, Field, Glyph, Label, colors, row } from "./controls";
import {
  databaseChoices,
  engineInfo,
  newConnection,
  previewEngine,
  queryPayload,
  readConnection,
  readGrants,
  supportsSSH,
  supportsWrite,
  writeDescription,
  type Connection,
  type Engine,
  type Grant,
} from "./database-form";
import type { Workspace } from "./workspace";

function Tick(p: {
  label: string;
  checked: boolean;
  change: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <Checkbox
      accessibilityLabel={p.label}
      checked={p.checked}
      disabled={p.disabled}
      onChange={(e) => p.change(e.checked)}
      style={{
        ...row,
        gap: 7,
        minHeight: 28,
        alignSelf: "flex-start",
        opacity: p.disabled ? 0.65 : 1,
      }}
      indicatorStyle={{
        width: 15,
        height: 15,
        borderRadius: 3,
        borderWidth: 1,
        borderColor: p.checked ? colors().blue : colors().edge,
        backgroundColor: p.checked ? colors().blue : colors().bg,
        alignItems: "center",
        justifyContent: "center",
      }}
      indicator={
        <If when={p.checked}>
          {() => (
            <Label bold size={11} color="#ffffff">
              ✓
            </Label>
          )}
        </If>
      }
      focusVisibleStyle={{
        outlineWidth: 2,
        outlineColor: colors().blue,
        outlineOffset: 1,
      }}
    >
      <Label wrap>{p.label}</Label>
    </Checkbox>
  );
}
function Pair(p: { label: string; children: JSX.Element }) {
  const compact = () => windowSize().width < 810;
  return (
    <View
      style={{
        flexDirection: compact() ? "column" : "row",
        gap: compact() ? 4 : 12,
        alignItems: compact() ? "stretch" : "center",
      }}
    >
      <Label
        wrap
        color={colors().secondary}
        style={{ width: compact() ? undefined : 120 }}
      >
        {p.label}
      </Label>
      <View style={{ flex: compact() ? undefined : 1, minWidth: 0 }}>
        {p.children}
      </View>
    </View>
  );
}
const card = () => ({
  width: "100%" as const,
  maxWidth: 600,
  padding: windowSize().width < 810 ? 12 : 18,
  borderWidth: 1,
  borderRadius: 8,
  borderColor: colors().line,
  backgroundColor: colors().bg,
  gap: 12,
});
const header = () => ({
  ...row,
  justifyContent: "space-between" as const,
  gap: 8,
  flexWrap: "wrap" as const,
});

export function DatabaseManager(p: {
  w: Workspace;
  back: () => void;
  configure: () => void;
}) {
  const owner = p.w.project()?.id,
    path = p.w.projectPath() + "/database-connections";
  const grants = signal<Grant[]>([]),
    loading = signal(true),
    error = signal(""),
    revoking = signal("");
  let live = true,
    sequence = 0;
  const current = () =>
    live &&
    p.w.project()?.id === owner &&
    (p.w.pane() === "dictionary" || p.w.pane() === "settings");
  cleanup(() => {
    live = false;
  });
  async function refresh() {
    const ticket = ++sequence;
    loading.set(true);
    error.set("");
    try {
      const data = readGrants(await p.w.api(path));
      if (current() && sequence === ticket) grants.set(data);
    } catch (e) {
      if (current() && sequence === ticket) {
        grants.set([]);
        error.set((e as Error).message);
      }
    } finally {
      if (current() && sequence === ticket) loading.set(false);
    }
  }
  async function revoke(grant: Grant) {
    if (revoking() || !current()) return;
    revoking.set(grant.id);
    try {
      const answer = await AlertDialog.show({
        title: "撤销授权",
        description: "撤销「" + grant.name + "」在本项目的只读会话授权？",
        actions: [
          { id: "cancel", label: "取消", role: "cancel" },
          { id: "revoke", label: "撤销", role: "destructive" },
        ],
      });
      if (!current() || answer.action !== "revoke") return;
      await p.w.api(path, "DELETE", { id: grant.id });
      if (current()) await refresh();
    } catch (e) {
      if (current()) error.set((e as Error).message);
    } finally {
      if (current()) revoking.set("");
    }
  }
  const compact = () => windowSize().width < 830;
  void refresh();
  return (
    <View style={{ gap: 8 }}>
      <View style={header()}>
        <Label size={18} bold>
          数据库管理
        </Label>
        <Button outline label="返回字典" onPress={p.back} />
      </View>
      <View style={{ ...row, minHeight: 48, gap: 8, flexWrap: "wrap" }}>
        <Label color={colors().muted} style={{ flex: 1, minWidth: 98 }}>
          本项目临时会话授权
        </Label>
        <Button
          outline
          label="刷新列表"
          disabled={loading() || !!revoking()}
          onPress={() => void refresh()}
        />
        <Button primary label="配置连接" onPress={p.configure} />
      </View>
      <View
        role="table"
        accessibilityLabel="本项目数据库会话授权"
        style={{ borderWidth: 1, borderColor: colors().line, borderRadius: 4 }}
      >
        <If when={!compact()}>
          {() => (
            <View
              role="row"
              style={{
                ...row,
                minHeight: 40,
                paddingHorizontal: 8,
                gap: 8,
                borderBottomWidth: 1,
                borderColor: colors().line,
              }}
            >
              <Each of={["名称", "数据库类型", "授权范围", "有效期"]}>
                {(col) => (
                  <Label color={colors().muted} style={{ flex: 1 }}>
                    {col()}
                  </Label>
                )}
              </Each>
              <View style={{ width: 48 }} />
            </View>
          )}
        </If>
        <If
          when={loading() || !!error() || !grants().length}
          else={
            <Each of={grants()} key={(g) => g.id}>
              {(g) => (
                <View
                  role="row"
                  style={{
                    ...row,
                    alignItems: compact() ? "flex-start" : "center",
                    minHeight: 38,
                    padding: 8,
                    gap: 8,
                    borderBottomWidth: 1,
                    borderColor: colors().line,
                  }}
                >
                  <View
                    style={{
                      flex: 1,
                      minWidth: 0,
                      flexDirection: compact() ? "column" : "row",
                      gap: compact() ? 3 : 8,
                    }}
                  >
                    <Each
                      of={[
                        g().name,
                        engineInfo(g().type)[0],
                        "本项目",
                        g().expiresAt
                          ? new Date(g().expiresAt!).toLocaleString()
                          : "应用运行期间",
                      ]}
                    >
                      {(cell) => (
                        <Label wrap style={{ flex: compact() ? undefined : 1 }}>
                          {cell()}
                        </Label>
                      )}
                    </Each>
                  </View>
                  <Button
                    label="撤销"
                    title={"撤销 " + g().name}
                    color={colors().red}
                    disabled={!!revoking()}
                    onPress={() => void revoke(g())}
                  />
                </View>
              )}
            </Each>
          }
        >
          {() => (
            <View
              style={{
                minHeight: 159,
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                padding: 12,
              }}
            >
              <If when={!loading() && !error()}>
                {() => <Glyph name="body-empty" size={46} />}
              </If>
              <Label color={error() ? colors().red : colors().muted} wrap>
                {loading() ? "正在读取会话授权" : error() || "暂无已授权连接"}
              </Label>
            </View>
          )}
        </If>
      </View>
    </View>
  );
}

export function DatabaseConnection(p: { w: Workspace; manage: () => void }) {
  const owner = p.w.project()?.id,
    path = p.w.projectPath();
  const d = signal(newConnection()),
    capabilities = signal<Record<string, unknown>>({});
  const sql = signal(engineInfo("sqlite")[1] as string),
    parameters = signal("[]"),
    write = signal(false);
  const name = signal("调试数据库"),
    registering = signal(false),
    pending = signal(""),
    checking = signal(false);
  const message = signal(""),
    failed = signal(false),
    result = signal("");
  let live = true,
    revision = 0,
    test: AbortController | undefined,
    read: AbortController | undefined;
  const current = () =>
    live &&
    p.w.project()?.id === owner &&
    (p.w.pane() === "dictionary" || p.w.pane() === "settings");
  cleanup(() => {
    live = false;
    test?.abort();
    read?.abort();
  });
  void p.w
    .api("/database-capabilities")
    .then((v) => {
      if (current() && v) capabilities.set(v);
    })
    .catch(() => {});
  function report(value = "", problem = false) {
    if (!current()) return;
    message.set(value);
    failed.set(problem);
  }
  function edited() {
    revision++;
    test?.abort();
    test = undefined;
    read?.abort();
    read = undefined;
    if (pending() === "read") pending.set("");
    checking.set(false);
    registering.set(false);
    write.set(false);
    result.set("");
    report();
  }
  function change(patch: Partial<Connection>) {
    edited();
    d.set({ ...d(), ...patch });
  }
  function engine(type: Engine) {
    if (
      type === d().type ||
      !databaseChoices(capabilities()).some((o) => o.value === type)
    )
      return;
    if (sql() === engineInfo(d().type)[1]) sql.set(engineInfo(type)[1]);
    parameters.set("[]");
    edited();
    d.set(newConnection(type));
  }
  async function checkConnection() {
    if (test) {
      test.abort();
      test = undefined;
      checking.set(false);
      report("测试已取消");
      return;
    }
    if (pending()) return;
    const controller = new AbortController();
    try {
      const connection = readConnection(d(), capabilities());
      test = controller;
      checking.set(true);
      report("正在测试连接…");
      const reply = await p.w.api(
        path + "/database-test",
        "POST",
        connection,
        controller.signal,
      );
      if (test === controller)
        report(reply.connected ? "连接成功" : "连接失败", !reply.connected);
    } catch (e) {
      if (!controller.signal.aborted) report((e as Error).message, true);
    } finally {
      if (test === controller) {
        test = undefined;
        if (current()) checking.set(false);
      }
    }
  }
  async function run(action: "query" | "grant") {
    if (!current() || pending() || checking()) return;
    const ticket = revision,
      form = d(),
      writing = action === "query" && write();
    const mode = action === "grant" ? "grant" : writing ? "write" : "read";
    const controller = mode === "read" ? new AbortController() : undefined;
    if (controller) read = controller;
    const owns = () => current() && ticket === revision;
    pending.set(mode);
    result.set("");
    report();
    try {
      const config = readConnection(form, capabilities());
      let endpoint = "/database",
        body: Record<string, any>;
      if (action === "grant") {
        const grantName = name().trim();
        if (!grantName || grantName.length > 100)
          throw Error("连接名称须为 1 至 100 字符");
        const answer = await AlertDialog.show({
          title: "授权数据库会话连接",
          description:
            "允许本项目的接口、用例和手动计划使用「" +
            grantName +
            "」进行只读查询？结果可进入变量、HTTP 请求和历史。连接凭据仅保存在本次应用进程，重启后失效。",
          actions: [
            { id: "cancel", label: "取消", role: "cancel" },
            { id: "grant", label: "确认授权" },
          ],
        });
        if (!owns() || answer.action !== "grant") return;
        endpoint = "/database-connections";
        body = { ...config, name: grantName };
      } else {
        body = queryPayload(config, sql(), parameters(), writing);
        if (writing) {
          const answer = await AlertDialog.show({
            title: "确认并执行写入",
            description: writeDescription(form, sql()),
            actions: [
              { id: "cancel", label: "取消", role: "cancel" },
              { id: "write", label: "确认写入", role: "destructive" },
            ],
          });
          if (!owns() || answer.action !== "write") return;
        }
      }
      if (previewEngine(form.type))
        d.set({ ...form, password: "", clientKey: "" });
      report(
        action === "grant"
          ? "正在授权…"
          : writing
            ? "正在执行写入…"
            : "正在查询…",
      );
      const response = await p.w.api(
        path + endpoint,
        "POST",
        body,
        controller?.signal,
      );
      if (!owns()) return;
      if (action === "grant") {
        registering.set(false);
        report("已授权本项目会话连接，重启后失效");
      } else {
        result.set(JSON.stringify(response, null, 2));
        report();
      }
    } catch (e) {
      if (owns()) report((e as Error).message, true);
    } finally {
      if (controller && read === controller) read = undefined;
      if (current() && (mode !== "read" || ticket === revision)) {
        pending.set("");
        write.set(false);
      }
    }
  }
  async function pickKey() {
    const before = revision;
    const [entry] = await Picker.pickFiles({ multiple: false, maxSize: 65536 });
    if (!entry || !current() || before !== revision) return;
    if (!entry.file || !entry.size || entry.status === "tooLarge")
      throw Error("请选择不超过 64 KiB 的 SSH 私钥文件");
    const value = new TextDecoder("utf-8", { fatal: true }).decode(
      new Uint8Array(await entry.file.arrayBuffer()),
    );
    if (!value.trim()) throw Error("SSH 私钥为空");
    if (current() && before === revision) change({ privateKey: value });
  }
  type TextKey = Exclude<keyof Connection, "type" | "tunnel" | "ssl">;
  function input(
    key: TextKey,
    label: string,
    placeholder = "",
    multiline = false,
    secret = false,
  ) {
    return (
      <Pair label={label}>
        <Field
          id={"db-" + key}
          label={label}
          placeholder={placeholder}
          multiline={multiline}
          secret={secret}
          value={d()[key]}
          change={(value) => change({ [key]: value })}
          style={{ height: multiline ? 58 : 32 }}
        />
      </Pair>
    );
  }
  const nonSql = () => ["redis", "mongodb"].includes(d().type);
  const canWrite = () => supportsWrite(d().type);
  const writeLabel = () =>
    d().type === "redis"
      ? "仅本次允许 Redis SET（单键）"
      : "仅本次允许 " + engineInfo(d().type)[0] + " 写入（单条 DML）";
  return (
    <View style={{ gap: 14 }}>
      <View style={card()}>
        <View style={header()}>
          <Label size={17} bold>
            数据库连接
          </Label>
          <Button label="数据库管理" outline onPress={p.manage} />
        </View>
        <Pair label="数据库类型">
          <Choice
            label="数据库类型"
            value={d().type}
            options={databaseChoices(capabilities())}
            change={(v) => engine(v as Engine)}
            style={{ borderWidth: 1, borderColor: colors().edge }}
          />
        </Pair>
        <View
          style={{
            paddingVertical: 9,
            paddingHorizontal: 12,
            backgroundColor: colors().panel,
            borderRadius: 4,
          }}
        >
          <Label wrap color={colors().secondary}>
            连接凭据仅本次使用。只读查询中的自定义函数仍可能有副作用。
          </Label>
        </View>
        <View
          style={{
            gap: 10,
            borderWidth: 1,
            borderRadius: 4,
            borderColor: colors().line,
            padding: 12,
          }}
        >
          <Label size={14} bold>
            连接配置
          </Label>
          <If
            when={d().type === "sqlite"}
            else={
              <View style={{ gap: 10 }}>
                {input("host", "主机")}
                {input(
                  "port",
                  "端口",
                  d().type === "clickhouse" && d().ssl
                    ? "8443"
                    : engineInfo(d().type)[2],
                )}
                {input("user", "用户名")}
                {input("password", "密码", "", false, true)}
                <If when={d().type !== "dameng"}>
                  {() => input("database", "数据库名 / Redis 数据库索引")}
                </If>
                <If when={d().type === "mongodb"}>
                  {() => input("authSource", "MongoDB 认证库")}
                </If>
                <Tick
                  label="验证 TLS"
                  checked={d().ssl}
                  disabled={previewEngine(d().type)}
                  change={(ssl) =>
                    change({ ssl, ca: "", clientCert: "", clientKey: "" })
                  }
                />
                <If when={d().ssl}>
                  {() =>
                    input("ca", "自定义 CA", "留空使用系统信任的证书", true)
                  }
                </If>
                <If when={d().type === "oracle"}>
                  {() => input("serverDN", "服务端证书 DN")}
                </If>
                <If when={d().type === "dameng"}>
                  {() => (
                    <View style={{ gap: 8 }}>
                      {input("clientCert", "客户端证书链（PEM）", "", true)}
                      {input("clientKey", "客户端私钥（PEM）", "", false, true)}
                    </View>
                  )}
                </If>
                <If when={d().type === "oracle" || d().type === "dameng"}>
                  {() =>
                    input(
                      "relations",
                      "授权表（15 分钟）",
                      "每行一个 SCHEMA.TABLE",
                      true,
                    )
                  }
                </If>
              </View>
            }
          >
            {() => input("filename", "SQLite 文件路径", "/data/app.db")}
          </If>
          <If when={supportsSSH(d().type)}>
            {() => (
              <View style={{ gap: 8 }}>
                <Tick
                  label="通过 SSH 连接"
                  checked={d().tunnel}
                  change={(tunnel) =>
                    change({
                      tunnel,
                      sshPassword: "",
                      privateKey: "",
                      passphrase: "",
                    })
                  }
                />
                <If when={d().tunnel}>
                  {() => (
                    <View style={{ gap: 8 }}>
                      {input("sshHost", "SSH 主机")}
                      {input("sshPort", "SSH 端口")}
                      {input("sshUser", "SSH 用户名")}
                      {input("fingerprint", "SSH 主机指纹", "SHA256:…")}
                      <Pair label="SSH 认证方式">
                        <Choice
                          label="SSH 认证方式"
                          value={d().sshAuth}
                          options={[
                            { value: "password", label: "密码" },
                            { value: "privateKey", label: "私钥" },
                          ]}
                          change={(sshAuth) =>
                            change({
                              sshAuth,
                              sshPassword: "",
                              privateKey: "",
                              passphrase: "",
                            })
                          }
                        />
                      </Pair>
                      <If
                        when={d().sshAuth === "privateKey"}
                        else={input("sshPassword", "SSH 密码", "", false, true)}
                      >
                        {() => (
                          <View style={{ gap: 8 }}>
                            <Button
                              outline
                              label="选择私钥文件"
                              style={{ alignSelf: "flex-start" }}
                              onPress={() => p.w.act(pickKey)}
                            />
                            {input("privateKey", "SSH 私钥", "", false, true)}
                            {input(
                              "passphrase",
                              "SSH 私钥口令",
                              "",
                              false,
                              true,
                            )}
                          </View>
                        )}
                      </If>
                    </View>
                  )}
                </If>
              </View>
            )}
          </If>
        </View>
        <If when={d().type !== "sqlite" && !previewEngine(d().type)}>
          {() => (
            <Button
              label={checking() ? "取消测试" : "测试连接"}
              outline
              style={{ alignSelf: "flex-start" }}
              disabled={!!pending()}
              onPress={() => void checkConnection()}
            />
          )}
        </If>
      </View>
      <View style={card()}>
        <View style={header()}>
          <Label size={15} bold>
            数据库查询
          </Label>
          <Label size={12} color={colors().muted}>
            默认只读 · 最多返回 1000 行
          </Label>
        </View>
        <Pair
          label={
            d().type === "redis"
              ? "Redis 命令 JSON 数组"
              : d().type === "mongodb"
                ? "MongoDB 查询 JSON"
                : "SQL"
          }
        >
          <Field
            id="db-sql"
            label="查询内容"
            multiline
            value={sql()}
            change={(v) => {
              edited();
              sql.set(v);
            }}
            style={{ height: 72, padding: 8, fontFamily: "monospace" }}
          />
        </Pair>
        <If when={!nonSql()}>
          {() => (
            <Pair label="绑定参数 JSON">
              <Field
                label="绑定参数 JSON"
                value={parameters()}
                change={(v) => {
                  edited();
                  parameters.set(v);
                }}
              />
            </Pair>
          )}
        </If>
        <If when={canWrite()}>
          {() => (
            <Tick
              label={writeLabel()}
              checked={write()}
              disabled={!!pending() || checking()}
              change={write.set}
            />
          )}
        </If>
        <View style={{ ...row, flexWrap: "wrap", gap: 6 }}>
          <Button
            id="db-query"
            primary
            label={write() ? "确认并执行写入" : "执行只读查询"}
            disabled={!!pending() || checking()}
            onPress={() => void run("query")}
          />
          <Button
            outline
            label="授权为本项目会话连接"
            disabled={!!pending() || checking()}
            onPress={() => registering.set(true)}
          />
          <Button label="管理会话连接" onPress={p.manage} />
        </View>
        <If when={registering()}>
          {() => (
            <View style={{ gap: 8 }}>
              <Pair label="连接名称">
                <Field label="连接名称" value={name()} change={name.set} />
              </Pair>
              <View style={{ ...row, justifyContent: "flex-end", gap: 6 }}>
                <Button
                  label="取消"
                  disabled={!!pending()}
                  onPress={() => registering.set(false)}
                />
                <Button
                  primary
                  label="确认授权"
                  disabled={!!pending()}
                  onPress={() => void run("grant")}
                />
              </View>
            </View>
          )}
        </If>
        <If when={message()}>
          {() => (
            <Label wrap color={failed() ? colors().red : colors().secondary}>
              {message()}
            </Label>
          )}
        </If>
        <If when={result()}>
          {() => (
            <View
              style={{
                padding: 10,
                backgroundColor: colors().panel,
                borderRadius: 4,
              }}
            >
              <Label
                id="db-result"
                wrap
                style={{ fontFamily: "monospace", userSelect: "text" }}
              >
                {result()}
              </Label>
            </View>
          )}
        </If>
      </View>
    </View>
  );
}
