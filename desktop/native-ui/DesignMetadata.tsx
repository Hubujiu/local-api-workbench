import {
  Scroll,
  View,
  cleanup,
  effect,
  signal,
  windowSize,
  type ScrollEvent,
  type WheelEvent,
} from "nsh";
import { Input, TextView } from "nsh/base";
import { documentTextEditor } from "./document-edit";
import { markdownTools } from "../../public/design-markdown.js";
import {
  Button,
  Choice,
  Field,
  Glyph,
  Label,
  colors,
  points,
  row,
} from "./controls";
import { DesignImportNotes } from "./DesignImportNotes";
import { ShareCheck } from "./SharePicker";
import type { Workspace, RecordData } from "./workspace";

export function DesignHeading(p: { label: string; icon: string }) {
  return (
    <View style={{ ...row, gap: 6, minHeight: 22 }}>
      <View
        style={{
          width: 20,
          height: 20,
          borderWidth: 1,
          borderRadius: 4,
          borderColor: colors().line,
          backgroundColor: colors().panel,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Glyph name={p.icon} size={14} color={colors().blue} />
      </View>
      <Label size={14}>{p.label}</Label>
    </View>
  );
}

export function DesignMetadata(p: {
  w: Workspace;
  scrollCanvas: (dy: number) => void;
}) {
  const w = p.w,
    r = () => w.current()!,
    narrow = () => windowSize().width < 650;
  const opened = signal(false),
    linked = signal(true),
    inputHeight = signal(100);
  let id = "",
    input: any,
    selection = { start: 0, end: 0 },
    focusTimer: ReturnType<typeof setTimeout> | undefined;
  const markdown = documentTextEditor(
    () => r()?.description || "",
    (value) => w.edit({ description: value }),
    () =>
      opened() &&
      w.current()?.id === id &&
      w.pane() === "apis" &&
      w.mode() === "设计",
    selection,
    (range) => {
      selection = range;
    },
  );
  type Pane = "source" | "preview";
  const panes: Record<
    Pane,
    { ref: any; y: number; max: number; wanted: number | null }
  > = {
    source: { ref: null, y: 0, max: 0, wanted: null },
    preview: { ref: null, y: 0, max: 0, wanted: null },
  };
  let scrollTimer: ReturnType<typeof setTimeout> | undefined;
  cleanup(() => {
    if (scrollTimer) clearTimeout(scrollTimer);
    if (focusTimer) clearTimeout(focusTimer);
  });
  effect(() => {
    const next = r()?.id;
    if (!next || id === next) return;
    id = next;
    const prior = w.descriptionViews.get(id);
    opened.set(prior?.open ?? !!r().description);
    linked.set(prior?.linked ?? true);
    selection = { start: 0, end: 0 };
    markdown.reset(selection);
    inputHeight.set(100);
    for (const key of ["source", "preview"] as const) {
      const pane = panes[key];
      pane.wanted = null;
      pane.y = (key === "source" ? prior?.sourceTop : prior?.previewTop) || 0;
      pane.max = 0;
    }
    restoreScroll();
  });
  function restoreScroll() {
    if (scrollTimer) clearTimeout(scrollTimer);
    const current = id;
    scrollTimer = setTimeout(() => {
      if (current !== id || !opened()) return;
      for (const pane of Object.values(panes)) {
        pane.wanted = pane.y;
        pane.ref?.scrollTo({ y: pane.y, animated: false });
      }
    }, 55);
  }
  function remember() {
    w.descriptionViews.set(id, {
      open: opened(),
      linked: linked(),
      sourceTop: panes.source.y,
      previewTop: panes.preview.y,
    });
  }
  function onScroll(key: Pane, e: ScrollEvent) {
    const pane = panes[key],
      other = panes[key === "source" ? "preview" : "source"];
    pane.y = e.offset.y;
    remember();
    pane.max = Math.max(0, e.contentSize.height - e.size.height);
    if (pane.wanted !== null) {
      const intended = pane.wanted;
      pane.wanted = null;
      if (Math.abs(pane.y - intended) < 2) return;
    }
    if (!linked() || !pane.max || !other.max) return;
    const y = Math.max(0, Math.min(other.max, (pane.y / pane.max) * other.max));
    if (Math.abs(other.y - y) < 2) return;
    other.wanted = y;
    other.ref?.scrollTo({ y, animated: false });
  }
  function sourceWheel(e: WheelEvent) {
    if (e.modifiers.control || Math.abs(e.delta.x) > Math.abs(e.delta.y))
      return;
    const delta = e.delta.y * (e.deltaMode === "lines" ? points(18) * 3 : 1);
    const pane = panes.source;
    const y = Math.max(0, Math.min(pane.max, pane.y + delta));
    const remainder = delta - (y - pane.y);
    if (y !== pane.y) {
      pane.y = y;
      pane.ref?.scrollTo({ y, animated: false });
    }
    if (Math.abs(remainder) > 1) p.scrollCanvas(remainder);
  }
  function top() {
    for (const p of Object.values(panes)) {
      p.wanted = 0;
      p.ref?.scrollTo({ y: 0, animated: false });
    }
  }
  function focusRange(start: number, end = start) {
    if (focusTimer) clearTimeout(focusTimer);
    const owner = id;
    focusTimer = setTimeout(() => {
      if (w.current()?.id === owner && opened()) {
        input?.focus();
        input?.setSelection(start, end);
      }
    }, 45);
  }
  function toggle() {
    opened.set(!opened());
    remember();
    if (opened()) {
      focusRange(selection.start, selection.end);
      restoreScroll();
    }
  }
  const servers = () => [
    { value: "", label: "完整 URL 直连 / 相对路径继承目录" },
    ...(w.project()?.servers || []).map((v: RecordData) => ({
      value: v.id,
      label: v.name,
    })),
  ];
  return (
    <View style={{ gap: 24 }}>
      <If when={r()?.importNotes?.length || r()?.importedScriptTasks}>
        {() => (
          <Each of={[r()]} key={(v) => v.id}>
            {(v) => <DesignImportNotes request={v()} />}
          </Each>
        )}
      </If>
      <View
        style={{
          ...row,
          alignItems: "stretch",
          gap: 12,
          flexDirection: narrow() ? "column" : "row",
        }}
      >
        <View style={{ flex: narrow() ? undefined : 1, gap: 6 }}>
          <Label color={colors().muted}>目录</Label>
          <Field
            label="接口目录"
            placeholder="根目录"
            value={r().folder || ""}
            change={(folder) => w.edit({ folder })}
          />
        </View>
        <View style={{ flex: narrow() ? undefined : 1, gap: 6 }}>
          <Label color={colors().muted}>绑定服务</Label>
          <Choice
            label="绑定服务"
            options={servers()}
            value={r().serviceId || ""}
            change={(serviceId) => w.edit({ serviceId })}
            style={{
              height: 32,
              justifyContent: "space-between",
              borderWidth: 1,
              borderColor: colors().line,
            }}
          />
        </View>
      </View>
      <View style={{ gap: 9 }}>
        <DesignHeading label="详细说明" icon="▧" />
        <View
          style={{
            borderWidth: 1,
            borderColor: colors().line,
            borderRadius: 4,
            overflow: "hidden",
          }}
        >
          <If
            when={opened()}
            else={
              <Button
                id="open-design-description"
                label="＋ 添加详细说明"
                expanded={false}
                color={colors().blue}
                onPress={toggle}
              />
            }
          >
            {() => (
              <View>
                <View
                  style={{
                    ...row,
                    height: 32,
                    backgroundColor: colors().top,
                    borderBottomWidth: 1,
                    borderColor: colors().line,
                  }}
                >
                  <Scroll horizontal style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ ...row, gap: 3, paddingHorizontal: 8 }}>
                      <Each of={markdownTools}>
                        {(tool) => (
                          <Button
                            title={tool()[2]}
                            icon={"markdown/" + tool()[0]}
                            size={14}
                            style={{
                              width: narrow() ? 26 : 31,
                              height: 28,
                              paddingHorizontal: 0,
                            }}
                            onPress={() => markdown.format(tool()[0])}
                          />
                        )}
                      </Each>
                    </View>
                  </Scroll>
                  <Button
                    label="收起"
                    expanded={true}
                    color={colors().blue}
                    onPress={toggle}
                  />
                </View>
                <View style={{ flexDirection: narrow() ? "column" : "row" }}>
                  <Scroll
                    testID="design-markdown-source"
                    ref={(v) => (panes.source.ref = v)}
                    onScroll={(e) => onScroll("source", e)}
                    style={{
                      height: 100,
                      maxHeight: 100,
                      flex: narrow() ? undefined : 1,
                      minWidth: 0,
                      borderRightWidth: narrow() ? 0 : 1,
                      borderColor: colors().line,
                    }}
                  >
                    <Input
                      multiline
                      ref={(v) => {
                        input = v;
                        markdown.bind(v);
                      }}
                      accessibilityLabel="接口详细说明"
                      testID="design-description"
                      autoCapitalize="none"
                      autoCorrect={false}
                      value={r().description || ""}
                      onChange={(e) => markdown.change(e.value)}
                      onFocus={() => markdown.focused.set(true)}
                      onBlur={() => markdown.focused.set(false)}
                      onSelectionChange={(e) => markdown.select(e.start, e.end)}
                      onWheel={sourceWheel}
                      onContentSizeChange={(e) => {
                        const h = Math.max(100, Math.ceil(e.size.height) + 16);
                        panes.source.max = Math.max(0, h - 100);
                        if (h !== inputHeight()) inputHeight.set(h);
                      }}
                      style={{
                        minHeight: inputHeight(),
                        flexShrink: 0,
                        height: inputHeight(),
                        fontFamily: "monospace",
                        fontSize: points(13),
                        color: colors().text,
                        padding: 8,
                        backgroundColor: colors().bg,
                      }}
                    />
                  </Scroll>
                  <Scroll
                    ref={(v) => (panes.preview.ref = v)}
                    testID="design-markdown-preview"
                    accessibilityLabel="说明预览"
                    focusable
                    onScroll={(e) => onScroll("preview", e)}
                    style={{
                      height: 100,
                      maxHeight: 100,
                      minWidth: 0,
                      flex: narrow() ? undefined : 1,
                      borderTopWidth: narrow() ? 1 : 0,
                      borderColor: colors().line,
                      padding: 8,
                    }}
                  >
                    <View
                      onLayout={(e) => {
                        panes.preview.max = Math.max(
                          0,
                          e.bounds.size.height + 16 - 100,
                        );
                      }}
                    >
                      <TextView
                        markdown={r().description || ""}
                        options={{ html: false }}
                        selectable
                        links="report"
                        styles={{
                          root: {
                            color: colors().text,
                            fontSize: points(13),
                            lineHeight: points(20),
                          },
                        }}
                      />
                    </View>
                  </Scroll>
                </View>
                <View
                  style={{
                    ...row,
                    gap: 4,
                    minHeight: 24,
                    paddingHorizontal: 6,
                    borderTopWidth: 1,
                    borderColor: colors().line,
                  }}
                >
                  <Label size={12} color={colors().muted} style={{ flex: 1 }}>
                    {"字数 " +
                      Array.from(r().description || "").length +
                      "　行数 " +
                      (r().description || "").split(/\r\n?|\n/).length}
                  </Label>
                  <ShareCheck
                    label="同步滚动"
                    on={linked()}
                    change={() => {
                      linked.set(!linked());
                      remember();
                    }}
                  />
                  <Label size={12} color={colors().muted}>
                    同步滚动
                  </Label>
                  <Button
                    label="回到顶部"
                    size={12}
                    style={{ height: 22, paddingHorizontal: 5 }}
                    onPress={top}
                  />
                </View>
              </View>
            )}
          </If>
        </View>
      </View>
    </View>
  );
}
