import { View, windowSize } from "nsh";
import { directoryOptions } from "../../public/folder-tree.js";
import {
  Button,
  Field,
  Label,
  MenuChoice,
  caption,
  colors,
  row,
} from "./controls";
import { tcpCompletionChoices } from "./tcp-workspace";
import type { Wire } from "./Protocols";
import type { RecordData, Workspace } from "./workspace";

export function TCPSettings(p: {
  w: Workspace;
  tab: Wire;
  methods: RecordData[];
  edit: (patch: RecordData) => void;
  open: (id: string) => void;
}) {
  const { tab, w } = p;
  const editor = tab.tcp!;
  const def = tab.def;
  const compact = () => windowSize().width <= 650;
  const parent = () =>
    editor.parent?.definition() ||
    w
      .project()
      ?.protocols?.find(
        (entry: RecordData) =>
          entry.type === "tcp" &&
          entry.id === editor.parentId &&
          !entry.deletedAt,
      );
  const busy = () => tab.pending() || w.lifecycle();
  function setText(update: (value: string) => void, value: string) {
    if (busy()) return;
    update(value);
    tab.dirty.set(true);
  }
  const control = () => ({
    height: 36,
    borderColor: colors().line,
    borderWidth: 1,
  });
  const box = () => ({ flexGrow: 1, minWidth: compact() ? 135 : 162, gap: 5 });
  return (
    <View testID="tcp-settings" style={{ gap: 9, minWidth: 0 }}>
      <If when={editor.parentId && parent()}>
        {() => (
          <View style={{ ...row, gap: 7, minWidth: 0 }}>
            <Label color={colors().muted}>{caption("上级客户端")}</Label>
            <Button
              id="tcp-parent"
              label={parent()!.name}
              outline
              disabled={busy()}
              onPress={() => p.open(editor.parentId)}
            />
          </View>
        )}
      </If>
      <View
        style={{ ...row, flexWrap: "wrap", alignItems: "flex-start", gap: 8 }}
      >
        <If when={!editor.parentId}>
          {() => (
            <View style={box()}>
              <Label color={colors().muted}>{caption("目录")}</Label>
              <MenuChoice
                id="tcp-folder"
                label={caption("目录")}
                value={def().folder || ""}
                options={directoryOptions(w.project()).map(
                  ([value, label]) => ({
                    value,
                    label: value ? label : caption(label),
                  }),
                )}
                change={(folder) => p.edit({ folder })}
                disabled={busy()}
                style={control()}
              />
            </View>
          )}
        </If>
        <View style={box()}>
          <Label color={colors().muted}>{caption("连接超时（秒）")}</Label>
          <Field
            id="tcp-timeout"
            label={caption("连接超时（秒）")}
            value={editor.timeout()}
            change={(value) => setText(editor.timeout.set, value)}
            disabled={busy()}
            style={control()}
          />
        </View>
        <View style={box()}>
          <Label color={colors().muted}>{caption("报文接收完成条件")}</Label>
          <MenuChoice
            id="tcp-completion"
            label={caption("报文接收完成条件")}
            value={def().completion || "end"}
            options={tcpCompletionChoices.map(({ value, label }) => ({
              value,
              label: caption(label),
            }))}
            change={(completion) => p.edit({ completion })}
            disabled={busy()}
            style={control()}
          />
        </View>
        <If when={def().completion === "delimiter"}>
          {() => (
            <View style={box()}>
              <Label color={colors().muted}>{caption("分隔符（Hex）")}</Label>
              <Field
                id="tcp-delimiter"
                label={caption("分隔符（Hex）")}
                placeholder="0d0a"
                value={def().delimiterHex || ""}
                change={(delimiterHex) => p.edit({ delimiterHex })}
                disabled={busy()}
                style={{ ...control(), fontFamily: "monospace" }}
              />
            </View>
          )}
        </If>
      </View>
      <If when={!editor.method}>
        {() => (
          <View style={{ gap: 6 }}>
            <Label color={colors().muted}>{caption("客户端说明")}</Label>
            <Field
              id="tcp-description"
              label={caption("客户端说明")}
              value={editor.description()}
              change={(value) => setText(editor.description.set, value)}
              disabled={busy()}
              multiline
              style={{
                ...control(),
                height: compact() ? 90 : 118,
                fontFamily: "monospace",
              }}
            />
            <Each of={p.methods} key={(entry) => entry.id}>
              {(entry) => (
                <Button
                  id={"tcp-method-" + entry().id}
                  label={entry().name}
                  icon="protocol-tcp"
                  outline
                  disabled={busy()}
                  onPress={() => p.open(entry().id)}
                  style={{
                    justifyContent: "flex-start",
                    minHeight: 34,
                    paddingHorizontal: 8,
                  }}
                />
              )}
            </Each>
          </View>
        )}
      </If>
    </View>
  );
}
