import { List, Scroll, View, windowSize } from "nsh";
import {
  formatProtocolEventTime,
  wireEventName,
} from "../../public/protocol-tab-model.js";
import {
  Button,
  Field,
  Glyph,
  Label,
  MenuChoice,
  caption,
  colors,
  options,
  row,
} from "./controls";
import { openSavedShare } from "./share-data";
import { WirePanelTabs } from "./WirePanelTabs";
import {
  websocketFormats,
  type WebSocketFields,
  type WebSocketMessage,
} from "./websocket-request";
import type { Wire } from "./Protocols";
import type { RecordData, Workspace } from "./workspace";

const requestPanels: [string, string][] = [
  ["message", "发送消息"],
  ["headers", "请求头"],
  ["query", "请求参数"],
  ["cookies", "Cookie"],
  ["settings", "设置"],
];
const responsePanels: [string, string][] = [
  ["result", "实时响应"],
  ["headers", "响应头"],
  ["cookies", "Cookie"],
  ["actual", "实际请求"],
];
const fieldLabels = {
  headers: ["请求头（每行名称: 值）", "Content-Type: application/json"],
  query: ["请求参数（每行名称=值）", "page=1"],
  cookies: ["Cookie（每行名称=值）", "name=value"],
  subprotocols: ["WebSocket 子协议（逗号分隔）", "chat, events"],
} as const;

export function WebSocketWorkspace(p: {
  w: Workspace;
  tab: Wire;
  current: () => boolean;
  connect: () => void;
  send: () => void;
  save: () => void;
}) {
  const { tab, w } = p;
  const state = tab.websocket!;
  const { fields, messages, activeMessage, panel, response } = state;
  const message = () => messages()[activeMessage()];
  const result = tab.output;
  const events = () => (result()?.events || []) as RecordData[];
  const connected = () =>
    !state.refreshError() && result()?.state === "open" && !!tab.session();
  const status = () => {
    if (state.operation())
      return state.operation() === "start" ? "正在连接" : "正在断开";
    if (state.refreshError()) return "待核对";
    if (result()?.error) return "请求失败";
    if (connected()) return "已连接";
    if (result()?.state === "closed") return "已结束";
    return tab.session() ? "正在连接" : "未连接";
  };
  const def = tab.def;
  const compact = () => windowSize().width <= 650;
  const stacked = () => windowSize().width <= 500;
  const fieldStyle = () => ({ height: 36, borderColor: colors().line });
  const saved = () =>
    w
      .project()
      ?.protocols?.some(
        (item: RecordData) =>
          item.type === "websocket" && item.id === tab.id && !item.deletedAt,
      );
  function edit(patch: RecordData) {
    if (tab.pending()) return;
    def.set({ ...def(), ...patch });
    tab.dirty.set(true);
  }
  function change(key: keyof WebSocketFields, value: string) {
    if (tab.pending() || fields()[key] === value) return;
    fields.set({ ...fields(), [key]: value });
    if (key === "query" || key === "subprotocols") tab.dirty.set(true);
  }
  function changeMessage(patch: Partial<WebSocketMessage>) {
    if (tab.pending()) return;
    messages.set(
      messages().map((entry, index) =>
        index === activeMessage() ? { ...entry, ...patch } : entry,
      ),
    );
    tab.dirty.set(true);
  }
  function addMessage() {
    if (tab.pending() || messages().length >= 100) return;
    const order = messages().length + 1;
    messages.set([
      ...messages(),
      { name: "消息 " + order, format: "Text", body: "" },
    ]);
    activeMessage.set(order - 1);
    tab.dirty.set(true);
  }
  function messagePanel() {
    return (
      <View
        style={{
          flexDirection: compact() ? "column" : "row",
          gap: 9,
          minWidth: 0,
        }}
      >
        <View style={{ width: compact() ? undefined : 152, gap: 3 }}>
          <Scroll style={{ maxHeight: compact() ? 105 : 164 }}>
            <Each
              of={messages().map((_, index) => index)}
              key={(index) => index}
            >
              {(index) => (
                <Button
                  id={"ws-message-" + index()}
                  label={messages()[index()].name}
                  pressed={index() === activeMessage()}
                  selected={index() === activeMessage()}
                  disabled={tab.pending()}
                  style={{ height: 29, justifyContent: "flex-start" }}
                  onPress={() => activeMessage.set(index())}
                />
              )}
            </Each>
          </Scroll>
          <Button
            id="ws-message-add"
            label={caption("＋ 新增")}
            disabled={tab.pending() || messages().length >= 100}
            onPress={addMessage}
            style={{ alignSelf: "flex-start" }}
          />
        </View>
        <View style={{ flex: compact() ? undefined : 1, minWidth: 0, gap: 7 }}>
          <Field
            id="ws-message-text"
            label={caption("消息")}
            value={message().body}
            change={(body) => changeMessage({ body })}
            multiline
            disabled={tab.pending()}
            style={{
              height: compact() ? 117 : 152,
              fontFamily: "monospace",
              borderColor: colors().line,
            }}
          />
          <View style={{ ...row, gap: 6, justifyContent: "space-between" }}>
            <MenuChoice
              id="ws-message-format"
              label={caption("消息格式")}
              value={message().format}
              options={options([...websocketFormats])}
              change={(format) => changeMessage({ format })}
              disabled={tab.pending()}
              style={{ ...fieldStyle(), width: 85 }}
            />
            <Button
              id="protocol-send"
              label={caption("发送")}
              outline
              onPress={p.send}
              disabled={!connected() || tab.pending()}
              style={{ height: 35 }}
            />
          </View>
        </View>
      </View>
    );
  }
  function requestPanel() {
    if (panel() === "message") return messagePanel();
    const key = (
      panel() === "settings" ? "subprotocols" : panel()
    ) as keyof WebSocketFields;
    const [label, placeholder] = fieldLabels[key];
    return (
      <Field
        id={"ws-" + key}
        label={caption(label)}
        placeholder={placeholder}
        value={fields()[key]}
        change={(value) => change(key, value)}
        multiline={key !== "subprotocols"}
        disabled={tab.pending()}
        style={{
          ...fieldStyle(),
          height: key === "subprotocols" ? 36 : 145,
          fontFamily: "monospace",
        }}
      />
    );
  }
  const empty = (message = "暂无数据") => (
    <View
      style={{
        minHeight: 135,
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        padding: 9,
      }}
    >
      <Glyph name="protocol-ws" size={22} color={colors().muted} />
      <Label wrap color={colors().muted}>
        {caption(message)}
      </Label>
    </View>
  );
  function responsePanel() {
    if (response() === "actual")
      return (
        <If when={state.actual()} else={empty()}>
          {(actual) => (
            <Scroll style={{ maxHeight: 290, padding: 9 }}>
              <Label
                id="ws-actual"
                wrap
                style={{ fontFamily: "monospace", userSelect: "text" }}
              >
                {JSON.stringify(actual(), null, 2)}
              </Label>
            </Scroll>
          )}
        </If>
      );
    if (response() === "headers" || response() === "cookies") {
      const entries = () =>
        ((result()?.responseHeaders || []) as [string, string][]).filter(
          ([key]) =>
            response() === "headers" || key.toLowerCase() === "set-cookie",
        );
      return (
        <If when={entries().length} else={empty()}>
          {() => (
            <Scroll style={{ maxHeight: 290 }}>
              <Each of={entries()}>
                {(entry) => (
                  <View
                    style={{
                      ...row,
                      gap: 8,
                      padding: 8,
                      borderBottomWidth: 1,
                      borderColor: colors().line,
                    }}
                  >
                    <Label color={colors().muted} wrap style={{ width: 94 }}>
                      {entry()[0]}
                    </Label>
                    <Label
                      wrap
                      style={{ flex: 1, minWidth: 0, userSelect: "text" }}
                    >
                      {entry()[1]}
                    </Label>
                  </View>
                )}
              </Each>
            </Scroll>
          )}
        </If>
      );
    }
    return (
      <If
        when={events().length}
        else={empty(
          result()?.error ||
            (connected() ? "等待服务端响应" : "输入地址并发送请求后查看响应"),
        )}
      >
        {() => (
          <List
            testID="websocket-events"
            each={events()}
            keyExtractor={(event) => event.id || event.direction + event.data}
            style={{ height: Math.min(events().length * 55, 290) }}
          >
            {(event) => (
              <View
                style={{
                  gap: 4,
                  padding: 7,
                  borderBottomWidth: 1,
                  borderColor: colors().line,
                  minHeight: 47,
                }}
              >
                <View style={{ ...row, gap: 8 }}>
                  <Label
                    bold
                    size={11}
                    color={
                      event().direction === "error"
                        ? colors().red
                        : colors().blue
                    }
                  >
                    {caption(wireEventName(event()))}
                  </Label>
                  <If when={event().encoding === "base64"}>
                    {() => (
                      <Label size={11} color={colors().muted}>
                        Base64
                      </Label>
                    )}
                  </If>
                  <Label color={colors().muted} size={11}>
                    {formatProtocolEventTime(event().at)}
                  </Label>
                </View>
                <Label
                  wrap
                  style={{ fontFamily: "monospace", userSelect: "text" }}
                >
                  {event().data}
                </Label>
              </View>
            )}
          </List>
        )}
      </If>
    );
  }
  return (
    <Scroll
      testID="websocket-workspace"
      style={{
        flex: 1,
        minHeight: 0,
        padding: 13,
        backgroundColor: colors().bg,
      }}
    >
      <View style={{ gap: 12, minWidth: 0 }}>
        <View
          style={{
            ...row,
            gap: 8,
            flexDirection: stacked() ? "column" : "row",
          }}
        >
          <View
            style={{
              ...row,
              minWidth: 0,
              gap: 5,
              alignSelf: "stretch",
              flexGrow: 1,
            }}
          >
            <Label>{caption("名称")}</Label>
            <Field
              id="ws-name"
              label={caption("名称")}
              value={def().name || ""}
              change={(name) => edit({ name })}
              disabled={tab.pending()}
              maxLength={200}
              style={{ ...fieldStyle(), flex: 1, maxWidth: 312 }}
            />
          </View>
          <View
            style={{
              ...row,
              gap: 8,
              alignSelf: stacked() ? "flex-end" : "auto",
            }}
          >
            <If when={saved()}>
              {() => (
                <Button
                  label={caption("分享")}
                  outline
                  disabled={tab.pending()}
                  onPress={() =>
                    w.act(() =>
                      openSavedShare(w, "websocket", tab.id, p.current),
                    )
                  }
                />
              )}
            </If>
            <Button
              id="ws-save"
              label={caption("保存")}
              primary
              gradient
              onPress={p.save}
              disabled={tab.pending()}
            />
          </View>
        </View>
        <View style={{ ...row, gap: 7 }}>
          <Field
            id="protocol-url"
            label="URL"
            value={def().url || ""}
            placeholder="ws:// 或 wss://"
            revealStart
            change={(url) => edit({ url })}
            disabled={tab.pending() || !!tab.session()}
            bind={(field) => {
              if (!field || !tab.focusURL) return;
              tab.focusURL = false;
              requestAnimationFrame(() => {
                if (p.current()) field.focus();
              });
            }}
            style={{ ...fieldStyle(), flex: 1 }}
          />
          <Button
            id="protocol-connect"
            label={caption(tab.session() ? "断开连接" : "连接")}
            primary
            gradient
            disabled={tab.pending()}
            onPress={p.connect}
            style={{ height: 36 }}
          />
        </View>
        <View style={{ gap: 9, minHeight: 200 }}>
          <WirePanelTabs
            id="ws-panel"
            label="请求参数"
            items={requestPanels}
            active={panel()}
            choose={panel.set}
            style={{ borderBottomWidth: 1, borderColor: colors().line }}
          />
          <Each of={[panel()]} key={(key) => key}>
            {() => requestPanel()}
          </Each>
        </View>
        <View
          style={{
            borderWidth: 1,
            borderRadius: 7,
            borderColor: colors().line,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              ...row,
              flexWrap: compact() ? "wrap" : "nowrap",
              borderBottomWidth: 1,
              borderColor: colors().line,
            }}
          >
            <WirePanelTabs
              id="ws-response"
              label="响应视图"
              items={responsePanels}
              active={response()}
              choose={response.set}
              inset={4}
              style={{
                flex: compact() ? undefined : 1,
                width: compact() ? "100%" : undefined,
              }}
            />
            <View
              accessibilityLiveRegion="polite"
              style={{ ...row, minHeight: 30, paddingHorizontal: 9 }}
            >
              <Label
                id="ws-state"
                color={
                  state.refreshError()
                    ? colors().amber
                    : connected()
                      ? colors().green
                      : colors().muted
                }
                size={12}
              >
                {caption(status())}
              </Label>
            </View>
          </View>
          <If when={state.refreshError()}>
            {(message) => (
              <View
                accessibilityLiveRegion="polite"
                style={{ paddingHorizontal: 9, paddingTop: 7 }}
              >
                <Label wrap color={colors().amber}>
                  {message()}
                </Label>
              </View>
            )}
          </If>
          <Each of={[response()]} key={(key) => key}>
            {() => responsePanel()}
          </Each>
        </View>
      </View>
    </Scroll>
  );
}
