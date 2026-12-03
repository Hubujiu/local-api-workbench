import {
  PanResponder,
  Scroll,
  Text,
  View,
  cleanup,
  effect,
  untracked,
  keymap,
  signal,
  windowSize,
} from "nsh";
import { Popover } from "nsh/base";
import {
  debugExampleChoices,
  editableDebugExample,
  editableDebugExamplePreset,
  editableMedia,
  ordinaryExampleDraft,
  prepareDebugExampleMetadata,
} from "../../public/http-debug-example-model.js";
import { validateMockResponse } from "../../public/response-example.js";
import { sameProjectData } from "../../public/project-data-copy.js";
import { Button, Field, Label, colors, points, row } from "./controls";
import { adjacentTab } from "./DesignTabs";
import { projectFormDepth } from "./ProjectDialog";
import { ShareWindow } from "./ShareWindow";
import type { RecordData, Workspace } from "./workspace";

export function RequestExampleList(p: { w: Workspace }) {
  const w = p.w,
    owner = w.project()!.id,
    id = w.selected(),
    rows = (): RecordData[] => w.current()?.examples || [];
  const edit = signal(false),
    raw = signal(""),
    error = signal("");
  let original: RecordData[] = [],
    opener: any,
    field: any;
  function begin() {
    original = rows();
    raw.set(JSON.stringify(original, null, 2));
    error.set("");
    edit.set(true);
  }
  function close() {
    edit.set(false);
    setTimeout(() => opener?.focus(), 0);
  }
  function apply() {
    try {
      if (
        w.project()?.id !== owner ||
        w.selected() !== id ||
        w.parameter() !== "examples" ||
        !sameProjectData(original, rows())
      )
        throw Error("响应示例已变化，请重新打开");
      original.forEach((v) => w.exampleDrafts.assertReplaceable(v));
      const list = JSON.parse(raw());
      if (!Array.isArray(list) || list.length > 1000)
        throw Error("请填写响应示例数组，最多 1000 项");
      for (const example of list)
        validateMockResponse(example, { allowInformational: true });
      if (
        list.reduce((n, v) => n + new TextEncoder().encode(v.body).length, 0) >
        8 * 1024 * 1024
      )
        throw Error("每个接口响应示例正文合计最多 8 MiB");
      w.edit({ examples: list });
      close();
    } catch (e) {
      error.set((e as Error).message);
    }
  }
  return (
    <Scroll style={{ flex: 1 }}>
      <View style={{ gap: 10, paddingVertical: 12 }}>
        <Text
          style={{
            fontFamily: "monospace",
            userSelect: "text",
            fontSize: points(13),
            color: colors().text,
          }}
        >
          {JSON.stringify(rows(), null, 2)}
        </Text>
        <Button
          label="编辑操作"
          title="编辑响应示例数组"
          outline
          bind={(v) => (opener = v)}
          style={{ alignSelf: "flex-start" }}
          onPress={begin}
        />
        <If when={edit()}>
          {() => (
            <ShareWindow
              title="编辑响应示例"
              framed
              form
              height={505}
              width={720}
              close={close}
              submit={apply}
              action="确定"
              focus={() => field?.focus()}
            >
              <Field
                label="响应示例 JSON"
                multiline
                value={raw()}
                change={raw.set}
                bind={(v) => (field = v)}
                style={{
                  height: Math.min(302, windowSize().height * 0.46),
                  fontFamily: "monospace",
                }}
              />
              <If when={!!error()}>
                {() => (
                  <Label wrap color={colors().red}>
                    {error()}
                  </Label>
                )}
              </If>
            </ShareWindow>
          )}
        </If>
      </View>
    </Scroll>
  );
}

function Metadata(p: {
  w: Workspace;
  add?: boolean;
  current: () => RecordData | undefined;
  select: (key: string) => void;
}) {
  const w = p.w,
    open = signal(false),
    name = signal(""),
    status = signal(""),
    error = signal("");
  let owner = "",
    id = "",
    key = "",
    original: RecordData | undefined,
    field: any;
  function begin() {
    const choice = p.current();
    owner = w.project()!.id;
    id = w.selected();
    original = p.add ? undefined : choice?.row;
    key = choice?.key ?? "";
    if (original) w.exampleDrafts.assertReplaceable(original);
    name.set(p.add ? "" : choice?.name || "");
    status.set(
      String(p.add ? 200 : (original?.status ?? choice?.status ?? 200)),
    );
    error.set("");
    open.set(true);
    setTimeout(() => {
      if (open()) field?.focus();
    }, 38);
  }
  function apply() {
    try {
      const r = w.current(),
        current = p.current();
      if (
        w.project()?.id !== owner ||
        w.selected() !== id ||
        w.responseTab() !== "响应示例" ||
        !r ||
        w.mode() !== "调试" ||
        (!p.add && (key !== current?.key || original !== current?.row))
      )
        throw Error("示例或接口已变化，请重新打开");
      const next = prepareDebugExampleMetadata(r, original, name(), status()),
        rows = [...(r.examples || [])];
      let index = original ? rows.indexOf(original) : -1;
      if (original) {
        if (index < 0) throw Error("示例已变化，请重新打开");
        w.exampleDrafts.keepExample(original);
        rows[index] = next;
      } else {
        index = rows.length;
        rows.push(next);
      }
      w.edit({ examples: rows });
      if (!p.add || !current) p.select(String(index));
      open.set(false);
    } catch (e) {
      error.set((e as Error).message);
    }
  }
  effect(() => {
    if (!open()) return;
    projectFormDepth.set(untracked(projectFormDepth) + 1);
    cleanup(() =>
      projectFormDepth.set(Math.max(0, untracked(projectFormDepth) - 1)),
    );
    cleanup(
      keymap.bind(
        { "mod+s": apply, escape: () => open.set(false) },
        { scope: "app", when: "always", overFocused: true },
      ),
    );
  });
  return (
    <Popover
      open={open()}
      onOpenChange={(e) => (e.open ? w.act(begin) : open.set(false))}
      align="start"
      offset={5}
      trigger={
        <View
          testID={p.add ? "example-add" : "example-edit"}
          accessibilityLabel={p.add ? "新建期望" : "编辑响应示例"}
          style={{
            ...row,
            height: 26,
            paddingHorizontal: windowSize().width <= 760 ? 5 : 8,
            borderWidth: 1,
            borderColor: "transparent",
            borderRadius: 4,
            cursor: "pointer",
          }}
          hoverStyle={{ backgroundColor: colors().hover }}
        >
          <Label color={p.add ? colors().green : colors().secondary}>
            {p.add ? "＋ 新建期望" : "编辑"}
          </Label>
        </View>
      }
      popupStyle={{
        width: Math.min(280, windowSize().width - 16),
        padding: 12,
        borderWidth: 1,
        borderColor: colors().line,
        borderRadius: 5,
        backgroundColor: colors().bg,
        boxShadow: colors().shadow,
      }}
    >
      <View style={{ gap: 8 }}>
        <View style={row}>
          <Label style={{ width: 62 }}>名称</Label>
          <Field
            id="example-name"
            label="示例名称"
            value={name()}
            change={name.set}
            bind={(v) => (field = v)}
            style={{ height: 37, flex: 1 }}
          />
        </View>
        <View style={row}>
          <Label style={{ width: 62 }}>状态码</Label>
          <Field
            id="example-status"
            label="示例状态码"
            value={status()}
            change={status.set}
            style={{ height: 37, flex: 1 }}
          />
        </View>
        <If when={!!error()}>
          {() => (
            <Label wrap color={colors().red}>
              {error()}
            </Label>
          )}
        </If>
        <View style={{ ...row, gap: 6, justifyContent: "flex-end" }}>
          <Button
            label="取消"
            outline
            style={{ height: 35, minWidth: 52 }}
            onPress={() => open.set(false)}
          />
          <Button
            id="example-apply"
            label="确定"
            style={{ height: 35, minWidth: 52 }}
            primary
            onPress={apply}
          />
        </View>
      </View>
    </Popover>
  );
}

export function GraphQLExamples(p: { w: Workspace }) {
  return (
    <Scroll style={{ flex: 1 }}>
      <View style={{ gap: 12, paddingVertical: 13 }}>
        <If when={!(p.w.current()?.examples || []).length}>
          {() => <Label color={colors().muted}>在 Mock 页添加响应示例</Label>}
        </If>
        <Each of={(p.w.current()?.examples || []) as RecordData[]}>
          {(example) => (
            <View style={{ gap: 8 }}>
              <Label bold>
                {example().name} · {example().status}
              </Label>
              <Text
                style={{
                  userSelect: "text",
                  fontFamily: "monospace",
                  fontSize: points(13),
                  color: colors().text,
                }}
              >
                {String(example().body ?? "")}
              </Text>
            </View>
          )}
        </Each>
      </View>
    </Scroll>
  );
}
export function DebugExamples(p: { w: Workspace }) {
  const w = p.w,
    id = w.selected(),
    r = () => w.current()!,
    rows = (): RecordData[] => r().examples || [];
  const selected = signal(w.exampleSelections.get(id) || ""),
    version = signal(0),
    width = signal(850);
  const state = (): { choices: RecordData[]; current?: RecordData } => {
    void version();
    const key = selected();
    return debugExampleChoices(
      r(),
      /^\d+$/.test(key) ? rows()[Number(key)] : key || undefined,
    );
  };
  const current = () => state().current,
    rowData = () => current()?.row;
  const editable = () => editableDebugExample(r(), rowData()),
    preset = () =>
      !rowData() && editableDebugExamplePreset(r(), current()?.key),
    author = () => ordinaryExampleDraft(r());
  const invalid = () => {
    void version();
    return w.exampleDrafts.read(rowData());
  };
  function select(key: string) {
    w.exampleSelections.set(id, key);
    selected.set(key);
  }
  function body(value: string) {
    const slot = current();
    if (!slot || (!editable() && !preset())) return;
    const original = slot.row,
      key = w.editExampleBody(original, slot.key, value);
    if (key !== undefined) select(key);
    version.set(version() + 1);
  }
  function undo() {
    const old = rowData();
    if (old && w.exampleDrafts.read(old)) {
      w.retractExampleBody(old);
      version.set(version() + 1);
    }
  }
  const compact = () => windowSize().width <= 760 || width() < 470;
  const sizes = signal<Record<string, number>>({}),
    refs = new Map<string, any>();
  function measure(key: string, size: number) {
    if (sizes()[key] !== size) sizes.set({ ...sizes(), [key]: size });
  }
  function move(from: string, key: string) {
    const next = adjacentTab(
      state().choices.map((v) => v.key),
      from,
      key,
    );
    if (!next) return;
    select(next);
    refs.get(next)?.focus();
    refs
      .get(next)
      ?.reveal({ horizontal: "nearest", vertical: "nearest", animated: false });
  }
  const choiceWidth = () =>
    state().choices.reduce(
      (n, v, i) => n + (i ? 6 : 0) + (sizes()[v.key] || 50),
      0,
    );
  const height = signal(160);
  function resize(value: number) {
    height.set(Math.max(160, Math.min(2400, Math.round(value))));
  }
  let startHeight = 160;
  const drag = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: () => {
      startHeight = height();
    },
    onPanResponderMove: (_e, g) => resize(startHeight + g.dy),
    onPanResponderRelease: (_e, g) => resize(startHeight + g.dy),
  });
  return (
    <Scroll style={{ flex: 1 }}>
      <View
        onLayout={(e) => width.set(e.bounds.size.width)}
        style={{ gap: 12, paddingTop: 13, paddingBottom: 10 }}
      >
        <View
          style={{
            ...row,
            gap: compact() ? 4 : 6,
            flexWrap: compact() ? "wrap" : "nowrap",
          }}
        >
          <Scroll
            horizontal
            scrollbar={false}
            style={{
              width: compact()
                ? "100%"
                : Math.min(520, width() * 0.65, choiceWidth()),
              minWidth: 0,
              height: 26,
              flexShrink: 1,
            }}
          >
            <View
              role="tablist"
              accessibilityLabel="期望响应示例"
              style={{ ...row, gap: 6 }}
            >
              <Each of={state().choices} key={(v) => v.key}>
                {(item) => (
                  <View
                    onLayout={(e) => measure(item().key, e.bounds.size.width)}
                  >
                    <Button
                      id={"example-choice-" + item().key}
                      bind={(v) => refs.set(item().key, v)}
                      tabStop={current()?.key === item().key}
                      onKey={(key) => move(item().key, key)}
                      label={item().name}
                      role="tab"
                      selected={current()?.key === item().key}
                      style={{
                        height: 26,
                        paddingHorizontal: compact() ? 5 : 8,
                        maxWidth: 190,
                        borderWidth: 1,
                        borderColor:
                          current()?.key === item().key
                            ? colors().line
                            : "transparent",
                        backgroundColor:
                          current()?.key === item().key
                            ? colors().panel
                            : "transparent",
                      }}
                      onPress={() => select(item().key)}
                    />
                  </View>
                )}
              </Each>
            </View>
          </Scroll>
          <If when={author() && !!current() && (!rowData() || editable())}>
            {() => <Metadata w={w} current={current} select={select} />}
          </If>
          <If when={author()}>
            {() => <Metadata w={w} add current={current} select={select} />}
          </If>
          <If when={editable() && editableMedia(rowData())}>
            {() => (
              <Label color={colors().muted} size={12}>
                {editableMedia(rowData()) === "json" ? "JSON" : "纯文本"} ·{" "}
                {rowData().status}
              </Label>
            )}
          </If>
        </View>
        <View
          style={{
            width:
              windowSize().width <= 760 ? "100%" : Math.max(120, width() - 42),
            height: height(),
          }}
        >
          <Field
            id="debug-example-body"
            label="响应示例正文"
            multiline
            readonly={!editable() && !preset()}
            value={invalid()?.body ?? rowData()?.body ?? ""}
            placeholder={
              rowData()
                ? ""
                : preset()
                  ? "输入正文以创建示例草稿（纯文本）。"
                  : author()
                    ? "响应示例已达到数量上限。"
                    : "没有可显示的示例。"
            }
            change={body}
            cancel={invalid() ? undo : undefined}
            style={{
              height: "100%",
              fontFamily: "monospace",
              paddingHorizontal: 10,
              paddingVertical: 8,
              borderColor: invalid() ? colors().red : colors().line,
            }}
          />
          <View
            {...drag.panHandlers}
            testID="example-resize"
            role="adjustable"
            accessibilityLabel="响应示例正文高度"
            accessibilityValue={{
              min: 160,
              max: 2400,
              now: height(),
              text: height() + " 像素",
            }}
            focusable
            captureKeys={["ArrowUp", "ArrowDown", "Home"]}
            onKeyDown={(e) => {
              if (e.key === "Home") resize(160);
              else if (e.key === "ArrowUp" || e.key === "ArrowDown")
                resize(height() + (e.key === "ArrowDown" ? 16 : -16));
            }}
            style={{
              position: "absolute",
              right: 1,
              bottom: 1,
              width: 14,
              height: 14,
              alignItems: "flex-end",
              justifyContent: "flex-end",
              cursor: "ns-resize",
            }}
            focusVisibleStyle={{ outlineWidth: 2, outlineColor: colors().blue }}
          >
            <View
              style={{
                position: "absolute",
                right: 2,
                bottom: 3,
                width: 8,
                height: 1,
                backgroundColor: colors().muted,
                transform: [{ rotate: "-45deg" }],
              }}
            />
            <View
              style={{
                position: "absolute",
                right: 1,
                bottom: 2,
                width: 4,
                height: 1,
                backgroundColor: colors().muted,
                transform: [{ rotate: "-45deg" }],
              }}
            />
          </View>
        </View>
        <If when={invalid()}>
          {() => (
            <View style={{ ...row, flexWrap: "wrap", gap: 6 }}>
              <Label wrap color={colors().red}>
                {invalid().message}
              </Label>
              <Button label="撤回正文修改" onPress={undo} />
            </View>
          )}
        </If>
        <If when={rowData() && !editable()}>
          {() => (
            <Label wrap color={colors().muted}>
              此示例只读。请在原响应定义或 Mock 页编辑，以保留来源和媒体信息。
            </Label>
          )}
        </If>
      </View>
    </Scroll>
  );
}
