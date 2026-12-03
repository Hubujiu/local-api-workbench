import {
  Scroll,
  View,
  cleanup,
  computed,
  effect,
  type ScrollRef,
  type ViewRef,
  type ViewStyle,
} from "nsh";
import { adjacentTab } from "./DesignTabs";
import { Button, caption, colors, row } from "./controls";

export function WirePanelTabs(p: {
  id: string;
  label: string;
  items: [string, string][];
  active: string;
  choose: (key: string) => void;
  inset?: number;
  style?: ViewStyle;
}) {
  const keys = computed(() => p.items.map(([key]) => key));
  const controls = new Map<string, ViewRef>();
  let scroll: ScrollRef | undefined;
  let offset = 0;
  let measureSequence = 0;

  function reveal(key: string) {
    const sequence = ++measureSequence;
    requestAnimationFrame(() => {
      const current = controls.get(key);
      if (
        sequence !== measureSequence ||
        p.active !== key ||
        !scroll ||
        !current
      )
        return;
      void Promise.all([scroll.measure(), current.measure()]).then(
        ([viewport, tab]) => {
          if (
            sequence !== measureSequence ||
            p.active !== key ||
            !viewport ||
            !tab
          )
            return;
          const left = tab.pagePosition.x - viewport.pagePosition.x;
          const overflow =
            left + tab.bounds.size.width - viewport.bounds.size.width;
          const shift = left < 0 ? left : Math.max(0, overflow);
          if (Math.abs(shift) > 1)
            scroll?.scrollTo({
              x: Math.max(0, offset + shift),
              animated: false,
            });
        },
      );
    });
  }
  effect(() => reveal(p.active));
  cleanup(() => {
    ++measureSequence;
    controls.clear();
  });
  function choose(key: string) {
    p.choose(key);
    requestAnimationFrame(() => {
      if (p.active === key) controls.get(key)?.focus();
    });
  }
  return (
    <Scroll
      horizontal
      scrollbar={false}
      ref={(view) => (scroll = view)}
      onScroll={(event) => (offset = event.offset.x)}
      onLayout={() => reveal(p.active)}
      style={{ height: 36, minWidth: 0, ...p.style }}
    >
      <View
        role="tablist"
        accessibilityLabel={caption(p.label)}
        style={{ ...row, gap: 4, height: 35, paddingHorizontal: p.inset || 0 }}
      >
        <Each of={p.items} key={(entry) => entry[0]}>
          {(entry) => (
            <Button
              id={p.id + "-" + entry()[0]}
              role="tab"
              label={caption(entry()[1])}
              selected={p.active === entry()[0]}
              tabStop={p.active === entry()[0]}
              bind={(view) => {
                if (view) controls.set(entry()[0], view);
                else controls.delete(entry()[0]);
              }}
              onPress={() => choose(entry()[0])}
              onKey={(key) => {
                const next = adjacentTab(keys(), entry()[0], key);
                if (next) choose(next);
              }}
              style={{
                height: 34,
                borderRadius: 0,
                borderBottomWidth: 2,
                borderColor:
                  p.active === entry()[0] ? colors().blue : "transparent",
              }}
            />
          )}
        </Each>
      </View>
    </Scroll>
  );
}
