import { PanResponder, View } from "nsh";
import { caption, colors } from "./controls";

export function VerticalResizeGrip(p: {
  id: string;
  label: string;
  height: number;
  change: (value: number) => void;
  min: number;
  max: number;
  disabled?: boolean;
}) {
  function resize(value: number) {
    p.change(Math.max(p.min, Math.min(p.max, Math.round(value))));
  }
  let startHeight = p.min;
  const drag = PanResponder.create({
    onStartShouldSetPanResponder: () => !p.disabled,
    onPanResponderGrant: () => {
      startHeight = p.height;
    },
    onPanResponderMove: (_e, g) => resize(startHeight + g.dy),
    onPanResponderRelease: (_e, g) => resize(startHeight + g.dy),
  });
  return (
    <View
      {...drag.panHandlers}
      testID={p.id}
      role="adjustable"
      accessibilityLabel={caption(p.label)}
      accessibilityValue={{
        min: p.min,
        max: p.max,
        now: p.height,
        text: p.height + " 像素",
      }}
      focusable={!p.disabled}
      disabled={p.disabled}
      captureKeys={["ArrowUp", "ArrowDown", "Home"]}
      onKeyDown={(e) => {
        if (e.key === "Home") resize(p.min);
        else if (e.key === "ArrowUp" || e.key === "ArrowDown")
          resize(p.height + (e.key === "ArrowDown" ? 16 : -16));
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
  );
}
