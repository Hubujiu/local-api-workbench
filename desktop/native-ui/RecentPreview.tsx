import {
  Scroll,
  Text,
  View,
  colorScheme,
  computed,
  reduceMotion,
  signal,
  windowSize,
} from "nsh";
import { Dialog } from "nsh/base";
import { Button, Glyph, Label, caption, colors, row } from "./controls";
import { prettyResponseJSON } from "../../public/response-json.js";
import { jsonTokens } from "../../public/code-format.js";
import { httpResponseHeaderRows } from "../../public/http-response-headers.js";
import { mockURL } from "../../public/mock-target.js";
import type { RecordData, Workspace } from "./workspace";

export type Preview = {
  kind: "saved" | "sent" | "protocol";
  data?: RecordData;
  error?: string;
};
function text(value: unknown) {
  if (typeof value !== "string")
    return value == null ? "" : JSON.stringify(value, null, 2);
  return value;
}
function pairs(value: any): [string, any][] {
  if (Array.isArray(value))
    return value
      .filter((item) => item && item.enabled !== false && item.key)
      .map((item) => [item.key, item.value]);
  return Object.entries(value || {});
}
function Code(p: { value: unknown }) {
  const spans = computed(() => {
    const raw = text(p.value),
      formatted = prettyResponseJSON(raw);
    const plain = [
      { value: formatted ?? (raw || caption("暂无数据")), type: "" },
    ];
    if (formatted === null || formatted.length > 32000) return plain;
    const parts: { value: string; type: string }[] = [];
    let end = 0;
    for (const t of jsonTokens(formatted)) {
      if (parts.length > 2048) return plain;
      if (t.start > end)
        parts.push({ value: formatted.slice(end, t.start), type: "" });
      parts.push({ value: formatted.slice(t.start, t.end), type: t.type });
      end = t.end;
    }
    if (end < formatted.length)
      parts.push({ value: formatted.slice(end), type: "" });
    return parts;
  });
  const hues: Record<string, string[]> = {
    key: ["#9f2d52", "#f472b6"],
    string: ["#0f766e", "#6ee7b7"],
    number: ["#6d28d9", "#c4b5fd"],
    literal: ["#1d4ed8", "#7dd3fc"],
  };
  return (
    <Label
      wrap
      style={{
        fontFamily: "monospace",
        userSelect: "text",
        paddingVertical: 10,
        paddingHorizontal: 12,
        lineHeight: 19,
        backgroundColor: colors().panel,
      }}
    >
      <Each of={spans()}>
        {(part) => (
          <Text
            style={{
              color:
                hues[part().type]?.[colorScheme() === "dark" ? 1 : 0] ||
                colors().text,
            }}
          >
            {part().value}
          </Text>
        )}
      </Each>
    </Label>
  );
}
function SectionTitle(p: { icon: string; label: string }) {
  return (
    <View style={{ ...row, gap: 7 }}>
      <Glyph name={p.icon} color={colors().blue} size={17} />
      <Label bold>{caption(p.label)}</Label>
    </View>
  );
}
function PairTable(p: { items: [string, any][]; columns?: [string, string] }) {
  return (
    <View
      role="table"
      style={{
        borderWidth: p.items.length ? 1 : 0,
        borderColor: colors().line,
        borderRadius: 5,
        overflow: "hidden",
      }}
    >
      <If when={p.columns}>
        {() => (
          <View
            role="row"
            style={{
              ...row,
              backgroundColor: colors().panel,
              borderBottomWidth: 1,
              borderColor: colors().line,
            }}
          >
            <Each of={p.columns!}>
              {(v) => <Label style={{ flex: 1, padding: 9 }}>{v()}</Label>}
            </Each>
          </View>
        )}
      </If>
      <If when={!p.items.length}>
        {() => <Label color={colors().muted}>{caption("暂无数据")}</Label>}
      </If>
      <Each of={p.items}>
        {(entry) => (
          <View
            style={{
              ...row,
              alignItems: "stretch",
              borderBottomWidth: 1,
              borderColor: colors().line,
              gap: 0,
            }}
          >
            <Label
              wrap
              style={{
                ...(p.columns ? { width: 120 } : { width: "48%" }),
                padding: 9,
                backgroundColor: colors().panel,
                userSelect: "text",
              }}
            >
              {entry()[0]}
            </Label>
            <Label
              wrap
              style={{ flex: 1, padding: 9, minWidth: 0, userSelect: "text" }}
            >
              {Array.isArray(entry()[1])
                ? entry()[1].join("\n")
                : typeof entry()[1] === "string"
                  ? entry()[1]
                  : text(entry()[1])}
            </Label>
          </View>
        )}
      </Each>
    </View>
  );
}
function PreviewTabs(p: {
  label: string;
  labels: string[];
  index: number;
  choose: (index: number) => void;
}) {
  const refs: any[] = [];
  return (
    <Scroll
      horizontal
      scrollbar={false}
      style={{
        flexShrink: 0,
        minHeight: 35,
        borderBottomWidth: 1,
        borderColor: colors().line,
      }}
    >
      <View
        role="tablist"
        accessibilityLabel={caption(p.label)}
        style={{ ...row, gap: 7 }}
        onKeyDown={(e) => {
          const n = p.labels.length;
          const next =
            e.key === "ArrowLeft"
              ? (p.index + n - 1) % n
              : e.key === "ArrowRight"
                ? (p.index + 1) % n
                : e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? n - 1
                    : undefined;
          if (next !== undefined && n) {
            p.choose(next);
            refs[next]?.focus();
          }
        }}
      >
        <Each of={p.labels}>
          {(k, i) => (
            <Button
              label={k()}
              role="tab"
              selected={p.index === i()}
              color={p.index === i() ? colors().blue : colors().muted}
              bind={(v) => {
                refs[i()] = v;
              }}
              style={{
                height: 34,
                borderRadius: 0,
                borderBottomWidth: 2,
                borderColor: p.index === i() ? colors().blue : "transparent",
                backgroundColor: "transparent",
              }}
              onPress={() => p.choose(i())}
            />
          )}
        </Each>
      </View>
    </Scroll>
  );
}
function Payload(p: { request: RecordData }) {
  return (
    <If
      when={["urlencoded", "form-data"].includes(p.request.bodyType)}
      else={<Code value={p.request.body} />}
    >
      {() => <PairTable items={pairs(p.request.form)} />}
    </If>
  );
}
function timestamp(value: string) {
  const date = new Date(value);
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()].join(
    "/",
  );
  const time = [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  return day + " " + time;
}
function Saved(p: { w: Workspace; version: RecordData }) {
  const d = () => p.version.definition;
  const example = signal(0);
  const currentExample = () => d().examples?.[example()];
  const status = () =>
    p.w
      .project()
      ?.settings?.statuses?.find((s: RecordData) => s.id === d().statusId)
      ?.name;
  return (
    <View style={{ gap: 12 }}>
      <Label wrap size={24} bold>
        {d().name}
      </Label>
      <View style={{ ...row, gap: 8 }}>
        <Label
          bold
          size={10}
          color={d().method === "POST" ? colors().amber : colors().green}
          style={{ minWidth: 35 }}
        >
          {d().method}
        </Label>
        <Label wrap style={{ userSelect: "text", flex: 1 }}>
          {d().url}
        </Label>
      </View>
      <Label wrap size={12} color={colors().muted}>
        {[status(), caption("更新时间") + "　" + timestamp(p.version.createdAt)]
          .filter(Boolean)
          .join(" · ")}
      </Label>
      <If when={d().description}>
        {() => <Label wrap>{d().description}</Label>}
      </If>
      <SectionTitle icon="env-settings" label="请求参数" />
      <View
        style={{
          ...row,
          gap: 7,
          borderLeftWidth: 3,
          borderColor: colors().blue,
          paddingLeft: 9,
          marginVertical: 6,
        }}
      >
        <Label>{caption("认证方式")}</Label>
        <Label
          color={colors().secondary}
          style={{
            backgroundColor: colors().panel,
            borderRadius: 4,
            paddingHorizontal: 7,
            paddingVertical: 2,
          }}
        >
          {d().auth?.type && d().auth.type !== "none"
            ? d().auth.type
            : d().inheritAuth
              ? caption("继承上级配置")
              : caption("无需认证")}
        </Label>
      </View>
      <Each
        of={[
          ["Header", "headers"],
          ["Query", "query"],
          ["Path", "path"],
          ["Cookies", "cookies"],
        ]}
      >
        {(item) => (
          <If when={pairs(d()[item()[1]]).length}>
            {() => (
              <View style={{ gap: 4 }}>
                <Label bold>{item()[0]}</Label>
                <PairTable items={pairs(d()[item()[1]])} />
              </View>
            )}
          </If>
        )}
      </Each>
      <If when={d().bodyType && d().bodyType !== "none"}>
        {() => (
          <View style={{ gap: 4 }}>
            <Label bold>Body</Label>
            <Payload request={d()} />
          </View>
        )}
      </If>
      <SectionTitle icon="curl-code" label="响应示例" />
      <If
        when={currentExample()}
        else={<Label color={colors().muted}>{caption("暂无数据")}</Label>}
      >
        {() => (
          <View style={{ gap: 4 }}>
            <PreviewTabs
              label="响应示例"
              labels={(d().examples as RecordData[]).map(
                (e) =>
                  (e.name || "响应示例") +
                  (e.status == null ? "" : "(" + e.status + ")"),
              )}
              index={example()}
              choose={example.set}
            />
            <If when={pairs(currentExample().headers).length}>
              {() => <PairTable items={pairs(currentExample().headers)} />}
            </If>
            <Code value={currentExample().body} />
          </View>
        )}
      </If>
      <SectionTitle icon="helper-mock" label="Mock 地址" />
      <PairTable
        columns={[caption("Mock 类型"), caption("Mock 地址")]}
        items={[
          [
            caption("本地 Mock"),
            mockURL(p.w.localOrigin(), p.w.project()!.id, d().id),
          ],
        ]}
      />
    </View>
  );
}
function Sent(p: { record: RecordData }) {
  const request = () => p.record.response?.request || p.record.request || {};
  const response = () => p.record.response || {};
  const headers = () =>
    (httpResponseHeaderRows(response()) as [string, string][] | null) ??
    pairs(response().headers);
  const requestTab = signal("Header"),
    responseTab = signal("Body");
  const section = (
    label: string,
    labels: string[],
    selected: typeof responseTab,
  ) => (
    <PreviewTabs
      label={label}
      labels={labels}
      index={labels.indexOf(selected())}
      choose={(i) => selected.set(labels[i])}
    />
  );
  return (
    <View style={{ gap: 9 }}>
      <Label bold wrap size={16} style={{ userSelect: "text" }}>
        {request().method}　{request().url || p.record.name}
      </Label>
      <Label wrap color={colors().secondary}>
        {[
          response().status,
          Number.isFinite(response().duration ?? p.record.durationMs)
            ? (response().duration ?? p.record.durationMs) + " ms"
            : "",
          Number.isFinite(response().size) ? response().size + " B" : "",
          response().protocol ? "HTTP/" + response().protocol : "",
        ]
          .filter(Boolean)
          .join(" · ")}
      </Label>
      <If when={response().error || p.record.failure}>
        {() => (
          <Label wrap color={colors().red}>
            {text(response().error || p.record.failure)}
          </Label>
        )}
      </If>
      <Label bold>{caption("请求详情")}</Label>
      {section("请求详情", ["Header", "Body"], requestTab)}
      <If
        when={requestTab() === "Header"}
        else={<Payload request={request()} />}
      >
        {() => <PairTable items={pairs(request().headers)} />}
      </If>
      <Label bold>{caption("响应详情")}</Label>
      {section(
        "响应详情",
        ["Body", "Header", "Cookies", "控制台"],
        responseTab,
      )}
      <If
        when={responseTab() === "Header" || responseTab() === "Cookies"}
        else={
          <Code
            value={
              responseTab() === "Body"
                ? (response().body ?? response().rawBodyBase64)
                : p.record.logs
            }
          />
        }
      >
        {() => (
          <PairTable
            items={
              responseTab() === "Header"
                ? headers()
                : headers().filter(([k]) => k.toLowerCase() === "set-cookie")
            }
          />
        )}
      </If>
    </View>
  );
}
export function RecentPreview(p: {
  w: Workspace;
  preview: Preview;
  close: () => void;
  exportRecord: () => void;
}) {
  let closeButton: any;
  const width = () =>
    Math.min(windowSize().width, p.preview.kind === "saved" ? 800 : 600);
  const title = () =>
    ({ saved: "已保存接口", sent: "发送记录", protocol: "完整协议记录" })[
      p.preview.kind
    ];
  return (
    <Dialog
      testID="recent-preview"
      accessibilityLabel={caption(title())}
      closeOnBackdropPress
      closeOnEscape
      animation={reduceMotion() ? "none" : "fade"}
      onOpen={() => closeButton?.focus()}
      onOpenChange={(e) => {
        if (!e.open) p.close();
      }}
      backdropStyle={{ backgroundColor: "rgba(0,0,0,0.34)" }}
      style={{
        position: "absolute",
        left: windowSize().width - width(),
        top: 0,
        width: width(),
        height: windowSize().height,
        backgroundColor: colors().bg,
        borderTopLeftRadius: 10,
        borderBottomLeftRadius: 10,
        overflow: "hidden",
        borderLeftWidth: 1,
        borderColor: colors().line,
        boxShadow: colors().shadow,
      }}
    >
      <View testID="recent-preview-frame" style={{ flex: 1, minHeight: 0 }}>
        <View
          style={{
            ...row,
            paddingHorizontal: 24,
            height: 54,
            borderBottomWidth: 1,
            borderColor: colors().line,
            gap: 7,
          }}
        >
          <Button
            id="recent-preview-close"
            icon="close"
            title={caption("关闭预览")}
            style={{ width: 24, height: 26, paddingHorizontal: 0 }}
            bind={(v) => {
              closeButton = v;
            }}
            onPress={p.close}
          />
          <Label bold size={14} style={{ flex: 1 }}>
            {caption("预览")}
          </Label>
          <If when={p.preview.kind !== "saved" && p.preview.data}>
            {() => (
              <Button label={caption("导出记录")} onPress={p.exportRecord} />
            )}
          </If>
        </View>
        <Scroll
          style={{ flex: 1, padding: windowSize().width <= 600 ? 16 : 24 }}
        >
          <If
            when={p.preview.data}
            else={
              <Label
                wrap
                color={p.preview.error ? colors().red : colors().muted}
              >
                {p.preview.error || caption("正在读取预览…")}
              </Label>
            }
          >
            {() => (
              <If
                when={p.preview.kind === "saved"}
                else={
                  <If
                    when={p.preview.kind === "sent"}
                    else={<Code value={p.preview.data} />}
                  >
                    {() => <Sent record={p.preview.data!} />}
                  </If>
                }
              >
                {() => <Saved w={p.w} version={p.preview.data!} />}
              </If>
            )}
          </If>
        </Scroll>
      </View>
    </Dialog>
  );
}
