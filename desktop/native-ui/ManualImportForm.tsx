import { cleanup, keymap, reduceMotion, Scroll, View, windowSize } from "nsh";
import { Dialog } from "nsh/base";
import { localImportModes } from "../../public/local-import-modes.js";
import {
  Button,
  Field,
  Glyph,
  Label,
  caption,
  colors,
  points,
  row,
} from "./controls";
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
  const refs = new Map<string, any>();
  let picker: any;
  const close = () => {
    if (!p.busy) p.close();
  };
  function step(key: string, from: string) {
    const i = localImportModes.findIndex((item) => item.value === from);
    const n = localImportModes.length;
    const target =
      key === "Home"
        ? 0
        : key === "End"
          ? n - 1
          : ["ArrowRight", "ArrowDown"].includes(key)
            ? (i + 1) % n
            : ["ArrowLeft", "ArrowUp"].includes(key)
              ? (i + n - 1) % n
              : -1;
    if (target < 0 || p.busy) return;
    const next = localImportModes[target].value;
    p.chooseMode(next);
    refs.get(next)?.focus();
  }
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
      onOpen={() => setTimeout(() => refs.get(p.mode)?.focus(), 0)}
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
          <Label style={{ lineHeight: points(19) }}>
            {caption("数据来源")}
          </Label>
          <View
            role="radiogroup"
            accessibilityLabel={caption("数据来源")}
            style={{
              flexDirection: narrow() ? "column" : "row",
              gap: narrow() ? 21 : 16,
              marginTop: 24,
              marginBottom: 21,
            }}
          >
            <Each of={localImportModes} key={(v) => v.value}>
              {(item) => (
                <View
                  ref={(v) => {
                    if (v) refs.set(item().value, v);
                    else refs.delete(item().value);
                  }}
                  testID={"import-source-" + item().value}
                  role="radio"
                  accessibilityLabel={caption(item().title)}
                  accessibilityState={{ checked: p.mode === item().value }}
                  focusable={!p.busy && p.mode === item().value}
                  disabled={p.busy}
                  onPress={() => p.chooseMode(item().value)}
                  captureKeys={[
                    "ArrowLeft",
                    "ArrowRight",
                    "ArrowDown",
                    "ArrowUp",
                    "Home",
                    "End",
                  ]}
                  onKeyDown={(e) => step(e.key, item().value)}
                  style={{
                    width: narrow() ? "100%" : 178,
                    minHeight: narrow() ? 92 : 52,
                    paddingHorizontal: narrow() ? 12 : 9,
                    paddingVertical: narrow() ? 6 : 5,
                    flexDirection: narrow() ? "column" : "row",
                    alignItems: narrow() ? "flex-start" : "center",
                    justifyContent: "center",
                    gap: narrow() ? 0 : 6,
                    borderWidth: 1,
                    borderRadius: 4,
                    borderColor:
                      p.mode === item().value ? colors().blue : colors().line,
                    cursor: "pointer",
                    transitionProperty: "background-color",
                    transitionDuration: reduceMotion() ? 0 : 110,
                  }}
                  hoverStyle={{ backgroundColor: colors().subtle }}
                  activeStyle={{ backgroundColor: colors().soft }}
                  focusVisibleStyle={{
                    outlineWidth: 2,
                    outlineOffset: 2,
                    outlineColor: colors().blue,
                  }}
                >
                  <View
                    style={{
                      width: narrow() ? 24 : 20,
                      height: narrow() ? 24 : 20,
                      borderRadius: 6,
                      backgroundColor: colors().hover,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Glyph
                      name={item().glyph}
                      color={colors().text}
                      size={16}
                    />
                  </View>
                  <View style={{ minWidth: 0, flex: narrow() ? undefined : 1 }}>
                    <Label
                      bold
                      style={{ lineHeight: points(narrow() ? 19 : 16) }}
                    >
                      {caption(item().title)}
                    </Label>
                    <Label
                      size={narrow() ? 12 : 11}
                      style={{ lineHeight: points(narrow() ? 16 : 14) }}
                      color={colors().muted}
                    >
                      {caption(item().hint)}
                    </Label>
                  </View>
                  <View
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: 7,
                      alignSelf: "center",
                      marginTop: 1,
                      alignItems: "center",
                      justifyContent: "center",
                      borderWidth: 1,
                      borderColor:
                        p.mode === item().value
                          ? colors().blue
                          : colors().muted,
                      backgroundColor: colors().bg,
                    }}
                  >
                    <If when={p.mode === item().value}>
                      {() => (
                        <View
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: 4,
                            backgroundColor: colors().blue,
                          }}
                        />
                      )}
                    </If>
                  </View>
                </View>
              )}
            </Each>
          </View>
          <View
            style={{
              ...row,
              minHeight: 45,
              flexWrap: "wrap",
              gap: 16,
              borderTopWidth: 1,
              borderBottomWidth: 1,
              borderColor: colors().line,
            }}
          >
            <Label>{caption("导入位置")}</Label>
            <Label bold wrap>
              {caption(source().target)}
            </Label>
          </View>
          <Label
            id="manual-import-help"
            wrap
            color={colors().muted}
            style={{ marginVertical: 12, lineHeight: points(20) }}
          >
            {caption(source().help)}
          </Label>
          <Button
            id="manual-import-file"
            title={caption(
              directory() ? "选择本地项目目录" : source().fileLabel!,
            )}
            disabled={p.busy}
            style={{
              height: tallUpload() ? 219 : narrow() ? 132 : 168,
              flexDirection: "column",
              gap: 9,
              backgroundColor: colors().panel,
              borderWidth: 1,
              borderColor: colors().line,
              borderStyle: "dashed",
              borderRadius: 4,
            }}
            bind={(v) => (picker = v)}
            onPress={async () => {
              await p.pick();
              setTimeout(() => picker?.focus(), 0);
            }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                backgroundColor: colors().hover,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Glyph
                name={directory() ? "▧" : "upload-body"}
                size={16}
                color={colors().text}
              />
            </View>
            <View
              style={{
                ...row,
                flexWrap: "wrap",
                justifyContent: "center",
                gap: 4,
              }}
            >
              <Label bold>
                {caption(
                  directory() ? "选择本地项目目录" : source().fileLabel!,
                )}
              </Label>
              <Label
                id="manual-import-filename"
                wrap
                size={12}
                color={colors().muted}
              >
                {(directory() ? p.directory : p.file) ||
                  caption(directory() ? "未选择目录" : "未选择文件")}
              </Label>
            </View>
          </Button>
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
