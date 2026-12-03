import {
  List,
  Scroll,
  View,
  computed,
  effect,
  signal,
  type ListRef,
} from "nsh";
import { Editor } from "nsh/base";
import {
  formatProtocolEventTime,
  wireEventData,
  wireEventName,
} from "../../public/protocol-tab-model.js";
import { prettyResponseJSON } from "../../public/response-json.js";
import { codeMarks } from "./code-colors";
import { WirePanelTabs } from "./WirePanelTabs";
import { Button, Glyph, Label, caption, colors, points, row } from "./controls";
import type { Wire } from "./Protocols";
import type { RecordData, Workspace } from "./workspace";

const responsePanels: [string, string][] = [
  ["result", "实时响应"],
  ["headers", "响应头"],
  ["cookies", "Cookie"],
  ["examples", "响应示例"],
  ["actual", "实际请求"],
  ["console", "控制台"],
];
const bar = { ...row, gap: 7, minHeight: 36, paddingHorizontal: 8 };
const encoder = new TextEncoder();

function ResponseCode(p: {
  id: string;
  label: string;
  text: string;
  json?: boolean;
  height?: number;
}) {
  const marks = computed(() => (p.json ? codeMarks(p.text, "response") : []));
  return (
    <Editor
      testID={p.id}
      accessibilityLabel={caption(p.label)}
      readOnly
      value={p.text}
      language={p.json ? "json" : "text"}
      decorations={marks()}
      highlighting={false}
      softWrap
      lineNumbers={false}
      folding={false}
      activeLine={false}
      indentGuides={false}
      scrollBeyondLastLine={false}
      fontFamily="monospace"
      fontSize={points(12)}
      lineHeight={points(17)}
      style={{ height: p.height ?? 235, backgroundColor: colors().bg }}
      styles={{
        line: { color: colors().text },
        content: { padding: 9 },
      }}
    />
  );
}

export function SSEResponse(p: { w: Workspace; tab: Wire }) {
  const { w, tab } = p;
  const state = tab.sse!;
  const panel = state.response;
  const result = tab.output;
  const eventId = state.selectedEvent;
  const aggregate = state.aggregate;
  const examples = state.examples;
  let eventList: ListRef | undefined;
  let atEnd = true;
  const width = signal(0);
  const stacked = () => width() > 0 && width() < 515;
  const openExample = signal(-1);
  const events = () => (result()?.events || []) as RecordData[];
  const latestId = computed(() => events().at(-1)?.id);
  effect(() => {
    const id = latestId();
    if (!id || panel() !== "result" || eventId() || aggregate() || !atEnd)
      return;
    requestAnimationFrame(() => {
      if (latestId() === id && atEnd && !eventId() && !aggregate())
        eventList?.scrollToEnd({ animated: false });
    });
  });
  const successful = () =>
    events().filter((entry) => entry.direction === "received");
  const chosen = () =>
    events().find((entry) => entry.id === eventId()) || events().at(-1);
  const source = computed(() =>
    aggregate()
      ? successful().map(wireEventData).join("")
      : chosen()
        ? wireEventData(chosen())
        : "",
  );
  const pretty = computed(() => prettyResponseJSON(source()));
  const responseHeaders = () =>
    (result()?.responseHeaders || []) as [string, string][];
  const status = () => {
    if (state.operation())
      return state.operation() === "stop" ? "正在断开" : "等待响应";
    if (state.refreshError()) return "待核对";
    if (result()?.error || result()?.state === "error") return "请求失败";
    switch (result()?.state) {
      case "connecting":
        return "正在连接";
      case "open":
        return "接收中";
      case "closed":
        return "已结束";
      default:
        return "未连接";
    }
  };
  const time = () => {
    const ms =
      Date.parse(result()?.finishedAt) - Date.parse(result()?.createdAt);
    return Number.isFinite(ms) && ms >= 0
      ? ms < 1000
        ? ms + " ms"
        : (ms / 1000).toFixed(2) + " s"
      : "";
  };
  function capture() {
    if (tab.pending()) return;
    const text =
      result()?.body ??
      successful()
        .map((event) => event.data)
        .join("\n\n");
    if (!text) return;
    if (examples().length >= 10 || encoder.encode(text).length > 65536)
      throw Error("最多保存 10 个、每个不超过 64 KiB 的响应示例");
    examples.set([...examples(), text]);
    openExample.set(examples().length - 1);
    tab.dirty.set(true);
  }
  function remove(index: number) {
    if (tab.pending()) return;
    examples.set(examples().filter((_, at) => at !== index));
    openExample.set(-1);
    tab.dirty.set(true);
  }
  const empty = (message: string) => (
    <View
      style={{
        minHeight: 194,
        justifyContent: "center",
        alignItems: "center",
        padding: 10,
        gap: 9,
      }}
    >
      <Glyph name="protocol-sse" size={23} color={colors().muted} />
      <Label color={colors().muted} wrap>
        {caption(message)}
      </Label>
    </View>
  );
  const badge = (event: RecordData) => (
    <Label
      size={11}
      bold
      color={event.direction === "error" ? colors().red : colors().blue}
      style={{
        minWidth: 0,
        flexShrink: 1,
        paddingHorizontal: 5,
        paddingVertical: 2,
        borderRadius: 4,
        backgroundColor: colors().subtle,
      }}
    >
      {caption(wireEventName(event))}
    </Label>
  );
  const feed = () => (
    <View style={{ flexDirection: stacked() ? "column" : "row", minWidth: 0 }}>
      <View
        style={{
          flex: stacked() ? undefined : 0.9,
          minWidth: 0,
          borderRightWidth: stacked() ? 0 : 1,
          borderBottomWidth: stacked() ? 1 : 0,
          borderColor: colors().line,
        }}
      >
        <View
          style={{
            ...bar,
            justifyContent: "space-between",
            borderBottomWidth: 1,
            borderColor: colors().line,
          }}
        >
          <Label bold>{caption("事件列表")}</Label>
          <Label size={11} color={colors().muted}>
            {events().length} {caption("条")}
          </Label>
        </View>
        <List
          testID="sse-event-list"
          ref={(view) => (eventList = view)}
          each={events()}
          keyExtractor={(event) => event.id}
          onScroll={(event) => {
            atEnd =
              event.contentSize.height - event.size.height - event.offset.y <=
              4;
          }}
          style={{
            height: Math.min(events().length * 51, stacked() ? 154 : 315),
          }}
        >
          {(event) => (
            <Button
              id={"sse-event-" + event().id}
              title={
                wireEventName(event()) +
                (event().sse?.id ? " #" + event().sse.id : "")
              }
              pressed={!aggregate() && chosen()?.id === event().id}
              onPress={() => {
                eventId.set(event().id);
                aggregate.set(false);
              }}
              style={{
                marginHorizontal: 7,
                height: 48,
                alignItems: "stretch",
                flexDirection: "column",
                borderWidth: 1,
                borderColor:
                  !aggregate() && chosen()?.id === event().id
                    ? colors().blue + "45"
                    : "transparent",
                backgroundColor:
                  !aggregate() && chosen()?.id === event().id
                    ? colors().subtle
                    : "transparent",
                gap: 3,
              }}
            >
              <View style={{ ...row, gap: 6, minWidth: 0 }}>
                {badge(event())}
                <Label
                  size={11}
                  color={colors().muted}
                  style={{ minWidth: 0, flex: 1 }}
                >
                  {event().sse?.id ? "#" + event().sse.id : ""}
                </Label>
                <Label size={10} color={colors().muted}>
                  {formatProtocolEventTime(event().at)}
                </Label>
              </View>
              <Label
                size={11}
                color={colors().secondary}
                style={{ fontFamily: "monospace", minWidth: 0 }}
              >
                {wireEventData(event()).split("\n", 1)[0] || caption("空事件")}
              </Label>
            </Button>
          )}
        </List>
      </View>
      <View style={{ flex: stacked() ? undefined : 1.1, minWidth: 0 }}>
        <View
          style={{
            ...bar,
            flexWrap: "wrap",
            justifyContent: "space-between",
            borderBottomWidth: 1,
            borderColor: colors().line,
          }}
        >
          <View
            role="group"
            accessibilityLabel={caption("正文视图")}
            style={row}
          >
            <Button
              id="sse-event-view"
              label={caption("事件详情")}
              pressed={!aggregate()}
              selected={!aggregate()}
              style={{ height: 26, paddingHorizontal: 6 }}
              onPress={() => aggregate.set(false)}
            />
            <Button
              id="sse-aggregate-view"
              label={caption("消息聚合")}
              pressed={aggregate()}
              selected={aggregate()}
              style={{ height: 26, paddingHorizontal: 6 }}
              onPress={() => aggregate.set(true)}
            />
          </View>
          <Label size={11} color={colors().muted}>
            {pretty() === null ? caption("文本") : "JSON"}
          </Label>
        </View>
        <If when={aggregate() ? undefined : chosen()}>
          {(event) => (
            <View
              style={{
                ...bar,
                minHeight: 29,
                borderBottomWidth: 1,
                borderColor: colors().line,
              }}
            >
              {badge(event())}
              <Label
                size={11}
                color={colors().muted}
                style={{ minWidth: 0, flexShrink: 1 }}
              >
                {event().sse?.id ? "ID " + event().sse.id : ""}
              </Label>
              <Label size={11} color={colors().muted}>
                {formatProtocolEventTime(event().at)}
              </Label>
              <If when={event().truncated}>
                {() => (
                  <Label size={11} color={colors().amber}>
                    {caption("内容已截断")}
                  </Label>
                )}
              </If>
            </View>
          )}
        </If>
        <Each
          of={[aggregate() ? "aggregate" : chosen()?.id]}
          key={(key) => key}
        >
          {() => (
            <ResponseCode
              id="sse-event-code"
              label={aggregate() ? "聚合正文" : "事件正文"}
              text={pretty() ?? source()}
              json={pretty() !== null}
              height={stacked() ? 150 : 237}
            />
          )}
        </Each>
      </View>
    </View>
  );
  function renderPanel() {
    switch (panel()) {
      case "headers":
      case "cookies": {
        const headers = () =>
          panel() === "cookies"
            ? responseHeaders().filter(
                ([key]) => key.toLowerCase() === "set-cookie",
              )
            : responseHeaders();
        return (
          <If when={headers().length} else={empty("暂无数据")}>
            {() => (
              <Scroll style={{ maxHeight: 300, paddingHorizontal: 9 }}>
                <Each of={headers()}>
                  {(entry) => (
                    <View
                      style={{
                        ...bar,
                        gap: 10,
                        alignItems: "flex-start",
                        paddingVertical: 7,
                        borderBottomWidth: 1,
                        borderColor: colors().line,
                      }}
                    >
                      <Label color={colors().muted} wrap style={{ width: 97 }}>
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
      case "examples":
        return (
          <View style={{ gap: 6, padding: 9 }}>
            <Button
              id="sse-example-capture"
              label={caption("保存当前响应为示例")}
              outline
              disabled={
                tab.pending() || (!result()?.body && !successful().length)
              }
              onPress={() => w.act(capture)}
              style={{ alignSelf: "flex-start" }}
            />
            <Each
              of={examples().map((_, index) => index)}
              key={(index) => index}
            >
              {(index) => (
                <View style={{ gap: 5 }}>
                  <View style={{ ...row, gap: 6 }}>
                    <Button
                      id={"sse-example-" + index()}
                      label={caption("示例") + " " + (index() + 1)}
                      expanded={openExample() === index()}
                      onPress={() =>
                        openExample.set(
                          openExample() === index() ? -1 : index(),
                        )
                      }
                    />
                    <Button
                      title={caption("移除此示例")}
                      icon="close"
                      disabled={tab.pending()}
                      onPress={() => remove(index())}
                    />
                  </View>
                  <If when={openExample() === index()}>
                    {() => (
                      <ResponseCode
                        id={"sse-example-content-" + index()}
                        label="响应示例"
                        text={examples()[index()] || ""}
                        height={125}
                      />
                    )}
                  </If>
                </View>
              )}
            </Each>
          </View>
        );
      case "actual":
        return (
          <If when={state.actual()} else={empty("暂无数据")}>
            {(actual) => (
              <ResponseCode
                id="sse-actual"
                label="实际请求"
                text={JSON.stringify(actual(), null, 2)}
                json
              />
            )}
          </If>
        );
      case "console": {
        const lines = () =>
          [
            result()?.error,
            result()?.closeReason,
            ...(result()?.scriptLogs || []).map((entry: unknown) =>
              typeof entry === "string" ? entry : JSON.stringify(entry),
            ),
          ]
            .filter(Boolean)
            .join("\n");
        return (
          <If when={lines()} else={empty("暂无数据")}>
            {(content) => (
              <ResponseCode id="sse-console" label="控制台" text={content()} />
            )}
          </If>
        );
      }
      default:
        return (
          <If
            when={events().length}
            else={
              result()?.error
                ? empty(result()!.error)
                : empty(
                    tab.session() || tab.pending()
                      ? "等待服务端响应"
                      : result()?.state === "closed"
                        ? "连接已结束，未收到消息"
                        : "输入地址并发送请求后查看响应",
                  )
            }
          >
            {feed}
          </If>
        );
    }
  }
  return (
    <View
      testID="sse-response"
      onLayout={(event) => width.set(event.bounds.size.width)}
      style={{
        borderWidth: 1,
        borderRadius: 7,
        borderColor: colors().line,
        backgroundColor: colors().surface,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          ...row,
          flexWrap: stacked() ? "wrap" : "nowrap",
          minWidth: 0,
          borderBottomWidth: 1,
          borderColor: colors().line,
        }}
      >
        <WirePanelTabs
          id="sse-response"
          label="响应视图"
          items={responsePanels}
          active={panel()}
          choose={panel.set}
          inset={4}
          style={{
            flex: stacked() ? undefined : 1,
            width: stacked() ? "100%" : undefined,
          }}
        />
        <View
          accessibilityLiveRegion="polite"
          style={{ ...bar, minHeight: stacked() ? 29 : 36 }}
        >
          <Label
            id="sse-response-state"
            size={12}
            bold
            color={
              state.refreshError()
                ? colors().amber
                : result()?.error
                  ? colors().red
                  : result()?.state === "open"
                    ? colors().green
                    : colors().muted
            }
          >
            {caption(status())}
          </Label>
          <If when={result()?.status}>
            {() => (
              <Label
                size={11}
                color={result()!.status < 400 ? colors().green : colors().red}
              >
                {result()!.status}
              </Label>
            )}
          </If>
          <Label size={11} color={colors().muted}>
            {time()}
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
      <Each of={[panel()]} key={(key) => key}>
        {() => renderPanel()}
      </Each>
    </View>
  );
}
