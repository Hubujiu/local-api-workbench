import {
  Scroll,
  View,
  cleanup,
  reduceMotion,
  signal,
  windowSize,
  type InputRef,
  type ViewRef,
} from "nsh";
import { AlertDialog, Menu, MenuItem } from "nsh/base";
import {
  addHTTPPreWait,
  isHTTPPreWait,
  supportsHTTPPreWait,
  validateHTTPPreWaits,
} from "../../public/http-pre-wait-model.js";
import {
  scriptDialectNotice,
  scriptURLModeNotice,
  scriptSandboxHelp,
} from "../../public/script-dialect-model.js";
import { Button, Choice, Field, Glyph, Label, colors, row } from "./controls";
import { ShareCheck } from "./SharePicker";
import { ShareWindow } from "./ShareWindow";
import { InlineScript, ScriptDialog, type Phase } from "./RequestScript";
import { DatabaseOperationDialog } from "./RequestDatabaseOperation";
import { RequestActionRows } from "./RequestActionRows";
import type { Workspace, RecordData } from "./workspace";

function AdvancedOperations(p: {
  w: Workspace;
  phase: Phase;
  close: () => void;
}) {
  const w = p.w,
    project = w.project()?.id,
    id = w.selected(),
    original = w.current()?.[p.phase];
  const source = signal(JSON.stringify(original || [], null, 2)),
    error = signal("");
  let input: InputRef | undefined;
  function apply() {
    try {
      if (
        w.project()?.id !== project ||
        w.pane() !== "apis" ||
        w.mode() !== "调试" ||
        w.selected() !== id ||
        w.parameter() !== p.phase ||
        w.current()?.[p.phase] !== original
      )
        throw Error("接口或阶段已变化，请重新打开编辑器");
      const operations = JSON.parse(source());
      if (
        !Array.isArray(operations) ||
        operations.some((v) => !v || typeof v !== "object" || Array.isArray(v))
      )
        throw Error("请输入操作对象数组");
      if (p.phase === "before") validateHTTPPreWaits(w.current(), operations);
      w.edit({ [p.phase]: operations });
      p.close();
    } catch (e) {
      error.set((e as Error).message);
    }
  }
  return (
    <ShareWindow
      title="编辑声明式操作"
      width={760}
      height={570}
      framed
      form
      close={p.close}
      action="应用"
      submit={apply}
      focus={() => input?.focus()}
    >
      <Label>声明式操作 JSON</Label>
      <Field
        label="声明式操作 JSON"
        bind={(v) => (input = v)}
        multiline
        value={source()}
        change={source.set}
        style={{
          height: Math.max(150, Math.min(330, windowSize().height * 0.45)),
          fontFamily: "monospace",
        }}
      />
      <If when={!!error()}>
        {() => (
          <Label wrap color={colors().red}>
            {error()}
          </Label>
        )}
      </If>
    </ShareWindow>
  );
}

export function RequestActions(p: { w: Workspace; phase: Phase }) {
  const w = p.w,
    phase = p.phase,
    id = w.selected(),
    project = w.project()?.id,
    viewKey = JSON.stringify([id, phase]),
    view = w.scriptViews.get(viewKey) || {},
    r = () => w.current()!,
    items = (): RecordData[] => r()?.[phase] || [],
    plain = () => r()?.graphqlEditorVersion === 1,
    before = phase === "before";
  w.scriptViews.set(viewKey, view);
  const menu = signal(false),
    advanced = signal(view.advanced ?? plain()),
    scriptOpen = signal(view.scriptOpen ?? !!r()[phase + "Script"]),
    folded = signal(view.folded === true),
    policy = signal(false),
    collapsed = signal(false),
    modal = signal<"script" | "json" | null>(null);
  const database = signal<{ index: number; connections: RecordData[] } | null>(
    null,
  );
  const waits = new Map<number, InputRef>(),
    width = signal(843);
  let live = true,
    dbTicket = 0,
    addRef: ViewRef | undefined,
    expandRef: ViewRef | undefined,
    scriptRef: InputRef | undefined;
  cleanup(() => {
    live = false;
    ++dbTicket;
  });
  const owns = () =>
    live &&
    w.pane() === "apis" &&
    w.mode() === "调试" &&
    w.project()?.id === project &&
    w.selected() === id &&
    w.parameter() === phase;
  function focus(get: () => ViewRef | undefined) {
    setTimeout(() => {
      if (owns()) {
        const v = get();
        v?.focus();
        v?.reveal({
          horizontal: "nearest",
          vertical: "nearest",
          animated: false,
        });
      }
    }, 0);
  }
  async function openDatabase(index: number) {
    const ticket = ++dbTicket,
      entry = items()[index];
    if (index >= 0 && entry?.type !== "database") return;
    const connections = await w.api(w.projectPath() + "/database-connections");
    if (!owns() || ticket !== dbTicket || modal() || database()) return;
    if (index >= 0 && items()[index] !== entry)
      throw Error("操作已改变，请重新打开编辑器");
    if (!connections.length)
      throw Error("请先到配置 → 数据库连接，授权本项目的会话连接");
    database.set({ index, connections });
  }
  function toggleScript(value: boolean) {
    view.scriptOpen = value;
    scriptOpen.set(value);
  }
  function choose(key: string) {
    menu.set(false);
    if (!owns()) return;
    if (key === "script") {
      if (before) {
        toggleScript(true);
        focus(() => scriptRef);
      } else modal.set("script");
    } else if (key === "database") w.act(() => openDatabase(-1));
    else if (key === "wait") {
      const draft = { ...r(), before: items().slice() };
      const index = addHTTPPreWait(draft);
      w.edit({ before: draft.before });
      focus(() => waits.get(index));
    } else if (key === "assertions" || key === "extract") w.parameter.set(key);
  }
  async function changeMode(
    key: "scriptDialect" | "scriptURLMode",
    value: string,
  ) {
    const request = r(),
      mode = request[key] || (key === "scriptDialect" ? "legacy" : "string");
    if (mode === value) return;
    if (
      key === "scriptURLMode" &&
      value === "sdk" &&
      request.before?.some(isHTTPPreWait)
    )
      throw Error("请先删除前置等待，再切换 SDK URL 模式");
    const choice = await AlertDialog.show({
      title: key === "scriptURLMode" ? "切换 URL 脚本模式" : "切换脚本兼容模式",
      description:
        key === "scriptURLMode" ? scriptURLModeNotice : scriptDialectNotice,
      actions: [
        { id: "cancel", label: "取消", role: "cancel" },
        { id: "change", label: "切换" },
      ],
    });
    if (choice.action !== "change" || !owns() || r() !== request) return;
    w.edit(
      key === "scriptDialect"
        ? { scriptDialect: value }
        : {
            scriptURLMode: value === "sdk" ? "sdk" : undefined,
            scriptURLRuntime: undefined,
          },
    );
  }
  const inline = () => (
    <InlineScript
      w={w}
      phase={phase}
      folded={folded()}
      fold={(value) => {
        view.folded = value;
        folded.set(value);
      }}
      bind={(v) => {
        scriptRef = v;
      }}
    />
  );
  const commands = () =>
    before
      ? [
          ["script", "自定义脚本"],
          ["database", "数据库"],
          ...(supportsHTTPPreWait(r()) ? [["wait", "等待"]] : []),
        ]
      : [
          ["script", "自定义脚本"],
          ["assertions", "打开断言"],
          ["extract", "打开提取变量"],
        ];
  const selectStyle = () => ({
    height: 39,
    borderWidth: 1,
    borderColor: colors().edge,
    justifyContent: "flex-start" as const,
  });
  return (
    <>
      <Scroll style={{ flex: 1 }}>
        <View
          onLayout={(e) => width.set(e.bounds.size.width)}
          style={{ paddingTop: 14, paddingBottom: 12, gap: 10 }}
        >
          <If when={items().length > 0}>
            {() => (
              <RequestActionRows
                w={w}
                phase={phase}
                database={(i) => w.act(() => openDatabase(i))}
                collapsed={collapsed()}
                collapse={() => collapsed.set(!collapsed())}
                focusAdd={() => focus(() => addRef)}
                bindWait={(i, v) => waits.set(i, v)}
              />
            )}
          </If>
          <If when={before && !plain() && scriptOpen()}>
            {() => (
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
                    minHeight: 40,
                    paddingLeft: width() < 520 ? 7 : 12,
                    paddingRight: 6,
                    gap: 4,
                    borderBottomWidth: 1,
                    borderColor: colors().line,
                    flexWrap: "wrap",
                  }}
                >
                  <Label bold style={{ flex: 1, minWidth: 72 }}>
                    自定义脚本
                  </Label>
                  <Button
                    label="展开脚本编辑器"
                    bind={(v) => (expandRef = v)}
                    style={{ height: 35 }}
                    onPress={() => modal.set("script")}
                  />
                  <Button
                    label="收起"
                    style={{ height: 35 }}
                    onPress={() => {
                      toggleScript(false);
                      focus(() => addRef);
                    }}
                  />
                </View>
                {inline()}
              </View>
            )}
          </If>
          <If
            when={
              !plain() && !!r()[phase + "Script"] && (!before || !scriptOpen())
            }
          >
            {() => (
              <Label
                size={12}
                color={colors().muted}
                style={{ marginHorizontal: 5 }}
              >
                {before ? "已配置前置 JavaScript" : "已配置后置 JavaScript"}
              </Label>
            )}
          </If>
          <If when={!plain()}>
            {() => (
              <>
                <Menu
                  open={menu()}
                  onOpenChange={(e) => menu.set(e.open)}
                  align="center"
                  offset={12}
                  trigger={
                    <View
                      testID="add-request-operation"
                      ref={(v) => (addRef = v)}
                      accessibilityLabel="添加操作项"
                      style={{
                        ...row,
                        alignSelf: "stretch",
                        width: "100%",
                        height: 40,
                        justifyContent: "center",
                        borderWidth: 1,
                        borderStyle: "dashed",
                        borderColor: colors().line,
                        borderRadius: 4,
                        backgroundColor: menu() ? colors().panel : colors().bg,
                        transitionProperty: "background-color",
                        transitionDuration: reduceMotion() ? 0 : 120,
                      }}
                      hoverStyle={{ backgroundColor: colors().panel }}
                      focusVisibleStyle={{
                        outlineWidth: 2,
                        outlineColor: colors().blue,
                        outlineOffset: -2,
                      }}
                    >
                      <Label>＋ 添加操作项</Label>
                    </View>
                  }
                  popupStyle={{
                    width: 218,
                    padding: 5,
                    backgroundColor: colors().bg,
                    borderWidth: 1,
                    borderColor: colors().line,
                    borderRadius: 5,
                    boxShadow: colors().shadow,
                  }}
                >
                  <Each of={commands()} key={(v) => v[0]}>
                    {(cmd) => (
                      <MenuItem
                        accessibilityLabel={cmd()[1]}
                        onSelect={() => w.act(() => choose(cmd()[0]))}
                        style={{
                          minHeight: 34,
                          justifyContent: "center",
                          paddingHorizontal: 10,
                        }}
                      >
                        <Label>{cmd()[1]}</Label>
                      </MenuItem>
                    )}
                  </Each>
                </Menu>
                <Button
                  label="脚本与高级设置"
                  expanded={advanced()}
                  icon={advanced() ? "chevron-down" : "chevron-right"}
                  style={{
                    alignSelf: "flex-start",
                    height: 25,
                    paddingHorizontal: 5,
                  }}
                  onPress={() => {
                    view.advanced = !advanced();
                    advanced.set(view.advanced);
                  }}
                />
              </>
            )}
          </If>
          <If when={advanced() || plain()}>
            {() => (
              <View style={{ gap: 7 }}>
                <If when={!before || plain()}>{inline}</If>
                <View
                  style={{
                    flexDirection: width() < 500 ? "column" : "row",
                    gap: 10,
                  }}
                >
                  <View
                    style={{
                      flex: width() < 500 ? undefined : 1,
                      minWidth: 0,
                      gap: 3,
                    }}
                  >
                    <Label>脚本兼容模式</Label>
                    <Choice
                      label="脚本兼容模式"
                      value={r().scriptDialect || "legacy"}
                      options={[
                        {
                          value: "legacy",
                          label: "原有兼容模式（JSON 属性 / 环境变量）",
                        },
                        {
                          value: "apipost8",
                          label: "Apipost 8 子集（JSON 方法 / 请求变量）",
                        },
                      ]}
                      change={(v) =>
                        w.act(() => changeMode("scriptDialect", v))
                      }
                      style={selectStyle()}
                      menuWidth={Math.min(345, width())}
                    />
                  </View>
                  <View
                    style={{
                      flex: width() < 500 ? undefined : 1,
                      minWidth: 0,
                      gap: 3,
                    }}
                  >
                    <Label>URL脚本模式</Label>
                    <Choice
                      label="URL 脚本模式"
                      value={r().scriptURLMode || "string"}
                      options={[
                        { value: "string", label: "原有 URL 字符串" },
                        { value: "sdk", label: "SDK URL 对象（有界子集）" },
                      ]}
                      change={(v) =>
                        w.act(() => changeMode("scriptURLMode", v))
                      }
                      style={selectStyle()}
                    />
                  </View>
                </View>
                <View style={{ ...row, gap: 6, flexWrap: "wrap" }}>
                  <If when={!before || plain()}>
                    {() => (
                      <Button
                        label="展开脚本编辑器"
                        outline
                        bind={(v) => (expandRef = v)}
                        onPress={() => modal.set("script")}
                      />
                    )}
                  </If>
                  <Button
                    label="编辑声明式操作"
                    outline
                    onPress={() => modal.set("json")}
                  />
                  <Button
                    label="添加数据库操作"
                    outline
                    onPress={() => w.act(() => openDatabase(-1))}
                  />
                </View>
                <Label wrap size={12} color={colors().muted}>
                  {scriptDialectNotice}
                </Label>
                <View
                  style={{
                    ...row,
                    gap: 6,
                    padding: 9,
                    backgroundColor: colors().panel,
                  }}
                >
                  <ShareCheck
                    label="继承项目与当前目录脚本"
                    on={r().inheritSharedScripts !== false}
                    change={() =>
                      w.edit({
                        inheritSharedScripts:
                          r().inheritSharedScripts === false,
                      })
                    }
                  />
                  <Label wrap style={{ flex: 1 }}>
                    调试继承项目/当前目录脚本；执行计划不自动继承。
                  </Label>
                </View>
                <Button
                  label="JavaScript 沙箱 · 无文件访问 · 250ms计算 / 2s总截止"
                  expanded={policy()}
                  icon={policy() ? "chevron-down" : "chevron-right"}
                  style={{ alignSelf: "flex-start", maxWidth: "100%" }}
                  onPress={() => policy.set(!policy())}
                />
                <If when={policy()}>
                  {() => (
                    <View
                      style={{
                        gap: 6,
                        padding: 8,
                        backgroundColor: colors().panel,
                      }}
                    >
                      <Each of={scriptSandboxHelp}>
                        {(paragraph) => (
                          <Label wrap size={12} color={colors().muted}>
                            {paragraph()}
                          </Label>
                        )}
                      </Each>
                    </View>
                  )}
                </If>
              </View>
            )}
          </If>
          <If when={!plain()}>
            {() => (
              <Label
                wrap
                size={12}
                color={colors().muted}
                style={{ marginHorizontal: 5 }}
              >
                脚本在沙箱运行；数据库只读操作需要单独授权。
              </Label>
            )}
          </If>
        </View>
      </Scroll>
      <If when={modal() === "script"}>
        {() => (
          <ScriptDialog
            w={w}
            phase={phase}
            close={() => {
              modal.set(null);
              focus(() =>
                (before && scriptOpen()) || plain() ? expandRef : addRef,
              );
            }}
          />
        )}
      </If>
      <If when={modal() === "json"}>
        {() => (
          <AdvancedOperations
            w={w}
            phase={phase}
            close={() => modal.set(null)}
          />
        )}
      </If>
      <If when={database()}>
        {() => (
          <DatabaseOperationDialog
            w={w}
            phase={phase}
            index={database()!.index}
            connections={database()!.connections}
            close={() => {
              database.set(null);
              focus(() => addRef);
            }}
          />
        )}
      </If>
    </>
  );
}
