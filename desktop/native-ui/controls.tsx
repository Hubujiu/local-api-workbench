import {
  cleanup,
  effect,
  colorScheme,
  Image,
  keymap,
  reduceMotion,
  signal,
  Text,
  View,
  type JSX,
  type ViewStyle,
} from "nsh";
import { Input, Select, Tooltip } from "nsh/base";
import { icon } from "../../public/icons.js";
import { workspaceMarkdownIcon } from "../../public/workspace-markdown-icons.js";
import { english } from "../../public/workbench-english.js";

export const textScale = signal(100);
export const locale = signal("zh-CN");
export const points = (base: number) => Math.round((base * textScale()) / 100);
export const caption = (value: string) =>
  locale() === "en" && Object.hasOwn(english, value)
    ? (english as Record<string, string>)[value]
    : value;

const light = {
  bg: "#ffffff",
  surface: "#ffffff",
  subtle: "#f7f9fc",
  panel: "#f4f6fa",
  top: "#eef1f7",
  topGradient: "linear-gradient(180deg,#f5f7fb,#edf0f7)",
  rail: "linear-gradient(180deg,#f2f5fa,#ebeff6)",
  line: "#e2e6ef",
  edge: "#cdd4e3",
  muted: "#687387",
  secondary: "#434d61",
  text: "#171c26",
  blue: "#3b5bdb",
  blueHover: "#314ec9",
  blueDown: "#2741b0",
  soft: "#e2e8fa",
  hover: "#e7ecf5",
  green: "#0e9f76",
  amber: "#d97706",
  red: "#dc2626",
  shadow: "0 10px 28px rgba(15,23,42,0.10)",
};
const dark = {
  bg: "#141821",
  surface: "#1b2130",
  subtle: "#181d28",
  panel: "#10141c",
  top: "#0c0f16",
  topGradient: "linear-gradient(180deg,#10141e,#0b0e15)",
  rail: "linear-gradient(180deg,#0f131c,#0b0e15)",
  line: "#232b3c",
  edge: "#323e56",
  muted: "#8291ab",
  secondary: "#b4c0d4",
  text: "#edf2fa",
  blue: "#6380ff",
  blueHover: "#7792ff",
  blueDown: "#4f6ef2",
  soft: "#242e4c",
  hover: "#1e2636",
  green: "#34d399",
  amber: "#fbbf24",
  red: "#f87171",
  shadow: "0 12px 32px rgba(0,0,0,0.40)",
};
export const colors = () => (colorScheme() === "dark" ? dark : light);
export const row: ViewStyle = { flexDirection: "row", alignItems: "center" };
const assets = new Map<string, string>();
export function Glyph(p: { name: string; size?: number; color?: string }) {
  const sideways = () =>
    p.name === "chevron-right" || p.name === "chevron-left";
  const source = () => {
    const name = sideways() ? "chevron-down" : p.name;
    const key = name + "@" + (p.color || colors().muted);
    let src = assets.get(key);
    if (!src) {
      const svg = (
        name.startsWith("markdown/")
          ? workspaceMarkdownIcon(name.slice(9))
          : icon(name)
      )
        .replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ')
        .replace(/currentColor/g, p.color || colors().muted);
      src = "data:image/svg+xml;base64," + btoa(svg);
      assets.set(key, src);
    }
    return src;
  };
  return (
    <Image
      src={source()}
      style={{
        width: p.size || 16,
        height: p.size || 16,
        flexShrink: 0,
        ...(sideways()
          ? {
              transform: [
                { rotate: p.name === "chevron-left" ? "90deg" : "-90deg" },
              ],
            }
          : {}),
      }}
    />
  );
}
export function Label(p: {
  children?: JSX.Element;
  size?: number;
  color?: string;
  bold?: boolean;
  wrap?: boolean;
  id?: string;
  style?: any;
}) {
  return (
    <Text
      testID={p.id}
      style={{
        fontFamily: "sans-serif",
        fontWeight: p.bold ? "700" : "400",
        color: p.color || colors().text,
        numberOfLines: p.wrap ? undefined : 1,
        ...p.style,
        fontSize: points(p.style?.fontSize || p.size || 13),
      }}
    >
      {p.children}
    </Text>
  );
}
export function Button(p: {
  id?: string;
  label?: string;
  title?: string;
  icon?: string;
  size?: number;
  primary?: boolean;
  selected?: boolean;
  pressed?: boolean;
  role?: "button" | "tab";
  expanded?: boolean;
  outline?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  onFocusChange?: (focused: boolean) => void;
  onKey?: (key: string) => void;
  keys?: readonly string[];
  tabStop?: boolean;
  style?: ViewStyle;
  color?: string;
  children?: JSX.Element;
  bind?: (v: any) => void;
}) {
  const ink = () =>
    p.color ||
    (p.primary ? "#ffffff" : p.selected ? colors().blue : colors().secondary);
  return (
    <View
      ref={(v) => p.bind?.(v)}
      testID={p.id}
      accessibilityLabel={p.title || p.label}
      tooltip={
        p.icon && p.title ? (
          <Tooltip
            style={{
              paddingHorizontal: 8,
              paddingVertical: 5,
              borderRadius: 5,
              backgroundColor: colors().text,
              transitionProperty: "opacity",
              transitionDuration: reduceMotion() ? 0 : 110,
            }}
            startingStyle={{ opacity: 0 }}
            endingStyle={{ opacity: 0 }}
          >
            <Label size={12} color={colors().bg}>
              {p.title}
            </Label>
          </Tooltip>
        ) : undefined
      }
      role={p.role || "button"}
      accessibilityState={
        p.role === "tab"
          ? { selected: !!p.selected }
          : p.pressed !== undefined
            ? { pressed: p.pressed }
            : p.expanded === undefined
              ? undefined
              : { expanded: p.expanded }
      }
      focusable={!p.disabled && p.tabStop !== false}
      captureKeys={
        p.onKey
          ? p.keys || ["ArrowLeft", "ArrowRight", "Home", "End"]
          : undefined
      }
      disabled={p.disabled}
      onPress={p.onPress}
      onFocus={p.onFocusChange ? () => p.onFocusChange!(true) : undefined}
      onBlur={p.onFocusChange ? () => p.onFocusChange!(false) : undefined}
      onKeyDown={p.onKey ? (e) => p.onKey!(e.key) : undefined}
      style={{
        ...row,
        height: 30,
        paddingHorizontal: 8,
        gap: 5,
        borderRadius: 5,
        justifyContent: "center",
        flexShrink: 0,
        borderWidth: p.outline ? 1 : 0,
        borderColor: colors().edge,
        backgroundColor: p.primary
          ? colors().blue
          : p.selected
            ? colors().soft
            : "transparent",
        opacity: p.disabled ? 0.48 : 1,
        transitionProperty: "background-color, opacity",
        transitionDuration: reduceMotion() ? 0 : 140,
        transitionTimingFunction: "ease-out",
        cursor: p.disabled ? "default" : "pointer",
        ...p.style,
      }}
      hoverStyle={{
        backgroundColor: p.primary ? colors().blueHover : colors().hover,
      }}
      activeStyle={{
        backgroundColor: p.primary ? colors().blueDown : colors().soft,
      }}
      focusVisibleStyle={{
        outlineWidth: 2,
        outlineOffset: 1,
        outlineColor: colors().blue,
      }}
    >
      <If when={p.icon}>
        {() => <Glyph name={p.icon!} color={ink()} size={p.size} />}
      </If>
      <If when={p.label}>
        {() => (
          <Label size={p.size || 13} color={ink()}>
            {p.label}
          </Label>
        )}
      </If>
      {p.children}
    </View>
  );
}
export function Field(p: {
  id?: string;
  label: string;
  value: string;
  change: (v: string) => void;
  placeholder?: string;
  style?: any;
  multiline?: boolean;
  maxLength?: number;
  readonly?: boolean;
  disabled?: boolean;
  secret?: boolean;
  revealStart?: boolean;
  selection?: (start: number, end: number) => void;
  focus?: () => void;
  blur?: () => void;
  submit?: () => void;
  cancel?: () => void;
  bind?: (v: any) => void;
}) {
  let control: any, timer: ReturnType<typeof setTimeout> | undefined;
  const focused = signal(false),
    composing = signal(false);
  effect(() => {
    if (!p.cancel || !focused() || composing()) return;
    const keys: Record<string, () => void> = { escape: () => p.cancel?.() };
    if (p.submit) keys.enter = () => p.submit?.();
    cleanup(
      keymap.bind(keys, {
        scope: "app",
        when: "always",
        forFocus: true,
        overFocused: true,
      }),
    );
  });
  const reveal = () => {
    if (!p.revealStart || focused()) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      if (!focused()) control?.setSelection(0, 0);
    }, 0);
  };
  effect(() => {
    void p.value;
    reveal();
  });
  cleanup(() => {
    if (timer) clearTimeout(timer);
  });
  return (
    <Input
      ref={(v) => {
        control = v;
        p.bind?.(v);
        reveal();
      }}
      role="textbox"
      // GTK may focus a clipped native input behind the hit that NSH delivered.
      onPress={
        globalThis.process?.platform === "linux"
          ? () => {
              if (!p.disabled && !focused()) control?.focus();
            }
          : undefined
      }
      onFocus={() => {
        focused.set(true);
        p.focus?.();
      }}
      onCompositionChange={(e) => composing.set(e.composing)}
      onBlur={() => {
        focused.set(false);
        composing.set(false);
        reveal();
        p.blur?.();
      }}
      testID={p.id}
      onSubmit={p.submit}
      onSelectionChange={
        p.selection ? (e) => p.selection!(e.start, e.end) : undefined
      }
      accessibilityLabel={p.label}
      value={p.value}
      placeholder={p.placeholder}
      masked={p.secret}
      readonly={p.readonly}
      disabled={p.disabled}
      multiline={p.multiline}
      maxLength={p.maxLength}
      autoCapitalize="none"
      autoCorrect={false}
      style={{
        height: 32,
        minWidth: 0,
        paddingHorizontal: 8,
        borderWidth: 1,
        borderColor: colors().edge,
        borderRadius: 5,
        color: colors().text,
        backgroundColor: colors().bg,
        ...p.style,
        fontSize: points(p.style?.fontSize || 13),
      }}
      focusStyle={{ borderColor: colors().blue }}
      onChange={(e) => p.change(e.value)}
    />
  );
}
export function Choice(p: {
  id?: string;
  label: string;
  value: string;
  options: { value: string; label: string; disabled?: boolean }[];
  change: (v: string) => void;
  style?: any;
  color?: string;
  disabled?: boolean;
  menuWidth?: number;
  bind?: (v: any) => void;
}) {
  const selected = () =>
    p.options.find((x) => x.value === p.value)?.label || p.value;
  return (
    <Select
      ref={p.bind}
      testID={p.id}
      disabled={p.disabled}
      accessibilityLabel={p.label}
      items={p.options.map((x) => ({
        value: x.value,
        title: x.label,
        disabled: x.disabled,
      }))}
      value={p.value}
      onChange={(e) => {
        if (e.value !== null) p.change(e.value);
      }}
      style={{
        ...row,
        height: 30,
        justifyContent: "center",
        paddingHorizontal: 8,
        gap: 5,
        borderRadius: 4,
        ...p.style,
      }}
      focusVisibleStyle={{ outlineWidth: 2, outlineColor: colors().blue }}
      popupStyle={{
        ...(p.menuWidth ? { width: p.menuWidth, minWidth: p.menuWidth } : {}),
        backgroundColor: colors().surface,
        borderWidth: 1,
        borderColor: colors().line,
        borderRadius: 5,
        padding: 4,
      }}
      itemStyle={{
        fontSize: points(13),
        color: colors().text,
        paddingHorizontal: 8,
        paddingVertical: 5,
      }}
      trigger={
        <View
          style={{
            ...row,
            justifyContent: "space-between",
            width: "100%",
            gap: 6,
          }}
        >
          <Label color={p.color || colors().secondary}>{selected()}</Label>
          <Glyph name="chevron-down" size={11} />
        </View>
      }
    />
  );
}
export const options = (items: readonly string[]) =>
  items.map((x) => ({ label: x, value: x }));
