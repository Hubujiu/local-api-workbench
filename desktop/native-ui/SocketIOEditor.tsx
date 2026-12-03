import { Scroll, View, cleanup, effect, signal } from "nsh";
import {
  Button,
  Choice,
  Field,
  Label,
  caption,
  colors,
  options,
  row,
} from "./controls";
import { SocketIOListeners } from "./SocketIOListeners";
import { SocketIOMessages } from "./SocketIOMessages";
import { socketIOMessageArguments } from "../../public/socketio-payload.js";
import type { Wire } from "./Protocols";
import type { RecordData, Workspace } from "./workspace";
import type { ListenerRow } from "./socketio";

import { formatProtocolEventTime } from "../../public/protocol-tab-model.js";
const sections = ["发送消息", "事件", "请求头", "请求参数", "Cookie", "设置"];
const credentials = {
  auth: "认证参数",
  ca: "CA 证书",
  cert: "客户端证书",
  key: "客户端私钥",
} as const;

export function SocketIOEditor(p: {
  w: Workspace;
  tab: Wire;
  register: (a: { save: () => void; connect: () => void }) => void;
  save: () => Promise<void>;
}) {
  const { w, tab } = p,
    socket = tab.socket!,
    s = socket.snapshot,
    section = socket.panel;
  const session = () => s().session,
    events = (): RecordData[] => session()?.events || [];
  const locked = () => !socket.ready() || tab.pending();
  const online = () => ["connecting", "open"].includes(session()?.state);
  const unrecorded = () => session() && !online() && socket.needsClosure();
  const blocked = () =>
    s().uncertainStart ||
    s().uncertainSessions.includes(session()?.id) ||
    s().stopProblems.length > 0;
  const message = () => socket.messages()[socket.active()];
  const canSend = () =>
    !locked() &&
    session()?.state === "open" &&
    !blocked() &&
    !!message().body.trim();
  const recovery = signal(false),
    error = signal("");
  const toolbar = { ...row, flexWrap: "wrap", gap: 8 } as const;
  const mono = { fontFamily: "monospace", userSelect: "text" } as const;
  let mounted = true,
    timer: ReturnType<typeof setTimeout> | undefined,
    reading: Promise<unknown> | undefined;
  const controller = socket.bind(w, () => mounted, tab.pending.set);
  async function tick() {
    if (!mounted) return;
    if (
      !tab.pending() &&
      online() &&
      !s().uncertainStart &&
      !s().stopProblems.length
    ) {
      reading = controller.poll({ background: true });
      try {
        await reading;
      } catch (e) {
        if (mounted) error.set((e as Error).message);
      } finally {
        reading = undefined;
      }
    }
    if (mounted) timer = setTimeout(() => void tick(), 700);
  }
  let urlField: any;
  void socket.initialize(w).then(() => {
    if (mounted && tab.focusURL && urlField) {
      tab.focusURL = false;
      urlField.focus();
    }
    if (mounted) void tick();
  });
  cleanup(() => {
    mounted = false;
    if (timer) clearTimeout(timer);
    socket.leave();
  });
  function act(fn: () => unknown) {
    w.act(async () => {
      try {
        error.set("");
        if (reading) await reading;
        if (mounted) await fn();
      } catch (e) {
        if (mounted) error.set((e as Error).message);
      }
    });
  }
  effect(() => {
    const id = tab.inspectSession();
    if (!id || locked()) return;
    tab.inspectSession.set("");
    recovery.set(true);
    act(async () => {
      if (session()?.id !== id) {
        if (online() || s().uncertainStart || s().stopProblems.length)
          throw Error("请先核对当前定义中的原会话");
        await controller.list();
        if (!mounted) return;
        const match = s().sessions.find((entry: RecordData) => entry.id === id && entry.definition?.id === tab.id);
        if (!match) throw Error("会话已变化，请刷新后重新选择");
        controller.chooseSession(id);
      }
      await controller.poll();
    });
  });
  function edit(field: string, v: string | number | boolean) {
    try {
      controller.edit(field, v);
      error.set("");
      if (["name", "url", "path", "version", "transport"].includes(field)) {
        tab.def.set({
          ...tab.def(),
          [field]: field === "version" ? Number(v) : v,
        });
        tab.dirty.set(true);
      } else if (field === "event" || field === "expectAck")
        tab.dirty.set(true);
      socket.publish();
    } catch (e) {
      error.set((e as Error).message);
    }
  }
  function changeListeners(rows: ListenerRow[], all: boolean, apply = false) {
    try {
      controller.editListeners(rows, all);
      socket.publish();
      tab.def.set({ ...tab.def(), events: JSON.parse(s().eventsText) });
      tab.dirty.set(true);
      if (apply && online()) act(controller.applyListeners);
    } catch (e) {
      error.set((e as Error).message);
    }
  }
  const canStop = () =>
    !!session() &&
    !s().stopPending &&
    (!s().pending ||
      ["background-refresh", "send", "ack"].includes(s().pending.kind));
  const primary = () => {
    if (s().uncertainStart) act(controller.poll);
    else if (online() || unrecorded()) {
      if (canStop())
        act(async () => {
          if (session()?.definition?.id !== tab.id) await controller.poll();
          if (!s().uncertainStart) await controller.stop();
        });
    } else if (!locked())
      act(async () => {
        await controller.connect();
        if (mounted && online() && !s().uncertainStart)
          await controller.poll({ background: true });
      });
  };
  const save = () => {
    if (!locked()) act(p.save);
  };
  p.register({ save, connect: primary });
  const send = () => {
    if (canSend())
      act(async () => {
        if (!Number.isSafeInteger(session()?.ownerSequence))
          await controller.poll();
        const draft = message();
        controller.edit(
          "args",
          JSON.stringify(socketIOMessageArguments(draft.format, draft.body)),
        );
        await controller.send();
      });
  };
  function cookie() {
    try {
      return String(JSON.parse(s().headers).cookie || "");
    } catch {
      return "";
    }
  }
  function setCookie(v: string) {
    try {
      const headers = JSON.parse(s().headers);
      if (!headers || typeof headers !== "object" || Array.isArray(headers))
        throw Error("请求头须为 JSON 对象");
      if (v) headers.cookie = v;
      else delete headers.cookie;
      edit("headers", JSON.stringify(headers, null, 2));
    } catch (e) {
      error.set((e as Error).message);
    }
  }
  const incoming = () =>
    events().filter(
      (e) =>
        e.direction === "received" &&
        e.ackId &&
        !events().some(
          (other) => other.direction === "ack-sent" && other.ackId === e.ackId,
        ) &&
        !s().incomingAckReceipts.some(
          (r: RecordData) =>
            r.sessionId === session()?.id && r.ackId === e.ackId,
        ),
    );
  const details = () =>
    socket.response() === "实际请求" ? session()?.definition : s().result;
  function tabs(
    values: string[],
    selected: () => string,
    select: (v: string) => void,
    header = false,
  ) {
    return (
      <View
        style={{
          ...row,
          gap: header ? 2 : 6,
          flexWrap: "wrap",
          paddingHorizontal: header ? 12 : 0,
          borderBottomWidth: 1,
          borderColor: colors().line,
        }}
      >
        <Each of={values}>
          {(v) => (
            <Button
              label={caption(v())}
              role="tab"
              selected={selected() === v()}
              onPress={() => select(v())}
              color={selected() === v() ? colors().blue : colors().muted}
              style={{
                backgroundColor: "transparent",
                height: header ? 42 : 36,
                paddingHorizontal: 10,
                borderRadius: header ? 0 : 5,
                borderBottomWidth: selected() === v() ? 2 : 0,
                borderColor: colors().blue,
              }}
            />
          )}
        </Each>
      </View>
    );
  }
  return (
    <Scroll
      testID="socketio-workbench"
      style={{ flex: 1, minHeight: 0, backgroundColor: colors().bg }}
    >
      <View style={{ padding: 13, gap: 12 }}>
        <View style={{ ...row, gap: 10, alignItems: "flex-end" }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Label>会话名称</Label>
            <Field
              style={{ height: 37 }}
              label="定义名称"
              value={tab.def().name || ""}
              disabled={locked()}
              change={(v) => edit("name", v)}
            />
          </View>
          <Button
            style={{ height: 35, paddingHorizontal: 12 }}
            id="socketio-save"
            label="保存"
            outline
            disabled={locked()}
            onPress={save}
          />
        </View>
        <View style={{ ...row, gap: 10, alignItems: "flex-end" }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Label>URL</Label>
            <Field
              bind={(v) => {
                urlField = v;
              }}
              style={{ height: 37 }}
              id="protocol-url"
              label="连接地址"
              placeholder="输入 Socket.IO URL"
              value={tab.def().url || ""}
              change={(v) => edit("url", v)}
              disabled={locked()}
            />
          </View>
          <Button
            style={{ height: 35, paddingHorizontal: 12 }}
            id="protocol-connect"
            label={
              online()
                ? "断开连接"
                : unrecorded()
                  ? "保存停止记录"
                  : s().uncertainStart
                    ? "核对连接"
                    : "连接"
            }
            primary
            disabled={
              online() || unrecorded()
                ? !canStop()
                : locked() || (s().uncertainStart && !s().creationIntent)
            }
            onPress={primary}
          />
        </View>
        <View style={{ minHeight: 182, gap: 15, paddingBottom: 8 }}>
          {tabs(sections, section, section.set)}
          <If when={section() === "发送消息"}>
            {() => (
              <SocketIOMessages
                tab={tab}
                w={w}
                locked={locked()}
                canSend={canSend()}
                send={send}
                edit={edit}
              />
            )}
          </If>
          <If when={section() === "事件"}>
            {() => (
              <SocketIOListeners
                rows={s().listenerRows}
                all={s().eventsText === "null"}
                live={
                  session()?.state === "open"
                    ? session()?.listeningEvents
                    : undefined
                }
                locked={locked()}
                change={changeListeners}
                apply={() => act(controller.applyListeners)}
              />
            )}
          </If>
          <If when={section() === "请求头" || section() === "请求参数"}>
            {() => {
              const k = () => (section() === "请求头" ? "headers" : "query");
              return (
                <View style={{ gap: 4 }}>
                  <Label>{section() + "（JSON 对象）"}</Label>
                  <Field
                    multiline
                    label={section() + "（JSON 对象）"}
                    value={s()[k()]}
                    disabled={locked()}
                    change={(v) => edit(k(), v)}
                    style={{ height: 140, ...mono }}
                  />
                </View>
              );
            }}
          </If>
          <If when={section() === "Cookie"}>
            {() => (
              <View style={{ gap: 4 }}>
                <Label>Cookie 请求头</Label>
                <Field
                  label="Cookie 请求头"
                  placeholder="name=value"
                  value={cookie()}
                  disabled={locked()}
                  change={setCookie}
                />
              </View>
            )}
          </If>
          <If when={section() === "设置"}>
            {() => (
              <View style={{ gap: 10 }}>
                <View style={toolbar}>
                  <View style={{ flex: 1, minWidth: 115, gap: 4 }}>
                    <Label>Engine.IO 路径</Label>
                    <Field
                      label="Engine.IO 路径"
                      value={tab.def().path || "/socket.io/"}
                      change={(v) => edit("path", v)}
                      disabled={locked()}
                    />
                  </View>
                  <View style={{ gap: 4 }}>
                    <Label>协议版本</Label>
                    <Choice
                      label="协议版本"
                      value={String(tab.def().version ?? 4)}
                      options={options(["4", "2"])}
                      change={(v) => edit("version", v)}
                      disabled={locked()}
                    />
                  </View>
                  <View style={{ gap: 4 }}>
                    <Label>传输</Label>
                    <Choice
                      label="传输"
                      value={tab.def().transport || "websocket"}
                      options={options(["websocket", "polling", "auto"])}
                      change={(v) => edit("transport", v)}
                      disabled={locked()}
                    />
                  </View>
                  <View style={{ gap: 4 }}>
                    <Label>Ack 超时（毫秒）</Label>
                    <Field
                      label="Ack 超时（毫秒）"
                      value={String(s().ackTimeoutMs)}
                      change={(v) => edit("ackTimeoutMs", v)}
                      disabled={locked()}
                      style={{ width: 94 }}
                    />
                  </View>
                </View>
                <Each of={Object.entries(credentials)}>
                  {(entry) => (
                    <View style={{ gap: 4 }}>
                      <Label>{entry()[1]}</Label>
                      <Field
                        label={entry()[1]}
                        value={s()[entry()[0]]}
                        change={(v) => edit(entry()[0], v)}
                        multiline
                        disabled={locked()}
                        secret={entry()[0] === "key"}
                        style={{ height: 58, ...mono }}
                      />
                    </View>
                  )}
                </Each>
              </View>
            )}
          </If>
        </View>
        <View
          style={{
            borderWidth: 1,
            borderColor: colors().line,
            backgroundColor: colors().surface,
            borderRadius: 10,
            marginTop: 2,
            overflow: "hidden",
          }}
        >
          {tabs(
            ["实时响应", "实际请求"],
            socket.response,
            socket.response.set,
            true,
          )}
          <If when={session() || s().notice || s().refreshError || error()}>
            {() => (
              <View
                style={{
                  ...toolbar,
                  paddingVertical: 8,
                  paddingHorizontal: 14,
                }}
              >
                <If when={session()?.state}>
                  {() => (
                    <Label
                      size={12}
                      color={online() ? colors().green : colors().muted}
                    >
                      {session()?.state}
                    </Label>
                  )}
                </If>
                <Label
                  wrap
                  style={{ flex: 1 }}
                  color={
                    error() || s().refreshError ? colors().red : colors().muted
                  }
                >
                  {error() || s().refreshError || s().notice}
                </Label>
              </View>
            )}
          </If>
          <If when={socket.response() === "实时响应" && events().length}>
            {() => (
              <Scroll style={{ maxHeight: 235 }}>
                <View>
                  <Each of={events()}>
                    {(entry) => (
                      <View
                        style={{
                          ...row,
                          alignItems: "flex-start",
                          gap: 8,
                          paddingHorizontal: 14,
                          paddingVertical: 6,
                          borderTopWidth: 1,
                          borderColor: colors().line,
                        }}
                      >
                        <Label size={12} color={colors().muted}>
                          {entry().event || entry().direction}
                        </Label>
                        <Label wrap style={{ ...mono, flex: 1 }}>
                          {JSON.stringify(entry().args ?? entry().data ?? "")}
                        </Label>
                        <Label size={12} color={colors().muted}>
                          {formatProtocolEventTime(entry().at)}
                        </Label>
                      </View>
                    )}
                  </Each>
                </View>
              </Scroll>
            )}
          </If>
          <If when={details()}>
            {() => (
              <Label
                wrap
                style={{
                  padding: 14,
                  ...mono,
                  backgroundColor: colors().subtle,
                }}
              >
                {JSON.stringify(details(), null, 2)}
              </Label>
            )}
          </If>
          <If
            when={
              !details() &&
              (socket.response() === "实际请求" || !events().length)
            }
          >
            {() => (
              <View
                style={{
                  height: 155,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Label color={colors().muted}>输入地址并连接后查看响应</Label>
              </View>
            )}
          </If>
        </View>
        <Button
          label="会话记录与入站确认"
          icon={recovery() ? "chevron-down" : "chevron-right"}
          style={{ alignSelf: "flex-start" }}
          onPress={() => recovery.set(!recovery())}
        />
        <If when={recovery()}>
          {() => (
            <View style={{ gap: 8 }}>
              <View style={toolbar}>
                <Button
                  label="列出已有会话"
                  outline
                  disabled={locked()}
                  onPress={() => act(controller.list)}
                />
                <Choice
                  label="会话"
                  value={session()?.id || ""}
                  options={[
                    { value: "", label: "请选择" },
                    ...s().sessions.map((v: RecordData) => ({
                      value: v.id,
                      label: v.definition.name + " · " + v.state,
                    })),
                  ]}
                  disabled={locked() || (online() && !s().uncertainStart)}
                  change={(v) => {
                    if (v) act(() => controller.chooseSession(v));
                  }}
                />
                <Button
                  id="socketio-refresh"
                  label="刷新会话"
                  outline
                  disabled={locked() || (!session() && !s().creationIntent)}
                  onPress={() => act(controller.poll)}
                />
              </View>
              <Label>收到的事件</Label>
              <Choice
                label="收到的事件"
                value={
                  incoming().some((e) => e.ackId === s().incomingAckId)
                    ? s().incomingAckId
                    : ""
                }
                options={[
                  { value: "", label: "请选择收到的事件" },
                  ...incoming().map((e) => ({
                    value: e.ackId,
                    label: e.event + " · " + e.ackId,
                  })),
                ]}
                disabled={locked() || !incoming().length}
                change={(v) => edit("incomingAckId", v)}
              />
              <Label>回应 JSON 参数数组</Label>
              <Field
                label="回应 JSON 参数数组"
                multiline
                disabled={locked()}
                value={s().incomingAckArgs}
                change={(v) => edit("incomingAckArgs", v)}
                style={{ height: 65, ...mono }}
              />
              <Button
                id="socketio-ack"
                label="回应入站确认"
                outline
                disabled={
                  locked() ||
                  !!blocked() ||
                  !s().saved ||
                  session()?.state !== "open" ||
                  !incoming().some((e) => e.ackId === s().incomingAckId)
                }
                onPress={() => act(controller.acknowledge)}
                style={{ alignSelf: "flex-start" }}
              />
              <If when={s().lateResult}>
                {() => (
                  <Label wrap style={mono}>
                    {JSON.stringify(s().lateResult, null, 2)}
                  </Label>
                )}
              </If>
            </View>
          )}
        </If>
      </View>
    </Scroll>
  );
}
