import { View, signal } from "nsh";
import { openSavedShare } from "./share-data";
import { shareAssets } from "../../public/document-share-model.js";
import { TextView } from "nsh/base";
import {
  folderDisplayName,
  folderDisplayPath,
  activeFolderPaths,
} from "../../public/folder-tree.js";
import { Button, Field, Glyph, Label, caption, colors, row } from "./controls";
import type { Workspace, RecordData } from "./workspace";

export function Directory(p: {
  w: Workspace;
  openProtocol?: (name: string, item: RecordData) => void;
}) {
  const w = p.w,
    path = () => w.activeFolder(),
    owner = () => w.project()!;
  const tab = signal("list"),
    preview = signal(false),
    search = signal("");
  const retained = () =>
    owner().settings?.nativeInheritance?.folders?.find(
      (f: RecordData) => f.path === path(),
    );
  const description = () =>
    owner().settings?.folderDescriptions?.[path()] ??
    retained()?.description ??
    "";
  const match = (name: string) =>
    name.toLowerCase().includes(search().trim().toLowerCase());
  const subfolders = () =>
    Array.from(activeFolderPaths(owner()) as Set<string>).filter(
      (f) =>
        f.slice(0, f.lastIndexOf("/")) === path() &&
        f.includes("/") &&
        match(folderDisplayName(f, owner().settings)),
    );
  const requests = () =>
    w.requests().filter((r) => r.folder === path() && match(r.name));
  const docs = () =>
    ((owner().documents || []) as RecordData[]).filter(
      (d) => !d.deletedAt && d.folder === path() && match(d.title || ""),
    );
  const protocols = () =>
    shareAssets(owner()).filter(
      (item) =>
        !["http", "graphql", "document"].includes(item.kind) &&
        item.folder === path() &&
        match(item.name),
    );
  const changeDescription = (value: string) => {
    if (retained()) return;
    const settings = owner().settings || {};
    const all = { ...settings.folderDescriptions };
    if (value) all[path()] = value;
    else delete all[path()];
    w.updateProject({ settings: { ...settings, folderDescriptions: all } });
  };
  return (
    <View style={{ gap: 14 }}>
      <View style={{ ...row, gap: 10 }}>
        <Glyph name="folder" size={20} color={colors().blue} />
        <Label id="directory-heading" size={18} bold style={{ flex: 1 }}>
          {folderDisplayName(path(), owner().settings)}
        </Label>
        <If when={!!path()}>
          {() => (
            <Button
              label="分享"
              icon="share"
              onPress={() => {
                const folder = path();
                w.act(() =>
                  openSavedShare(
                    w,
                    "folder",
                    folder,
                    () => w.pane() === "directory" && path() === folder,
                  ),
                );
              }}
            />
          )}
        </If>
        <Button
          label={caption("新建接口")}
          icon="add"
          primary
          onPress={() => w.newRequest(path())}
        />
      </View>
      <Label size={12} wrap color={colors().muted}>
        {folderDisplayPath(path(), owner().settings)}
      </Label>
      <View
        style={{
          ...row,
          gap: 6,
          borderBottomWidth: 1,
          borderColor: colors().line,
          paddingBottom: 6,
        }}
      >
        <Button
          label={caption("接口列表")}
          selected={tab() === "list"}
          onPress={() => tab.set("list")}
        />
        <Button
          label={caption("目录描述")}
          selected={tab() === "description"}
          onPress={() => tab.set("description")}
        />
      </View>
      <If
        when={tab() === "list"}
        else={
          <View style={{ gap: 8 }}>
            <If when={!retained()}>
              {() => (
                <View style={{ ...row, gap: 4 }}>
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
                    label={caption("保存")}
                    outline
                    onPress={() => w.act(w.save)}
                  />
                </View>
              )}
            </If>
            <If
              when={preview() || !!retained()}
              else={
                <Field
                  label="目录 Markdown 正文"
                  multiline
                  value={description()}
                  change={changeDescription}
                  style={{ height: 230, fontFamily: "monospace" }}
                />
              }
            >
              {() => (
                <TextView
                  markdown={description() || caption("暂无详细说明")}
                  selectable
                  links="report"
                  options={{ html: false }}
                  styles={{ root: { color: colors().text } }}
                />
              )}
            </If>
          </View>
        }
      >
        {() => (
          <View style={{ gap: 3 }}>
            <Field
              label={caption("搜索目录或接口")}
              placeholder={caption("搜索目录或接口")}
              value={search()}
              change={search.set}
              style={{ maxWidth: 360, marginBottom: 10 }}
            />
            <Each of={subfolders()} key={(f) => f}>
              {(f) => (
                <Button
                  icon="folder"
                  label={folderDisplayName(f(), owner().settings)}
                  style={{ height: 36, justifyContent: "flex-start" }}
                  onPress={() => w.openFolder(f())}
                />
              )}
            </Each>
            <Each of={requests()} key={(r) => r.id}>
              {(r) => (
                <Button
                  id={"directory-request-" + r().id}
                  title={r().name}
                  style={{
                    ...row,
                    height: 38,
                    justifyContent: "flex-start",
                    borderBottomWidth: 1,
                    borderColor: colors().line,
                    gap: 10,
                  }}
                  onPress={() => w.select(r().id)}
                >
                  <Label color={colors().blue} size={11} bold>
                    {r().method}
                  </Label>
                  <Label>{r().name}</Label>
                  <Label color={colors().muted} style={{ flex: 1 }}>
                    {r().url}
                  </Label>
                </Button>
              )}
            </Each>
            <Each of={protocols()} key={(item) => item.ref}>
              {(item) => (
                <Button
                  label={item().name}
                  icon={
                    "protocol-" +
                    (item().kind === "websocket" ? "ws" : item().kind)
                  }
                  style={{ height: 36, justifyContent: "flex-start" }}
                  onPress={() => p.openProtocol?.(item().kind, item())}
                />
              )}
            </Each>
            <Each of={docs()} key={(d) => d.id}>
              {(d) => (
                <Button
                  label={d().title}
                  icon="protocol-markdown"
                  style={{ height: 36, justifyContent: "flex-start" }}
                  onPress={() => {
                    w.documentId.set(d().id);
                    w.pane.set("docs");
                  }}
                />
              )}
            </Each>
            <If
              when={
                !subfolders().length &&
                !requests().length &&
                !docs().length &&
                !protocols().length
              }
            >
              {() => (
                <View
                  style={{ alignItems: "center", gap: 10, paddingVertical: 38 }}
                >
                  <Glyph name="body-empty" size={32} />
                  <Label color={colors().muted}>{caption("暂无数据")}</Label>
                </View>
              )}
            </If>
          </View>
        )}
      </If>
    </View>
  );
}
