import { View, reduceMotion, type JSX } from "nsh";
import { Switch } from "nsh/base";
import { Label, colors, row, caption } from "./controls";

export function SettingRow(p: { label: string; children: JSX.Element }) {
  return (
    <View
      style={{
        ...row,
        justifyContent: "space-between",
        flexWrap: "wrap",
        minHeight: 54,
        gap: 8,
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderColor: colors().line,
      }}
    >
      <Label wrap style={{ flex: 1, minWidth: 80 }}>
        {caption(p.label)}
      </Label>
      {p.children}
    </View>
  );
}
export function Toggle(p: {
  label: string;
  checked: boolean;
  change: (on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <Switch
      accessibilityLabel={caption(p.label)}
      checked={p.checked}
      disabled={p.disabled}
      onChange={(e) => p.change(e.checked)}
      style={{ ...row, width: 42, height: 30, justifyContent: "center" }}
      hitSlop={3}
      trackStyle={{
        width: 34,
        height: 20,
        borderRadius: 10,
        justifyContent: "center",
        paddingHorizontal: 2,
        alignItems: p.checked ? "flex-end" : "flex-start",
        backgroundColor: p.checked ? colors().blue : colors().edge,
        transitionProperty: "background-color",
        transitionDuration: reduceMotion() ? 0 : 140,
      }}
      thumbStyle={{
        width: 16,
        height: 16,
        borderRadius: 8,
        backgroundColor: "#ffffff",
      }}
      focusVisibleStyle={{
        outlineColor: colors().blue,
        outlineWidth: 2,
        borderRadius: 6,
      }}
    />
  );
}
