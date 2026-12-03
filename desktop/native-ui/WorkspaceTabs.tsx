import { View, reduceMotion, signal, windowSize } from "nsh";
import { Menu, MenuItem } from "nsh/base";
import { Button, Glyph, Label, caption, colors, row } from "./controls";

export type WorkspaceTab = {
  kind: "http" | "doc" | "wire" | "folder";
  id: string;
  key: string;
  name: string;
  badge: string;
  draft: boolean;
};

export const tabActions = [
  ["close-all", "关闭所有标签"],
  ["force-all", "强制关闭所有标签"],
  ["close-others", "关闭其他标签"],
  ["force-others", "强制关闭其他所有标签"],
  ["save", "保存所有标签"],
] as const;

function badgeColor(method: string) {
  if (method === "POST") return colors().amber;
  if (method === "DELETE") return colors().red;
  if (method === "PUT" || method === "PATCH")
    return colors().bg === "#ffffff" ? "#2563eb" : "#60a5fa";
  if (method === "GQL")
    return colors().bg === "#ffffff" ? "#7c3aed" : "#a78bfa";
  return colors().green;
}

export function WorkspaceTabItem(p: {
  tab: WorkspaceTab;
  active: boolean;
  availableWidth: number;
  bind: (node: any) => void;
  bindSwitch: (node: any) => void;
  select: () => void;
  close: () => void;
  move: (key: string) => void;
}) {
  const hover = signal(false),
    focused = signal(false);
  const t = () => p.tab;
  const title = () => (t().badge === "GQL" ? "GraphQL " : "") + t().name;
  return (
    <View
      testID={
        t().kind === "wire" ? "wire-tab-" + t().id : "workspace-tab-" + t().key
      }
      ref={p.bind}
      style={{
        ...row,
        height: 32,
        minWidth: 0,
        maxWidth: Math.min(240, p.availableWidth || 240),
        borderWidth: 1,
        borderTopWidth: 2,
        borderBottomWidth: 0,
        borderColor: colors().line,
        borderTopColor: p.active ? colors().blue : colors().line,
        borderTopLeftRadius: 6,
        borderTopRightRadius: 6,
        backgroundColor: p.active ? colors().bg : colors().panel,
      }}
    >
      <Button
        role="tab"
        id={
          (t().kind === "doc" ? "document" : t().kind) +
          "-tab-" +
          t().id +
          (t().kind === "wire" ? "-switch" : "")
        }
        bind={p.bindSwitch}
        title={title()}
        selected={p.active}
        tabStop={p.active}
        onKey={p.move}
        onPress={p.select}
        style={{
          height: 29,
          minWidth: 0,
          flexShrink: 1,
          paddingHorizontal: 9,
          backgroundColor: "transparent",
        }}
      >
        <Label size={10} bold color={badgeColor(t().badge)}>
          {t().badge}
        </Label>
        <Label
          style={{ minWidth: 0, flexShrink: 1, fontWeight: p.active ? "600" : "400" }}
          color={p.active ? colors().text : colors().secondary}
        >
          {t().name}
        </Label>
      </Button>
      <View
        role="button"
        focusable
        accessibilityLabel={caption("关闭") + " " + t().name}
        testID={"close-tab-" + t().key}
        onPress={p.close}
        onMouseEnter={() => hover.set(true)}
        onMouseLeave={() => hover.set(false)}
        onFocus={() => focused.set(true)}
        onBlur={() => focused.set(false)}
        style={{
          width: 24,
          height: 26,
          borderRadius: 4,
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
        }}
        hoverStyle={{ backgroundColor: colors().hover }}
        focusVisibleStyle={{
          outlineWidth: 2,
          outlineColor: colors().blue,
          outlineOffset: -2,
        }}
      >
        <If
          when={t().draft && !hover() && !focused()}
          else={<Glyph name="close" size={11} />}
        >
          {() => (
            <View
              accessibilityLabel={caption("未保存")}
              style={{
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: colors().red,
              }}
            />
          )}
        </If>
      </View>
    </View>
  );
}

export function WorkspaceTabMenu(p: {
  list?: boolean;
  tabs: WorkspaceTab[];
  selected: string;
  choose: (tab: WorkspaceTab) => void;
  action: (action: string) => void;
}) {
  const open = signal(false);
  let trigger: any, firstItem: any;
  const label = () => caption(p.list ? "已打开的标签" : "标签操作");
  const available = (id: string) =>
    id.endsWith("others")
      ? p.tabs.length >= 2 && !!p.selected
      : p.tabs.length >= 1;
  return (
    <Menu
      align="end"
      offset={5}
      margin={10}
      open={open()}
      onOpenChange={(e) => {
        open.set(e.open);
        if (!e.open && e.reason === "cancel")
          setTimeout(() => trigger?.focus(), 0);
      }}
      trigger={
        <View
          role="button"
          focusable
          ref={(v) => (trigger = v)}
          accessibilityLabel={label()}
          accessibilityState={{ expanded: open() }}
          testID={p.list ? "tab-list" : "tab-actions"}
          captureKeys={["ArrowDown"]}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              open.set(true);
              setTimeout(() => {
                if (open()) firstItem?.focus();
              }, 0);
            }
          }}
          style={{
            width: windowSize().width <= 480 ? 21 : 24,
            height: 26,
            borderRadius: 5,
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            backgroundColor: open() ? colors().soft : "transparent",
          }}
          hoverStyle={{ backgroundColor: colors().soft }}
          focusVisibleStyle={{ outlineWidth: 2, outlineColor: colors().blue }}
        >
          <Glyph
            name={p.list ? "chevron-down" : "more"}
            size={15}
            color={open() ? colors().blue : colors().muted}
          />
        </View>
      }
      popupStyle={{
        minWidth: 174,
        maxWidth: Math.min(320, windowSize().width - 24),
        maxHeight: Math.min(336, windowSize().height * 0.6),
        backgroundColor: colors().surface,
        borderWidth: 1,
        borderColor: colors().line,
        borderRadius: 9,
        padding: 6,
        boxShadow: colors().shadow,
        transitionProperty: "opacity",
        transitionDuration: reduceMotion() ? 0 : 100,
      }}
      popupStartingStyle={{ opacity: 0 }}
      popupEndingStyle={{ opacity: 0 }}
    >
      <If
        when={p.list}
        else={
          <Each of={tabActions} key={(v) => v[0]}>
            {(action, i) => (
              <MenuItem
                ref={(v) => {
                  if (i() === 0) firstItem = v;
                }}
                testID={"workspace-action-" + action()[0]}
                accessibilityLabel={caption(action()[1])}
                disabled={!available(action()[0])}
                onSelect={() => p.action(action()[0])}
                style={{
                  height: 33,
                  paddingHorizontal: 9,
                  justifyContent: "center",
                  opacity: available(action()[0]) ? 1 : 0.45,
                }}
              >
                <Label color={colors().secondary}>{caption(action()[1])}</Label>
              </MenuItem>
            )}
          </Each>
        }
      >
        {() => (
          <View>
            <If when={!p.tabs.length}>
              {() => (
                <Label color={colors().muted} style={{ padding: 9 }}>
                  {caption("暂无已打开的标签")}
                </Label>
              )}
            </If>
            <Each of={p.tabs} key={(v) => v.key}>
              {(tab, i) => (
                <MenuItem
                  ref={(v) => {
                    if (i() === 0) firstItem = v;
                  }}
                  testID={"workspace-list-" + tab().key}
                  accessibilityLabel={tab().badge + " " + tab().name}
                  onSelect={() => p.choose(tab())}
                  style={{
                    ...row,
                    height: 33,
                    paddingHorizontal: 9,
                    gap: 7,
                    borderRadius: 4,
                    backgroundColor:
                      p.selected === tab().key ? colors().soft : "transparent",
                    maxWidth: Math.min(292, windowSize().width - 50),
                  }}
                >
                  <Label size={11} bold color={badgeColor(tab().badge)}>
                    {tab().badge}
                  </Label>
                  <Label
                    color={
                      p.selected === tab().key
                        ? colors().blue
                        : colors().secondary
                    }
                    style={{ flexShrink: 1, fontSize: 13 }}
                  >
                    {tab().name}
                  </Label>
                  <View
                    style={{
                      marginLeft: "auto",
                      width: 8,
                      alignItems: "center",
                    }}
                  >
                    <If when={tab().draft}>
                      {() => (
                        <View
                          accessibilityLabel={caption("未保存")}
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: 3,
                            backgroundColor: colors().red,
                          }}
                        />
                      )}
                    </If>
                  </View>
                </MenuItem>
              )}
            </Each>
          </View>
        )}
      </If>
    </Menu>
  );
}
