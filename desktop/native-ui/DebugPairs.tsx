import { Scroll, View, cleanup, effect, signal } from "nsh";
import { Menu, MenuItem } from "nsh/base";
import {
  debugPairFromKey,
  debugPairSelection,
  headerNames,
} from "../../public/debug-pair-model.js";
import { Button, Choice, Field, Glyph, Label, colors, row } from "./controls";
import { CookieLibrary } from "./CookieLibrary";
import { DictionaryParameter } from "./DictionaryParameter";
import { DynamicPair } from "./DesignPairs";
import { LiteralQuery } from "./LiteralQuery";
import { ShareCheck } from "./SharePicker";
import type { RecordData, Workspace } from "./workspace";

const encoding = [
  { value: "raw", label: "保持原值" },
  { value: "apipost", label: "名称和值：避免重复编码" },
  { value: "apipost-name", label: "仅名称：避免重复编码" },
];
const smallButton = { height: 26, paddingHorizontal: 5, borderRadius: 4 };
type Group = "headers" | "query" | "cookies";

export function DebugPairs(p: { w: Workspace; group: Group }) {
  const w = p.w,
    group = p.group,
    owner = w.project()!.id,
    id = w.selected(),
    r = () => w.current()!;
  const rows = (): RecordData[] => r()?.[group] || [],
    label =
      group === "headers" ? "Header" : group === "query" ? "Query" : "Cookie";
  const header = group === "headers" && r().graphqlEditorVersion !== 1;
  const compact =
    header || (group === "cookies" && r().graphqlEditorVersion !== 1);
  const blank = signal(""),
    nextEnabled = signal(true),
    dialog = signal<{
      kind: "choose" | "define" | "dynamic";
      index: number;
    } | null>(null);
  const jar = signal<string | null>(null),
    width = signal(850),
    refs = new Map<number, any>();
  let opener: any,
    live = true;
  cleanup(() => {
    live = false;
  });
  const owns = () =>
    live &&
    w.project()?.id === owner &&
    w.selected() === id &&
    w.pane() === "apis" &&
    w.mode() === "调试" &&
    w.parameter() === group;
  effect(() => {
    if (jar() !== null && jar() !== w.environment()) jar.set(null);
  });
  function write(list: RecordData[]) {
    if (owns()) w.edit({ [group]: list });
  }
  function patch(index: number, fields: RecordData) {
    if (owns() && rows()[index])
      w.replacePair(group, index, { ...rows()[index], ...fields });
  }
  function name(index: number, key: string) {
    if (!owns()) return;
    if (index < rows().length) {
      patch(index, { key });
      return;
    }
    const entry = debugPairFromKey(key);
    if (!entry) {
      blank.set(key);
      return;
    }
    write([...rows(), { ...entry, enabled: nextEnabled() }]);
    blank.set("");
    nextEnabled.set(true);
  }
  const aggregate = () => debugPairSelection(rows());
  const cell = { flex: 1, minWidth: 0 };
  const fieldStyle = {
    ...cell,
    height: 30,
    paddingHorizontal: 4,
    borderColor: "transparent",
  };
  const mobile = () => width() < 525;
  const firstInset = () => (compact && !mobile() ? 9 : 0);
  function closeJar() {
    jar.set(null);
    setTimeout(() => {
      if (owns()) opener?.focus();
    }, 0);
  }
  return (
    <Scroll style={{ flex: 1 }}>
      <View
        onLayout={(e) => width.set(e.bounds.size.width)}
        style={{ paddingVertical: 9, gap: 8 }}
      >
        <If when={group === "headers"}>
          {() => (
            <Button
              label="公共参数（Header）"
              icon="⚙"
              style={{ alignSelf: "flex-start", height: 30 }}
              onPress={() => {
                w.settingsSection.set("parameters");
                w.pane.set("settings");
              }}
            />
          )}
        </If>
        <If when={group === "query" && r().graphqlEditorVersion !== 1}>
          {() => <LiteralQuery w={w} />}
        </If>
        <View
          style={{
            borderWidth: 1,
            borderColor: colors().line,
            borderRadius: 4,
          }}
        >
          <View
            style={{
              ...row,
              paddingHorizontal: 7,
              minHeight: 35,
              gap: 4,
              backgroundColor: colors().bg,
            }}
          >
            <View style={{ ...row, ...cell, paddingLeft: firstInset() }}>
              <If when={compact}>
                {() => (
                  <ShareCheck
                    label={"启用全部 " + label + " 参数"}
                    on={aggregate().checked}
                    mixed={aggregate().indeterminate}
                    size={16}
                    disabled={aggregate().disabled}
                    change={() =>
                      write(
                        rows().map((v) => ({
                          ...v,
                          enabled: !aggregate().checked,
                        })),
                      )
                    }
                  />
                )}
              </If>
              <Label color={colors().muted}>参数名</Label>
            </View>
            <View style={{ ...row, ...cell, gap: 4 }}>
              <If when={group === "query"}>
                {() => (
                  <Button
                    title="空值 Query 参数添加等号"
                    label="="
                    selected={r().queryAddEqual !== false}
                    size={13}
                    style={{ height: 21, width: 21, paddingHorizontal: 0 }}
                    onPress={() =>
                      w.edit({ queryAddEqual: r().queryAddEqual === false })
                    }
                  />
                )}
              </If>
              <Label color={colors().muted}>参数值</Label>
            </View>
            <Label color={colors().muted} style={cell}>
              描述
            </Label>
          </View>
          <Each
            of={Array.from({ length: rows().length + 1 }, (_, i) => i)}
            key={(i) => i}
          >
            {(pos) => {
              const i = () => pos(),
                pending = () => i() === rows().length,
                item = (): RecordData => rows()[i()] || {};
              const value = () =>
                pending() ? blank() : String(item().key ?? "");
              const nameLabel = () =>
                pending() ? "新" + label + "参数名" : "参数名";
              const actions = () => (
                <View
                  style={{
                    ...row,
                    justifyContent: "flex-end",
                    gap: 3,
                    flexWrap: "wrap",
                  }}
                >
                  <Button
                    title={"编辑动态值 " + (item().key || i() + 1)}
                    label={item().dynamic ? "动态✓" : "动态"}
                    outline
                    size={12}
                    style={smallButton}
                    onPress={() => dialog.set({ kind: "dynamic", index: i() })}
                  />
                  <Button
                    title={"为参数 " + (i() + 1) + " 选择字典项"}
                    label="字典"
                    outline
                    size={12}
                    style={smallButton}
                    onPress={() => dialog.set({ kind: "choose", index: i() })}
                  />
                  <Button
                    title={"定义参数 " + (item().key || i() + 1)}
                    label="定义"
                    outline
                    size={12}
                    style={smallButton}
                    onPress={() => dialog.set({ kind: "define", index: i() })}
                  />
                  <Button
                    title="删除参数"
                    icon="close"
                    outline
                    size={12}
                    style={smallButton}
                    onPress={() => write(rows().filter((_, n) => n !== i()))}
                  />
                </View>
              );
              return (
                <View
                  style={{
                    borderTopWidth: 1,
                    borderColor: colors().line,
                    paddingHorizontal: 7,
                    paddingVertical: 2,
                    gap: 2,
                  }}
                >
                  <View style={{ ...row, gap: 4, minHeight: 32 }}>
                    <View
                      style={{ ...row, ...cell, paddingLeft: firstInset() }}
                    >
                      <If
                        when={compact || !pending()}
                        else={
                          <Button
                            title={"添加" + label + "参数"}
                            label="＋"
                            color={colors().blue}
                            style={{
                              height: 25,
                              width: 25,
                              paddingHorizontal: 0,
                            }}
                            onPress={() => refs.get(i())?.focus()}
                          />
                        }
                      >
                        {() => (
                          <ShareCheck
                            size={16}
                            label={
                              pending()
                                ? "启用新 " + label + " 参数"
                                : "启用参数"
                            }
                            on={
                              pending()
                                ? nextEnabled()
                                : item().enabled !== false
                            }
                            change={() =>
                              pending()
                                ? nextEnabled.set(!nextEnabled())
                                : patch(i(), {
                                    enabled: item().enabled === false,
                                  })
                            }
                          />
                        )}
                      </If>
                      <Field
                        id={"debug-" + group + "-key-" + i()}
                        label={nameLabel()}
                        value={value()}
                        bind={(v) => refs.set(i(), v)}
                        change={(v) => name(i(), v)}
                        revealStart
                        style={fieldStyle}
                      />
                      <If when={header}>
                        {() => (
                          <Menu
                            align="end"
                            popupStyle={{
                              minWidth: 168,
                              maxHeight: 250,
                              backgroundColor: colors().surface,
                              borderWidth: 1,
                              borderColor: colors().line,
                              borderRadius: 5,
                              padding: 4,
                            }}
                            trigger={
                              <View
                                accessibilityLabel={
                                  "选择常用 Header 名称 " + (i() + 1)
                                }
                                style={{
                                  width: 20,
                                  height: 28,
                                  alignItems: "center",
                                  justifyContent: "center",
                                }}
                              >
                                <Glyph name="chevron-down" size={10} />
                              </View>
                            }
                          >
                            <Each of={headerNames}>
                              {(entry) => (
                                <MenuItem
                                  accessibilityLabel={entry()}
                                  onSelect={() => {
                                    name(i(), entry());
                                    setTimeout(() => {
                                      if (owns()) refs.get(i())?.focus();
                                    }, 0);
                                  }}
                                  style={{ padding: 5 }}
                                >
                                  <Label>{entry()}</Label>
                                </MenuItem>
                              )}
                            </Each>
                          </Menu>
                        )}
                      </If>
                    </View>
                    <View style={cell}>
                      <If when={!pending()}>
                        {() => (
                          <Field
                            id={"debug-" + group + "-value-" + i()}
                            label="参数值"
                            placeholder="参数值 / {{变量}}"
                            value={String(item().value ?? "")}
                            change={(value) => patch(i(), { value })}
                            revealStart
                            style={{ ...fieldStyle, flex: undefined }}
                          />
                        )}
                      </If>
                    </View>
                    <View style={{ ...cell, alignItems: "stretch" }}>
                      <If
                        when={pending()}
                        else={
                          <>
                            <If when={!!item().description}>
                              {() => (
                                <Label wrap size={12}>
                                  {item().description}
                                </Label>
                              )}
                            </If>
                            <If when={!mobile()}>{actions}</If>
                          </>
                        }
                      >
                        {() => (
                          <Button
                            label="字典"
                            title="从字典添加"
                            size={12}
                            style={{ ...smallButton, alignSelf: "flex-end" }}
                            onPress={() =>
                              dialog.set({ kind: "choose", index: -1 })
                            }
                          />
                        )}
                      </If>
                    </View>
                  </View>
                  <If when={!pending() && mobile()}>{actions}</If>
                </View>
              );
            }}
          </Each>
        </View>
        <If when={group === "cookies"}>
          {() => (
            <>
              <View style={{ ...row, gap: 8, flexWrap: "wrap" }}>
                <Button
                  id="cookie-manager"
                  label="Cookie管理器"
                  outline
                  bind={(v) => (opener = v)}
                  style={{ height: 35 }}
                  onPress={() => jar.set(w.environment())}
                />
                <Label wrap color={colors().muted}>
                  按项目与环境隔离，默认关闭
                </Label>
              </View>
              <View style={{ ...row, gap: 8, flexWrap: "wrap" }}>
                <Label>参数表 Cookie 编码</Label>
                <Choice
                  label="参数表 Cookie 编码"
                  value={r().cookieEncoding || "raw"}
                  options={encoding}
                  menuWidth={203}
                  style={{
                    height: 36,
                    minWidth: 178,
                    borderWidth: 1,
                    borderRadius: 5,
                    borderColor: colors().edge,
                  }}
                  change={(cookieEncoding) => w.edit({ cookieEncoding })}
                />
              </View>
              <Label wrap color={colors().muted}>
                只作用于参数表，不重写显式 Cookie 请求头或 Cookie 管理器内容。
              </Label>
              <If when={jar() !== null && jar() === w.environment()}>
                {() => (
                  <CookieLibrary
                    w={w}
                    environment={jar()!}
                    current={() => owns() && jar() === w.environment()}
                    close={closeJar}
                  />
                )}
              </If>
            </>
          )}
        </If>
        <If when={dialog()}>
          {() => (
            <If
              when={dialog()!.kind === "dynamic"}
              else={
                <DictionaryParameter
                  w={w}
                  group={group}
                  index={dialog()!.index}
                  mode={dialog()!.kind as "choose" | "define"}
                  close={() => dialog.set(null)}
                />
              }
            >
              {() => (
                <DynamicPair
                  w={w}
                  group={group}
                  index={dialog()!.index}
                  close={() => dialog.set(null)}
                />
              )}
            </If>
          )}
        </If>
      </View>
    </Scroll>
  );
}
