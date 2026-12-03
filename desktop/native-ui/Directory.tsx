import { View, signal } from "nsh";
import { openSavedShare } from "./share-data";
import { DirectoryList } from "./DirectoryList";
import { TextView } from "nsh/base";
import { folderDisplayName } from "../../public/folder-tree.js";
import { Button, Field, Label, caption, colors, row } from "./controls";
import type { Workspace, RecordData } from "./workspace";

export function Directory(p: {
  w: Workspace;
  editFolder?: (path: string, trigger: any) => void;
  openProtocol?: (name: string, item: RecordData) => void;
}) {
  const w = p.w,
    path = () => w.activeFolder(),
    owner = () => w.project()!;
  const tab = signal("list"),
    preview = signal(false);
  let nameButton: any, shareButton: any;
  const retained = () =>
    owner().settings?.nativeInheritance?.folders?.find(
      (f: RecordData) => f.path === path(),
    );
  const description = () =>
    owner().settings?.folderDescriptions?.[path()] ??
    retained()?.description ??
    "";
  const changeDescription = (value: string) => {
    if (retained()) return;
    const settings = owner().settings || {};
    const all = { ...settings.folderDescriptions };
    if (value) all[path()] = value;
    else delete all[path()];
    w.updateProject({ settings: { ...settings, folderDescriptions: all } });
  };
  return (
    <View style={{ gap: 12 }}>
      <View style={{ ...row, height: 36, gap: 6 }}>
        <Label>{caption("名称")}</Label>
        <Button
          id="directory-heading"
          title={caption("编辑目录名称")}
          outline
          bind={(v) => (nameButton = v)}
          onPress={() => p.editFolder?.(path(), nameButton)}
          style={{
            width: 312,
            flexShrink: 1,
            minWidth: 0,
            height: 36,
            justifyContent: "flex-start",
          }}
        >
          <Label size={14} bold style={{ flex: 1, minWidth: 0 }}>
            {folderDisplayName(path(), owner().settings)}
          </Label>
        </Button>
        <View style={{ flex: 1 }} />
        <Button
          title={caption("分享")}
          label={caption("分享")}
          outline
          bind={(v) => (shareButton = v)}
          style={{ height: 35 }}
          onPress={() => {
            const directory = path(),
              projectId = owner().id;
            w.act(() =>
              openSavedShare(
                w,
                "folder",
                directory,
                () => w.pane() === "directory" && path() === directory,
                () =>
                  requestAnimationFrame(() => {
                    if (w.project()?.id === projectId && path() === directory)
                      shareButton?.focus();
                  }),
              ),
            );
          }}
        />
        <Button
          id="directory-save"
          label={caption("保存")}
          primary
          style={{ height: 35 }}
          disabled={w.saving()}
          onPress={() => w.act(w.save)}
        />
      </View>
      <View
        style={{
          ...row,
          alignSelf: "flex-start",
          height: 35,
          gap: 3,
          borderWidth: 1,
          borderColor: colors().line,
          borderRadius: 8,
          paddingHorizontal: 4,
          backgroundColor: colors().top,
        }}
      >
        <Button
          id="directory-settings-tab"
          role="tab"
          label={caption("目录设置")}
          selected={tab() === "description"}
          onPress={() => tab.set("description")}
          style={{
            height: 27,
            backgroundColor:
              tab() === "description" ? colors().surface : "transparent",
          }}
        />
        <Button
          id="directory-list-tab"
          role="tab"
          label={caption("接口列表")}
          selected={tab() === "list"}
          onPress={() => tab.set("list")}
          style={{
            height: 27,
            backgroundColor:
              tab() === "list" ? colors().surface : "transparent",
          }}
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
          <DirectoryList w={w} path={path()} openProtocol={p.openProtocol} />
        )}
      </If>
    </View>
  );
}
