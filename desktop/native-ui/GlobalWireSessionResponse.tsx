import { View, computed, signal } from "nsh";
import { WirePanelTabs } from "./WirePanelTabs";
import { WireResponseCode } from "./WireResponseCode";
import { Label, caption, colors, row } from "./controls";
import type { RecordData } from "./workspace";

const panels: [string, string][] = [
  ["events", "会话消息"],
  ["headers", "响应头"],
  ["cookies", "Cookie"],
  ["console", "控制台"],
];

export function GlobalWireSessionResponse(p: { snapshot: RecordData }) {
  const panel = signal("events");
  const richer = () =>
    p.snapshot.type === "sse" || p.snapshot.type === "websocket";
  const selected = () => (richer() ? panel() : "events");
  const label = () => panels.find(([key]) => key === selected())![1];
  const headers = computed(
    () =>
      (p.snapshot.responseHeaders || []).filter(
        (entry: unknown) =>
          Array.isArray(entry) &&
          entry.length === 2 &&
          entry.every((text) => typeof text === "string"),
      ) as [string, string][],
  );
  const text = computed(() => {
    switch (selected()) {
      case "headers":
        return headers()
          .map(([name, value]) => `${name}: ${value}`)
          .join("\n");
      case "cookies":
        return headers()
          .filter(([name]) => name.toLowerCase() === "set-cookie")
          .map(([, value]) => value)
          .join("\n");
      case "console":
        return [p.snapshot.error, ...(p.snapshot.scriptLogs || [])]
          .filter(Boolean)
          .map((entry) =>
            typeof entry === "string" ? entry : JSON.stringify(entry),
          )
          .join("\n");
      default:
        return (p.snapshot.events || [])
          .map((event: RecordData) =>
            [
              event.at,
              caption(
                event.direction === "sent"
                  ? "发送"
                  : event.direction === "received"
                    ? "接收"
                    : event.direction,
              ),
              event.data,
            ].join("  "),
          )
          .join("\n");
    }
  });

  return (
    <View style={{ gap: 5, minWidth: 0 }}>
      <If when={richer()}>
        {() => (
          <View
            style={{
              ...row,
              minWidth: 0,
              borderBottomWidth: 1,
              borderColor: colors().line,
            }}
          >
            <WirePanelTabs
              id="global-wire-detail"
              label="会话响应"
              items={panels}
              active={selected()}
              choose={panel.set}
              style={{ flex: 1 }}
            />
            <If when={typeof p.snapshot.status === "number"}>
              {() => (
                <Label
                  size={12}
                  bold
                  color={
                    p.snapshot.status < 400 ? colors().green : colors().red
                  }
                  style={{ paddingHorizontal: 6 }}
                >
                  {p.snapshot.status}
                </Label>
              )}
            </If>
          </View>
        )}
      </If>
      <If
        when={text()}
        else={
          <Label color={colors().muted}>
            {caption(selected() === "events" ? "暂无会话消息" : "暂无数据")}
          </Label>
        }
      >
        {(content) => (
          <WireResponseCode
            id={"global-session-" + selected()}
            label={label()}
            text={content()}
            height={194}
          />
        )}
      </If>
    </View>
  );
}
