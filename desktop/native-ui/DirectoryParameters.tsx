import { Scroll, View, signal } from "nsh";
import {
  parameterTabs,
  readAuth,
  readParameters,
  readScripts,
} from "../../public/directory-parameter-model.js";
import { directoryParameterTypes } from "../../public/global-parameters.js";
import {
  Button,
  Field,
  Label,
  MenuChoice,
  caption,
  colors,
  options,
  row,
} from "./controls";
import { AuthScope } from "./ProjectParameters";
import { DirectoryCheckbox } from "./DirectoryListMenus";
import { adjacentTab } from "./DesignTabs";
import type { RecordData, Workspace } from "./workspace";

const blank: RecordData = { key: "", value: "", enabled: true };
const titles = new Map<string, string>(
  parameterTabs.map(([key, label]) => [key, label]),
);
const tabKeys = parameterTabs.map(([key]) => key);
const columns = [
  ["key", "参数名", 0.3],
  ["type", "类型", 0.11],
  ["value", "参数值", 0.3],
  ["description", "说明", 0.29],
] as const;
export function DirectoryParameters(p: {
  w: Workspace;
  path: string;
  active: string;
  choose: (value: string) => void;
}) {
  const w = p.w;
  const areaWidth = signal(0),
    tabRefs = new Map<string, any>();
  const scope = () => ({
    path: p.path,
    directoryChanges: w.directoryScopeDrafts()[p.path],
  });
  const heading = () => caption(titles.get(p.active) || "Header");
  const records = () =>
    readParameters(w.project(), scope(), p.active) as RecordData[];
  const auth = () =>
    readAuth(w.project(), scope()) as RecordData | undefined | null;
  const scripts = () => readScripts(w.project(), scope()) as RecordData;
  const disabled = () => w.savingDirectoryScopes();
  const updateRows = (values: RecordData[]) =>
    w.editDirectoryScope(p.path, {
      parameters: {
        ...scope().directoryChanges?.parameters,
        [p.active]: values,
      },
    });
  const update = (index: number, patch: RecordData) => {
    const next = records().slice();
    next[index] = { ...(next[index] || blank), ...patch };
    updateRows(next);
  };
  function tab(key: string) {
    p.choose(key);
    requestAnimationFrame(() => {
      const control = tabRefs.get(key);
      control?.focus();
      control?.reveal({
        horizontal: "nearest",
        vertical: "nearest",
        animated: false,
      });
    });
  }
  const gridWidth = () => Math.max(660, areaWidth() - 2);
  const cellWidth = (fraction: number) =>
    Math.round((gridWidth() - 76) * fraction);
  const rowIndexes = () =>
    Array.from({ length: Math.min(100, records().length + 1) }, (_, i) => i);
  const full = () =>
    records().length > 0 && records().every((entry) => entry.enabled !== false);
  const inputStyle = (width: number) => ({
    width: width - 2,
    height: 34,
    borderWidth: 0,
    borderRadius: 3,
    backgroundColor: "transparent",
  });
  return (
    <View
      testID="directory-parameters"
      accessibilityLabel={caption("目录参数")}
      style={{ gap: 11 }}
    >
      <Scroll
        horizontal
        scrollbar={false}
        style={{ height: 37, borderBottomWidth: 1, borderColor: colors().line }}
      >
        <View
          role="tablist"
          accessibilityLabel={caption("目录参数类型")}
          style={{ ...row, height: 36, gap: 4 }}
        >
          <Each of={parameterTabs} key={(option) => option[0]}>
            {(option) => (
              <Button
                id={"directory-parameter-tab-" + option()[0]}
                role="tab"
                label={caption(option()[1])}
                selected={p.active === option()[0]}
                tabStop={p.active === option()[0]}
                bind={(v) => {
                  if (v) tabRefs.set(option()[0], v);
                  else tabRefs.delete(option()[0]);
                }}
                onPress={() => tab(option()[0])}
                onKey={(key) => {
                  const next = adjacentTab(tabKeys, option()[0], key);
                  if (next) tab(next);
                }}
                style={{
                  height: 36,
                  borderRadius: 0,
                  paddingHorizontal: 12,
                  borderBottomWidth: 2,
                  borderColor:
                    p.active === option()[0] ? colors().blue : "transparent",
                  backgroundColor: "transparent",
                }}
              />
            )}
          </Each>
        </View>
      </Scroll>
      <If when={p.active === "auth"}>
        {() => (
          <View style={{ gap: 13 }}>
            <DirectoryCheckbox
              id="directory-auth-enabled"
              name={caption("覆盖上级认证")}
              selected={!!auth()}
              disabled={disabled()}
              change={(on) =>
                w.editDirectoryScope(p.path, {
                  auth: on ? { type: "none" } : null,
                })
              }
            >
              <Label>{caption("覆盖上级认证")}</Label>
            </DirectoryCheckbox>
            <If when={auth()}>
              {() => (
                <AuthScope
                  value={auth()!}
                  disabled={disabled()}
                  change={(value) =>
                    w.editDirectoryScope(p.path, { auth: value })
                  }
                />
              )}
            </If>
          </View>
        )}
      </If>
      <If when={p.active === "beforeScript" || p.active === "afterScript"}>
        {() => (
          <View style={{ gap: 10 }}>
            <DirectoryCheckbox
              id="directory-scripts-enabled"
              name={caption("启用目录脚本")}
              selected={scripts().enabled !== false}
              disabled={disabled()}
              change={(enabled) =>
                w.editDirectoryScope(p.path, {
                  scripts: { ...scripts(), enabled },
                })
              }
            >
              <Label>{caption("启用目录脚本")}</Label>
            </DirectoryCheckbox>
            <Field
              id={"directory-" + p.active}
              label={heading()}
              multiline
              value={scripts()[p.active] || ""}
              disabled={disabled()}
              change={(value) =>
                w.editDirectoryScope(p.path, {
                  scripts: { ...scripts(), [p.active]: value },
                })
              }
              style={{ fontFamily: "monospace", height: 180 }}
            />
          </View>
        )}
      </If>
      <If when={["headers", "form", "query", "cookies"].includes(p.active)}>
        {() => (
          <View style={{ gap: 12 }}>
            <Label color={colors().muted} style={{ marginTop: 4 }}>
              {caption("公共参数")}（{heading()}）
            </Label>
            <View
              testID="directory-parameter-grid"
              onLayout={(event) => areaWidth.set(event.bounds.size.width)}
              style={{
                borderWidth: 1,
                borderColor: colors().line,
                minWidth: 0,
              }}
            >
              <Scroll
                horizontal
                role="group"
                accessibilityLabel={caption("目录公共参数")}
                style={{ height: 34 + rowIndexes().length * 54 }}
              >
                <View style={{ width: gridWidth() }}>
                  <View
                    style={{
                      ...row,
                      height: 34,
                      backgroundColor: colors().subtle,
                      borderBottomWidth: 1,
                      borderColor: colors().line,
                    }}
                  >
                    <View style={{ width: 38, alignItems: "center" }}>
                      <DirectoryCheckbox
                        id="directory-parameter-check-all"
                        name={caption("启用全部参数")}
                        selected={full()}
                        mixed={
                          !full() &&
                          records().some((entry) => entry.enabled !== false)
                        }
                        disabled={disabled() || !records().length}
                        change={(enabled) =>
                          updateRows(
                            records().map((entry) => ({ ...entry, enabled })),
                          )
                        }
                      />
                    </View>
                    <Each of={columns} key={(col) => col[0]}>
                      {(col) => (
                        <Label
                          size={12}
                          bold
                          color={colors().secondary}
                          style={{
                            width: cellWidth(col()[2]),
                            paddingLeft: 10,
                          }}
                        >
                          {caption(col()[1])}
                        </Label>
                      )}
                    </Each>
                  </View>
                  <Each of={rowIndexes()} key={(index) => index}>
                    {(index) => {
                      const record = () => records()[index()] || blank;
                      const label = (value: string) =>
                        heading() + " " + caption(value) + " " + (index() + 1);
                      return (
                        <View
                          style={{
                            ...row,
                            height: 54,
                            borderBottomWidth:
                              index() + 1 === rowIndexes().length ? 0 : 1,
                            borderColor: colors().line,
                          }}
                        >
                          <View style={{ width: 38, alignItems: "center" }}>
                            <DirectoryCheckbox
                              id={"directory-param-enable-" + index()}
                              name={caption("启用参数") + " " + (index() + 1)}
                              selected={record().enabled !== false}
                              disabled={disabled()}
                              change={(enabled) => update(index(), { enabled })}
                            />
                          </View>
                          <Field
                            id={"directory-param-key-" + index()}
                            label={label("参数名")}
                            value={record().key}
                            disabled={disabled()}
                            maxLength={200}
                            change={(key) => update(index(), { key })}
                            style={inputStyle(cellWidth(0.3))}
                          />
                          <MenuChoice
                            id={"directory-param-type-" + index()}
                            label={label("参数类型")}
                            value={record().schema?.type || "string"}
                            options={options(directoryParameterTypes)}
                            disabled={disabled()}
                            change={(type) =>
                              update(index(), {
                                schema:
                                  type === "string" ? undefined : { type },
                              })
                            }
                            style={{
                              width: cellWidth(0.11),
                              maxWidth: 114,
                              height: 34,
                            }}
                            menuWidth={112}
                          />
                          <Field
                            id={"directory-param-value-" + index()}
                            label={label("参数值")}
                            value={record().value}
                            disabled={disabled()}
                            change={(value) => update(index(), { value })}
                            style={inputStyle(cellWidth(0.3))}
                          />
                          <Field
                            id={"directory-param-description-" + index()}
                            label={label("参数说明")}
                            value={record().description || ""}
                            disabled={disabled()}
                            maxLength={2000}
                            change={(description) =>
                              update(index(), { description })
                            }
                            style={inputStyle(cellWidth(0.29))}
                          />
                          <If when={!!records()[index()]}>
                            {() => (
                              <Button
                                title={
                                  caption("移除参数") + " " + (index() + 1)
                                }
                                icon="close"
                                disabled={disabled()}
                                onPress={() =>
                                  updateRows(
                                    records().filter((_, i) => i !== index()),
                                  )
                                }
                              />
                            )}
                          </If>
                        </View>
                      );
                    }}
                  </Each>
                </View>
              </Scroll>
            </View>
          </View>
        )}
      </If>
    </View>
  );
}
