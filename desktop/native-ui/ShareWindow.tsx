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
import { projectFormDepth } from "./ProjectDialog";
import { Button, Label, colors, row } from "./controls";

export function ShareWindow(p: {
  title: string;
  height: number;
  locked?: boolean;
  stacked?: boolean;
  close: () => void;
  submit?: () => void;
  action?: string;
  children: JSX.Element;
}) {
  projectFormDepth.set(projectFormDepth() + 1);
  cleanup(() => projectFormDepth.set(Math.max(0, projectFormDepth() - 1)));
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
  const width = () => Math.min(768, windowSize().width - 24),
    height = () => Math.min(p.height, windowSize().height - 24);
  let closeButton: any;
  return (
    <Dialog
      testID="share-window"
      accessibilityLabel={p.title}
      animation={reduceMotion() ? "none" : "fade"}
      onOpen={() => setTimeout(() => closeButton?.focus(), 0)}
      closeOnEscape={false}
      closeOnBackdropPress={!p.locked}
      onOpenChange={(e) => {
        if (!e.open) close();
      }}
      backdropStyle={{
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
        left: (windowSize().width - width()) / 2,
        top: (windowSize().height - height()) / 2,
        width: width(),
        height: height(),
        backgroundColor: colors().surface,
        borderColor: colors().line,
        borderWidth: 1,
        borderRadius: 11,
        boxShadow: colors().shadow,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          ...row,
          paddingLeft: 20,
          paddingRight: 12,
          height: 55,
          justifyContent: "space-between",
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
      <Scroll
        style={{
          flex: 1,
          minHeight: 0,
          paddingHorizontal: 20,
          paddingBottom: 16,
        }}
      >
        <View style={{ gap: 12 }}>{p.children}</View>
      </Scroll>
      <If when={!!p.action}>
        {() => (
          <View
            style={{
              ...row,
              justifyContent: "flex-end",
              paddingHorizontal: 20,
              paddingVertical: 14,
            }}
          >
            <Button
              id="share-confirm"
              primary
              style={{ height: 35, paddingHorizontal: 13 }}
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
