import {
  Picker,
  View,
  cleanup,
  effect,
  platform,
  signal,
  untracked,
} from "nsh";
import { AlertDialog } from "nsh/base";
import { Button, Choice, Field, Label, caption, colors } from "./controls";
import { SettingRow, Toggle } from "./SettingRow";
import type { RecordData, Workspace } from "./workspace";

const route = "/workbench/network";
const pendingWrites = new WeakMap<Workspace, Promise<unknown>>();
const material = {
  cert: "TLS/SSL 证书（.crt/.pem）",
  key: "证书配对私钥（.key/.pem）",
  pfx: "证书链（.pfx/.p12）",
};
export function NetworkSettings(p: { w: Workspace; page: string }) {
  const state = signal<RecordData | null>(null),
    proxy = signal<RecordData>({}),
    client = signal<RecordData | null>(null);
  const busy = signal(false),
    message = signal(""),
    failed = signal(false);
  let active = true,
    ticket = 0;
  cleanup(() => {
    active = false;
  });
  function note(v: string, error = false) {
    if (active) {
      message.set(v);
      failed.set(error);
    }
  }
  function adopt(value: RecordData) {
    if (
      !Number.isInteger(value?.revision) ||
      !value.proxy ||
      !value.ca ||
      !Array.isArray(value.clients)
    )
      throw Error("网络配置回执无效");
    state.set(value);
    proxy.set({ ...value.proxy });
  }
  async function load() {
    try {
      await pendingWrites.get(p.w)?.catch(() => {});
      const v = await p.w.api(route);
      if (active) adopt(v);
    } catch (e) {
      note((e as Error).message, true);
    }
  }
  void load();
  effect(() => {
    void p.page;
    ticket++;
    client.set(null);
    note("");
    const v = untracked(state);
    if (v) proxy.set({ ...v.proxy });
  });
  async function update(input: RecordData) {
    if (!state() || busy() || !active) return;
    busy.set(true);
    note("");
    const page = p.page,
      seq = ticket;
    const write = p.w.api(route, "POST", {
      ...input,
      revision: state()!.revision,
    });
    pendingWrites.set(p.w, write);
    try {
      const next = await write;
      if (!active) return;
      const same = seq === ticket && page === p.page;
      adopt(next);
      if (same) {
        client.set(null);
        note("已保存");
      }
    } catch (e) {
      if (seq === ticket) note((e as Error).message, true);
    } finally {
      if (active) busy.set(false);
    }
  }
  function changeProxy(part: RecordData) {
    const next = { ...proxy(), ...part };
    if (["mode", "auth", "user", "host", "port"].some((k) => k in part))
      delete next.password;
    proxy.set(next);
    note("");
  }
  function saveProxy() {
    const draft = proxy(),
      { mode, host, port, http, https, auth, user } = draft;
    void update({
      action: "proxy",
      mode,
      ...(mode === "custom" && {
        host: host.trim(),
        port: String(port).trim(),
        http,
        https,
        auth,
        user,
        ...(draft.password !== undefined && { password: draft.password }),
      }),
    });
  }
  const editClient = (item?: RecordData) => {
    ticket++;
    note("");
    client.set(item ? { ...item } : { host: "", port: "443" });
  };
  const changeClient = (part: RecordData) =>
    client.set({ ...client(), ...part });
  async function pick(key: keyof typeof material | "ca") {
    const seq = ++ticket,
      binary = key === "pfx",
      limit = binary ? 147456 : 65536;
    try {
      const [file] = await Picker.pickFiles({
        multiple: false,
        maxSize: limit,
      });
      if (!active || seq !== ticket || !file) return;
      if (!file.file || !file.size || file.status === "tooLarge")
        throw Error("文件为空或超出大小限制");
      const bytes = new Uint8Array(await file.file.arrayBuffer());
      if (!active || seq !== ticket) return;
      let data: string;
      if (binary) {
        let raw = "";
        for (const byte of bytes) raw += String.fromCharCode(byte);
        data = btoa(raw);
      } else data = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      if (key === "ca") {
        await update({ action: "ca", name: file.name, pem: data });
        return;
      }
      if (!client()) return;
      const clear = binary
        ? { cert: "", certName: "", key: "", keyName: "" }
        : { pfx: "", pfxName: "" };
      changeClient({ ...clear, [key]: data, [key + "Name"]: file.name });
    } catch (e) {
      if (seq === ticket) note((e as Error).message, true);
    }
  }
  async function confirm(action: "reset" | "deleteClient", item?: RecordData) {
    const prior = state(),
      seq = ticket,
      name = action === "reset" ? "重置代理和证书" : "删除客户端证书";
    const answer = await AlertDialog.show({
      title: caption(name),
      description: item
        ? item.host + ":" + item.port
        : caption("重置代理和证书"),
      actions: [
        { id: "cancel", label: caption("取消"), role: "cancel" },
        { id: "ok", label: caption("确定"), role: "destructive" },
      ],
    });
    if (active && seq === ticket && prior === state() && answer.action === "ok")
      await update({ action, ...(item && { id: item.id }) });
  }
  function proxyField(key: string, label: string, secret = false) {
    return (
      <SettingRow label={label}>
        <Field
          label={caption(label)}
          secret={secret}
          placeholder={secret && proxy().hasPassword ? caption("已保存") : ""}
          style={{ width: 150 }}
          value={String(proxy()[key] ?? "")}
          change={(v) => changeProxy({ [key]: v })}
        />
      </SettingRow>
    );
  }
  return (
    <View style={{ gap: 6 }}>
      <If
        when={state()}
        else={
          <Button label={caption("刷新")} outline onPress={() => void load()} />
        }
      >
        {() => (
          <View>
            <If when={p.page === "proxy"}>
              {() => (
                <View>
                  <SettingRow label="代理模式">
                    <Choice
                      label={caption("代理模式")}
                      value={proxy().mode}
                      options={[
                        ...(platform.os === "windows" ||
                        proxy().mode === "system"
                          ? [["system", "使用系统代理"]]
                          : []),
                        ["environment", "使用环境变量代理"],
                        ["off", "不使用代理"],
                        ["custom", "自定义"],
                      ].map(([value, label]) => ({
                        value,
                        label: caption(label),
                      }))}
                      change={(mode) => {
                        changeProxy({ mode });
                        if (mode !== "custom") saveProxy();
                      }}
                    />
                  </SettingRow>
                  <If when={proxy().mode === "custom"}>
                    {() => (
                      <View>
                        <Each of={["http", "https"]}>
                          {(v) => (
                            <SettingRow label={v().toUpperCase()}>
                              <Toggle
                                label={v().toUpperCase()}
                                checked={proxy()[v()]}
                                change={(on) => changeProxy({ [v()]: on })}
                              />
                            </SettingRow>
                          )}
                        </Each>
                        {proxyField("host", "代理服务器")}
                        {proxyField("port", "端口")}
                        <SettingRow label="身份验证">
                          <Toggle
                            label="身份验证"
                            checked={proxy().auth}
                            change={(auth) => changeProxy({ auth })}
                          />
                        </SettingRow>
                        <If when={proxy().auth}>
                          {() => (
                            <View>
                              {proxyField("user", "用户名")}
                              {proxyField("password", "密码", true)}
                            </View>
                          )}
                        </If>
                        <Button
                          label={caption("保存代理设置")}
                          primary
                          disabled={busy()}
                          onPress={saveProxy}
                          style={{ alignSelf: "flex-end", marginTop: 10 }}
                        />
                      </View>
                    )}
                  </If>
                </View>
              )}
            </If>
            <If when={p.page === "certificate"}>
              {() => (
                <If
                  when={client()}
                  else={
                    <View>
                      <SettingRow label="CA 证书">
                        <Toggle
                          label="CA 证书"
                          checked={state()?.ca.enabled}
                          disabled={busy()}
                          change={(enabled) =>
                            void update({ action: "ca", enabled })
                          }
                        />
                      </SettingRow>
                      <If when={state()?.ca.enabled}>
                        {() => (
                          <SettingRow label="CA 文件（PEM）">
                            <Button
                              outline
                              label={state()?.ca.name || caption("上传文件")}
                              disabled={busy()}
                              onPress={() => void pick("ca")}
                            />
                          </SettingRow>
                        )}
                      </If>
                      <SettingRow label="客户端证书">
                        <Button
                          outline
                          label={caption("添加证书")}
                          disabled={busy()}
                          onPress={() => editClient()}
                        />
                      </SettingRow>
                      <Each
                        of={state()?.clients || []}
                        key={(c: RecordData) => c.id}
                      >
                        {(c) => (
                          <SettingRow label={c().host + ":" + c().port}>
                            <Button
                              label={caption("编辑")}
                              disabled={busy()}
                              onPress={() => editClient(c())}
                            />
                            <Button
                              label={caption("删除")}
                              disabled={busy()}
                              color={colors().red}
                              onPress={() => void confirm("deleteClient", c())}
                            />
                          </SettingRow>
                        )}
                      </Each>
                    </View>
                  }
                >
                  {() => (
                    <View>
                      <Button
                        label={caption("返回客户端证书")}
                        outline
                        style={{ alignSelf: "flex-start" }}
                        onPress={() => {
                          ticket++;
                          client.set(null);
                        }}
                      />
                      <Each
                        of={[
                          ["host", "证书域名"],
                          ["port", "证书端口"],
                        ]}
                      >
                        {(f) => (
                          <SettingRow label={f()[1]}>
                            <If
                              when={client()?.id}
                              else={
                                <Field
                                  label={caption(f()[1])}
                                  value={client()?.[f()[0]] || ""}
                                  style={{ width: 150 }}
                                  change={(v) => changeClient({ [f()[0]]: v })}
                                />
                              }
                            >
                              {() => <Label>{client()?.[f()[0]]}</Label>}
                            </If>
                          </SettingRow>
                        )}
                      </Each>
                      <Each of={Object.entries(material)}>
                        {(entry) => (
                          <SettingRow label={entry()[1]}>
                            <Button
                              title={caption(entry()[1])}
                              label={
                                client()?.[entry()[0] + "Name"] ||
                                caption("上传文件")
                              }
                              outline
                              disabled={busy()}
                              onPress={() =>
                                void pick(entry()[0] as keyof typeof material)
                              }
                            />
                          </SettingRow>
                        )}
                      </Each>
                      <SettingRow label="私钥密码">
                        <Field
                          label={caption("私钥密码")}
                          secret
                          value={client()?.passphrase || ""}
                          style={{ width: 150 }}
                          change={(passphrase) => changeClient({ passphrase })}
                        />
                      </SettingRow>
                      <Button
                        label={caption("保存证书")}
                        primary
                        disabled={
                          busy() ||
                          !client()?.host ||
                          !(
                            client()?.pfxName ||
                            (client()?.certName && client()?.keyName)
                          )
                        }
                        style={{ alignSelf: "flex-end", marginTop: 10 }}
                        onPress={() => {
                          const d = client()!;
                          const input: RecordData = {
                            action: "client",
                            host: d.host.trim(),
                            port: d.port || "443",
                            ...(d.id && { id: d.id }),
                            ...((!d.id || d.passphrase) && {
                              passphrase: d.passphrase || "",
                            }),
                          };
                          for (const k of Object.keys(material))
                            if (d[k] !== undefined) {
                              input[k] = d[k];
                              if (d[k]) input[k + "Name"] = d[k + "Name"];
                            }
                          void update(input);
                        }}
                      />
                    </View>
                  )}
                </If>
              )}
            </If>
            <If when={!client()}>
              {() => (
                <Button
                  outline
                  label={caption("重置代理和证书")}
                  disabled={
                    busy() ||
                    !(
                      state()?.proxy.mode !== "off" ||
                      state()?.proxy.host ||
                      state()?.ca.name ||
                      state()?.ca.enabled ||
                      state()?.clients.length
                    )
                  }
                  onPress={() => void confirm("reset")}
                  style={{ alignSelf: "flex-start", marginTop: 20 }}
                />
              )}
            </If>
          </View>
        )}
      </If>
      <If when={message()}>
        {() => (
          <Label wrap color={failed() ? colors().red : colors().muted}>
            {caption(message())}
          </Label>
        )}
      </If>
    </View>
  );
}
