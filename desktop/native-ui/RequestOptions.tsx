import { View, windowSize, type JSX } from "nsh";
import { DatePicker } from "nsh/base";
import {
  attributeOptions,
  validateAttributeValues,
} from "../../public/attribute-model.js";
import { Button, Choice, Field, Label, colors, row } from "./controls";
import { DesignHeading } from "./DesignMetadata";
import { ShareCheck } from "./SharePicker";
import type { RecordData, Workspace } from "./workspace";

const tlsFields = [
  ["ca", "自定义 CA（PEM）"],
  ["proxyCa", "HTTPS代理 CA（PEM，与目标站点CA分开）"],
  ["cert", "客户端证书（PEM）"],
  ["key", "客户端私钥（PEM）"],
  ["passphrase", "私钥口令"],
];
function Option(p: { label: string; children: JSX.Element }) {
  const narrow = () => windowSize().width < 760;
  return (
    <View
      style={{
        flexDirection: narrow() ? "column" : "row",
        alignItems: narrow() ? "stretch" : "flex-start",
        gap: 7,
      }}
    >
      <Label
        wrap
        color={colors().secondary}
        style={{
          width: narrow() ? undefined : 176,
          paddingTop: narrow() ? 0 : 6,
        }}
      >
        {p.label}
      </Label>
      <View style={{ flex: narrow() ? undefined : 1, minWidth: 0, gap: 4 }}>
        {p.children}
      </View>
    </View>
  );
}
export function RequestOptions(p: { w: Workspace }) {
  const w = p.w,
    r = () => w.current()!,
    fields = (): RecordData[] =>
      (w.project()?.settings?.attributes || []).filter(
        (f: RecordData) => f.enabled !== false,
      );
  const invalid = (key: string) => w.designInputs()[r().id]?.[key];
  function parse(key: string, text: string, edit: () => void) {
    try {
      edit();
      w.pendingDesign(r().id, key);
    } catch (e) {
      w.pendingDesign(r().id, key, { text, error: (e as Error).message });
    }
  }
  function issue(key: string) {
    return (
      <If when={!!invalid(key)}>
        {() => (
          <View style={{ ...row, gap: 6 }}>
            <Label wrap color={colors().red} style={{ flex: 1 }}>
              {invalid(key)?.error}
            </Label>
            <Button
              label="撤回输入"
              onPress={() => w.pendingDesign(r().id, key)}
            />
          </View>
        )}
      </If>
    );
  }
  function setAttribute(f: RecordData, value: any) {
    validateAttributeValues({ [f.key]: value }, [f]);
    const attributes = { ...r().attributes };
    if (value === undefined) delete attributes[f.key];
    else attributes[f.key] = value;
    w.edit({ attributes });
  }
  return (
    <View style={{ gap: 10 }}>
      <DesignHeading label="请求选项" icon="⚙" />
      <Option label="全局请求参数">
        <View style={row}>
          <ShareCheck
            label="继承项目及目录公共参数"
            on={r().inheritGlobalParameters !== false}
            change={() =>
              w.edit({
                inheritGlobalParameters: r().inheritGlobalParameters === false,
              })
            }
          />
          <Label wrap style={{ flex: 1 }}>
            继承项目及目录 Header / Query / Cookie / 表单参数
          </Label>
        </View>
      </Option>
      <Option label="超时（ms）">
        <Field
          label="超时（ms）"
          value={invalid("timeout")?.text ?? String(r().timeout ?? 15000)}
          change={(v) =>
            parse("timeout", v, () => {
              const n = Number(v);
              if (!Number.isInteger(n) || n < 100 || n > 60000)
                throw Error("超时须为 100 至 60000 毫秒");
              w.edit({ timeout: n });
            })
          }
        />
        {issue("timeout")}
      </Option>
      <Option label="HTTP/HTTPS 代理">
        <Field
          label="HTTP/HTTPS 代理"
          placeholder="http://127.0.0.1:8080"
          value={r().proxy || ""}
          change={(proxy) => w.edit({ proxy })}
        />
      </Option>
      <Each of={tlsFields} key={(f) => f[0]}>
        {(f) => (
          <Option label={f()[1]}>
            <Field
              label={f()[1]}
              value={r().tls?.[f()[0]] || ""}
              multiline={f()[0] !== "passphrase"}
              secret={f()[0] === "passphrase"}
              style={
                f()[0] === "passphrase"
                  ? {}
                  : { height: 74, fontFamily: "monospace" }
              }
              change={(v) => w.edit({ tls: { ...r().tls, [f()[0]]: v } })}
            />
          </Option>
        )}
      </Each>
      <Each of={fields()} key={(f) => f.key}>
        {(f) => {
          const key = () => "attribute." + f().key,
            val = () => r().attributes?.[f().key];
          const change = (v: any) => w.act(() => setAttribute(f(), v)),
            opts = (): { value: string; label: string }[] =>
              attributeOptions(f());
          return (
            <Option label={f().label}>
              <If when={f().type === "boolean"}>
                {() => (
                  <ShareCheck
                    label={f().label}
                    on={val() === true}
                    change={() => change(val() !== true)}
                  />
                )}
              </If>
              <If when={f().type === "select"}>
                {() => (
                  <Choice
                    label={f().label}
                    value={val() ?? ""}
                    options={[{ value: "", label: "未选择" }, ...opts()]}
                    change={(v) => change(v || undefined)}
                  />
                )}
              </If>
              <If when={f().type === "multiselect"}>
                {() => (
                  <View style={{ ...row, flexWrap: "wrap", gap: 8 }}>
                    <Each of={opts()} key={(v) => v.value}>
                      {(v) => (
                        <View style={row}>
                          <ShareCheck
                            label={v().label}
                            on={(val() || []).includes(v().value)}
                            change={() => {
                              const selected = new Set(val() || []);
                              if (selected.has(v().value))
                                selected.delete(v().value);
                              else selected.add(v().value);
                              change(
                                opts()
                                  .filter((o: { value: string }) =>
                                    selected.has(o.value),
                                  )
                                  .map((o: { value: string }) => o.value),
                              );
                            }}
                          />
                          <Label>{v().label}</Label>
                        </View>
                      )}
                    </Each>
                  </View>
                )}
              </If>
              <If when={f().type === "date"}>
                {() => (
                  <DatePicker
                    accessibilityLabel={f().label}
                    value={val() || null}
                    cleanable
                    onChange={(e) => change(e.value || undefined)}
                    trigger={
                      <View
                        style={{
                          height: 32,
                          paddingHorizontal: 8,
                          justifyContent: "center",
                          borderRadius: 4,
                          borderWidth: 1,
                          borderColor: colors().edge,
                        }}
                      >
                        <Label>{val() || "选择日期"}</Label>
                      </View>
                    }
                  />
                )}
              </If>
              <If
                when={["string", "number", "url", "email"].includes(f().type)}
              >
                {() => (
                  <Field
                    label={f().label}
                    value={invalid(key())?.text ?? String(val() ?? "")}
                    placeholder={f().description || ""}
                    change={(v) =>
                      parse(key(), v, () =>
                        setAttribute(
                          f(),
                          v === ""
                            ? undefined
                            : f().type === "number"
                              ? Number(v)
                              : v,
                        ),
                      )
                    }
                  />
                )}
              </If>
              {issue(key())}
            </Option>
          );
        }}
      </Each>
      <Label wrap color={colors().muted}>
        TLS 校验始终开启，可粘贴自定义
        CA。保存接口会将证书和私钥写入本地项目，导出前请删除敏感凭据。执行计划保存独立快照。
      </Label>
    </View>
  );
}
