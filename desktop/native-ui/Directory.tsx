import { Scroll, View, signal, windowSize, type InputRef } from "nsh";
import { openSavedShare } from "./share-data";
import { DirectoryList } from "./DirectoryList";
import type { DirectoryResourceControls } from "./DirectoryStructureDialog";
import { DirectoryParameters } from "./DirectoryParameters";
import { DirectorySettings } from "./DirectorySettings";
import { directoryDetails, editDirectoryDetails } from "./directory-scopes";
import { createDirectoryListState } from "./directory-list-state";
import { adjacentTab } from "./DesignTabs";
import { Button, Field, Label, caption, colors, row } from "./controls";
import type { Workspace, RecordData } from "./workspace";

const panels = [
  ["description", "目录设置"],
  ["parameters", "目录参数"],
  ["list", "接口列表"],
];

export function Directory(p: {
  w: Workspace;
  path: string;
  save: () => Promise<void>;
  controls: DirectoryResourceControls;
  openProtocol?: (name: string, item: RecordData) => void;
}) {
  const { w, path } = p;
  const owner = () => w.project()!;
  const draft = () => w.directoryScopeDrafts()[path];
  const creating = () => !!draft()?.creating;
  const details = () => directoryDetails(owner(), path, draft());
  const existingView = w.directoryLists.get(path);
  const state = existingView || createDirectoryListState();
  const currentDraft = () =>
    creating() && w.pane() === "directory" && w.activeFolder() === path;
  let focusName = creating() && !existingView;
  let nameField: InputRef | undefined;
  w.directoryLists.set(path, state);
  const tab = state.activePanel;
  const frame = signal(650);
  const compact = () => windowSize().width <= 650;
  const stacked = () => windowSize().width <= 500;
  const expanded = () => tab() === "description" && state.descriptionExpanded();
  const editorHeight = () =>
    Math.max(
      320,
      frame() -
        31 -
        (expanded() ? 0 : compact() ? 242 : 169) -
        (stacked() && !expanded() ? 43 : 0),
    );
  const busy = () => w.lifecycle() || w.saving() || w.savingDirectoryScopes();
  let shareButton: any;
  const tabControls = new Map<string, any>();
  function choose(key: string) {
    tab.set(key);
    requestAnimationFrame(() => tabControls.get(key)?.focus());
  }
  return (
    <Scroll
      testID="directory-workspace"
      onLayout={(event) => frame.set(event.bounds.size.height)}
      style={{
        flex: 1,
        minHeight: 0,
        minWidth: 0,
        paddingHorizontal: 13,
        paddingTop: 18,
        paddingBottom: 13,
        backgroundColor: colors().bg,
      }}
    >
      <View style={{ gap: 12, minWidth: 0 }}>
        <View
          style={{
            ...row,
            gap: 8,
            flexDirection: stacked() ? "column" : "row",
            display: expanded() ? "none" : "flex",
          }}
        >
          <View
            style={{
              ...row,
              flex: stacked() ? undefined : 1,
              alignSelf: "stretch",
              minWidth: 0,
              gap: 3,
            }}
          >
            <Label>{caption("名称")}</Label>
            <Field
              id="directory-heading"
              label={caption("名称")}
              value={details().name}
              change={(name) => editDirectoryDetails(w, path, { name })}
              disabled={busy()}
              bind={(field) => {
                nameField = field;
                if (!focusName || !field) return;
                requestAnimationFrame(() => {
                  if (focusName && currentDraft() && nameField === field)
                    field.focus();
                });
              }}
              focus={() => {
                if (!focusName) return;
                focusName = false;
                const field = nameField;
                const initialName = details().name;
                requestAnimationFrame(() => {
                  if (
                    currentDraft() &&
                    initialName === details().name &&
                    nameField === field
                  )
                    field?.setSelection(0, initialName.length);
                });
              }}
              revealStart={!creating()}
              maxLength={500}
              style={{
                width: stacked() ? undefined : 312,
                flex: stacked() ? 1 : undefined,
                flexShrink: 1,
                minWidth: 0,
                height: 37,
                paddingHorizontal: 8,
                borderColor: colors().line,
                fontSize: 14,
                fontWeight: "600",
              }}
            />
          </View>
          <View
            style={{
              ...row,
              alignSelf: stacked() ? "flex-end" : "auto",
              gap: 8,
            }}
          >
            <If when={!creating()}>
              {() => (
                <Button
                  id="directory-share"
                  title={caption("分享")}
                  label={caption("分享")}
                  outline
                  bind={(v) => (shareButton = v)}
                  style={{ height: 35, minWidth: 52, borderColor: colors().line }}
                  disabled={busy()}
                  onPress={() => {
                    const projectId = owner().id;
                    w.act(() =>
                      openSavedShare(
                        w,
                        "folder",
                        path,
                        () => w.pane() === "directory" && w.activeFolder() === path,
                        () =>
                          requestAnimationFrame(() => {
                            if (
                              w.project()?.id === projectId &&
                              w.activeFolder() === path
                            )
                              shareButton?.focus();
                          }),
                      ),
                    );
                  }}
                />
              )}
            </If>
            <Button
              id="directory-save"
              label={caption("保存")}
              primary
              gradient
              style={{ height: 35, minWidth: 52 }}
              disabled={busy()}
              onPress={() => w.act(p.save)}
            />
          </View>
        </View>
        <View
          style={{
            ...row,
            display: expanded() ? "none" : "flex",
            alignSelf: "flex-start",
            height: 35,
            gap: 2,
            borderWidth: 1,
            borderColor: colors().line,
            borderRadius: 8,
            paddingHorizontal: 3,
            backgroundColor: colors().panel,
          }}
        >
          <Each of={panels} key={(item) => item[0]}>
            {(item) => (
              <Button
                id={
                  "directory-" +
                  (item()[0] === "description" ? "settings" : item()[0]) +
                  "-tab"
                }
                role="tab"
                label={caption(item()[1])}
                selected={tab() === item()[0]}
                tabStop={tab() === item()[0]}
                bind={(v) => {
                  if (v) tabControls.set(item()[0], v);
                  else tabControls.delete(item()[0]);
                }}
                onPress={() => choose(item()[0])}
                onKey={(key) => {
                  const next = adjacentTab(
                    panels.map((panel) => panel[0]),
                    item()[0],
                    key,
                  );
                  if (next) choose(next);
                }}
                style={{
                  height: 27,
                  paddingHorizontal: compact() ? 6 : 12,
                  backgroundColor:
                    tab() === item()[0] ? colors().surface : "transparent",
                  boxShadow:
                    tab() === item()[0]
                      ? "0 1px 4px rgba(18,30,48,0.13)"
                      : undefined,
                }}
              />
            )}
          </Each>
        </View>
        <If when={tab() === "description"}>
          {() => (
            <DirectorySettings
              w={w}
              path={path}
              state={state}
              height={editorHeight()}
              compact={compact()}
            />
          )}
        </If>
        <If when={tab() === "parameters"}>
          {() => (
            <DirectoryParameters
              w={w}
              path={path}
              active={state.parameter()}
              choose={state.parameter.set}
            />
          )}
        </If>
        <If when={tab() === "list"}>
          {() => (
            <DirectoryList
              w={w}
              path={path}
              openProtocol={p.openProtocol}
              state={state}
              controls={p.controls}
            />
          )}
        </If>
      </View>
    </Scroll>
  );
}
