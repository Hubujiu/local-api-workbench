import { Scroll, View, cleanup, effect, type ViewRef } from "nsh";
import {
  httpBodyFamilies,
  httpBodyFamily,
} from "../../public/http-body-family.js";
import { changeBodyFamily } from "./BodyFields";
import { Choice, Label, colors, options, row } from "./controls";
import { adjacentTab } from "./DesignTabs";
import type { Workspace } from "./workspace";

const widths: Record<string, number> = {
  none: 65,
  "form-data": 94,
  urlencoded: 103,
  binary: 72,
  msgpack: 90,
  raw: 64,
};
const keys = ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Home", "End"];

export function BodySelector(p: { w: Workspace; split: boolean }) {
  const w = p.w,
    type = () => w.current()?.bodyType,
    selected = () => httpBodyFamily(type()),
    supported = () => httpBodyFamilies.includes(selected()),
    refs = new Map<string, ViewRef>();
  let picker: ViewRef | undefined,
    focused = false,
    previousLayout = p.split,
    mounted = true;
  cleanup(() => {
    mounted = false;
  });
  function focusSelected() {
    const target = p.split ? picker : refs.get(selected());
    target?.focus();
    target?.reveal({
      horizontal: "nearest",
      vertical: "nearest",
      animated: false,
    });
  }
  effect(() => {
    const next = p.split;
    if (next !== previousLayout && focused)
      setTimeout(() => {
        if (mounted && p.split === next) focusSelected();
      }, 0);
    previousLayout = next;
  });
  async function select(value: string, focus = false) {
    const owner = w.selected(),
      project = w.project()?.id;
    try {
      if (selected() !== value)
        await changeBodyFamily(w, value === "raw" ? "json" : value);
    } finally {
      if (
        focus &&
        mounted &&
        w.selected() === owner &&
        w.project()?.id === project
      )
        focusSelected();
    }
  }
  function move(key: string, value: string) {
    const next = adjacentTab(
      httpBodyFamilies,
      value,
      key === "ArrowUp"
        ? "ArrowLeft"
        : key === "ArrowDown"
          ? "ArrowRight"
          : key,
    );
    if (next) w.act(() => select(next, true));
  }
  return (
    <Scroll
      horizontal
      scrollbar={false}
      style={{ height: 52, flexGrow: 0, flexShrink: 0 }}
    >
      <View
        style={{
          ...row,
          height: 52,
          paddingHorizontal: p.split ? 4 : 8,
          gap: p.split ? 8 : 0,
        }}
      >
        <View
          role="radiogroup"
          accessibilityLabel="正文格式"
          onFocusIn={() => {
            focused = true;
          }}
          onFocusOut={() => {
            focused = false;
          }}
          style={row}
        >
          <If
            when={p.split}
            else={
              <Each of={httpBodyFamilies}>
                {(family) => (
                  <View
                    role="radio"
                    accessibilityLabel={family()}
                    accessibilityState={{ checked: selected() === family() }}
                    focusable={
                      selected() === family() ||
                      (!supported() && family() === "none")
                    }
                    ref={(v) => refs.set(family(), v)}
                    captureKeys={keys}
                    onKeyDown={(e) => move(e.key, family())}
                    onPress={() => w.act(() => select(family(), true))}
                    style={{
                      ...row,
                      gap: 4,
                      width: widths[family()],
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
                          selected() === family()
                            ? colors().blue
                            : colors().muted,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <If when={selected() === family()}>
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
                        selected() === family() ? colors().text : colors().muted
                      }
                    >
                      {family()}
                    </Label>
                  </View>
                )}
              </Each>
            }
          >
            {() => (
              <Choice
                id="split-body-family"
                label="请求正文类型"
                value={supported() ? selected() : ""}
                options={[
                  ...(!supported()
                    ? [{ value: "", label: "当前格式不受支持" }]
                    : []),
                  ...options(httpBodyFamilies),
                ]}
                disabled={!supported()}
                bind={(v) => {
                  picker = v;
                }}
                change={(v) => w.act(() => select(v))}
                menuWidth={135}
                style={{
                  height: 30,
                  minWidth: 60,
                  paddingHorizontal: 6,
                  borderWidth: 1,
                  borderColor: colors().line,
                  backgroundColor: colors().bg,
                }}
              />
            )}
          </If>
        </View>
        <If when={type() === "json" || type() === "raw"}>
          {() => (
            <Choice
              label="Raw 格式"
              value={type() === "json" ? "JSON" : "Text"}
              options={options(["JSON", "Text"])}
              change={(v) =>
                w.edit({ bodyType: v === "JSON" ? "json" : "raw" })
              }
              menuWidth={85}
              style={{ width: 76 }}
            />
          )}
        </If>
      </View>
    </Scroll>
  );
}
