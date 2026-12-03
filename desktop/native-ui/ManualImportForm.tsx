import { cleanup, keymap, reduceMotion, Scroll, View, windowSize } from "nsh";
import { Dialog } from "nsh/base";
import { localImportModes } from "../../public/local-import-modes.js";
import { Button, Field, Label, caption, colors, points, row } from "./controls";
import { ImportSources, ImportChooser } from "./ImportSources";
import { mountProjectDialog } from "./ProjectDialog";

export function ManualImportForm(p: {
  mode: string;
  chooseMode: (mode: string) => void;
  file: string;
  directory: string;
  pick: () => Promise<void>;
  paste: string;
  edit: (input: string) => void;
  busy: boolean;
  previewing: boolean;
  error: string;
  preview: (format: string) => void;
  close: () => void;
  submit: () => void;
}) {
  const source = () => localImportModes.find((item) => item.value === p.mode)!;
  const directory = () => p.mode === "apipost-directory";
  const pasteLabel = () =>
    caption(p.mode === "restore" ? "粘贴备份 JSON" : "粘贴 JSON、YAML 或 cURL");
  const size = windowSize;
  const narrow = () => size().width <= 640;
  const width = () => Math.min(1022, Math.max(1, size().width - 32));
  const tallUpload = () => size().width >= 1000 && size().height >= 820;
  const mayPreview = () => p.mode === "interfaces" && !!p.file;
  const height = () =>
    Math.min(
      size().height - 32,
      (directory() ? 607.5 : p.mode === "restore" ? 746.5 : 766) +
        (tallUpload() ? 0 : -51) +
        (narrow() ? 266 : 0) +
        (mayPreview() ? 41 : 0) +
        (p.error ? 32 : 0),
    );
  let focusSource: (() => void) | undefined;
  const close = () => {
    if (!p.busy) p.close();
  };
  mountProjectDialog();
  cleanup(
    keymap.bind(
      { escape: close },
      { scope: "app", when: "always", overFocused: true },
    ),
  );
  return (
    <Dialog
      testID="manual-import-dialog"
      accessibilityLabel={caption("导入项目（手动）")}
      animation={reduceMotion() ? "none" : "fade"}
      closeOnEscape={false}
      closeOnBackdropPress={!p.busy}
      onOpenChange={(e) => {
        if (!e.open) close();
      }}
      onOpen={() => setTimeout(() => focusSource?.(), 0)}
      backdropStyle={{
        backgroundColor:
          colors().bg === "#ffffff"
            ? "rgba(15,23,42,0.36)"
            : "rgba(5,8,15,0.64)",
        backdropFilter: "blur(3px)",
      }}
      style={{
        position: "absolute",
        left: (size().width - width()) / 2,
        top: (size().height - height()) / 2,
        width: width(),
        height: height(),
        borderWidth: 1,
        borderColor: colors().line,
        borderRadius: 10,
        overflow: "hidden",
        backgroundColor: colors().surface,
        boxShadow: colors().shadow,
      }}
    >
      <View
        testID="manual-import-header"
        style={{
          ...row,
          height: 50,
          paddingLeft: 20,
          paddingRight: 12,
          borderBottomWidth: 1,
          borderColor: colors().line,
          justifyContent: "space-between",
        }}
      >
        <Label bold size={16}>
          {caption("导入项目（手动）")}
        </Label>
        <Button
          icon="close"
          title={caption("关闭")}
          disabled={p.busy}
          onPress={close}
        />
      </View>
      <Scroll
        testID="manual-import-scroll"
        style={{
          flex: 1,
          minHeight: 0,
          paddingHorizontal: narrow() ? 12 : 24,
          paddingVertical: narrow() ? 12 : 18,
        }}
      >
        <View>
          <ImportSources
            items={localImportModes}
            mode={p.mode}
            choose={p.chooseMode}
            busy={p.busy}
            bindFocus={(focus) => (focusSource = focus)}
          />
          <ImportChooser
            label={directory() ? "选择本地项目目录" : source().fileLabel!}
            filename={directory() ? p.directory : p.file}
            height={tallUpload() ? 219 : narrow() ? 132 : 168}
            directory={directory()}
            busy={p.busy}
            pick={p.pick}
          />
          <If when={mayPreview()}>
            {() => (
              <View style={{ ...row, flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                <Button
                  id="manual-preview-openapi"
                  outline
                  label={caption("预览 Swagger / OpenAPI")}
                  disabled={p.busy || p.previewing}
                  onPress={() => p.preview("openapi")}
                />
                <If when={/\.json$/i.test(p.file)}>
                  {() => (
                    <Button
                      id="manual-preview-apipost"
                      outline
                      label={caption("预览 Apipost")}
                      disabled={p.busy || p.previewing}
                      onPress={() => p.preview("apipost")}
                    />
                  )}
                </If>
              </View>
            )}
          </If>
          <If when={!directory()}>
            {() => (
              <View style={{ gap: 5, marginTop: 10 }}>
                <Label style={{ lineHeight: points(19) }}>
                  {caption(
                    p.mode === "restore"
                      ? "或粘贴备份 JSON"
                      : "或粘贴 JSON、YAML 或 cURL",
                  )}
                </Label>
                <Field
                  id="manual-import-text"
                  label={pasteLabel()}
                  placeholder={pasteLabel()}
                  value={p.paste}
                  change={p.edit}
                  disabled={p.busy}
                  multiline
                  style={{
                    height: 86,
                    padding: 9,
                    borderColor: colors().line,
                    backgroundColor: colors().bg,
                    fontFamily: "monospace",
                  }}
                />
                <Label wrap size={12} color={colors().muted}>
                  {caption("同时选择文件和粘贴时，使用所选文件。")}
                </Label>
              </View>
            )}
          </If>
          <Label
            wrap
            size={12}
            color={colors().muted}
            style={{ marginTop: 14 }}
          >
            {caption("仅从本机选择或粘贴内容，不发送其中的请求。")}
          </Label>
        </View>
      </Scroll>
      <If when={!!p.error}>
        {() => (
          <View
            accessibilityLiveRegion="polite"
            style={{
              paddingHorizontal: narrow() ? 12 : 24,
              paddingVertical: 6,
            }}
          >
            <Label id="manual-import-error" wrap color={colors().red}>
              {p.error}
            </Label>
          </View>
        )}
      </If>
      <View
        testID="manual-import-footer"
        style={{
          ...row,
          height: 66,
          gap: 8,
          justifyContent: "flex-end",
          paddingHorizontal: 20,
          borderTopWidth: 1,
          borderColor: colors().line,
        }}
      >
        <Button
          outline
          label={caption("取消")}
          disabled={p.busy}
          style={{ height: 35, paddingHorizontal: 13 }}
          onPress={close}
        />
        <Button
          id="manual-import-submit"
          primary
          disabled={p.busy || p.previewing}
          label={caption("导入")}
          style={{ height: 35, paddingHorizontal: 13 }}
          onPress={p.submit}
        />
      </View>
    </Dialog>
  );
}
