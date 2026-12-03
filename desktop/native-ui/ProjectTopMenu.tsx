import { View, reduceMotion, signal, windowSize } from "nsh";
import { Menu, MenuItem } from "nsh/base";
import { Label, Glyph, caption, colors, row } from "./controls";

export function ProjectTopMenu(p: {
  disabled: boolean;
  expanded: (value: boolean) => void;
  create: (opener: any) => void;
  importProject: (opener: any) => void;
}) {
  const open = signal(false);
  let trigger: any, first: any;
  function setOpen(value: boolean) {
    open.set(value);
    p.expanded(value);
  }
  return (
    <Menu
      align="start"
      offset={8}
      margin={8}
      open={open()}
      onOpenChange={(e) => {
        setOpen(e.open && !p.disabled);
        if (!e.open && e.reason === "cancel")
          setTimeout(() => trigger?.focus(), 0);
      }}
      trigger={
        <View
          role="button"
          accessibilityLabel={caption("新建/导入项目")}
          testID="new-project"
          accessibilityState={{ expanded: open() }}
          disabled={p.disabled}
          focusable={!p.disabled}
          ref={(v) => (trigger = v)}
          captureKeys={["ArrowDown"]}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" && !p.disabled) {
              setOpen(true);
              setTimeout(() => first?.focus(), 0);
            }
          }}
          style={{
            ...row,
            height: 30,
            minWidth: 30,
            justifyContent: "center",
            paddingHorizontal:
              windowSize().width > 530 && windowSize().width <= 1100 ? 6 : 8,
            borderRadius: 5,
            backgroundColor: open() ? colors().blue : "transparent",
            cursor: "pointer",
            opacity: p.disabled ? 0.48 : 1,
            transitionProperty: "background-color",
            transitionDuration: reduceMotion() ? 0 : 120,
          }}
          hoverStyle={{
            backgroundColor: open() ? colors().blue : colors().hover,
          }}
          focusVisibleStyle={{ outlineWidth: 2, outlineColor: colors().blue }}
        >
          <If
            when={windowSize().width > 530}
            else={
              <Glyph
                name="add"
                size={15}
                color={open() ? "#ffffff" : colors().secondary}
              />
            }
          >
            {() => (
              <Label
                size={windowSize().width <= 1100 ? 11 : 13}
                color={open() ? "#ffffff" : colors().secondary}
              >
                {caption("＋ 新建/导入项目")}
              </Label>
            )}
          </If>
        </View>
      }
      popupStyle={{
        width: 129,
        padding: 6,
        borderWidth: 1,
        borderColor: colors().line,
        borderRadius: 10,
        backgroundColor: colors().surface,
        boxShadow: colors().shadow,
        transitionProperty: "opacity",
        transitionDuration: reduceMotion() ? 0 : 100,
      }}
      popupStartingStyle={{ opacity: 0 }}
      popupEndingStyle={{ opacity: 0 }}
    >
      <Each
        of={[
          ["create", "新建项目", "copy-request"],
          ["import", "导入项目", "folder"],
        ]}
        key={(v) => v[0]}
      >
        {(item, i) => (
          <MenuItem
            ref={(v) => {
              if (i() === 0) first = v;
            }}
            testID={"project-menu-" + item()[0]}
            accessibilityLabel={caption(item()[1])}
            onSelect={() => {
              if (!p.disabled)
                (item()[0] === "create" ? p.create : p.importProject)(trigger);
            }}
            style={{
              ...row,
              height: 32,
              gap: 9,
              borderRadius: 6,
              paddingHorizontal: 11,
            }}
          >
            <Glyph name={item()[2]} size={14} />
            <Label>{caption(item()[1])}</Label>
          </MenuItem>
        )}
      </Each>
    </Menu>
  );
}
