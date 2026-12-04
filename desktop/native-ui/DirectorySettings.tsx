import {
  cleanup,
  computed,
  effect,
  keymap,
  Scroll,
  signal,
  View,
  type ScrollEvent,
  type WheelEvent,
} from "nsh";
import { Checkbox, Input } from "nsh/base";
import { directoryOptions } from "../../public/folder-tree.js";
import { markdownTools } from "../../public/design-markdown.js";
import { documentCounts } from "../../public/workspace-document-model.js";
import { mirroredScrollTop } from "../../public/workspace-scroll-model.js";
import { documentTextEditor } from "./document-edit";
import { DocumentPreview } from "./DocumentPreview";
import { directoryDetails, editDirectoryDetails } from "./directory-scopes";
import type { DirectoryListState } from "./directory-list-state";
import {
  Button,
  Glyph,
  Label,
  MenuChoice,
  caption,
  colors,
  points,
  row,
} from "./controls";
import type { RecordData, Workspace } from "./workspace";

const tools = markdownTools.flatMap((tool) =>
  tool[0] === "link" ? [tool, ["image", "", "插入本地图片"]] : [tool],
);
const layouts = [
  { value: "source", label: "仅编辑", icon: "helper-pane-right" },
  { value: "both", label: "双栏", icon: "helper-rail-left" },
  { value: "preview", label: "仅预览", icon: "▧" },
] as const;

export function DirectorySettings(p: {
  w: Workspace;
  path: string;
  state: DirectoryListState;
  compact: boolean;
  height: number;
}) {
  const { w, path, state } = p;
  const ownerId = w.project()?.id;
  const owner = () => w.project()!;
  const draft = () => w.directoryScopeDrafts()[path];
  const details = computed(() =>
    directoryDetails(owner(), path, draft()),
  );
  const selectedService = computed(() => details().serviceId);
  const retained = computed(() => owner().settings?.nativeInheritance);
  const applicable = () =>
    !retained() || draft()?.creating ||
    retained().folders.some((node: RecordData) => node.path === path);
  const busy = () => w.savingDirectoryScopes() || w.saving() || w.lifecycle();
  const parentOptions = computed(() =>
    directoryOptions(owner())
      .filter(([value]) => value !== path && !value.startsWith(path + "/"))
      .filter(
        ([value]) =>
          !retained() ||
          !value ||
          retained().folders.some((node: RecordData) => node.path === value),
      )
      .map(([value, label]) => ({
        value,
        label: value ? label : caption(label),
      })),
  );
  const services = computed(() => {
    if (retained())
      return [{ value: selectedService(), label: caption("继承项目服务") }];
    const result = [
      { value: "", label: caption("继承父级") },
      ...(owner().servers || []).map((item: RecordData) => ({
        value: item.id,
        label: item.name,
      })),
    ];
    const selected = selectedService();
    if (selected && !result.some((entry) => entry.value === selected))
      result.push({
        value: selected,
        label: caption("已删除服务（保留引用）"),
      });
    return result;
  });
  const label = (text: string) => (
    <Label color={colors().muted} style={{ height: 18 }}>
      {caption(text)}
    </Label>
  );
  const choiceStyle = () => ({
    height: 39,
    borderWidth: 1,
    borderColor: colors().line,
    borderRadius: 5,
    paddingLeft: 12,
    paddingRight: 4,
    backgroundColor: colors().bg,
  });
  const mode = state.descriptionMode,
    expanded = state.descriptionExpanded,
    linked = state.descriptionLinked,
    position = state.descriptionPosition;
  const value = () => details().description;
  const preview = signal(value()),
    sourceHeight = signal(0),
    contentHeight = signal(0);
  let mounted = true,
    zoom: any,
    image: any;
  const current = () =>
    mounted &&
    w.project()?.id === ownerId &&
    w.pane() === "directory" &&
    w.activeFolder() === path &&
    state.activePanel() === "description";
  const editor = documentTextEditor(
    value,
    (description) => editDirectoryDetails(w, path, { description }),
    () => current() && mode() !== "preview" && applicable() && !busy(),
    position.selection,
    (selection) => {
      position.selection = selection;
    },
  );
  type Pane = "source" | "preview";
  const scrollers: Record<
    Pane,
    { ref: any; height: number; total: number; expected?: number }
  > = {
    source: { ref: null, height: 0, total: 0 },
    preview: { ref: null, height: 0, total: 0 },
  };
  const limit = (pane: Pane) =>
    Math.max(0, scrollers[pane].total - scrollers[pane].height);
  function jump(pane: Pane, y: number) {
    position[pane] = y;
    scrollers[pane].expected = y;
    scrollers[pane].ref?.scrollTo({ y, animated: false });
  }
  function mirror(from: Pane) {
    if (!linked() || mode() !== "both" || !limit(from)) return;
    const to = from === "source" ? "preview" : "source";
    const y = mirroredScrollTop(position[from], limit(from), limit(to));
    if (Math.abs(y - position[to]) > 1) jump(to, y);
  }
  function scrolled(pane: Pane, event: ScrollEvent) {
    if (!current() || mode() === (pane === "source" ? "preview" : "source"))
      return;
    const info = scrollers[pane],
      expected = info.expected;
    info.expected = undefined;
    info.height = event.size.height;
    info.total = event.contentSize.height;
    position[pane] = event.offset.y;
    if (expected === undefined || Math.abs(expected - position[pane]) > 1)
      mirror(pane);
  }
  function wheel(event: WheelEvent) {
    if (
      event.modifiers.control ||
      Math.abs(event.delta.x) > Math.abs(event.delta.y)
    )
      return;
    const y = Math.max(
      0,
      Math.min(
        limit("source"),
        position.source +
          event.delta.y * (event.deltaMode === "lines" ? points(21) * 3 : 1),
      ),
    );
    if (y !== position.source) {
      jump("source", y);
      mirror("source");
    }
  }
  function previewKey(key: string) {
    const y = {
      PageDown: position.preview + scrollers.preview.height * 0.875,
      PageUp: position.preview - scrollers.preview.height * 0.875,
      Home: 0,
      End: limit("preview"),
    }[key];
    if (y === undefined) return;
    jump("preview", Math.max(0, Math.min(limit("preview"), y)));
    mirror("preview");
  }
  cleanup(() => {
    mounted = false;
  });
  effect(() => {
    if (!expanded()) return;
    cleanup(
      keymap.bind(
        {
          escape: () => {
            expanded.set(false);
            requestAnimationFrame(() => current() && zoom?.focus());
          },
        },
        { scope: "app", when: "always", overFocused: true },
      ),
    );
  });
  effect(() => {
    const text = value();
    if (mode() === "source" || text === preview()) return;
    const timer = setTimeout(() => {
      if (current() && text === value()) preview.set(text);
    }, 100);
    cleanup(() => clearTimeout(timer));
  });
  effect(() => {
    mode();
    expanded();
    const saved = { source: position.source, preview: position.preview };
    const timer = setTimeout(() => {
      if (!current()) return;
      if (mode() !== "preview") jump("source", saved.source);
      if (mode() !== "source") jump("preview", saved.preview);
      if (mode() === "both") mirror("source");
    }, 65);
    cleanup(() => clearTimeout(timer));
  });
  function format(action: string) {
    const apply = () => {
      if (!current()) return;
      if (action === "image") w.act(() => editor.image(() => image?.focus()));
      else editor.format(action);
    };
    if (mode() === "preview") {
      mode.set("both");
      requestAnimationFrame(apply);
    } else apply();
  }
  const iconStyle = { height: 32, width: 32, paddingHorizontal: 0 };
  return (
    <>
      <View
        testID="directory-settings-fields"
        style={{
          flexDirection: p.compact ? "column" : "row",
          gap: 12,
          display: expanded() ? "none" : "flex",
        }}
      >
        <View style={{ flexGrow: 1, flexBasis: 0, minWidth: 0, gap: 4 }}>
          {label("服务（前置 URL）")}
          <MenuChoice
            id="directory-settings-service"
            label={caption("服务（前置 URL）")}
            value={details().serviceId}
            options={services()}
            color={colors().muted}
            disabled={busy() || !!retained()}
            style={choiceStyle()}
            change={(serviceId) => editDirectoryDetails(w, path, { serviceId })}
          />
        </View>
        <View style={{ flexGrow: 1, flexBasis: 0, minWidth: 0, gap: 4 }}>
          {label("上级目录")}
          <MenuChoice
            id="directory-settings-parent"
            label={caption("上级目录")}
            value={details().parent}
            options={parentOptions()}
            color={colors().muted}
            disabled={busy() || !applicable()}
            style={choiceStyle()}
            change={(parent) => editDirectoryDetails(w, path, { parent })}
          />
        </View>
      </View>
      <View
        testID="directory-description"
        accessibilityLabel={caption("目录说明")}
        style={{
          height: p.height,
          minWidth: 0,
          borderWidth: 1,
          borderColor: colors().line,
          borderRadius: 4,
          backgroundColor: colors().bg,
          overflow: "hidden",
        }}
      >
        <View
          testID="directory-description-tools"
          role="group"
          accessibilityLabel={caption("目录 Markdown 工具")}
          style={{
            ...row,
            flexWrap: "wrap",
            paddingHorizontal: 5,
            backgroundColor: colors().top,
          }}
        >
          <Each of={tools} key={(tool) => tool[0]}>
            {(tool) => (
              <Button
                id={"directory-markdown-" + tool()[0]}
                title={caption(tool()[2])}
                icon={"markdown/" + tool()[0]}
                size={16}
                color={colors().secondary}
                style={iconStyle}
                disabled={busy() || !applicable()}
                bind={(v) => {
                  if (tool()[0] === "image") image = v;
                }}
                onPress={() => format(tool()[0])}
              />
            )}
          </Each>
          <View style={{ ...row, flexGrow: 1, justifyContent: "flex-end" }}>
            <Each of={layouts} key={(layout) => layout.value}>
              {(layout) => (
                <Button
                  id={"directory-description-" + layout().value}
                  title={caption(layout().label)}
                  icon={layout().icon}
                  size={28}
                  selected={mode() === layout().value}
                  pressed={mode() === layout().value}
                  style={iconStyle}
                  onPress={() => mode.set(layout().value)}
                />
              )}
            </Each>
            <Button
              id="directory-description-zoom"
              title={caption(expanded() ? "退出全屏" : "全屏编辑")}
              icon="editor-expand"
              size={28}
              selected={expanded()}
              pressed={expanded()}
              bind={(v) => (zoom = v)}
              style={iconStyle}
              onPress={() => expanded.set(!expanded())}
            />
          </View>
        </View>
        <View
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            flexDirection: p.compact ? "column" : "row",
          }}
        >
          <Scroll
            testID="directory-description-source-pane"
            ref={(v) => {
              scrollers.source.ref = v;
            }}
            onLayout={(event) => {
              const height = event.bounds.size.height;
              if (height > 0) {
                scrollers.source.height = height;
                if (sourceHeight() !== height) sourceHeight.set(height);
              }
            }}
            onScroll={(event) => scrolled("source", event)}
            style={{
              flex: 1,
              minHeight: 0,
              minWidth: 0,
              display: mode() === "preview" ? "none" : "flex",
              borderRightWidth: mode() === "both" && !p.compact ? 1 : 0,
              borderBottomWidth: mode() === "both" && p.compact ? 1 : 0,
              borderColor: colors().line,
            }}
          >
            <Input
              testID="directory-description-text"
              accessibilityLabel={caption("目录 Markdown 正文")}
              multiline
              ref={editor.bind}
              readonly={busy() || !applicable()}
              autoCorrect={false}
              autoCapitalize="none"
              value={value()}
              onChange={(event) => editor.change(event.value)}
              onSelectionChange={(event) =>
                editor.select(event.start, event.end)
              }
              onFocus={() => editor.focused.set(true)}
              onBlur={() => editor.focused.set(false)}
              onWheel={wheel}
              onContentSizeChange={(event) => {
                const height = Math.ceil(event.size.height) + 28;
                if (contentHeight() !== height) contentHeight.set(height);
                scrollers.source.total = Math.max(
                  height,
                  scrollers.source.height,
                );
              }}
              style={{
                flexShrink: 0,
                height: Math.max(sourceHeight(), contentHeight(), 120),
                color: colors().text,
                backgroundColor: colors().bg,
                paddingHorizontal: 16,
                paddingVertical: 14,
                fontFamily: "monospace",
                fontSize: points(13),
                lineHeight: points(21),
              }}
            />
          </Scroll>
          <Scroll
            testID="directory-description-preview-pane"
            accessibilityLabel={caption("说明预览")}
            focusable={mode() !== "source"}
            ref={(v) => {
              scrollers.preview.ref = v;
            }}
            captureKeys={["PageDown", "PageUp", "Home", "End"]}
            onKeyDown={(event) => {
              if (
                !event.modifiers.control &&
                !event.modifiers.platform &&
                !event.modifiers.shift &&
                !event.modifiers.alt
              )
                previewKey(event.key);
            }}
            onLayout={(event) => {
              scrollers.preview.height = event.bounds.size.height;
            }}
            onScroll={(event) => scrolled("preview", event)}
            style={{
              flex: 1,
              minWidth: 0,
              minHeight: 0,
              display: mode() === "source" ? "none" : "flex",
            }}
          >
            <View
              style={{ paddingHorizontal: 12, paddingVertical: 8 }}
              onLayout={(event) => {
                scrollers.preview.total = event.bounds.size.height;
                mirror("source");
              }}
            >
              <DocumentPreview source={preview()} error={w.say} />
            </View>
          </Scroll>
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
            id="directory-description-count"
            size={11}
            color={colors().muted}
          >
            {documentCounts(value())}
          </Label>
          <View style={{ ...row, gap: 12 }}>
            <Checkbox
              testID="directory-description-link"
              accessibilityLabel={caption("同步滚动")}
              checked={linked()}
              indicator={
                linked() ? (
                  <Glyph name="check" size={10} color="#ffffff" />
                ) : undefined
              }
              onChange={() => {
                linked.set(!linked());
                mirror("source");
              }}
              style={{ ...row, height: 24, gap: 5 }}
              indicatorStyle={{
                width: 13,
                height: 13,
                borderRadius: 3,
                borderWidth: 1,
                borderColor: linked() ? colors().blue : colors().edge,
                backgroundColor: linked() ? colors().blue : colors().bg,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Label size={12} color={colors().muted}>
                {caption("同步滚动")}
              </Label>
            </Checkbox>
            <Button
              id="directory-description-top"
              label={caption("回到顶部")}
              size={12}
              color={colors().muted}
              style={{ height: 22, paddingHorizontal: 4 }}
              onPress={() => {
                jump("source", 0);
                jump("preview", 0);
              }}
            />
          </View>
        </View>
      </View>
    </>
  );
}
