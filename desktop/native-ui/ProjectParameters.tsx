import { View, signal } from "nsh";
import {
  fields,
  secret,
  hints,
  httpMethodLabels,
} from "../../public/auth-field-model.js";
import { authTypes } from "../../public/auth-model.js";
import { asapAlgorithms } from "../../public/asap-auth-model.js";
import { jwtAlgorithms } from "../../public/jwt-auth-model.js";
import { AlertDialog } from "nsh/base";
import {
  activeFolderPaths,
  folderDisplayPath,
} from "../../public/folder-tree.js";
import {
  globalParameterKinds,
  validateGlobalParameters,
} from "../../public/global-parameters.js";
import { Button, Choice, Field, Label, caption, colors, row } from "./controls";
import { Toggle, SettingRow } from "./SettingRow";
import type { RecordData, Workspace } from "./workspace";

const groups: Record<string, string> = {
  headers: "Header",
  query: "Query",
  cookies: "Cookie",
  form: "表单文本",
};
export function ProjectParameters(p: {
  w: Workspace;
  bindSave: (fn: () => Promise<void>) => void;
}) {
  const w = p.w,
    folder = signal(""),
    owner = w.project()!.id,
    err = signal("");
  const settings = (): RecordData => w.project()?.settings || {};
  const paths = () =>
    Array.from(activeFolderPaths(w.project()) as Set<string>).filter(Boolean);
  function read(global: string, scoped: string) {
    return folder() ? settings()[scoped]?.[folder()] : settings()[global];
  }
  function write(global: string, scoped: string, value: any) {
    if (w.project()?.id !== owner || settings().nativeInheritance) return;
    const next = { ...settings() };
    const obj = folder() ? { ...next[scoped] } : next;
    const key = folder() || global;
    if (value === undefined) delete obj[key];
    else obj[key] = value;
    if (folder()) next[scoped] = obj;
    w.updateProject({ settings: next });
    err.set("");
  }
  const params = (): RecordData =>
    read("globalParameters", "folderParameters") || {};
  const changeRows = (kind: string, items: RecordData[]) =>
    write("globalParameters", "folderParameters", {
      ...params(),
      [kind]: items,
    });
  const updateRow = (kind: string, i: number, patch: RecordData) =>
    changeRows(
      kind,
      params()[kind].map((r: RecordData, n: number) =>
        n === i ? { ...r, ...patch } : r,
      ),
    );
  const auth = () => read("globalAuth", "folderAuth"),
    scripts = () => read("globalScripts", "folderScripts");
  async function save() {
    try {
      validateGlobalParameters(settings().globalParameters);
      for (const [name, value] of Object.entries(
        settings().folderParameters || {},
      )) {
        try {
          validateGlobalParameters(value!, { folder: true });
        } catch (e) {
          throw Error(name + " · " + (e as Error).message);
        }
      }
      await w.save();
      err.set("");
    } catch (e) {
      err.set((e as Error).message);
    }
  }
  p.bindSave(save);
  return (
    <View style={{ gap: 14 }}>
      <If
        when={settings().nativeInheritance}
        else={
          <View style={{ gap: 14 }}>
            <SettingRow label="参数作用范围">
              <Choice
                label="参数作用范围"
                value={folder()}
                options={[
                  { value: "", label: "整个项目" },
                  ...paths().map((path) => ({
                    value: path,
                    label: folderDisplayPath(path, settings()),
                  })),
                ]}
                change={folder.set}
              />
            </SettingRow>
            <SettingRow label="祖先目录的参数、认证和脚本递归作用于子目录">
              <Toggle
                label="目录递归继承"
                checked={!!settings().recursiveFolderScopes}
                change={(enabled) =>
                  w.act(async () => {
                    if (
                      enabled &&
                      (
                        await AlertDialog.show({
                          title: "启用目录递归继承",
                          description:
                            "祖先目录的参数、认证和脚本将用于后代接口。",
                          actions: [
                            { id: "cancel", label: "取消", role: "cancel" },
                            { id: "enable", label: "启用" },
                          ],
                        })
                      ).action !== "enable"
                    )
                      return;
                    if (w.project()?.id === owner)
                      w.updateProject({
                        settings: {
                          ...settings(),
                          recursiveFolderScopes: enabled,
                        },
                      });
                  })
                }
              />
            </SettingRow>
            <Each of={globalParameterKinds} key={(kind) => kind}>
              {(kind) => (
                <View
                  style={{
                    gap: 4,
                    padding: 12,
                    borderWidth: 1,
                    borderRadius: 6,
                    borderColor: colors().line,
                  }}
                >
                  <View style={{ ...row, justifyContent: "space-between" }}>
                    <Label bold>{groups[kind()]}</Label>
                    <Button
                      label="新增参数"
                      title={"新增 " + groups[kind()] + " 参数"}
                      icon="add"
                      onPress={() =>
                        changeRows(kind(), [
                          ...(params()[kind()] || []),
                          { key: "", value: "", enabled: true },
                        ])
                      }
                    />
                  </View>
                  <Each
                    of={Array.from(
                      { length: params()[kind()]?.length || 0 },
                      (_, i) => i,
                    )}
                    key={(i) => i}
                  >
                    {(i) => (
                      <View style={{ ...row, gap: 4 }}>
                        <Toggle
                          label="启用全局参数"
                          checked={params()[kind()][i()].enabled !== false}
                          change={(enabled) =>
                            updateRow(kind(), i(), { enabled })
                          }
                        />
                        <Field
                          label={groups[kind()] + "参数名"}
                          placeholder="参数名"
                          value={params()[kind()][i()].key}
                          change={(key) => updateRow(kind(), i(), { key })}
                          style={{ flex: 1 }}
                        />
                        <Field
                          label={groups[kind()] + "参数值"}
                          placeholder="参数值 / {{变量}}"
                          value={params()[kind()][i()].value}
                          change={(value) => updateRow(kind(), i(), { value })}
                          style={{ flex: 1 }}
                        />
                        <Button
                          title="删除全局参数"
                          icon="close"
                          onPress={() =>
                            changeRows(
                              kind(),
                              params()[kind()].filter(
                                (_: any, n: number) => n !== i(),
                              ),
                            )
                          }
                        />
                      </View>
                    )}
                  </Each>
                </View>
              )}
            </Each>
            <SettingRow label="为本作用域设置认证覆盖">
              <Toggle
                label="共享认证"
                checked={!!auth()}
                change={(enabled) =>
                  write(
                    "globalAuth",
                    "folderAuth",
                    enabled ? { type: "none" } : undefined,
                  )
                }
              />
            </SettingRow>
            <If when={auth()}>
              {() => (
                <AuthScope
                  value={auth()}
                  change={(v) => write("globalAuth", "folderAuth", v)}
                />
              )}
            </If>
            <SettingRow label="启用本作用域脚本">
              <Toggle
                label="共享前后置脚本"
                checked={!!scripts() && scripts().enabled !== false}
                change={(enabled) =>
                  write("globalScripts", "folderScripts", {
                    ...scripts(),
                    enabled,
                  })
                }
              />
            </SettingRow>
            <Each
              of={[
                ["beforeScript", "前置脚本"],
                ["afterScript", "后置脚本"],
              ]}
            >
              {(pair) => (
                <View style={{ gap: 4 }}>
                  <Label>{caption(pair()[1])}</Label>
                  <Field
                    multiline
                    label={pair()[1]}
                    value={scripts()?.[pair()[0]] || ""}
                    change={(value) =>
                      write("globalScripts", "folderScripts", {
                        ...scripts(),
                        [pair()[0]]: value,
                      })
                    }
                    style={{ height: 70, padding: 8, fontFamily: "monospace" }}
                  />
                </View>
              )}
            </Each>
            <If when={err()}>
              {() => (
                <Label color={colors().red} wrap>
                  {err()}
                </Label>
              )}
            </If>
          </View>
        }
      >
        {() => (
          <Label wrap color={colors().muted}>
            此项目保留了原生继承图，不能混入项目公共参数。
          </Label>
        )}
      </If>
    </View>
  );
}

export const authChoices: Record<string, [string, string, string[]][]> = {
  asap: [["alg", "ASAP 算法", asapAlgorithms]],
  jwt: [
    ["algorithm", "JWT 算法", jwtAlgorithms],
    ["addTokenTo", "发送位置", ["header", "queryParam"]],
    ["isSecretBase64Encoded", "Secret 为 Base64", ["false", "true"]],
  ],
  hawk: [
    ["algorithm", "Hawk 算法", ["sha256", "sha1"]],
    ["payloadHash", "请求体 Hash", ["enabled", "disabled"]],
  ],
  oauth1: [
    ["signatureMethod", "签名算法", ["HMAC-SHA1", "HMAC-SHA256", "RSA-SHA1"]],
  ],
  oauth2: [
    [
      "grantType",
      "授权方式",
      ["client_credentials", "authorization_code", "refresh_token"],
    ],
  ],
  apiKey: [["in", "API Key 位置", ["header", "query"]]],
};
export function AuthScope(p: {
  value: RecordData;
  disabled?: boolean;
  change: (v: RecordData) => void;
}) {
  const id = () => String(p.value.type || "none");
  const set = (key: string, value: any) =>
    p.change({ ...p.value, [key]: value });
  return (
    <View style={{ gap: 8 }}>
      <Choice
        label="认证类型"
        disabled={p.disabled}
        value={id()}
        options={authTypes.map((type) => ({
          value: type,
          label: (httpMethodLabels as RecordData)[type] || type,
        }))}
        change={(type) => p.change({ type })}
      />
      <Each of={authChoices[id()] || []} key={(f) => f[0]}>
        {(f) => (
          <SettingRow label={f()[1]}>
            <Choice
              label={f()[1]}
              disabled={p.disabled}
              value={String(p.value[f()[0]] ?? f()[2][0])}
              options={f()[2].map((value) => ({ value, label: value }))}
              change={(v) =>
                set(
                  f()[0],
                  f()[0] === "isSecretBase64Encoded" ? v === "true" : v,
                )
              }
            />
          </SettingRow>
        )}
      </Each>
      <Each
        of={
          ((fields as RecordData)[id()] || []).filter(
            (key: string) => !authChoices[id()]?.some((f) => f[0] === key),
          ) as string[]
        }
        key={(key) => key}
      >
        {(key) => (
          <View style={{ gap: 4 }}>
            <Label color={colors().secondary}>{key()}</Label>
            <Field
              label={key()}
              disabled={p.disabled}
              placeholder={(hints as RecordData)[key()] || key()}
              value={
                typeof p.value[key()] === "object"
                  ? JSON.stringify(p.value[key()])
                  : String(p.value[key()] ?? "")
              }
              multiline={[
                "privateKey",
                "secret",
                "payload",
                "header",
                "claims",
              ].includes(key())}
              secret={secret.has(key())}
              change={(v) => set(key(), v)}
              style={{
                height: [
                  "privateKey",
                  "secret",
                  "payload",
                  "header",
                  "claims",
                ].includes(key())
                  ? 75
                  : 32,
                padding: 7,
              }}
            />
          </View>
        )}
      </Each>
    </View>
  );
}
