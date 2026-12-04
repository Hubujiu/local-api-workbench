import { Scroll, View, cleanup, effect, signal } from "nsh";
import { Button, Field, Label, colors, row } from "./controls";
import type { Wire } from "./Protocols";
import type { RecordData, Workspace } from "./workspace";
import {
  grpcSchemaServices,
  grpcSchemaSource,
} from "../../public/grpc-schema-model.js";

export function GrpcStream(p: {
  w: Workspace;
  tab: Wire;
  primary: (fn: () => void) => void;
}) {
  const { w, tab } = p;
  const stream = tab.stream!,
    s = stream.snapshot;
  const advanced = signal(false),
    recovery = signal(false),
    detail = signal("响应");
  const method = signal<RecordData | undefined>(undefined);
  const schemaError = signal(""),
    error = signal("");
  const code = { fontFamily: "monospace", userSelect: "text" } as const;
  const toolbar = { ...row, flexWrap: "wrap", gap: 6 } as const;
  const states: Record<string, string> = {
    writable: "可写",
    halfClosing: "正在半关闭",
    halfClosed: "请求已半关闭",
    unavailable: "请求已停止",
  };
  let mounted = true;
  const controller = stream.bind(w, () => mounted, tab.dirty, tab.pending.set);
  void stream.initialize(w);
  cleanup(() => {
    mounted = false;
    stream.leave();
  });
  const savedDefinition = () =>
    w
      .project()
      ?.settings?.grpcDefinitions?.find((d: RecordData) => d.id === tab.id);
  effect(() => {
    const definition = savedDefinition();
    let current = true;
    method.set(undefined);
    schemaError.set("");
    if (definition) {
      void w
        .api(
          "/projects/" + encodeURIComponent(tab.project) + "/grpc-schema",
          "POST",
          grpcSchemaSource(definition),
        )
        .then((result) => {
          if (!current) return;
          const selected = grpcSchemaServices(result)
            .find((v: RecordData) => v.name === definition.service)
            ?.methods.find((m: RecordData) => m.name === definition.method);
          if (!selected) throw Error("已保存定义中的方法不在当前 Proto 中");
          method.set(selected);
        })
        .catch((e: Error) => {
          if (current) schemaError.set(e.message);
        });
    }
    cleanup(() => {
      current = false;
    });
  });
  const session = () => s().session;
  const live = () => (session()?.lifecycle === "active" ? session() : null);
  const direction = () =>
    live()?.streaming || {
      request: method()?.requestStream,
      response: method()?.responseStream,
    };
  const serverOnly = () => !!direction().response && !direction().request;
  const streaming = () =>
    !!(method()?.requestStream || method()?.responseStream);
  const kind = () =>
    direction().request
      ? direction().response
        ? "双向流"
        : "客户端流"
      : serverOnly()
        ? "服务端流"
        : method()
          ? "单次调用"
          : "流式调用";
  const pending = () => !!(s().pending || s().cancelPending);
  const terminal = () => session()?.lifecycle === "terminal";
  const canRead = () =>
    !!(s().sessionId || s().creationIntentId || s().startRecoveryId);
  const clean = () =>
    !tab.dirty() && !w.dirty() && !w.saving() && !w.lifecycle();
  const unresolved = () =>
    !!(
      s().uncertainStart ||
      s().uncertainSessions.length ||
      s().persistenceProblems.length
    );
  const canStart = () =>
    stream.ready() &&
    clean() &&
    streaming() &&
    !pending() &&
    !unresolved() &&
    (!s().sessionId || (terminal() && !!session()?.recordSaved));
  const canSend = () =>
    clean() &&
    !pending() &&
    !unresolved() &&
    session()?.lifecycle === "active" &&
    session()?.streaming.request &&
    session()?.requestState === "writable" &&
    !session()?.requestMessages.some(
      (m: RecordData) => m.sendState === "pending",
    );
  const canCancel = () =>
    !!session() &&
    !terminal() &&
    !s().cancelPending &&
    (!s().pending || ["send", "half-close"].includes(s().pending!.kind));
  function act(fn: () => unknown) {
    error.set("");
    try {
      Promise.resolve(fn()).catch((e: Error) => {
        if (mounted) error.set(e.message);
      });
    } catch (e) {
      error.set((e as Error).message);
    }
  }
  function edit(field: string, value: string | boolean) {
    act(() => {
      controller.edit(field, value);
      stream.publish();
    });
  }
  effect(() => {
    const id = tab.inspectSession();
    if (!id || !stream.ready() || pending()) return;
    tab.inspectSession.set("");
    recovery.set(true);
    act(() => {
      if (s().sessionId !== id) controller.edit("sessionId", id);
      return controller.poll();
    });
  });
  function start() {
    if (!canStart()) return;
    act(() => {
      controller.edit("initialEnabled", serverOnly());
      return controller.start();
    });
  }
  p.primary(() => {
    if (canSend()) act(controller.send);
    else if (canRead() && !pending()) act(controller.poll);
    else start();
  });
  const lifecycle = () =>
    terminal()
      ? "已结束"
      : session()
        ? "已连接"
        : s().uncertainStart || s().sessionId
          ? "待核对"
          : "未连接";
  const waitingForWrite = () =>
    session()?.lifecycle === "active" &&
    !!(
      s().uncertainSessions.includes(s().sessionId) ||
      session()?.requestMessages.some(
        (entry: RecordData) => entry.sendState === "pending",
      )
    );
  const instruction = () =>
    error() ||
    schemaError() ||
    (!savedDefinition() || tab.dirty()
      ? "请先保存流式定义。"
      : w.dirty()
        ? "请先保存当前项目。"
        : method() && !streaming()
          ? "此方法支持单次调用。"
          : waitingForWrite()
            ? "正在等待本机写入回执，请刷新会话。"
            : "");
  const transcript = (): RecordData[] =>
    detail() === "发送"
      ? session()?.requestMessages || []
      : session()?.messages || [];
  return (
    <Scroll style={{ flex: 1, minHeight: 0 }}>
      <View style={{ paddingBottom: 16, gap: 12 }}>
        <View style={{ ...toolbar, minHeight: 32 }}>
          <Label bold>{kind()}</Label>
          <Label wrap color={colors().muted} style={{ flex: 1, minWidth: 105 }}>
            {[
              live()?.service || tab.def().service,
              live()?.method || tab.def().method,
            ]
              .filter(Boolean)
              .join(" / ")}
          </Label>
          <View style={{ ...row, gap: 5 }}>
            <View
              style={{
                width: 7,
                height: 7,
                borderRadius: 4,
                backgroundColor:
                  session() && !terminal() ? colors().green : colors().muted,
              }}
            />
            <Label id="grpc-stream-lifecycle">{lifecycle()}</Label>
          </View>
        </View>
        <View style={toolbar}>
          <Button
            id="grpc-stream-start"
            label="创建流"
            primary
            disabled={!canStart()}
            onPress={start}
          />
          <Button
            id="grpc-stream-refresh"
            label="刷新会话"
            outline
            disabled={!stream.ready() || pending() || !canRead()}
            onPress={() => act(controller.poll)}
          />
          <Button
            id="grpc-stream-cancel"
            label="取消流"
            disabled={!canCancel()}
            onPress={() => act(controller.cancel)}
          />
          <Button
            label="恢复会话"
            selected={recovery()}
            onPress={() => recovery.set(!recovery())}
          />
          <Button
            label="连接设置"
            selected={advanced()}
            onPress={() => advanced.set(!advanced())}
          />
        </View>
        <If when={instruction()}>
          {() => (
            <Label wrap color={colors().amber}>
              {instruction()}
            </Label>
          )}
        </If>
        <If when={recovery()}>
          {() => (
            <View style={{ gap: 5 }}>
              <Label color={colors().secondary}>原会话 ID</Label>
              <Field
                id="grpc-stream-id"
                label="原会话 ID"
                disabled={pending() || (!!session() && !terminal())}
                value={s().sessionId}
                change={(v) => edit("sessionId", v)}
                placeholder="输入会话 ID 后刷新"
              />
            </View>
          )}
        </If>
        <If when={advanced()}>
          {() => (
            <View
              style={{
                padding: 10,
                gap: 7,
                borderRadius: 5,
                backgroundColor: colors().subtle,
              }}
            >
              <Label color={colors().secondary}>
                临时凭据 · 离开面板时清除
              </Label>
              <Each of={["metadata", "ca", "cert", "key"] as const}>
                {(field) => (
                  <View style={{ gap: 3 }}>
                    <Label size={12} color={colors().muted}>
                      {
                        {
                          metadata: "Metadata · JSON 数组",
                          ca: "CA 证书",
                          cert: "客户端证书",
                          key: "客户端私钥",
                        }[field()]
                      }
                    </Label>
                    <Field
                      id={"grpc-stream-" + field()}
                      label={"临时 " + field()}
                      disabled={pending()}
                      multiline
                      secret={field() === "key"}
                      value={s()[field()]}
                      change={(v) => edit(field(), v)}
                      style={{ height: 46, fontFamily: "monospace" }}
                    />
                  </View>
                )}
              </Each>
            </View>
          )}
        </If>
        <View style={{ gap: 5 }}>
          <View style={toolbar}>
            <Label bold>{serverOnly() ? "初始请求" : "请求消息"}</Label>
            <Label size={12} color={colors().muted}>
              JSON
            </Label>
            <View style={{ flex: 1 }} />
            <If when={!!session()}>
              {() => (
                <Label size={12} color={colors().muted}>
                  {states[session()!.requestState] || session()!.requestState}
                </Label>
              )}
            </If>
          </View>
          <Field
            id="grpc-stream-message"
            label={serverOnly() ? "初始请求 JSON" : "发送消息 JSON"}
            multiline
            disabled={pending()}
            value={serverOnly() ? s().initialMessage : s().message}
            change={(v) => edit(serverOnly() ? "initialMessage" : "message", v)}
            style={{ height: 72, fontFamily: "monospace" }}
          />
          <If when={!serverOnly()}>
            {() => (
              <View style={toolbar}>
                <Button
                  id="grpc-stream-send"
                  label="发送消息"
                  primary={!!canSend()}
                  outline={!canSend()}
                  disabled={!canSend()}
                  onPress={() => act(controller.send)}
                />
                <Button
                  id="grpc-stream-half-close"
                  label="半关闭请求"
                  disabled={!canSend()}
                  onPress={() => act(controller.halfClose)}
                />
              </View>
            )}
          </If>
        </View>
        <View
          style={{
            borderTopWidth: 1,
            borderColor: colors().line,
            paddingTop: 8,
            gap: 8,
          }}
        >
          <View style={toolbar}>
            <Each of={["响应", "发送", "会话回执"]}>
              {(v) => (
                <Button
                  label={
                    v() +
                    (v() === "响应"
                      ? " " + (session()?.messages.length || 0)
                      : v() === "发送"
                        ? " " + (session()?.requestMessages.length || 0)
                        : "")
                  }
                  selected={detail() === v()}
                  onPress={() => detail.set(v())}
                />
              )}
            </Each>
            <View style={{ flex: 1 }} />
            <If when={terminal()}>
              {() => (
                <Label
                  size={12}
                  color={
                    session()?.recordSaved ? colors().secondary : colors().amber
                  }
                >
                  {session()?.recordSaved ? "终态已保存" : "终态待保存"}
                </Label>
              )}
            </If>
          </View>
          <If
            when={detail() === "会话回执"}
            else={
              <If
                when={transcript().length}
                else={
                  <Label size={12} color={colors().muted}>
                    {detail() === "发送" ? "暂无发送消息" : "暂无响应消息"}
                  </Label>
                }
              >
                {() => (
                  <Each of={transcript()}>
                    {(entry, index) => (
                      <View
                        style={{
                          gap: 3,
                          padding: 8,
                          backgroundColor: colors().subtle,
                          borderRadius: 4,
                        }}
                      >
                        <Label size={12} color={colors().muted}>
                          {detail() +
                            " " +
                            (index() + 1) +
                            (detail() === "发送"
                              ? " · " + entry().sendState
                              : "")}
                        </Label>
                        <Label wrap style={code}>
                          {JSON.stringify(
                            detail() === "发送" ? entry().message : entry(),
                            null,
                            2,
                          )}
                        </Label>
                      </View>
                    )}
                  </Each>
                )}
              </If>
            }
          >
            {() => (
              <Label wrap style={code} color={colors().secondary}>
                {session()
                  ? JSON.stringify(session(), null, 2)
                  : "暂无会话回执"}
              </Label>
            )}
          </If>
          <If when={terminal() && !session()?.recordSaved}>
            {() => (
              <Button
                label="核对终态保存"
                disabled={pending()}
                onPress={() => act(controller.reconcile)}
              />
            )}
          </If>
          <If when={s().lateResult && detail() === "会话回执"}>
            {() => (
              <View style={{ gap: 4 }}>
                <Label bold>迟到回执</Label>
                <Label wrap style={code}>
                  {JSON.stringify(s().lateResult, null, 2)}
                </Label>
              </View>
            )}
          </If>
        </View>
        <If when={s().notice}>
          {() => (
            <Label
              id="grpc-stream-notice"
              wrap
              size={12}
              color={unresolved() ? colors().amber : colors().muted}
            >
              {s().notice}
            </Label>
          )}
        </If>
      </View>
    </Scroll>
  );
}
