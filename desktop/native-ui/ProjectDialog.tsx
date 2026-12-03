import {
  cleanup,
  keymap,
  effect,
  Scroll,
  View,
  reduceMotion,
  signal,
  windowSize,
  type JSX,
} from "nsh";
import { Dialog } from "nsh/base";
import { Button, Label, caption, colors, row } from "./controls";

export const projectFormDepth = signal(0);
export const blurredDialogs = signal(0);

export function mountProjectDialog(blur = true) {
  projectFormDepth.set(projectFormDepth() + 1);
  if (blur) blurredDialogs.set(blurredDialogs() + 1);
  cleanup(() => {
    projectFormDepth.set(Math.max(0, projectFormDepth() - 1));
    if (blur) blurredDialogs.set(Math.max(0, blurredDialogs() - 1));
  });
}

export function ProjectDialog(p: {
  title: string;
  save: () => Promise<void | boolean>;
  close: () => void;
  focus?: () => void;
  children: JSX.Element;
  height?: number;
  width?: number;
  submitLabel?: string;
  canSave?: boolean;
  errorKey?: unknown;
  cancelDuringSubmit?: boolean;
  onEscape?: () => boolean;
  cancelFocus?: boolean;
  padding?: number;
  footerHeight?: number;
  titleSize?: number;
  fileReview?: boolean;
  bindSubmit?: (fn: () => void) => void;
  bindPending?: (pending: () => boolean) => void;
  bindScrollTop?: (fn: () => void) => void;
}) {
  const pending = signal(false),
    error = signal("");
  let cancel: any, scroller: any;
  const canClose = () => !pending() || p.cancelDuringSubmit === true;
  effect(() => {
    void p.errorKey;
    error.set("");
  });
  async function submit() {
    if (pending() || p.canSave === false) return;
    pending.set(true);
    error.set("");
    try {
      if ((await p.save()) !== false) p.close();
    } catch (e) {
      error.set((e as Error).message);
    } finally {
      pending.set(false);
    }
  }
  mountProjectDialog();
  cleanup(
    keymap.bind(
      {
        "mod+s": () => void submit(),
        escape: () => {
          if (canClose() && !p.onEscape?.()) p.close();
        },
      },
      { scope: "app", when: "always", overFocused: true },
    ),
  );
  p.bindSubmit?.(() => void submit());
  p.bindPending?.(pending);
  p.bindScrollTop?.(() => scroller?.scrollTo({ y: 0, animated: false }));
  const inset = () => (windowSize().width <= 570 ? 12 : 24);
  const width = () => Math.min(p.width || 520, windowSize().width - 24);
  const height = () =>
    Math.min(
      (p.height || 220) + (error() && !p.fileReview ? 40 : 0),
      windowSize().height - 24,
    );
  return (
    <Dialog
      testID="project-form"
      accessibilityLabel={caption(p.title)}
      animation={reduceMotion() ? "none" : "fade"}
      closeOnEscape={canClose() && !p.onEscape}
      closeOnBackdropPress={canClose()}
      onOpen={() => {
        if (p.cancelFocus) cancel?.focus();
        else p.focus?.();
      }}
      onOpenChange={(e) => {
        if (!e.open && canClose()) p.close();
      }}
      backdropStyle={{
        backgroundColor:
          colors().bg === "#ffffff"
            ? "rgba(15,23,42,0.36)"
            : "rgba(5,8,15,0.64)",
        backdropFilter: "blur(3px)",
      }}
      style={{
        position: "absolute",
        left: (windowSize().width - width()) / 2,
        top:
          p.fileReview &&
          windowSize().width >= 1000 &&
          windowSize().height >= 820
            ? 100
            : (windowSize().height - height()) / 2,
        width: width(),
        height: height(),
        backgroundColor: colors().surface,
        borderRadius: 9,
        borderWidth: 1,
        borderColor: colors().line,
        boxShadow: colors().shadow,
        overflow: "hidden",
      }}
    >
      <View style={{ flex: 1, minHeight: 0 }} testID="project-form-frame">
        <View
          style={{
            ...row,
            height: p.fileReview ? 52 : 51,
            paddingHorizontal: p.fileReview ? inset() : (p.padding ?? 18),
            justifyContent: "space-between",
            borderBottomWidth: p.fileReview ? 0 : 1,
            borderColor: colors().line,
          }}
        >
          <Label size={p.titleSize || 16} bold>
            {caption(p.title)}
          </Label>
          <Button
            title={caption("关闭")}
            icon="close"
            disabled={!canClose()}
            onPress={p.close}
          />
        </View>
        <Scroll
          ref={(v) => (scroller = v)}
          style={{
            flex: 1,
            minHeight: 0,
            paddingVertical: p.fileReview ? 0 : (p.padding ?? 16),
            paddingHorizontal: p.fileReview ? inset() : (p.padding ?? 16),
          }}
        >
          <View style={{ gap: 9 }}>{p.children}</View>
          <If when={error()}>
            {() => (
              <Label
                id="project-form-error"
                wrap
                color={colors().red}
                style={{ marginTop: 6 }}
              >
                {error()}
              </Label>
            )}
          </If>
        </Scroll>
        <View
          style={{
            ...row,
            justifyContent: "flex-end",
            gap: 8,
            height: p.fileReview ? 69 : (p.footerHeight ?? 52),
            paddingBottom: p.fileReview ? 6 : 0,
            paddingHorizontal: p.fileReview ? inset() : (p.padding ?? 16),
            borderTopWidth: p.fileReview ? 0 : 1,
            borderColor: colors().line,
          }}
        >
          <Button
            label={caption("取消")}
            bind={(v) => (cancel = v)}
            outline
            style={
              p.fileReview || p.footerHeight
                ? { height: 35, paddingHorizontal: 13 }
                : undefined
            }
            disabled={!canClose()}
            onPress={p.close}
          />
          <Button
            id="project-form-submit"
            label={caption(pending() ? "保存中…" : p.submitLabel || "确定")}
            primary
            style={
              p.fileReview || p.footerHeight
                ? { height: 35, paddingHorizontal: 13 }
                : undefined
            }
            disabled={pending() || p.canSave === false}
            onPress={() => void submit()}
          />
        </View>
      </View>
    </Dialog>
  );
}
