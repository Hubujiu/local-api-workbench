import { View, cleanup, openUrl, signal, type JSX } from "nsh";
import { AlertDialog } from "nsh/base";
import {
  debugAuthChoices,
  debugAuthChoice,
  updateDebugAuthChoice,
  usesDebugAuthChoice,
} from "../../public/debug-auth-choice.js";
import {
  commonHTTPFields,
  authNotes,
  fields,
  hints,
  httpMethodLabels,
  httpRequestMethodLabels,
  secret,
} from "../../public/auth-field-model.js";
import { authTypes } from "../../public/auth-model.js";
import { Button, Choice, Field, Label, colors, row } from "./controls";
import { authChoices } from "./ProjectParameters";
import { ShareCheck } from "./SharePicker";
import { ShareWindow } from "./ShareWindow";
import type { RecordData, Workspace } from "./workspace";

function address(raw: unknown) {
  if (typeof raw !== "string") throw Error("授权服务没有返回有效网址");
  const url = new URL(raw);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password
  )
    throw Error("授权网址须为 HTTP 或 HTTPS");
  return url.href;
}
type Authorization = {
  one: boolean;
  id: string;
  url: string;
  callback: string;
};
function Grant(p: { w: Workspace; change: (v: RecordData) => void }) {
  const w = p.w,
    owner = w.project()!.id,
    request = w.selected(),
    mode = w.mode(),
    type = w.current()!.auth.type,
    one = type === "oauth1";
  const flow = signal<Authorization | null>(null),
    pin = signal(""),
    busy = signal(false),
    error = signal("");
  let live = true,
    original: RecordData | null = null,
    opener: any;
  const owns = () =>
    live &&
    w.pane() === "apis" &&
    w.project()?.id === owner &&
    w.selected() === request &&
    w.mode() === mode &&
    w.current()?.auth === original &&
    (mode !== "调试" || w.parameter() === "auth");
  function cancel(id: string) {
    void w.api("/oauth1/cancel", "POST", { id }).catch(() => {});
  }
  cleanup(() => {
    live = false;
    const old = flow();
    if (old?.one) cancel(old.id);
  });
  function close(abandon = true) {
    const old = flow();
    flow.set(null);
    pin.set("");
    error.set("");
    if (abandon && old?.one) cancel(old.id);
    setTimeout(() => {
      if (live) opener?.focus();
    }, 0);
  }
  function apply(result: RecordData) {
    if (!owns()) throw Error("原接口认证已变化，请重新授权");
    if (
      typeof result?.accessToken !== "string" ||
      !result.accessToken ||
      (one && typeof result.tokenSecret !== "string") ||
      (!one &&
        result.refreshToken != null &&
        typeof result.refreshToken !== "string")
    )
      throw Error("授权服务返回的令牌字段不完整");
    const next = one
      ? { accessToken: result.accessToken, tokenSecret: result.tokenSecret }
      : {
          token: result.accessToken,
          ...(result.refreshToken ? { refreshToken: result.refreshToken } : {}),
        };
    p.change({ ...original, ...next });
    close(false);
    w.say(
      one
        ? "OAuth1 令牌已获取，尚未保存到磁盘"
        : "OAuth 令牌已获取，尚未保存到磁盘",
    );
  }
  async function start() {
    if (busy() || flow() || w.current()?.auth?.type !== type) return;
    original = w.current()!.auth;
    busy.set(true);
    error.set("");
    try {
      if (one) {
        const { action } = await AlertDialog.show({
          title: "OAuth1 授权",
          description:
            "将向填写的 OAuth1 端点请求临时令牌，并在授权后交换访问令牌。",
          actions: [
            { id: "cancel", label: "取消", role: "cancel" },
            { id: "begin", label: "继续" },
          ],
        });
        if (action !== "begin" || !owns()) return;
      }
      if (!one && original!.grantType !== "authorization_code") {
        const result = await w.api("/oauth/token", "POST", original);
        if (owns()) apply(result);
        return;
      }
      const result = await w.api(
        one ? "/oauth1/start" : "/oauth/start",
        "POST",
        original,
      );
      if (typeof result.id !== "string" || !result.id)
        throw Error("授权服务未返回流程标识");
      if (!owns()) {
        if (one) cancel(result.id);
        return;
      }
      try {
        flow.set({
          id: result.id,
          one,
          url: address(result.authorizationUrl),
          callback: one ? "" : address(result.redirectUri),
        });
      } catch (e) {
        if (one) cancel(result.id);
        throw e;
      }
    } catch (e) {
      if (live) error.set((e as Error).message);
    } finally {
      if (live) busy.set(false);
    }
  }
  async function finish() {
    const current = flow();
    if (busy() || !current) return;
    if (!owns()) {
      error.set("原接口认证已变化，请重新授权");
      return;
    }
    if (one && !pin().trim()) {
      error.set("请输入 Verifier / PIN");
      return;
    }
    busy.set(true);
    error.set("");
    try {
      const reply = one
        ? await w.api("/oauth1/complete", "POST", {
            id: current.id,
            verifier: pin().trim(),
          })
        : await w.api("/oauth/status/" + encodeURIComponent(current.id));
      if (!owns() || flow() !== current) return;
      if (!one && reply.status !== "completed")
        throw Error(
          reply.status === "error" ? reply.error || "授权失败" : "授权尚未完成",
        );
      apply(one ? reply : reply.result);
    } catch (e) {
      if (live && flow() === current) error.set((e as Error).message);
    } finally {
      if (live) busy.set(false);
    }
  }
  return (
    <View style={{ gap: 8, alignItems: "flex-start" }}>
      <Button
        id="auth-grant"
        bind={(v) => (opener = v)}
        primary
        disabled={busy() || !!flow()}
        label={one ? "OAuth1 授权（OOB/PIN）" : "获取令牌"}
        style={{ height: 35 }}
        onPress={start}
      />
      <If when={!!error() && !flow()}>
        {() => (
          <Label color={colors().red} wrap>
            {error()}
          </Label>
        )}
      </If>
      <If when={flow()}>
        {() => (
          <ShareWindow
            title={one ? "OAuth1 OOB/PIN 授权" : "OAuth 授权"}
            framed
            form
            height={365}
            width={640}
            action={one ? "交换访问令牌" : "检查授权结果"}
            close={close}
            submit={finish}
            locked={busy()}
          >
            <If when={!one}>
              {() => (
                <>
                  <Label>请先在身份提供方登记此回调地址</Label>
                  <Field
                    label="回调地址"
                    value={flow()!.callback}
                    change={() => {}}
                    readonly
                    revealStart
                  />
                </>
              )}
            </If>
            <Button
              outline
              label={one ? "打开服务授权页面" : "打开授权页面"}
              style={{ alignSelf: "flex-start" }}
              onPress={() => {
                const current = flow();
                if (current && owns())
                  w.act(async () => {
                    if (!(await openUrl(current.url)).opened)
                      throw Error("未能打开授权页面");
                  });
              }}
            />
            <Label wrap color={colors().muted}>
              {one
                ? "在服务页面授权后复制验证码。流程 5 分钟后过期，临时令牌密钥仅保留在内存。"
                : "授权结束后返回这里检查结果。流程 5 分钟后过期。"}
            </Label>
            <If when={one}>
              {() => (
                <Field
                  label="Verifier / PIN"
                  value={pin()}
                  change={pin.set}
                  secret
                />
              )}
            </If>
            <If when={!!error()}>
              {() => (
                <Label color={colors().red} wrap>
                  {error()}
                </Label>
              )}
            </If>
          </ShareWindow>
        )}
      </If>
    </View>
  );
}

export function RequestAuth(p: { w: Workspace }) {
  const w = p.w,
    request = () => w.current()!,
    auth = () => request().auth || {},
    type = () => auth().type || "none";
  const ordinary = () => usesDebugAuthChoice(w.project(), request()),
    choice = () => (ordinary() ? debugAuthChoice(request()) : type());
  const width = signal(700),
    narrow = () => width() < 500;
  const selectStyle = () => ({
    width: "100%" as const,
    height: 32,
    borderWidth: 1,
    borderColor: colors().edge,
    borderRadius: 5,
  });
  const change = (v: RecordData) => w.edit({ auth: v }),
    patch = (key: string, value: unknown) =>
      change({ ...auth(), [key]: value });
  function choose(next: string) {
    if (!ordinary()) {
      if (type() !== next) change({ type: next });
      return;
    }
    const config = { ...request() },
      drafts = w.inactiveAuth.get(request().id) || new Map();
    if (updateDebugAuthChoice(config, next, drafts)) {
      w.inactiveAuth.set(request().id, drafts);
      w.edit({ auth: config.auth, inheritAuth: config.inheritAuth });
    }
  }
  function field(name: string, control: JSX.Element) {
    return (
      <View
        style={{
          flexDirection: narrow() ? "column" : "row",
          gap: narrow() ? 4 : 20,
          alignItems: narrow() ? "stretch" : "center",
        }}
      >
        <Label wrap style={narrow() ? {} : { width: "26.3%" }}>
          {name}
        </Label>
        <View style={{ ...(narrow() ? {} : { flex: 1 }), minWidth: 0 }}>
          {control}
        </View>
      </View>
    );
  }
  const title = (key: string) =>
    ordinary() ? (commonHTTPFields as RecordData)[type()]?.[key] : undefined;
  const input = (key: string, value: unknown) =>
    typeof value === "object"
      ? JSON.stringify(value)
      : String(
          value ??
            (
              {
                payload: "{}",
                header: "{}",
                claims: "{}",
                headerPrefix: "Bearer",
                queryParamKey: "token",
                ttlSeconds: "60",
              } as RecordData
            )[key] ??
            "",
        );
  return (
    <View
      onLayout={(e) => width.set(e.bounds.size.width)}
      style={{
        width: "100%",
        maxWidth: 700,
        alignSelf: "center",
        gap: narrow() ? 9 : 20,
        paddingVertical: 12,
      }}
    >
      {field(
        "类型",
        <Choice
          id="request-auth"
          label="认证方式"
          value={choice()}
          style={selectStyle()}
          menuWidth={210}
          options={(ordinary() ? debugAuthChoices : authTypes).map((value) => ({
            value,
            label:
              (
                (ordinary()
                  ? httpRequestMethodLabels
                  : httpMethodLabels) as RecordData
              )[value] || value,
            disabled: value === "inherit" && request().authSnapshot === true,
          }))}
          change={(next) => w.act(() => choose(next))}
        />,
      )}
      <Each of={authChoices[type()] || []} key={(item) => item[0]}>
        {(item) => {
          const key = () => item()[0],
            location = () => type() === "apiKey" && key() === "in",
            value = () => String(auth()[key()] ?? item()[2][0]);
          const list = () =>
            item()[2].map((v) => ({
              value: v,
              label: location()
                ? v === "header"
                  ? "Header"
                  : "Query Params"
                : v,
              disabled:
                location() &&
                v === "header" &&
                auth().queryEncoding !== undefined,
            }));
          return field(
            location() ? "添加位置" : item()[1],
            <Choice
              label={item()[1]}
              value={value()}
              style={selectStyle()}
              options={
                list().some((v) => v.value === value())
                  ? list()
                  : [
                      {
                        value: value(),
                        label: "已有值（保留）",
                        disabled: true,
                      },
                      ...list(),
                    ]
              }
              change={(v) =>
                patch(
                  key(),
                  key() === "isSecretBase64Encoded" ? v === "true" : v,
                )
              }
            />,
          );
        }}
      </Each>
      <Each
        of={
          ((fields as RecordData)[type()] || []).filter(
            (k: string) => !authChoices[type()]?.some((item) => item[0] === k),
          ) as string[]
        }
        key={(k) => type() + "/" + k}
      >
        {(key) => {
          const name = () => title(key())?.[0] || key(),
            multi = () =>
              ["privateKey", "header", "payload", "claims", "secret"].includes(
                key(),
              );
          return field(
            name(),
            <Field
              id={"auth-field-" + key()}
              label={name()}
              placeholder={
                title(key())?.[1] ||
                (hints as RecordData)[key()] ||
                "支持 {{变量}}"
              }
              value={input(key(), auth()[key()])}
              multiline={multi()}
              secret={
                title(key())?.[2] === "password" ||
                secret.has(key()) ||
                (type() === "hawk" && key() === "key")
              }
              change={(v) => patch(key(), v)}
              style={{ width: "100%", height: multi() ? 78 : 32 }}
            />,
          );
        }}
      </Each>
      <If when={ordinary() && request().authSnapshot === true}>
        {() => (
          <Label wrap color={colors().muted}>
            此请求的认证已固定，不能继承父级。
          </Label>
        )}
      </If>
      <If when={!ordinary()}>
        {() => (
          <View style={{ ...row, gap: 4 }}>
            <ShareCheck
              label="继承项目或目录认证"
              on={request().inheritAuth !== false}
              change={() =>
                w.edit({ inheritAuth: request().inheritAuth === false })
              }
            />
            <Label wrap style={{ flex: 1 }} color={colors().muted}>
              接口未设置具体认证时，继承项目/目录认证；取消勾选则明确不使用共享认证。
            </Label>
          </View>
        )}
      </If>
      <Each
        of={["oauth1", "oauth2"].includes(type()) ? [type()] : []}
        key={(k) => k}
      >
        {() => <Grant w={w} change={change} />}
      </Each>
      <If when={!!(authNotes as RecordData)[type()]}>
        {() => (
          <View
            style={{
              padding: 12,
              borderLeftWidth: 3,
              borderColor: colors().blue,
              backgroundColor: colors().panel,
            }}
          >
            <Label wrap color={colors().secondary}>
              {(authNotes as RecordData)[type()]}
            </Label>
          </View>
        )}
      </If>
    </View>
  );
}
