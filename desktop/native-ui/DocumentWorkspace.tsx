import {
  cleanup,
  effect,
  Scroll,
  signal,
  View,
  windowSize,
  type ScrollEvent,
  type WheelEvent,
} from "nsh";
import { Checkbox, Input } from "nsh/base";
import { markdownTools } from "../../public/design-markdown.js";
import { documentCounts } from "../../public/workspace-document-model.js";
import { mirroredScrollTop } from "../../public/workspace-scroll-model.js";
import {
  Button,
  Field,
  Glyph,
  Label,
  caption,
  colors,
  points,
  row,
} from "./controls";
import { DocumentPreview } from "./DocumentPreview";
import { DocumentSettings } from "./DocumentSettings";
import { documentTextEditor } from "./document-edit";
import { openSavedShare } from "./share-data";
import type { RecordData, Workspace } from "./workspace";

const tools = markdownTools.flatMap((t) =>
  t[0] === "link" ? [t, ["image", "", "插入本地图片"]] : [t],
);
export function DocumentWorkspace(p: { w: Workspace; id: string }) {
  const w = p.w,
    id = p.id,
    owner = w.project()?.id,
    doc = () => w.documentById(id);
  const prior = w.documentViews.get(id) || {},
    editing = signal(!!prior.editing),
    linked = signal(prior.linked !== false),
    settings = signal(false);
  const text = () => String(doc()?.content ?? ""),
    preview = signal(text()),
    frame = signal({ width: 600, height: 650 }),
    head = signal(35),
    contentHeight = signal(0),
    sourceHeight = signal(0);
  let mounted = true,
    toggleButton: any,
    settingsButton: any,
    imageButton: any;
  const active = () =>
    mounted &&
    w.pane() === "docs" &&
    w.documentId() === id &&
    w.project()?.id === owner &&
    !!doc();
  const remember = (patch: Partial<typeof prior>) =>
    w.documentViews.set(id, { ...w.documentViews.get(id), ...patch });
  const editor = documentTextEditor(
    text,
    (content) => {
      if (doc() && content !== text()) w.editDocument(doc()!, { content });
    },
    () => active() && editing() && !settings(),
    { start: prior.start || 0, end: prior.end || 0 },
    (r) => remember(r),
  );
  type Pane = "source" | "preview";
  const panes: Record<
    Pane,
    {
      ref: any;
      top: number;
      body: number;
      height: number;
      expected: number | null;
    }
  > = {
    source: {
      ref: null,
      top: prior.sourceTop || 0,
      body: 0,
      height: 0,
      expected: null,
    },
    preview: {
      ref: null,
      top: prior.previewTop || 0,
      body: 0,
      height: 0,
      expected: null,
    },
  };
  const range = (key: Pane) => Math.max(0, panes[key].body - panes[key].height);
  function move(key: Pane, top: number) {
    const pane = panes[key];
    pane.expected = top;
    pane.top = top;
    pane.ref?.scrollTo({ y: top, animated: false });
    remember(key === "source" ? { sourceTop: top } : { previewTop: top });
  }
  function mirror(key: Pane) {
    if (!editing() || !linked() || !range(key)) return;
    const other = key === "source" ? "preview" : "source",
      y = mirroredScrollTop(panes[key].top, range(key), range(other));
    if (Math.abs(y - panes[other].top) > 1) move(other, y);
  }
  function scrolled(key: Pane, e: ScrollEvent) {
    if (!active()) return;
    const pane = panes[key],
      expected = pane.expected;
    pane.height = e.size.height;
    pane.body = e.contentSize.height;
    pane.top = e.offset.y;
    pane.expected = null;
    remember(
      key === "source" ? { sourceTop: pane.top } : { previewTop: pane.top },
    );
    if (expected === null || Math.abs(expected - pane.top) > 1) mirror(key);
  }
  function wheel(e: WheelEvent) {
    if (e.modifiers.control || Math.abs(e.delta.x) > Math.abs(e.delta.y))
      return;
    const y = Math.max(
      0,
      Math.min(
        range("source"),
        panes.source.top +
          e.delta.y * (e.deltaMode === "lines" ? points(21) * 3 : 1),
      ),
    );
    if (y !== panes.source.top) {
      move("source", y);
      mirror("source");
    }
  }
  let restoreTimer: ReturnType<typeof setTimeout> | undefined;
  function restore(focus = false) {
    if (restoreTimer) clearTimeout(restoreTimer);
    restoreTimer = setTimeout(() => {
      if (!active()) return;
      if (editing()) move("source", panes.source.top);
      move("preview", panes.preview.top);
      if (focus) {
        if (editing()) editor.focus();
        else toggleButton?.focus();
      }
    }, 65);
  }
  cleanup(() => {
    mounted = false;
    if (restoreTimer) clearTimeout(restoreTimer);
  });
  restore(!!prior.focusSource);
  if (prior.focusSource) remember({ focusSource: false });
  effect(() => {
    const content = text();
    if (!editing() || content === preview()) {
      preview.set(content);
      return;
    }
    const t = setTimeout(() => {
      if (active() && text() === content) {
        preview.set(content);
      }
    }, 120);
    cleanup(() => clearTimeout(t));
  });
  const status = () =>
    w
      .project()
      ?.settings?.statuses?.find((s: RecordData) => s.id === doc()?.statusId)
      ?.name || (doc()?.statusId ? "已删除状态" : "");
  const small = () => windowSize().width <= 680,
    wide = () => windowSize().width >= 1240;
  const top = () => (small() ? 16 : wide() ? 42 : 50),
    bottom = () => (small() ? 16 : wide() && editing() ? 39 : 22);
  const available = () =>
    Math.max(
      editing() ? 300 : 130,
      frame().height - top() - bottom() - head() - 12,
    );
  function toggle() {
    editing.set(!editing());
    remember({ editing: editing() });
    preview.set(text());
    restore(true);
  }
  function previewPane() {
    return (
      <Scroll
        testID="workspace-document-preview"
        accessibilityLabel="文档预览"
        focusable
        ref={(v) => {
          panes.preview.ref = v;
        }}
        captureKeys={["PageDown", "PageUp", "Home", "End"]}
        onKeyDown={(e) => {
          if (
            e.modifiers.control ||
            e.modifiers.platform ||
            e.modifiers.shift ||
            e.modifiers.alt
          )
            return;
          const pane = panes.preview,
            step = Math.max(1, pane.height * 0.875);
          const target = (
            {
              PageDown: pane.top + step,
              PageUp: pane.top - step,
              Home: 0,
              End: range("preview"),
            } as Record<string, number>
          )[e.key];
          if (target !== undefined) {
            move("preview", Math.max(0, Math.min(range("preview"), target)));
            mirror("preview");
          }
        }}
        onLayout={(e) => {
          panes.preview.height = e.bounds.size.height;
        }}
        onScroll={(e) => scrolled("preview", e)}
        style={{ flex: 1, minHeight: 0, minWidth: 0 }}
      >
        <View
          onLayout={(e) => {
            panes.preview.body = e.bounds.size.height;
            if (editing()) mirror("source");
          }}
          style={{
            paddingHorizontal: 12,
            paddingTop: wide() && !editing() ? 25 : wide() ? 12 : 8,
            paddingBottom: 12,
          }}
        >
          <DocumentPreview source={preview()} error={w.say} />
        </View>
      </Scroll>
    );
  }
  const actionStyle = { height: 35, paddingHorizontal: 12 };
  return (
    <View
      style={{
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        backgroundColor: colors().bg,
      }}
    >
      <Scroll
        testID="document-workspace"
        accessibilityLabel="本地 Markdown 文档"
        onLayout={(e) => {
          const s = e.bounds.size;
          if (s.width !== frame().width || s.height !== frame().height)
            frame.set(s);
        }}
        style={{ flex: 1, minHeight: 0, minWidth: 0 }}
      >
        <View
          style={{
            paddingHorizontal: small() ? 12 : 16,
            paddingTop: top(),
            paddingBottom: bottom(),
            gap: 12,
          }}
        >
          <View
            onLayout={(e) => {
              if (head() !== e.bounds.size.height)
                head.set(e.bounds.size.height);
            }}
            style={{ ...row, flexWrap: "wrap", gap: 8, minHeight: 32 }}
          >
            <View
              style={{
                ...row,
                flexGrow: 1,
                flexShrink: 1,
                minWidth: Math.min(155, frame().width - 28),
                gap: 8,
              }}
            >
              <If
                when={editing()}
                else={
                  <Label size={23} bold wrap style={{ flexShrink: 1 }}>
                    {doc()?.title || "未命名文档"}
                  </Label>
                }
              >
                {() => (
                  <Field
                    id="workspace-document-title"
                    label="文档标题"
                    value={doc()?.title || ""}
                    change={(title) =>
                      doc() && w.editDocument(doc()!, { title })
                    }
                    style={{
                      flex: 1,
                      minWidth: 0,
                      height: 30,
                      fontSize: 16,
                      borderWidth: 0,
                      paddingHorizontal: 0,
                      backgroundColor: "transparent",
                    }}
                  />
                )}
              </If>
              <If when={status()}>
                {() => (
                  <Label color={colors().muted} size={12}>
                    {status()}
                  </Label>
                )}
              </If>
            </View>
            <View
              style={{ ...row, flexWrap: "wrap", maxWidth: "100%", gap: 8 }}
            >
              <If when={!w.unlistedDocuments().includes(id)}>
                {() => (
                  <Button
                    id="workspace-document-share"
                    label={caption("分享")}
                    outline
                    style={actionStyle}
                    onPress={() =>
                      w.act(() => openSavedShare(w, "document", id, active))
                    }
                  />
                )}
              </If>
              <Button
                id="workspace-document-settings"
                label="文档设置"
                outline
                bind={(v) => (settingsButton = v)}
                style={actionStyle}
                onPress={() => settings.set(true)}
              />
              <Button
                id="workspace-document-toggle"
                label={caption(editing() ? "预览" : "编辑")}
                outline
                bind={(v) => (toggleButton = v)}
                style={actionStyle}
                onPress={toggle}
              />
              <Button
                id="workspace-document-save"
                label="保存项目"
                primary
                style={{ ...actionStyle, minWidth: 78 }}
                disabled={w.saving()}
                onPress={() => w.act(w.save)}
              />
            </View>
          </View>
          <If
            when={editing()}
            else={
              <View style={{ height: available(), minHeight: 0 }}>
                {previewPane()}
              </View>
            }
          >
            {() => (
              <View
                style={{
                  height: available(),
                  minHeight: 300,
                  minWidth: 0,
                  borderWidth: 1,
                  borderRadius: 4,
                  borderColor: colors().line,
                  overflow: "hidden",
                }}
              >
                <View
                  accessibilityLabel="文档格式工具"
                  testID="workspace-document-toolbar"
                  style={{
                    ...row,
                    flexWrap: "wrap",
                    paddingHorizontal: 12,
                    backgroundColor: colors().top,
                  }}
                >
                  <Each of={tools} key={(t) => t[0]}>
                    {(t) => (
                      <Button
                        id={"document-tool-" + t()[0]}
                        title={t()[2]}
                        icon={"markdown/" + t()[0]}
                        size={15}
                        bind={(v) => {
                          if (t()[0] === "image") imageButton = v;
                        }}
                        style={{ width: 36, height: 32, paddingHorizontal: 0 }}
                        onPress={() =>
                          t()[0] === "image"
                            ? w.act(() =>
                                editor.image(() => imageButton?.focus()),
                              )
                            : editor.format(t()[0])
                        }
                      />
                    )}
                  </Each>
                </View>
                <View
                  style={{
                    flex: 1,
                    minHeight: 0,
                    minWidth: 0,
                    flexDirection: small() ? "column" : "row",
                  }}
                >
                  <Scroll
                    testID="workspace-document-source"
                    ref={(v) => (panes.source.ref = v)}
                    onLayout={(e) => {
                      panes.source.height = e.bounds.size.height;
                      if (sourceHeight() !== panes.source.height)
                        sourceHeight.set(panes.source.height);
                    }}
                    onScroll={(e) => scrolled("source", e)}
                    style={{
                      flex: 1,
                      minHeight: 0,
                      minWidth: 0,
                      borderRightWidth: small() ? 0 : 1,
                      borderBottomWidth: small() ? 1 : 0,
                      borderColor: colors().line,
                    }}
                  >
                    <Input
                      multiline
                      testID="workspace-document-text"
                      accessibilityLabel="Markdown 正文"
                      ref={editor.bind}
                      autoCapitalize="none"
                      autoCorrect={false}
                      value={text()}
                      onChange={(e) => editor.change(e.value)}
                      onSelectionChange={(e) => editor.select(e.start, e.end)}
                      onFocus={() => editor.focused.set(true)}
                      onBlur={() => editor.focused.set(false)}
                      onWheel={wheel}
                      onContentSizeChange={(e) => {
                        const h = Math.ceil(e.size.height) + 32;
                        if (contentHeight() !== h) contentHeight.set(h);
                        panes.source.body = Math.max(h, panes.source.height);
                      }}
                      style={{
                        height: Math.max(
                          contentHeight(),
                          sourceHeight() || (small() ? 155 : available() - 64),
                        ),
                        flexShrink: 0,
                        fontSize: points(14),
                        fontFamily: "monospace",
                        lineHeight: points(22),
                        color: colors().text,
                        backgroundColor: colors().bg,
                        paddingHorizontal: 20,
                        paddingVertical: 16,
                      }}
                    />
                  </Scroll>
                  {previewPane()}
                </View>
                <View
                  style={{
                    ...row,
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    minHeight: 26,
                    paddingHorizontal: 12,
                    paddingLeft: 16,
                    borderTopWidth: 1,
                    borderColor: colors().line,
                  }}
                >
                  <Label
                    id="workspace-document-count"
                    size={12}
                    color={colors().muted}
                  >
                    {documentCounts(text())}
                  </Label>
                  <View style={{ ...row, gap: 12 }}>
                    <Checkbox
                      accessibilityLabel="同步滚动"
                      checked={linked()}
                      indicator={
                        linked() ? (
                          <Glyph name="check" size={10} color="#fff" />
                        ) : undefined
                      }
                      onChange={() => {
                        linked.set(!linked());
                        remember({ linked: linked() });
                      }}
                      style={{ ...row, gap: 4, height: 23 }}
                      indicatorStyle={{
                        width: 13,
                        height: 13,
                        alignItems: "center",
                        justifyContent: "center",
                        borderWidth: 1,
                        borderColor: linked() ? colors().blue : colors().edge,
                        borderRadius: 3,
                        backgroundColor: linked() ? colors().blue : colors().bg,
                      }}
                    >
                      <Label size={12} color={colors().muted}>
                        同步滚动
                      </Label>
                    </Checkbox>
                    <Button
                      label="回到顶部"
                      size={12}
                      color={colors().muted}
                      style={{ height: 22, paddingHorizontal: 4 }}
                      onPress={() => {
                        move("source", 0);
                        move("preview", 0);
                      }}
                    />
                  </View>
                </View>
              </View>
            )}
          </If>
        </View>
      </Scroll>
      <If when={settings() && doc()}>
        {() => (
          <DocumentSettings
            w={w}
            doc={doc()!}
            close={() => {
              settings.set(false);
              setTimeout(() => {
                if (active()) settingsButton?.focus();
              }, 0);
            }}
          />
        )}
      </If>
    </View>
  );
}
