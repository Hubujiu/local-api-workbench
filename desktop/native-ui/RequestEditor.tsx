import { requestParameterItems } from "../../public/http-request-tab-model.js";
import { cleanup, effect } from "nsh";
import { DebugPairs } from "./DebugPairs";
import { RequestChecks } from "./RequestChecks";
import { DesignPairs } from "./DesignPairs";
import { Menu, MenuItem } from "nsh/base";
import { usesDesignPathDraft } from "../../public/design-path-model.js";
import { DictionaryParameter } from "./DictionaryParameter";
import { prettyResponseJSON } from "../../public/response-json.js";
import { Clipboard, Scroll, Text, View, signal, windowSize } from "nsh";
import {
  BinaryBody,
  changeBodyFamily,
  GraphQLBody,
  bodyFamilies as families,
} from "./BodyFields";
import { adjacentTab } from "./DesignTabs";
import { RequestModes } from "./RequestModes";
import { RequestActions } from "./RequestActions";
import { BodyEditor } from "./BodyEditor";
import {
  Button,
  Choice,
  Field,
  Glyph,
  Label,
  caption,
  points,
  colors,
  options,
  row,
} from "./controls";
import type { RecordData, Workspace } from "./workspace";
import { jsonTokens } from "../../public/code-format.js";
import { authTypes } from "../../public/auth-model.js";

const fields = [
  ["headers", "Header"],
  ["query", "Query"],
  ["path", "Path"],
  ["body", "Body"],
  ["auth", "认证"],
  ["cookies", "Cookie"],
  ["before", "预执行操作"],
  ["after", "后执行操作"],
  ["examples", "响应示例"],
  ["assertions", "断言"],
  ["extract", "提取变量"],
];
const responses = [
  "实时响应",
  "响应头",
  "Cookie",
  "响应示例",
  "实际请求",
  "控制台",
  "可视化",
  "脚本视图",
  "断言结果",
  "提取变量",
];
const methods = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
  "TRACE",
  "CONNECT",
];

const familyWidths: Record<string, number> = {
  none: 65,
  "form-data": 94,
  urlencoded: 103,
  binary: 72,
  msgpack: 90,
  raw: 64,
};
export function Strip(p: {
  items: { key: string; label: string }[];
  current: string;
  choose: (id: string) => void;
  prefix: string;
  height?: number;
  gap?: number;
}) {
  const viewport = signal(0),
    scroll = signal(0),
    widths = signal<Record<string, number>>({});
  const refs = new Map<string, any>();
  const total = () =>
    p.items.reduce((sum, item) => sum + (widths()[item.key] || 0), 0) +
    Math.max(0, p.items.length - 1) * (p.gap ?? 5);
  const more = () => viewport() > 0 && total() > viewport() + 1;
  effect(() => {
    const key = p.current,
      available = viewport(),
      content = total();
    if (!available || content <= available) return;
    const timer = setTimeout(
      () =>
        refs
          .get(key)
          ?.reveal({
            horizontal: "nearest",
            vertical: "nearest",
            animated: false,
          }),
      16,
    );
    cleanup(() => clearTimeout(timer));
  });
  function measure(key: string, size: number) {
    if (widths()[key] !== size) widths.set({ ...widths(), [key]: size });
  }
  function clipped() {
    const left = scroll(),
      right = left + viewport() - 34;
    let x = 0;
    return p.items.filter((item) => {
      const start = x,
        end = x + (widths()[item.key] || 0);
      x = end + (p.gap ?? 5);
      return start < left - 1 || end > right + 1;
    });
  }
  function select(key: string, focus = false) {
    p.choose(key);
    const tab = refs.get(key);
    if (focus) tab?.focus();
    tab?.reveal({
      horizontal: "nearest",
      vertical: "nearest",
      animated: false,
    });
  }
  function move(event: string, value: string) {
    const target = adjacentTab(
      p.items.map((item) => item.key),
      value,
      event,
    );
    if (target) select(target, true);
  }
  return (
    <View
      onLayout={(e) => viewport.set(e.bounds.size.width)}
      style={{
        ...row,
        height: p.height || 43,
        borderBottomWidth: 1,
        borderColor: colors().line,
        minWidth: 0,
      }}
    >
      <Scroll
        horizontal
        scrollbar={false}
        onScroll={(e) => scroll.set(e.offset.x)}
        style={{ flex: 1, minWidth: 0, height: "100%" }}
      >
        <View
          role="tablist"
          accessibilityLabel={p.prefix === "param-" ? "请求参数" : "响应视图"}
          style={{ ...row, height: "100%", gap: p.gap ?? 5 }}
        >
          <Each of={p.items} key={(x) => x.key}>
            {(item) => (
              <View
                onLayout={(e) => measure(item().key, e.bounds.size.width)}
                style={{
                  height: "100%",
                  justifyContent: "center",
                  borderBottomWidth: 2,
                  borderBottomColor:
                    p.current === item().key ? colors().blue : "transparent",
                }}
              >
                <Button
                  id={p.prefix + item().key}
                  title={caption(item().label)}
                  role="tab"
                  tabStop={p.current === item().key}
                  selected={p.current === item().key}
                  bind={(v) => refs.set(item().key, v)}
                  onKey={(k) => move(k, item().key)}
                  style={{
                    paddingHorizontal: 8,
                    backgroundColor: "transparent",
                  }}
                  onPress={() => select(item().key)}
                >
                  <Label
                    size={14}
                    bold={p.current === item().key}
                    color={
                      p.current === item().key
                        ? colors().blue
                        : colors().secondary
                    }
                  >
                    {caption(item().label)}
                  </Label>
                </Button>
              </View>
            )}
          </Each>
        </View>
      </Scroll>
      <If when={more()}>
        {() => (
          <Menu
            align="end"
            offset={4}
            trigger={
              <View
                testID={p.prefix + "overflow"}
                accessibilityLabel={
                  p.prefix === "param-" ? "更多请求参数标签" : "更多响应标签"
                }
                style={{
                  width: 34,
                  height: 30,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 4,
                }}
                hoverStyle={{ backgroundColor: colors().hover }}
              >
                <Glyph name="more" size={16} />
              </View>
            }
            popupStyle={{
              backgroundColor: colors().surface,
              borderWidth: 1,
              borderColor: colors().edge,
              borderRadius: 6,
              minWidth: 142,
              padding: 4,
            }}
          >
            <Each of={clipped()} key={(item) => item.key}>
              {(item) => (
                <MenuItem
                  testID={p.prefix + "more-" + item().key}
                  role="menuitemradio"
                  checked={p.current === item().key}
                  accessibilityLabel={caption(item().label)}
                  onSelect={() => {
                    const target = item().key;
                    setTimeout(() => select(target, true), 0);
                  }}
                  style={{ paddingHorizontal: 9, paddingVertical: 6 }}
                >
                  <Label
                    color={
                      p.current === item().key ? colors().blue : colors().text
                    }
                  >
                    {caption(item().label)}
                  </Label>
                </MenuItem>
              )}
            </Each>
          </Menu>
        )}
      </If>
    </View>
  );
}

function codeMarks(value: string, debug: boolean) {
  const marks = [];
  const hues = {
    key: ["#9f2d52", "#f472b6"],
    string: [debug ? "#1d4ed8" : "#0f766e", "#6ee7b7"],
    number: [debug ? "#0e9f76" : "#6d28d9", "#c4b5fd"],
    literal: [debug ? "#1d4ed8" : "#0369a1", "#7dd3fc"],
  };
  let offset = 0,
    line = 0,
    column = 0;
  function point(pos: number) {
    const parts = value.slice(offset, pos).split("\n");
    offset = pos;
    line += parts.length - 1;
    column =
      parts.length === 1
        ? column + parts[0].length
        : parts[parts.length - 1].length;
    return { line, column };
  }
  for (const t of jsonTokens(value)) {
    const [light, dark] = hues[t.type as keyof typeof hues];
    marks.push({
      range: { start: point(t.start), end: point(t.end) },
      class: "text-[" + light + "] dark:text-[" + dark + "]",
    });
  }
  return marks;
}
function Pairs(p: {
  w: Workspace;
  group: string;
  rows: RecordData[];
  write: (next: RecordData[]) => void;
  keyField?: string;
  valueField?: string;
}) {
  const dialog = signal<{ mode: "define" | "choose"; index: number } | null>(
    null,
  );
  const key = p.keyField || "key",
    value = p.valueField || "value";
  function patch(index: number, data: RecordData) {
    const next = p.rows.slice();
    next[index] = { ...next[index], ...data };
    p.write(next);
  }
  return (
    <Scroll style={{ flex: 1, backgroundColor: colors().bg, padding: 8 }}>
      <View style={{ ...row, gap: 8, height: 30 }}>
        <Label color={colors().muted} style={{ flex: 1 }}>
          {caption("参数名")}
        </Label>
        <Label color={colors().muted} style={{ flex: 1 }}>
          {caption("参数值")}
        </Label>
      </View>
      <Each of={p.rows.map((_, i) => i)} key={(i) => i}>
        {(i) => (
          <View style={{ ...row, marginBottom: 5, gap: 6 }}>
            <Button
              title={p.rows[i()]?.enabled === false ? "启用参数" : "停用参数"}
              label={p.rows[i()]?.enabled === false ? "□" : "✓"}
              selected={p.rows[i()]?.enabled !== false}
              style={{ width: 24, height: 24, paddingHorizontal: 0 }}
              onPress={() =>
                patch(i(), { enabled: p.rows[i()]?.enabled === false })
              }
            />
            <Field
              label={caption("参数名")}
              value={String(p.rows[i()]?.[key] || "")}
              change={(v) => patch(i(), { [key]: v })}
              style={{ flex: 1 }}
            />
            <Field
              label={caption("参数值")}
              value={String(p.rows[i()]?.[value] ?? "")}
              change={(v) => patch(i(), { [value]: v })}
              style={{ flex: 1 }}
            />
            <Button
              title={"定义参数 " + (p.rows[i()]?.[key] || i() + 1)}
              icon="settings"
              onPress={() => dialog.set({ mode: "define", index: i() })}
            />
            <Button
              title={"为参数 " + (i() + 1) + " 选择字典项"}
              icon="dictionary"
              onPress={() => dialog.set({ mode: "choose", index: i() })}
            />
            <Button
              title={caption("移除参数")}
              icon="close"
              onPress={() => p.write(p.rows.filter((_, j) => j !== i()))}
            />
          </View>
        )}
      </Each>
      <View style={{ ...row, gap: 6, flexWrap: "wrap" }}>
        <Button
          label={caption("＋ 添加参数")}
          outline
          onPress={() =>
            p.write([...p.rows, { [key]: "", [value]: "", enabled: true }])
          }
          style={{ alignSelf: "flex-start" }}
        />
        <Button
          label="从字典添加"
          icon="dictionary"
          onPress={() => dialog.set({ mode: "choose", index: -1 })}
        />
      </View>
      <If when={dialog()}>
        {() => (
          <DictionaryParameter
            w={p.w}
            group={p.group}
            index={dialog()!.index}
            mode={dialog()!.mode}
            close={() => dialog.set(null)}
          />
        )}
      </If>
    </Scroll>
  );
}
function RequestFields(p: { w: Workspace }) {
  const current = () => p.w.current()!;
  const kind = () => p.w.parameter();
  if (kind() === "assertions" || kind() === "extract")
    return <RequestChecks w={p.w} group={kind() as "assertions" | "extract"} />;
  if (["headers", "query", "cookies"].includes(kind()))
    return (
      <DebugPairs w={p.w} group={kind() as "headers" | "query" | "cookies"} />
    );
  const json = signal<string | null>(null),
    invalid = signal("");
  const standard = () =>
    ["headers", "query", "path", "cookies"].includes(kind());
  const write = (value: any) => p.w.edit({ [kind()]: value });
  return (
    <If
      when={standard()}
      else={
        <If
          when={kind() === "auth"}
          else={
            <View style={{ flex: 1, padding: 8, gap: 6 }}>
              <Label color={colors().muted}>
                {fields.find((f) => f[0] === kind())?.[1]} · JSON
              </Label>
              <Field
                label="JSON 定义"
                multiline
                value={
                  json() ?? JSON.stringify(current()[kind()] || [], null, 2)
                }
                change={(v) => {
                  json.set(v);
                  try {
                    const rows = JSON.parse(v);
                    if (!Array.isArray(rows)) throw Error();
                    write(rows);
                    invalid.set("");
                  } catch {
                    invalid.set("请输入 JSON 数组");
                  }
                }}
                style={{ flex: 1, fontFamily: "monospace" }}
              />
              <If when={invalid()}>
                {() => <Label color={colors().red}>{invalid()}</Label>}
              </If>
            </View>
          }
        >
          {() => (
            <View style={{ padding: 10, gap: 8 }}>
              <Choice
                label={caption("认证方式")}
                value={current().auth?.type || "none"}
                options={options(authTypes)}
                change={(v) => {
                  write({ type: v });
                  json.set(null);
                  invalid.set("");
                }}
                style={{ width: 160 }}
              />
              <Each
                of={
                  (current().auth?.type === "bearer"
                    ? [["token", "Token", "secret"]]
                    : current().auth?.type === "basic"
                      ? [
                          ["username", "用户名", ""],
                          ["password", "密码", "secret"],
                        ]
                      : current().auth?.type === "apiKey"
                        ? [
                            ["key", "参数名", ""],
                            ["value", "参数值", "secret"],
                          ]
                        : []) as string[][]
                }
                key={(f) => f[0]}
              >
                {(f) => (
                  <Field
                    label={f()[1]}
                    placeholder={f()[1]}
                    secret={f()[2] === "secret"}
                    value={current().auth?.[f()[0]] || ""}
                    change={(v) => write({ ...current().auth, [f()[0]]: v })}
                    style={{ maxWidth: 400 }}
                  />
                )}
              </Each>
              <If when={current().auth?.type === "apiKey"}>
                {() => (
                  <Choice
                    label={caption("添加位置")}
                    value={current().auth.in || "header"}
                    options={options(["header", "query"])}
                    change={(v) => write({ ...current().auth, in: v })}
                    style={{ width: 160 }}
                  />
                )}
              </If>
              <If
                when={
                  current().auth?.type &&
                  !["none", "bearer", "basic", "apiKey"].includes(
                    current().auth.type,
                  )
                }
              >
                {() => (
                  <View style={{ gap: 4 }}>
                    <Field
                      label="认证配置"
                      multiline
                      value={json() ?? JSON.stringify(current().auth, null, 2)}
                      change={(v) => {
                        json.set(v);
                        try {
                          const auth = JSON.parse(v);
                          if (auth.type !== current().auth.type) throw Error();
                          write(auth);
                          invalid.set("");
                        } catch {
                          invalid.set("请输入当前认证方式的 JSON 对象");
                        }
                      }}
                      style={{ height: 86, fontFamily: "monospace" }}
                    />
                    <If when={invalid()}>
                      {() => <Label color={colors().red}>{invalid()}</Label>}
                    </If>
                  </View>
                )}
              </If>
            </View>
          )}
        </If>
      }
    >
      {() => (
        <If
          when={
            kind() === "path" && usesDesignPathDraft(p.w.project(), current())
          }
          else={
            <Pairs
              w={p.w}
              group={kind()}
              rows={current()[kind()] || []}
              write={write}
            />
          }
        >
          {() => (
            <Scroll style={{ flex: 1, padding: 8 }}>
              <DesignPairs w={p.w} group="path" debug />
            </Scroll>
          )}
        </If>
      )}
    </If>
  );
}
function Response(p: {
  w: Workspace;
  split: boolean;
  changeSplit: (value: boolean) => void;
}) {
  const selected = () => p.w.responseTab(),
    result = () => p.w.activeResult();
  const layoutMenu = signal(false);
  const headers = () =>
    Object.entries(result()?.headers || {}).flatMap(([name, value]) =>
      (Array.isArray(value) ? value : [value]).map((v) => [name, String(v)]),
    );
  const raw = () => String(result()?.body ?? "");
  function content() {
    const r = result() || {};
    const selectedValue: Record<string, unknown> = {
      响应头: r.headers,
      Cookie:
        r.cookies ??
        headers()
          .filter(([name]) => name.toLowerCase() === "set-cookie")
          .map((pair) => pair[1]),
      响应示例: p.w.current()?.examples,
      实际请求: r.request || p.w.current(),
      控制台: r.logs,
      脚本视图: r.scripts,
      断言结果: r.assertions,
      提取变量: r.extracted || r.variableWrites,
    };
    if (selected() in selectedValue)
      return JSON.stringify(selectedValue[selected()] || [], null, 2);
    if (r.error) return r.error;
    if (p.w.responseFormats()[p.w.selected()] === "raw") return raw();
    return prettyResponseJSON(raw()) ?? raw();
  }
  return (
    <View
      style={{
        flex: 1,
        minHeight: 0,
        paddingHorizontal: 16,
        borderTopWidth: 1,
        borderColor: colors().line,
        backgroundColor: colors().bg,
      }}
    >
      <Strip
        items={responses.map((key) => ({ key, label: key }))}
        current={selected()}
        choose={p.w.responseTab.set}
        prefix="response-"
        gap={9}
      />
      <If
        when={!!result() || ["实际请求", "响应示例"].includes(selected())}
        else={
          <View
            style={{
              flex: 1,
              alignItems: "center",
              justifyContent: "center",
              gap: 13,
            }}
          >
            <View
              style={{
                width: 88,
                height: 88,
                borderRadius: 44,
                backgroundImage:
                  "radial-gradient(circle, " +
                  colors().blue +
                  "20 0%, " +
                  colors().blue +
                  "0b 52%, transparent 74%)",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Glyph name="rocket" size={52} color={colors().blue} />
            </View>
            <Label color={colors().secondary}>
              {caption("输入 URL 后点击发送获取响应结果")}
            </Label>
            <Label color={colors().muted} size={11}>
              {globalThis.process?.platform === "darwin"
                ? "⌘ + Enter 发送请求 · ⌘ + S 保存接口"
                : "Ctrl + Enter 发送请求 · Ctrl + S 保存接口"}
            </Label>
          </View>
        }
      >
        {() => (
          <View style={{ flex: 1, gap: 4 }}>
            <View style={{ ...row, gap: 12, height: 36 }}>
              <Label
                bold
                color={result()?.error ? colors().red : colors().green}
              >
                {String(
                  result()?.status || (result()?.error ? "请求失败" : ""),
                )}
              </Label>
              <If when={!!result() && !result()?.error}>
                {() => (
                  <View style={{ ...row, gap: 8 }}>
                    <Label color={colors().muted}>
                      {String(result()?.duration ?? 0)} ms
                    </Label>
                    <Label color={colors().muted}>
                      {String(result()?.size ?? 0)} B
                    </Label>
                  </View>
                )}
              </If>
              <View style={{ flex: 1 }} />
              <If
                when={
                  !!result() && !result()?.error && selected() === "实时响应"
                }
              >
                {() => (
                  <Choice
                    label={caption("响应格式")}
                    value={p.w.responseFormats()[p.w.selected()] || "pretty"}
                    options={[
                      { value: "pretty", label: caption("美化") },
                      { value: "raw", label: caption("原始") },
                    ]}
                    change={(value) =>
                      p.w.responseFormats.set({
                        ...p.w.responseFormats(),
                        [p.w.selected()]: value,
                      })
                    }
                  />
                )}
              </If>
              <Button
                title={caption("复制响应正文")}
                icon="copy-request"
                onPress={() =>
                  p.w.act(() => Clipboard.write({ text: raw() || content() }))
                }
              />
            </View>
            <Scroll style={{ flex: 1 }}>
              <If
                when={selected() === "响应头"}
                else={
                  <Text
                    style={{
                      fontFamily: "monospace",
                      fontSize: points(12),
                      color: colors().text,
                      userSelect: "text",
                    }}
                  >
                    {content()}
                  </Text>
                }
              >
                {() => (
                  <View>
                    <View
                      style={{
                        ...row,
                        padding: 6,
                        backgroundColor: colors().panel,
                      }}
                    >
                      <Label bold style={{ width: "33%" }}>
                        {caption("参数名")}
                      </Label>
                      <Label bold>{caption("参数值")}</Label>
                    </View>
                    <Each of={headers()}>
                      {(value) => (
                        <View
                          style={{
                            ...row,
                            padding: 6,
                            borderBottomWidth: 1,
                            borderColor: colors().line,
                          }}
                        >
                          <Label
                            wrap
                            style={{ width: "33%", userSelect: "text" }}
                          >
                            {value()[0]}
                          </Label>
                          <Label wrap style={{ flex: 1, userSelect: "text" }}>
                            {value()[1]}
                          </Label>
                        </View>
                      )}
                    </Each>
                  </View>
                )}
              </If>
            </Scroll>
            <If
              when={
                selected() === "实时响应" &&
                p.w.preferences()["after-send-show-assertions"] === "on" &&
                result()?.assertions?.length
              }
            >
              {() => (
                <Button
                  label={
                    caption("断言结果") + " · " + result()!.assertions.length
                  }
                  outline
                  style={{ alignSelf: "flex-start" }}
                  onPress={() => p.w.responseTab.set("断言结果")}
                />
              )}
            </If>
          </View>
        )}
      </If>
      <Button
        title="响应区布局"
        icon={p.split ? "workspace-split" : "workspace-stack"}
        size={17}
        outline
        style={{
          position: "absolute",
          right: 26,
          bottom: 41,
          width: 34,
          height: 32,
          backgroundColor: colors().subtle,
          paddingHorizontal: 0,
        }}
        onPress={() => layoutMenu.set(!layoutMenu())}
      />
      <If when={layoutMenu()}>
        {() => (
          <View
            style={{
              position: "absolute",
              right: 26,
              bottom: 78,
              padding: 4,
              backgroundColor: colors().surface,
              borderRadius: 5,
              borderWidth: 1,
              borderColor: colors().edge,
              boxShadow: colors().shadow,
            }}
          >
            <Each of={["上下分屏", "左右分屏"]}>
              {(name) => (
                <Button
                  label={name()}
                  selected={p.split === (name() === "左右分屏")}
                  onPress={() => {
                    p.changeSplit(name() === "左右分屏");
                    layoutMenu.set(false);
                  }}
                />
              )}
            </Each>
          </View>
        )}
      </If>
    </View>
  );
}
export function RequestEditor(p: {
  createPlan: () => void;
  w: Workspace;
  expanded: boolean;
  expand: (v: boolean) => void;
  popup: (name: string) => void;
  split: boolean;
  changeSplit: (value: boolean) => void;
}) {
  const w = p.w,
    r = () => w.current() || {};
  const modes = ["设计", "调试", "接口用例", "一键压测", "Mock"],
    modeButtons = new Map<string, any>();
  function moveMode(key: string, mode: string) {
    const target = adjacentTab(modes, mode, key);
    if (!target) return;
    w.mode.set(target);
    const button = modeButtons.get(target);
    button?.focus();
    button?.reveal({
      horizontal: "nearest",
      vertical: "nearest",
      animated: false,
    });
  }
  const editorWidth = signal(0);
  const wide = () => windowSize().width >= 1000 && !p.split;
  const helper = signal(false);
  let control: { focus(): void } | undefined;
  const toggle = () => {
    p.expand(!p.expanded);
    setTimeout(() => control?.focus(), 0);
  };
  const setBody = (v: string) => w.edit({ body: v });
  const raw = () => ["json", "raw", "msgpack"].includes(r().bodyType || "none");
  const form = () => ["form-data", "urlencoded"].includes(r().bodyType);
  const paneH = () => Math.max(185, Math.round(windowSize().height * 0.323));
  const paramItems = () =>
    requestParameterItems(r(), usesDesignPathDraft(w.project(), r()), caption);
  const config = () => r().bodyType === "json";
  const statuses = () => [
    {
      value: "",
      label: w.project()?.settings?.statuses ? "未设置状态" : "开发中",
    },
    ...(w.project()?.settings?.statuses || []).map((s: RecordData) => ({
      value: s.id,
      label: s.name,
    })),
  ];
  const resize = () => p.expanded || !wide();
  return (
    <View
      onLayout={(e) => editorWidth.set(e.bounds.size.width)}
      style={{ flex: 1, minWidth: 0, backgroundColor: colors().bg }}
    >
      <If when={!p.expanded}>
        {() => (
          <View style={{ paddingHorizontal: 16 }}>
            <Scroll
              horizontal
              scrollbar={false}
              style={{ height: 56, flexGrow: 0, flexShrink: 0 }}
            >
              <View
                style={{
                  ...row,
                  height: 56,
                  gap: 6,
                  width: Math.max(
                    editorWidth() - 32,
                    windowSize().width >= 980 ? 600 : 510,
                  ),
                }}
              >
                <View
                  role="tablist"
                  accessibilityLabel="接口工作模式"
                  style={{
                    ...row,
                    height: 34,
                    borderRadius: 6,
                    paddingHorizontal: 4,
                    backgroundColor: colors().panel,
                  }}
                >
                  <Each of={modes}>
                    {(tab) => (
                      <Button
                        title={tab()}
                        role="tab"
                        selected={w.mode() === tab()}
                        tabStop={w.mode() === tab()}
                        bind={(v) => modeButtons.set(tab(), v)}
                        onKey={(key) => moveMode(key, tab())}
                        style={{
                          height: 27,
                          paddingHorizontal: windowSize().width >= 990 ? 12 : 6,
                          backgroundColor:
                            w.mode() === tab()
                              ? colors().surface
                              : "transparent",
                        }}
                        onPress={() => {
                          w.mode.set(tab());
                          modeButtons.get(tab())?.focus();
                        }}
                      >
                        <Label
                          size={13}
                          bold={w.mode() === tab()}
                          color={
                            w.mode() === tab() ? colors().text : colors().muted
                          }
                        >
                          {tab()}
                        </Label>
                      </Button>
                    )}
                  </Each>
                </View>
                <Choice
                  id="request-status"
                  label={caption("接口状态")}
                  value={r().statusId || ""}
                  options={statuses()}
                  change={(statusId) => w.edit({ statusId })}
                  style={{ width: 91 }}
                />
                <If
                  when={windowSize().width >= 980}
                  else={<View style={{ flex: 1 }} />}
                >
                  {() => (
                    <Field
                      id="request-name"
                      label={caption("接口名称")}
                      value={r().name || ""}
                      change={(name) => w.edit({ name })}
                      style={{
                        flex: 1,
                        borderWidth: 0,
                        backgroundColor: "transparent",
                      }}
                    />
                  )}
                </If>
                <Button
                  title={caption("分享接口")}
                  label={windowSize().width >= 1090 ? "分享" : undefined}
                  icon="share"
                  onPress={() => p.popup("share")}
                />
                <If when={w.mode() === "调试"}>
                  {() => (
                    <Button
                      id="curl-preview"
                      title={caption("生成 cURL")}
                      icon="curl-code"
                      onPress={() => p.popup("curl-preview")}
                    />
                  )}
                </If>
                <Button
                  id="duplicate"
                  title={caption("复制接口")}
                  icon="copy-request"
                  onPress={() => w.act(() => w.clone())}
                />
                <Button
                  id="delete"
                  title={caption("删除接口")}
                  icon="♲"
                  onPress={() => w.act(() => w.recycle(w.selected()))}
                />
              </View>
            </Scroll>
            <If when={w.mode() !== "接口用例"}>
              {() => (
                <View style={{ ...row, height: 40, gap: 6 }}>
                  <View
                    style={{
                      ...row,
                      borderWidth: 1,
                      borderColor: colors().edge,
                      borderRadius: 6,
                      backgroundColor: colors().subtle,
                      height: 40,
                      flex: 1,
                      minWidth: 100,
                    }}
                  >
                    <Choice
                      id="method"
                      label="HTTP 方法"
                      disabled={r().graphqlEditorVersion === 1}
                      value={r().method || "GET"}
                      options={options(methods)}
                      change={(v) => w.edit({ method: v })}
                      color={colors().blue}
                      style={{
                        width: windowSize().width < 630 ? 65 : 112,
                        height: 34,
                        backgroundColor: colors().bg,
                      }}
                    />
                    <Field
                      id="url"
                      revealStart
                      label={caption("请求 URL")}
                      value={r().url || ""}
                      placeholder="输入请求地址，支持 {{变量}}"
                      change={w.editURL}
                      style={{
                        flex: 1,
                        minWidth: 40,
                        height: 36,
                        borderWidth: 0,
                        backgroundColor: "transparent",
                      }}
                    />
                    <If when={windowSize().width > 760}>
                      {() => (
                        <Choice
                          label="HTTP 版本"
                          value={r().httpVersion || "1.1"}
                          options={[
                            { value: "1.1", label: "http/1.1" },
                            { value: "2", label: "http/2" },
                          ]}
                          change={(v) => w.edit({ httpVersion: v })}
                          style={{ width: 94 }}
                        />
                      )}
                    </If>
                  </View>
                  <If
                    when={w.mode() === "设计"}
                    else={
                      <View style={{ ...row, gap: 6 }}>
                        <View
                          style={{
                            ...row,
                            height: 40,
                            borderRadius: 6,
                            overflow: "hidden",
                            backgroundColor: colors().blue,
                          }}
                        >
                          <Button
                            id="send"
                            primary
                            label={w.running() ? "取消" : "发 送"}
                            style={{
                              width: windowSize().width < 630 ? 42 : 70,
                              height: 40,
                            }}
                            onPress={() =>
                              w.act(() =>
                                w.running() ? w.cancelRun() : w.send(),
                              )
                            }
                          />
                          <Button
                            title="发送选项"
                            icon="chevron-down"
                            color="#ffffff"
                            size={12}
                            style={{
                              width: 24,
                              height: 40,
                              borderLeftWidth: 1,
                              borderColor: "#ffffff55",
                            }}
                            onPress={() => p.popup("send")}
                          />
                        </View>
                        <View
                          style={{
                            ...row,
                            height: 40,
                            borderWidth: 1,
                            borderColor: colors().edge,
                            borderRadius: 6,
                          }}
                        >
                          <Button
                            id="save"
                            label={caption("保存")}
                            primary={w.dirty()}
                            disabled={w.saving()}
                            style={{
                              width: windowSize().width < 630 ? 40 : 68,
                              height: 38,
                            }}
                            onPress={() => w.act(w.save)}
                          />
                          <Button
                            title="保存选项"
                            icon="chevron-down"
                            size={12}
                            style={{ width: 23, paddingHorizontal: 0 }}
                            onPress={() => p.popup("save")}
                          />
                        </View>
                      </View>
                    }
                  >
                    {() => (
                      <View style={{ ...row, gap: 6 }}>
                        <Button
                          id="request-preview"
                          label={caption("预 览")}
                          outline
                          style={{ height: 40, minWidth: 65 }}
                          onPress={() => p.popup("design-preview")}
                        />
                        <Button
                          label={caption("保 存")}
                          primary
                          style={{ height: 40, minWidth: 65 }}
                          onPress={() => w.act(w.save)}
                        />
                      </View>
                    )}
                  </If>
                </View>
              )}
            </If>
          </View>
        )}
      </If>
      <If
        when={w.mode() === "调试"}
        else={<RequestModes w={w} createPlan={p.createPlan} />}
      >
        {() => (
          <View
            style={{
              flex: 1,
              minHeight: 0,
              flexDirection: p.split && !p.expanded ? "row" : "column",
            }}
          >
            <View
              style={{
                paddingHorizontal: 16,
                height: p.expanded || p.split ? undefined : paneH() + 43,
                flex: p.expanded || p.split ? 1 : undefined,
                minWidth: 0,
              }}
            >
              <If when={!p.expanded}>
                {() => (
                  <Strip
                    items={paramItems()}
                    current={w.parameter()}
                    choose={w.parameter.set}
                    prefix="param-"
                  />
                )}
              </If>
              <If
                when={w.parameter() === "body"}
                else={
                  <Each
                    of={[
                      JSON.stringify([
                        w.project()?.id,
                        w.selected(),
                        w.parameter(),
                      ]),
                    ]}
                    key={(id) => id}
                  >
                    {() => (
                      <If
                        when={w.parameter() === "graphql"}
                        else={
                          <If
                            when={
                              w.parameter() === "before" ||
                              w.parameter() === "after"
                            }
                            else={<RequestFields w={w} />}
                          >
                            {() => (
                              <RequestActions
                                w={w}
                                phase={w.parameter() as "before" | "after"}
                              />
                            )}
                          </If>
                        }
                      >
                        {() => <GraphQLBody w={w} />}
                      </If>
                    )}
                  </Each>
                }
              >
                {() => (
                  <View style={{ flex: 1, minHeight: 0, paddingBottom: 12 }}>
                    <If when={!p.expanded}>
                      {() => (
                        <Scroll
                          horizontal
                          scrollbar={false}
                          style={{ height: 52, flexGrow: 0, flexShrink: 0 }}
                        >
                          <View
                            style={{
                              ...row,
                              height: 52,
                              paddingHorizontal: 8,
                            }}
                          >
                            <Each of={families}>
                              {(family) => (
                                <View
                                  role="radio"
                                  focusable
                                  accessibilityLabel={family()}
                                  accessibilityState={{
                                    checked:
                                      (config() ? "raw" : r().bodyType) ===
                                      family(),
                                  }}
                                  onPress={() =>
                                    w.act(() =>
                                      changeBodyFamily(
                                        w,
                                        family() === "raw" ? "json" : family(),
                                      ),
                                    )
                                  }
                                  style={{
                                    ...row,
                                    gap: 4,
                                    width: familyWidths[family()],
                                    height: 30,
                                    flexShrink: 0,
                                    cursor: "pointer",
                                  }}
                                  focusVisibleStyle={{
                                    outlineWidth: 2,
                                    outlineColor: colors().blue,
                                    borderRadius: 3,
                                  }}
                                >
                                  <View
                                    style={{
                                      width: 13,
                                      height: 13,
                                      borderRadius: 7,
                                      borderWidth: 1,
                                      borderColor:
                                        (config() ? "raw" : r().bodyType) ===
                                        family()
                                          ? colors().blue
                                          : colors().muted,
                                      alignItems: "center",
                                      justifyContent: "center",
                                    }}
                                  >
                                    <If
                                      when={
                                        (config() ? "raw" : r().bodyType) ===
                                        family()
                                      }
                                    >
                                      {() => (
                                        <View
                                          style={{
                                            width: 7,
                                            height: 7,
                                            borderRadius: 4,
                                            backgroundColor: colors().blue,
                                          }}
                                        />
                                      )}
                                    </If>
                                  </View>
                                  <Label
                                    size={13}
                                    color={
                                      (config() ? "raw" : r().bodyType) ===
                                      family()
                                        ? colors().text
                                        : colors().muted
                                    }
                                  >
                                    {family()}
                                  </Label>
                                </View>
                              )}
                            </Each>
                            <If when={["json", "raw"].includes(r().bodyType)}>
                              {() => (
                                <Choice
                                  label="Raw 格式"
                                  value={config() ? "JSON" : "Text"}
                                  options={options(["JSON", "Text"])}
                                  change={(v) =>
                                    w.edit({
                                      bodyType: v === "JSON" ? "json" : "raw",
                                    })
                                  }
                                  style={{ width: 76 }}
                                />
                              )}
                            </If>
                          </View>
                        </Scroll>
                      )}
                    </If>
                    <If
                      when={raw()}
                      else={
                        <If
                          when={form()}
                          else={
                            <View
                              style={{
                                flex: 1,
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <If
                                when={r().bodyType === "binary"}
                                else={
                                  <Label color={colors().muted}>
                                    {caption("当前请求未包含 Body")}
                                  </Label>
                                }
                              >
                                {() => <BinaryBody w={w} />}
                              </If>
                            </View>
                          }
                        >
                          {() => (
                            <Pairs
                              w={w}
                              group="form"
                              rows={r().form || []}
                              write={(v) => w.edit({ form: v })}
                            />
                          )}
                        </If>
                      }
                    >
                      {() => (
                        <View style={{ flex: 1, minHeight: 0 }}>
                          <View
                            style={{
                              ...row,
                              height: 42,
                              borderWidth: 1,
                              borderColor: colors().line,
                              borderTopLeftRadius: 5,
                              borderTopRightRadius: 5,
                              paddingHorizontal: 8,
                            }}
                          >
                            <Button
                              label={caption("基于数据结构生成")}
                              outline
                              size={12}
                              style={{
                                height: 28,
                                backgroundColor: colors().subtle,
                                minWidth: 153,
                              }}
                              onPress={() => w.act(w.generateBody)}
                            />
                            <View style={{ flex: 1 }} />
                            <Button
                              id="format-json"
                              label={caption("美化")}
                              onPress={() =>
                                w.act(() =>
                                  setBody(
                                    JSON.stringify(
                                      JSON.parse(r().body || ""),
                                      null,
                                      wide() && !p.expanded ? 4 : 2,
                                    ),
                                  ),
                                )
                              }
                            />
                            <View style={{ width: 80 }} />
                          </View>
                          <View
                            style={{
                              ...row,
                              flex: 1,
                              minHeight: 0,
                              alignItems: "stretch",
                            }}
                          >
                            <View
                              style={{
                                flex: 1,
                                minWidth: 0,
                                borderWidth: 1,
                                borderTopWidth: 0,
                                borderBottomWidth: 0,
                                borderColor: colors().line,
                              }}
                            >
                              <BodyEditor
                                bind={(c) => {
                                  control = c;
                                }}
                                owner={() => w.selected()}
                                value={r().body || ""}
                                language={config() ? "json" : "text"}
                                font={resize() ? 13 : 12}
                                line={resize() ? 18 : 16}
                                decorations={
                                  config()
                                    ? codeMarks(r().body || "", !resize())
                                    : []
                                }
                                onInput={setBody}
                                onSelection={() => {}}
                                onFocus={() => {}}
                                onBlur={() => {}}
                                onLayout={() => {}}
                                style={{
                                  flex: 1,
                                  backgroundColor: colors().bg,
                                }}
                                styles={{
                                  content: {
                                    backgroundColor: colors().bg,
                                    color: colors().text,
                                    padding: resize() ? 10 : 0,
                                  },
                                  gutter: {
                                    width: wide() ? 62 : 42,
                                    alignItems: "flex-end",
                                    paddingRight: wide() ? 24 : 9,
                                    borderRightWidth: 1,
                                    borderRightColor: colors().line,
                                    backgroundColor: colors().bg,
                                  },
                                  lineNumber: { color: colors().muted },
                                  activeLineNumber: { color: colors().muted },
                                }}
                              />
                              <Button
                                id="expand-body"
                                title={p.expanded ? "收起编辑器" : "展开编辑器"}
                                icon="editor-expand"
                                size={14}
                                onPress={toggle}
                                style={{
                                  position: "absolute",
                                  top: 0,
                                  right: 10,
                                  width: 26,
                                  height: 24,
                                  paddingHorizontal: 0,
                                }}
                              />
                            </View>
                            <If when={!p.expanded}>
                              {() => (
                                <View
                                  style={{
                                    width: helper() ? 180 : 42,
                                    alignItems: "center",
                                    justifyContent: "center",
                                    backgroundColor: colors().panel,
                                    borderWidth: 1,
                                    borderLeftWidth: 0,
                                    borderColor: colors().line,
                                  }}
                                >
                                  <Button
                                    title={caption("参数助手")}
                                    style={{
                                      height: "100%",
                                      width: "100%",
                                      paddingHorizontal: 2,
                                    }}
                                    onPress={() => helper.set(!helper())}
                                  >
                                    <Label color={colors().muted} wrap>
                                      {helper()
                                        ? "参数助手　›"
                                        : "«\n参\n数\n助\n手"}
                                    </Label>
                                  </Button>
                                </View>
                              )}
                            </If>
                          </View>
                        </View>
                      )}
                    </If>
                  </View>
                )}
              </If>
            </View>
            <If when={!p.expanded}>
              {() => (
                <Response w={w} split={p.split} changeSplit={p.changeSplit} />
              )}
            </If>
          </View>
        )}
      </If>
    </View>
  );
}
