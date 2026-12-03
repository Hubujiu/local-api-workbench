import {
  Clipboard,
  Scroll,
  View,
  cleanup,
  computed,
  signal,
  windowSize,
} from "nsh";
import { Editor, Menu, MenuItem } from "nsh/base";
import {
  assertionCounts,
  assertionState,
} from "../../public/assertion-state.js";
import { debugExampleChoices } from "../../public/http-debug-example-model.js";
import { readGraphQLNamedQueries } from "../../public/graphql-named-queries.js";
import {
  detectedFormat,
  formats,
  lineNumbers,
} from "../../public/http-response-presentation.js";
import {
  responseEncodings,
  textPreviewBase64,
} from "../../public/http-response-encodings.js";
import { prettyResponseJSON, parseLimit } from "../../public/response-json.js";
import {
  Button,
  Choice,
  Glyph,
  Label,
  caption,
  colors,
  options,
  points,
  row,
} from "./controls";
import { ResponseCapture } from "./ResponseCapture";
import { codeMarks } from "./code-colors";
import { StaticResponse } from "./StaticResponse";
import type { RecordData, Workspace } from "./workspace";

const modes = [
  ["pretty", "美化"],
  ["raw", "原生"],
  ["preview", "预览"],
  ["visualize", "可视化"],
];
const viewMemory = new WeakMap<
  RecordData,
  {
    format: string;
    wrap: boolean;
    inspection: boolean;
    text: string;
    encoding: string;
  }
>();
export function ResponseBody(p: { w: Workspace; result: RecordData }) {
  const w = p.w,
    r = p.result,
    owner = w.project()!.id,
    id = w.selected(),
    initial = prettyResponseJSON(r.body);
  const saved = viewMemory.get(r) || {
    format: detectedFormat(r, initial),
    wrap: false,
    inspection: w.preferences()["after-send-show-assertions"] === "on",
    text: r.body,
    encoding: "UTF-8",
  };
  viewMemory.set(r, saved);
  const raw = signal<string>(saved.text),
    pretty = computed(() =>
      raw() === r.body ? initial : prettyResponseJSON(raw()),
    );
  const format = signal(saved.format),
    encoding = signal(saved.encoding),
    requested = signal(saved.encoding),
    wrap = signal(saved.wrap),
    inspected = signal(saved.inspection);
  const mode = () =>
      w.responseFormats()[id] || (initial === null ? "raw" : "pretty"),
    graphical = () => ["preview", "visualize"].includes(mode());
  const language = () =>
    format() === "auto" ? detectedFormat(r, pretty()) : format();
  const content = () =>
    mode() === "raw" || !["json", "auto"].includes(format())
      ? raw()
      : (pretty() ?? raw());
  const marks = computed(() =>
    mode() === "raw" || content().length > parseLimit
      ? []
      : language() === "json" && pretty() !== null
        ? codeMarks(content(), "response")
        : ["html", "xml"].includes(language())
          ? codeMarks(content(), "response", true)
          : [],
  );
  const width = signal(850),
    height = signal(253),
    compact = () => windowSize().width <= 650 || width() < 470;
  const target = signal<{
    key: string;
    name: string;
    row?: RecordData;
    status?: number;
    named?: boolean;
  } | null>(null);
  const canDecode = () => r.textPreviewBytes !== undefined,
    counts = () => assertionCounts(r.assertions);
  let live = true,
    ticket = 0;
  cleanup(() => {
    live = false;
    ticket++;
  });
  const owns = () =>
    live &&
    w.project()?.id === owner &&
    w.selected() === id &&
    w.activeResult() === r &&
    w.pane() === "apis" &&
    w.mode() === "调试" &&
    w.responseTab() === "实时响应";
  async function decode(next: string) {
    if (!canDecode() || !owns()) return;
    const version = ++ticket;
    requested.set(next);
    try {
      let value = r.body;
      if (next !== "UTF-8") {
        const base64 = textPreviewBase64(r);
        if (base64 === null) throw Error("响应的原始字节不完整");
        const decoded = await w.api("/http-response/decode", "POST", {
          encoding: next,
          base64,
        });
        if (typeof decoded?.text !== "string") throw Error("响应解码结果无效");
        value = decoded.text;
      }
      if (version !== ticket || !owns()) return;
      saved.text = value;
      saved.encoding = next;
      encoding.set(next);
      raw.set(value);
      w.responseEncodings.set(id, next);
    } catch (e) {
      if (version === ticket && owns()) {
        requested.set(encoding());
        w.say((e as Error).message);
      }
    }
  }
  const preferred = w.responseEncodings.get(id);
  if (preferred && preferred !== saved.encoding) void decode(preferred);
  const choices = () => {
    const request = w.current()!,
      named =
        request.graphqlEditorVersion === 1
          ? readGraphQLNamedQueries(request)
          : null;
    if (named)
      return named.items.map((i) => ({ key: i.id, name: i.name, named: true }));
    return [
      ...debugExampleChoices(request).choices.map((i) => ({
        ...i,
        status: i.row?.status ?? i.status,
      })),
      { key: "new", name: caption("新增响应示例") },
    ];
  };
  function capture(key: string) {
    if (!owns()) return;
    const item = choices().find((v) => v.key === key);
    if (!item) throw Error("响应示例已变化");
    if (item.row) w.exampleDrafts.assertReplaceable(item.row);
    target.set(
      key === "new"
        ? { key, name: r.status < 400 ? "成功" : "失败", status: r.status }
        : item,
    );
  }
  function toolbar() {
    return (
      <View
        role="toolbar"
        accessibilityLabel="响应显示格式"
        style={{
          ...row,
          minHeight: 56,
          paddingVertical: 5,
          gap: 8,
          rowGap: 4,
          flexWrap: "wrap",
          alignContent: "center",
        }}
      >
        <View
          style={{
            ...row,
            padding: 2,
            borderRadius: 6,
            backgroundColor: colors().subtle,
          }}
        >
          <Each of={modes}>
            {(m) => (
              <Button
                id={"response-view-" + m()[0]}
                label={caption(m()[1])}
                selected={mode() === m()[0]}
                style={{
                  height: 28,
                  paddingHorizontal: 9,
                  backgroundColor:
                    mode() === m()[0] ? colors().hover : "transparent",
                }}
                color={mode() === m()[0] ? colors().text : colors().muted}
                onPress={() =>
                  w.responseFormats.set({
                    ...w.responseFormats(),
                    [id]: m()[0],
                  })
                }
              />
            )}
          </Each>
        </View>
        <Choice
          label={caption("响应格式")}
          value={format()}
          disabled={["raw", "visualize"].includes(mode())}
          options={formats.map(([value, label]) => ({ value, label }))}
          change={(v) => {
            saved.format = v;
            format.set(v);
          }}
          style={{
            height: 32,
            width: 86,
            borderWidth: 1,
            borderColor: colors().edge,
          }}
        />
        <Choice
          label={caption("响应字符编码")}
          value={requested()}
          options={options(responseEncodings)}
          disabled={!canDecode()}
          change={(v) => void decode(v)}
          style={{
            height: 32,
            width: 113,
            borderWidth: 1,
            borderColor: colors().edge,
          }}
        />
        <Button
          title={caption("复制响应正文")}
          icon="copy-request"
          disabled={mode() === "visualize"}
          style={{ height: 32, width: 28, paddingHorizontal: 0 }}
          onPress={() =>
            w.act(async () => {
              if (owns()) {
                await Clipboard.write({
                  text: encoding() === "UTF-8" ? content() : r.body,
                });
                w.say("已复制响应正文");
              }
            })
          }
        />
        <Button
          id="response-wrap"
          title={caption("自动换行")}
          icon="⇄"
          disabled={graphical()}
          selected={wrap()}
          style={{ height: 32, width: 28, paddingHorizontal: 0 }}
          onPress={() => {
            saved.wrap = !wrap();
            wrap.set(saved.wrap);
          }}
        />
        <View style={{ flex: 1 }} />
        <Menu
          align="end"
          offset={4}
          trigger={
            <View
              testID="response-capture"
              accessibilityLabel={caption("保存为响应示例")}
              style={{
                ...row,
                height: 30,
                paddingHorizontal: 10,
                borderRadius: 5,
                backgroundColor: colors().subtle,
              }}
              hoverStyle={{ backgroundColor: colors().soft }}
            >
              <Label color={colors().secondary}>
                {caption("保存为响应示例")}
              </Label>
            </View>
          }
          popupStyle={{
            width: Math.min(236, windowSize().width * 0.76),
            maxHeight: Math.min(244, windowSize().height * 0.4),
            padding: 7,
            borderWidth: 1,
            borderColor: colors().line,
            borderRadius: 8,
            backgroundColor: colors().surface,
            boxShadow: colors().shadow,
          }}
        >
          <Each of={choices()} key={(item) => item.key}>
            {(item) => (
              <MenuItem
                testID={"capture-choice-" + item().key}
                accessibilityLabel={item().name}
                onSelect={() => w.act(() => capture(item().key))}
                style={{
                  ...row,
                  paddingHorizontal: 7,
                  paddingVertical: 6,
                  minHeight: 32,
                  justifyContent: "space-between",
                }}
              >
                <Label
                  color={item().key === "new" ? colors().blue : colors().text}
                >
                  {item().name}
                </Label>
                <If when={item().status != null}>
                  {() => (
                    <Label size={12} color={colors().muted}>
                      ({item().status})
                    </Label>
                  )}
                </If>
              </MenuItem>
            )}
          </Each>
        </Menu>
      </View>
    );
  }
  function inspection() {
    return (
      <View
        style={{
          flexDirection: compact() ? "column" : "row",
          maxWidth: compact() ? "100%" : Math.min(300, width() * 0.45),
          marginVertical: compact() ? 2 : 7,
          backgroundColor: colors().subtle,
          borderWidth: 1,
          borderColor: colors().line,
          borderRadius: 7,
        }}
      >
        <Button
          id="response-inspection"
          title={caption("断言与校验")}
          expanded={inspected()}
          style={{
            flexDirection: compact() ? "row" : "column",
            width: compact() ? 110 : 35,
            height: compact() ? 28 : "100%",
            gap: 4,
            paddingHorizontal: 2,
          }}
          onPress={() => {
            saved.inspection = !inspected();
            inspected.set(saved.inspection);
          }}
        >
          <Glyph name="helper-rail-left" size={15} />
          <Label wrap color={colors().muted}>
            {compact()
              ? caption("断言与校验")
              : [...caption("断言与校验")].join("\n")}
          </Label>
        </Button>
        <If when={inspected()}>
          {() => (
            <Scroll
              style={{
                width: compact() ? "100%" : Math.min(230, width() * 0.29),
                maxHeight: compact() ? 160 : undefined,
                borderLeftWidth: compact() ? 0 : 1,
                borderTopWidth: compact() ? 1 : 0,
                borderColor: colors().line,
              }}
            >
              <View style={{ padding: 11, gap: 8 }}>
                <Label bold>{caption("断言与校验")}</Label>
                <Label wrap color={colors().muted}>
                  {caption("通过")} {counts().passed} · {caption("失败")}{" "}
                  {counts().failed} · {caption("跳过")} {counts().skipped}
                </Label>
                <If when={!r.assertions?.length}>
                  {() => (
                    <Label wrap color={colors().muted}>
                      {caption("当前响应没有断言结果")}
                    </Label>
                  )}
                </If>
                <Each of={(r.assertions || []) as RecordData[]}>
                  {(a) => {
                    const state = assertionState(a());
                    return (
                      <View style={{ ...row, gap: 4 }}>
                        <Label
                          color={
                            state === "passed"
                              ? colors().green
                              : state === "failed"
                                ? colors().red
                                : colors().muted
                          }
                        >
                          {caption(
                            { passed: "通过", failed: "失败", skipped: "跳过" }[
                              state
                            ],
                          )}
                        </Label>
                        <Label wrap style={{ flex: 1 }}>
                          {String(
                            a().name || a().message || a().target || "断言",
                          )}
                        </Label>
                      </View>
                    );
                  }}
                </Each>
              </View>
            </Scroll>
          )}
        </If>
      </View>
    );
  }
  function canvas() {
    return (
      <If
        when={graphical()}
        else={
          <Editor
            testID="response-code"
            accessibilityLabel={caption("响应正文")}
            readOnly
            value={content()}
            language={mode() === "raw" ? "text" : language()}
            decorations={marks()}
            highlighting={false}
            softWrap={wrap()}
            lineNumbers={lineNumbers(content()) !== null}
            folding={false}
            activeLine={false}
            indentGuides={false}
            completion={false}
            scrollBeyondLastLine={false}
            fontFamily="monospace"
            fontSize={points(12)}
            lineHeight={points(16)}
            style={{ flex: 1, minHeight: 100, backgroundColor: colors().bg }}
            styles={{
              line: { color: colors().text },
              gutter: {
                minWidth: compact() ? 34 : 62,
                paddingRight: compact() ? 8 : 24,
                borderRightWidth: 1,
                borderColor: colors().line,
                backgroundColor: colors().bg,
              },
              lineNumber: { color: colors().muted },
              content: {
                paddingHorizontal: wrap() ? 8 : 0,
                paddingVertical: 0,
              },
            }}
          />
        }
      >
        {() => (
          <Scroll
            style={{
              flex: 1,
              minHeight: 100,
              borderWidth: 1,
              borderColor: colors().line,
              padding: 10,
              borderRadius: 6,
              backgroundColor: colors().subtle,
            }}
          >
            <If
              when={
                mode() === "visualize"
                  ? typeof r.visualization === "string"
                  : language() === "html"
              }
              else={
                <Label
                  wrap
                  style={{
                    fontFamily:
                      mode() === "visualize" ? "sans-serif" : "monospace",
                    userSelect: "text",
                  }}
                >
                  {mode() === "visualize"
                    ? caption("当前响应暂无可视化内容")
                    : (pretty() ?? raw())}
                </Label>
              }
            >
              {() => (
                <StaticResponse
                  source={mode() === "visualize" ? r.visualization : raw()}
                />
              )}
            </If>
          </Scroll>
        )}
      </If>
    );
  }
  return (
    <View
      onLayout={(e) => {
        width.set(e.bounds.size.width);
        height.set(e.bounds.size.height);
      }}
      style={{ flex: 1, minHeight: 0 }}
    >
      <If
        when={compact()}
        else={
          <View style={{ flex: 1, minHeight: 0, flexDirection: "row", gap: 7 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              {toolbar()}
              {canvas()}
            </View>
            {inspection()}
          </View>
        }
      >
        {() => (
          <Scroll style={{ flex: 1 }}>
            <View
              style={{ minHeight: Math.max(300, height()), paddingBottom: 4 }}
            >
              {toolbar()}
              {inspection()}
              <View
                style={{
                  minHeight: 170,
                  height: Math.max(180, height() - 145),
                }}
              >
                {canvas()}
              </View>
            </View>
          </Scroll>
        )}
      </If>
      <If when={!!target()}>
        {() => (
          <ResponseCapture
            w={w}
            source={r}
            target={target()!}
            close={() => target.set(null)}
          />
        )}
      </If>
    </View>
  );
}
