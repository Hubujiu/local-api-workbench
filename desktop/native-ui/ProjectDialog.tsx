import {
  cleanup,
  keymap,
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
  save: () => Promise<void>;
  close: () => void;
  focus?: () => void;
  children: JSX.Element;
  height?: number;
  width?: number;
  submitLabel?: string;
  canSave?: boolean;
  bindSubmit?: (fn: () => void) => void;
}) {
  const pending = signal(false),
    error = signal("");
  async function submit() {
    if (pending() || p.canSave === false) return;
    pending.set(true);
    error.set("");
    try {
      await p.save();
      p.close();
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
          if (!pending()) p.close();
        },
      },
      { scope: "app", when: "always", overFocused: true },
    ),
  );
  p.bindSubmit?.(() => void submit());
  const width = () => Math.min(p.width || 520, windowSize().width - 24);
  const height = () =>
    Math.min((p.height || 220) + (error() ? 40 : 0), windowSize().height - 24);
  return (
    <Dialog
      testID="project-form"
      accessibilityLabel={caption(p.title)}
      animation={reduceMotion() ? "none" : "fade"}
      closeOnEscape={!pending()}
      closeOnBackdropPress={!pending()}
      onOpen={() => p.focus?.()}
      onOpenChange={(e) => {
        if (!e.open && !pending()) p.close();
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
        top: (windowSize().height - height()) / 2,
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
            height: 51,
            paddingHorizontal: 18,
            justifyContent: "space-between",
            borderBottomWidth: 1,
            borderColor: colors().line,
          }}
        >
          <Label size={16} bold>
            {caption(p.title)}
          </Label>
          <Button
            title={caption("关闭")}
            icon="close"
            disabled={pending()}
            onPress={p.close}
          />
        </View>
        <Scroll style={{ flex: 1, minHeight: 0, padding: 16 }}>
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
            height: 52,
            paddingHorizontal: 16,
            borderTopWidth: 1,
            borderColor: colors().line,
          }}
        >
          <Button
            label={caption("取消")}
            outline
            disabled={pending()}
            onPress={p.close}
          />
          <Button
            id="project-form-submit"
            label={caption(pending() ? "保存中…" : p.submitLabel || "确定")}
            primary
            disabled={pending() || p.canSave === false}
            onPress={() => void submit()}
          />
        </View>
      </View>
    </Dialog>
  );
}
