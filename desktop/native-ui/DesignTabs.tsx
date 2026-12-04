import { Scroll, View } from "nsh";
import { Button, colors, row } from "./controls";

export function adjacentTab(
  keys: readonly string[],
  value: string,
  key: string,
) {
  const index = keys.indexOf(value);
  return key === "Home"
    ? keys[0]
    : key === "End"
      ? keys.at(-1)
      : key === "ArrowLeft"
        ? keys[(index + keys.length - 1) % keys.length]
        : key === "ArrowRight"
          ? keys[(index + 1) % keys.length]
          : null;
}

export function DesignTabs(p: {
  id: string;
  label: string;
  tabs: readonly (readonly string[])[];
  value: string;
  change: (value: string) => void;
  height?: number;
  variant?: "status" | "buttons";
}) {
  const refs = new Map<string, any>();
  function move(key: string, value: string) {
    const keys = p.tabs.map((tab) => tab[0]);
    const target = adjacentTab(keys, value, key);
    if (target) {
      p.change(target);
      if (p.value !== target) return;
      const button = refs.get(target);
      button?.focus();
      button?.reveal({
        horizontal: "nearest",
        vertical: "nearest",
        animated: false,
      });
    }
  }
  return (
    <Scroll
      horizontal
      scrollbar={false}
      accessibilityLabel={p.label}
      style={{
        height: p.height ?? 42,
        flexShrink: 0,
        minWidth: 0,
        borderBottomWidth: p.variant ? 0 : 1,
        borderColor: colors().line,
      }}
    >
      <View
        role="tablist"
        style={{
          ...row,
          gap: p.variant === "buttons" ? 2 : 6,
          padding: p.variant === "buttons" ? 2 : 0,
          borderRadius: p.variant ? 4 : 0,
          backgroundColor:
            p.variant === "buttons" ? colors().panel : "transparent",
        }}
      >
        <Each of={p.tabs} key={(tab) => tab[0]}>
          {(tab) => (
            <Button
              id={p.id + "-" + tab()[0]}
              label={tab()[1]}
              role="tab"
              selected={p.value === tab()[0]}
              tabStop={p.value === tab()[0]}
              color={
                p.variant
                  ? p.value === tab()[0]
                    ? colors().text
                    : colors().muted
                  : undefined
              }
              bind={(v) => refs.set(tab()[0], v)}
              onKey={(key) => move(key, tab()[0])}
              style={{
                height: (p.height ?? 42) - (p.variant === "buttons" ? 4 : 1),
                borderRadius: p.variant ? 4 : 0,
                paddingHorizontal: p.variant === "status" ? 15 : 9,
                backgroundColor:
                  p.variant === "status"
                    ? p.value === tab()[0]
                      ? colors().bg
                      : colors().panel
                    : p.variant === "buttons" && p.value === tab()[0]
                      ? colors().top
                      : "transparent",
                borderWidth: p.variant === "status" ? 1 : 0,
                borderBottomWidth:
                  p.variant === "status" ? 1 : p.variant ? 0 : 2,
                borderColor:
                  p.variant === "status"
                    ? colors().line
                    : p.value === tab()[0]
                      ? colors().blue
                      : "transparent",
              }}
              onPress={() => p.change(tab()[0])}
            />
          )}
        </Each>
      </View>
    </Scroll>
  );
}
