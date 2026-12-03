import {
  cleanup,
  colorScheme,
  keymap,
  reduceMotion,
  Scroll,
  View,
  windowSize,
  type JSX,
} from "nsh";
import { Dialog } from "nsh/base";
import { mountProjectDialog } from "./ProjectDialog";
import { Button, Label, colors, row } from "./controls";

export function ShareWindow(p: {
  title: string;
  height: number;
  width?: number;
  splitEditor?: boolean;
  drawer?: boolean;
  framed?: boolean;
  notice?: JSX.Element;
  footerTools?: JSX.Element;
  form?: boolean;
  focus?: () => void;
  locked?: boolean;
  stacked?: boolean;
  close: () => void;
  submit?: () => void;
  action?: string;
  children: JSX.Element;
}) {
  mountProjectDialog(!!(p.drawer || p.framed));
  const close = () => {
    if (!p.locked) p.close();
  };
  cleanup(
    keymap.bind(
      {
        escape: close,
        "mod+s": () => {
          if (!p.locked) p.submit?.();
        },
      },
      { scope: "app", when: "always", overFocused: true },
    ),
  );
  const width = () =>
      p.drawer
        ? windowSize().width <= 800
          ? Math.min(windowSize().width, 560)
          : Math.round(windowSize().width * 0.6)
        : Math.min(p.width ?? (p.form ? 600 : 768), windowSize().width - 24),
    height = () =>
      p.drawer
        ? windowSize().height
        : Math.min(p.height, windowSize().height - 24);
  let closeButton: any;
  let focusTimer: ReturnType<typeof setTimeout> | undefined;
  cleanup(() => {
    if (focusTimer) clearTimeout(focusTimer);
  });
  return (
    <Dialog
      testID="share-window"
      accessibilityLabel={p.title}
      animation={reduceMotion() ? "none" : "fade"}
      onOpen={() => {
        focusTimer = setTimeout(
          () => (p.focus ? p.focus() : closeButton?.focus()),
          p.focus ? 55 : 0,
        );
      }}
      closeOnEscape={false}
      closeOnBackdropPress={!p.locked}
      onOpenChange={(e) => {
        if (!e.open) close();
      }}
      backdropStyle={{
        backdropFilter: p.drawer || p.framed ? "blur(3px)" : undefined,
        backgroundColor:
          colorScheme() === "dark"
            ? p.stacked
              ? "rgba(5,8,15,0.87)"
              : "rgba(5,8,15,0.64)"
            : p.stacked
              ? "rgba(15,23,42,0.59)"
              : "rgba(15,23,42,0.36)",
      }}
      style={{
        position: "absolute",
        left: (windowSize().width - width()) / (p.drawer ? 1 : 2),
        top: (windowSize().height - height()) / 2,
        width: width(),
        height: height(),
        backgroundColor: colors().surface,
        borderColor: colors().line,
        borderWidth: p.drawer ? 0 : 1,
        borderRadius: p.drawer ? 0 : 11,
        boxShadow: colors().shadow,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          ...row,
          paddingLeft: p.drawer
            ? 16
            : p.framed || p.splitEditor
              ? 20
              : p.form
                ? 24
                : 20,
          paddingRight: 12,
          height: p.framed ? 51 : p.splitEditor ? 50 : p.form ? 46 : 55,
          borderBottomWidth: p.splitEditor || p.drawer || p.framed ? 1 : 0,
          borderColor: colors().line,
          justifyContent: p.drawer ? "flex-end" : "space-between",
          flexDirection: p.drawer ? "row-reverse" : "row",
          gap: p.drawer ? 8 : 0,
        }}
      >
        <Label bold size={16}>
          {p.title}
        </Label>
        <Button
          bind={(v) => (closeButton = v)}
          title="关闭"
          icon="close"
          disabled={p.locked}
          onPress={close}
        />
      </View>
      <If
        when={p.splitEditor}
        else={
          <Scroll
            style={{
              flex: 1,
              minHeight: 0,
              paddingHorizontal: p.drawer
                ? 16
                : p.framed
                  ? 20
                  : p.form
                    ? 24
                    : 20,
              paddingTop: p.drawer ? 16 : p.framed ? 32 : p.form ? 8 : 0,
              paddingBottom: p.framed ? 18 : p.form ? 0 : 16,
            }}
          >
            <View style={{ gap: 12 }}>{p.children}</View>
          </Scroll>
        }
      >
        {() => (
          <View style={{ flex: 1, minHeight: 0, padding: 20, gap: 10 }}>
            {p.children}
          </View>
        )}
      </If>
      <If when={!!p.notice}>{() => p.notice}</If>
      <If when={!!p.action}>
        {() => (
          <View
            style={{
              ...row,
              justifyContent: "flex-end",
              borderTopWidth: p.splitEditor || p.drawer || p.framed ? 1 : 0,
              borderColor: colors().line,
              paddingHorizontal: p.drawer
                ? 16
                : p.framed
                  ? 20
                  : p.form
                    ? 24
                    : 20,
              paddingTop: p.drawer ? 10 : p.framed ? 15 : p.form ? 12 : 14,
              paddingBottom: p.drawer ? 10 : p.framed ? 15 : p.form ? 20 : 14,
              gap: 8,
            }}
          >
            <If when={!!p.footerTools}>
              {() => (
                <View style={{ flex: 1, alignItems: "flex-start" }}>
                  {p.footerTools}
                </View>
              )}
            </If>
            <If when={p.form}>
              {() => (
                <Button
                  label="取消"
                  outline
                  disabled={p.locked}
                  style={{
                    height: p.framed ? 35 : 32,
                    minWidth: p.framed ? 0 : 60,
                    paddingHorizontal: 13,
                  }}
                  onPress={close}
                />
              )}
            </If>
            <Button
              id="share-confirm"
              primary
              style={{
                height: p.framed ? 35 : p.form ? 32 : 35,
                minWidth: p.form && !p.framed ? 60 : undefined,
                paddingHorizontal: 13,
              }}
              label={p.action}
              disabled={p.locked}
              onPress={p.submit}
            />
          </View>
        )}
      </If>
    </Dialog>
  );
}
