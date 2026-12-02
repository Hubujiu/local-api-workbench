import { Scroll, View, signal } from "nsh";
import { openSavedShare } from "./share-data";
import { DocumentShares } from "./DocumentShares";
import { TextView } from "nsh/base";
import { caption, Button, Field, Glyph, Label, colors, row } from "./controls";
import { DictionaryWorkspace } from "./DictionaryWorkspace";
import { Directory } from "./Directory";
import { Recent } from "./Recent";
import type { RecordData, Workspace } from "./workspace";

type Props = {
  w: Workspace;
  protocolBusy?: () => boolean;
  openProtocol?: (name: string, item: RecordData) => void;
};
function Empty(p: { text: string }) {
  return (
    <View style={{ alignItems: "center", paddingVertical: 38, gap: 10 }}>
      <Glyph name="body-empty" size={28} />
      <Label color={colors().muted}>{p.text}</Label>
    </View>
  );
}
function Documents(p: Props) {
  const w = p.w;
  const filter = signal(""),
    preview = signal(false);
  const docs = (): RecordData[] =>
    (w.project()?.documents || []).filter((d: RecordData) => !d.deletedAt);
  const document = () => docs().find((d) => d.id === w.documentId());
  const change = (patch: RecordData) =>
    w.updateProject({
      documents: w
        .project()!
        .documents.map((d: RecordData) =>
          d.id === w.documentId() ? { ...d, ...patch } : d,
        ),
    });
  return (
    <View style={{ gap: 12 }}>
      <View style={{ ...row, gap: 10 }}>
        <Field
          label="搜索文档"
          placeholder="搜索文档"
          value={filter()}
          change={filter.set}
          style={{ flex: 1 }}
        />
        <Button
          label="新建文档"
          outline
          icon="add"
          onPress={() => {
            w.newDocument();
            preview.set(false);
          }}
        />
      </View>
      <Each
        of={docs().filter((d) =>
          d.title?.toLowerCase().includes(filter().trim().toLowerCase()),
        )}
        key={(d) => d.id}
      >
        {(d) => (
          <Button
            label={d().title}
            icon="protocol-markdown"
            selected={w.documentId() === d().id}
            style={{ justifyContent: "flex-start" }}
            onPress={() => w.documentId.set(d().id)}
          />
        )}
      </Each>
      <If
        when={document()}
        else={<Empty text={docs().length ? "选择文档" : "暂无文档"} />}
      >
        {() => (
          <View
            style={{
              gap: 10,
              paddingTop: 12,
              borderTopWidth: 1,
              borderColor: colors().line,
            }}
          >
            <Field
              label={caption("文档标题")}
              value={document()?.title || ""}
              change={(title) => change({ title })}
              style={{ fontSize: 17, fontWeight: "600" }}
            />
            <View style={{ ...row, gap: 6 }}>
              <Button
                label={caption("编辑")}
                selected={!preview()}
                onPress={() => preview.set(false)}
              />
              <Button
                label={caption("预览")}
                selected={preview()}
                onPress={() => preview.set(true)}
              />
              <View style={{ flex: 1 }} />
              <Button
                label="分享"
                icon="share"
                onPress={() => {
                  const id = document()!.id;
                  w.act(() =>
                    openSavedShare(
                      w,
                      "document",
                      id,
                      () => w.pane() === "docs" && w.documentId() === id,
                    ),
                  );
                }}
              />
              <Button label="保存文档" onPress={() => w.act(w.save)} />
            </View>
            <If
              when={preview()}
              else={
                <Field
                  label={caption("Markdown 正文")}
                  multiline
                  value={document()?.content || ""}
                  change={(content) => change({ content })}
                  style={{ height: 280, fontFamily: "monospace", padding: 10 }}
                />
              }
            >
              {() => (
                <TextView
                  testID="document-preview"
                  markdown={document()?.content || ""}
                  options={{ html: false }}
                  selectable
                  links="report"
                  styles={{ root: { color: colors().text } }}
                  style={{ padding: 8 }}
                />
              )}
            </If>
          </View>
        )}
      </If>
    </View>
  );
}
export function Resources(p: Props) {
  const w = p.w;
  return (
    <If
      when={w.pane() === "shares" || w.pane() === "dictionary"}
      else={
        <Scroll
          style={{
            flex: 1,
            padding: w.pane() === "recent" ? 16 : 24,
            backgroundColor: colors().bg,
          }}
        >
          <If when={w.pane() === "docs"}>
            {() => (
              <Label
                id="resource-heading"
                size={20}
                bold
                style={{ marginBottom: 18 }}
              >
                {caption("文档")}
              </Label>
            )}
          </If>
          <If when={w.pane() === "recent"}>
            {() => (
              <Each
                of={w.project() ? [w.project()!.id as string] : []}
                key={(id) => id}
              >
                {() => <Recent w={w} protocolBusy={p.protocolBusy} />}
              </Each>
            )}
          </If>
          <If when={w.pane() === "directory"}>
            {() => (
              <Each of={[w.activeFolder()]} key={(f) => f}>
                {() => <Directory w={w} openProtocol={p.openProtocol} />}
              </Each>
            )}
          </If>
          <If when={w.pane() === "docs"}>{() => <Documents w={w} />}</If>
        </Scroll>
      }
    >
      {() => (
        <Each of={w.project()?.id ? [w.project()!.id] : []} key={(id) => id}>
          {() => (
            <If
              when={w.pane() === "dictionary"}
              else={<DocumentShares w={w} />}
            >
              {() => <DictionaryWorkspace w={w} />}
            </If>
          )}
        </Each>
      )}
    </If>
  );
}
