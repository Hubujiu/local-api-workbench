import { reduceMotion, View, windowSize } from "nsh";
import { Button, Glyph, Label, caption, colors, points, row } from "./controls";

import type { LocalImportSource } from "../../public/local-import-modes.js";

export function ImportSources(p: {
  items: LocalImportSource[];
  mode: string;
  choose: (value: string) => void;
  busy: boolean;
  settings?: boolean;
  bindFocus?: (focus: () => void) => void;
}) {
  const smallWindow = () => windowSize().width <= 640;
  const narrow = () => !p.settings && smallWindow();
  const relaxed = () => (p.settings && windowSize().width < 900) || narrow();
  const active = () => p.items.find((v) => v.value === p.mode)!;
  const refs = new Map<string, any>();
  p.bindFocus?.(() => refs.get(p.mode)?.focus());
  function select(value: string) {
    if (p.busy) return;
    p.choose(value);
    setTimeout(() => refs.get(value)?.focus(), 0);
  }
  function step(key: string, from: string) {
    const i = p.items.findIndex((item) => item.value === from);
    const n = p.items.length;
    const target =
      key === "Home"
        ? 0
        : key === "End"
          ? n - 1
          : ["ArrowRight", "ArrowDown"].includes(key)
            ? (i + 1) % n
            : ["ArrowLeft", "ArrowUp"].includes(key)
              ? (i + n - 1) % n
              : -1;
    if (target < 0 || p.busy) return;
    const next = p.items[target].value;
    select(next);
  }
  return (
    <>
      <Label style={{ lineHeight: points(19) }}>{caption("数据来源")}</Label>
      <View
        testID="import-source-grid"
        role="radiogroup"
        accessibilityLabel={caption("数据来源")}
        style={{
          flexDirection: smallWindow() ? "column" : "row",
          flexWrap: p.settings && !smallWindow() ? "wrap" : "nowrap",
          columnGap: 16,
          rowGap: p.settings ? (smallWindow() ? 6 : 10) : narrow() ? 21 : 16,
          marginTop: p.settings ? 14 : 24,
          marginBottom: p.settings ? 16 : 21,
        }}
      >
        <Each of={p.items} key={(v) => v.value}>
          {(item) => (
            <View
              ref={(v) => {
                if (v) refs.set(item().value, v);
                else refs.delete(item().value);
              }}
              testID={"import-source-" + item().value}
              role="radio"
              accessibilityLabel={caption(item().title)}
              accessibilityState={{ checked: p.mode === item().value }}
              focusable={!p.busy && p.mode === item().value}
              disabled={p.busy}
              onPress={() => select(item().value)}
              captureKeys={[
                "ArrowLeft",
                "ArrowRight",
                "ArrowDown",
                "ArrowUp",
                "Home",
                "End",
              ]}
              onKeyDown={(e) => step(e.key, item().value)}
              style={{
                width: smallWindow() ? "100%" : p.settings ? 192 : 178,
                maxWidth: "100%",
                minHeight: narrow()
                  ? 92
                  : smallWindow() && p.settings
                    ? 44
                    : 52,
                paddingHorizontal: relaxed() ? 12 : 9,
                paddingVertical: relaxed() ? 6 : 5,
                flexDirection: narrow() ? "column" : "row",
                alignItems: narrow() ? "flex-start" : "center",
                justifyContent: "center",
                gap: narrow() ? 0 : relaxed() ? 8 : 6,
                borderWidth: 1,
                borderRadius: 4,
                borderColor:
                  p.mode === item().value ? colors().blue : colors().line,
                cursor: "pointer",
                transitionProperty: "background-color",
                transitionDuration: reduceMotion() ? 0 : 110,
              }}
              hoverStyle={{ backgroundColor: colors().subtle }}
              activeStyle={{ backgroundColor: colors().soft }}
              focusVisibleStyle={{
                outlineWidth: 2,
                outlineOffset: 2,
                outlineColor: colors().blue,
              }}
            >
              <View
                style={{
                  width: relaxed() ? 24 : 20,
                  height: relaxed() ? 24 : 20,
                  borderRadius: 6,
                  backgroundColor: colors().hover,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Glyph name={item().glyph} color={colors().text} size={16} />
              </View>
              <View style={{ minWidth: 0, flex: narrow() ? undefined : 1 }}>
                <Label
                  bold
                  wrap={!!p.settings && relaxed()}
                  style={{ lineHeight: points(relaxed() ? 19 : 16) }}
                >
                  {caption(item().title)}
                </Label>
                <Label
                  size={relaxed() ? 12 : 11}
                  wrap={!!p.settings && relaxed()}
                  style={{ lineHeight: points(relaxed() ? 16 : 14) }}
                  color={colors().muted}
                >
                  {caption(item().hint)}
                </Label>
              </View>
              <View
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 7,
                  alignSelf: "center",
                  marginTop: 1,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1,
                  borderColor:
                    p.mode === item().value ? colors().blue : colors().muted,
                  backgroundColor: colors().bg,
                }}
              >
                <If when={p.mode === item().value}>
                  {() => (
                    <View
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: colors().blue,
                      }}
                    />
                  )}
                </If>
              </View>
            </View>
          )}
        </Each>
      </View>
      <View
        testID="import-destination"
        style={{
          ...row,
          minHeight: 45,
          flexWrap: "wrap",
          alignContent: "center",
          gap: 16,
          borderTopWidth: 1,
          borderBottomWidth: 1,
          borderColor: colors().line,
        }}
      >
        <Label>{caption("导入位置")}</Label>
        <Label bold wrap>
          {caption(active().target)}
        </Label>
      </View>
      <Label
        id="manual-import-help"
        wrap
        color={colors().muted}
        style={{ marginVertical: 12, lineHeight: points(20) }}
      >
        {caption(active().help)}
      </Label>
    </>
  );
}

export function ImportChooser(p: {
  label: string;
  filename: string;
  height: number;
  directory: boolean;
  busy: boolean;
  settings?: boolean;
  pick: () => Promise<void>;
  bind?: (value: any) => void;
}) {
  let picker: any;
  return (
    <Button
      id="manual-import-file"
      title={caption(p.label)}
      disabled={p.busy}
      style={{
        height: p.height,
        flexDirection: "column",
        gap: 9,
        backgroundColor: colors().panel,
        borderWidth: 1,
        borderColor: colors().line,
        borderStyle: "dashed",
        borderRadius: 4,
      }}
      bind={(v) => {
        picker = v;
        p.bind?.(v);
      }}
      onPress={async () => {
        await p.pick();
        setTimeout(() => picker?.focus(), 0);
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 10,
          backgroundColor: colors().hover,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Glyph
          name={p.directory ? "▧" : "upload-body"}
          size={16}
          color={colors().text}
        />
      </View>
      <View
        style={{
          flexDirection: p.settings ? "column" : "row",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "center",
          gap: p.settings ? 9 : 4,
        }}
      >
        <Label bold>{caption(p.label)}</Label>
        <Label
          id="manual-import-filename"
          wrap
          size={12}
          color={colors().muted}
        >
          {p.filename || caption(p.directory ? "未选择目录" : "未选择文件")}
        </Label>
      </View>
    </Button>
  );
}
