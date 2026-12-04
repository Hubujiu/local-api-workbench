import { Toggle } from "./SettingRow";
import { DataModels } from "./DataModels";
import {
  Scroll,
  View,
  cleanup,
  reduceMotion,
  signal,
  windowSize,
  type JSX,
} from "nsh";
import { AlertDialog } from "nsh/base";
import {
  builtinParameters,
  dictionaryValue,
  matchesDictionarySearch,
} from "../../public/dictionary-parameter-model.js";
import { Button, Choice, Field, Glyph, Label, colors, row } from "./controls";
import { ShareCheck } from "./SharePicker";
import { ShareWindow } from "./ShareWindow";
import { DictionaryEntry } from "./DictionaryEntry";
import { DatabaseConnection, DatabaseManager } from "./Database";
import { identity } from "./dictionary-data";
import type { Workspace, RecordData } from "./workspace";

export function DictionaryWorkspace(p: { w: Workspace }) {
  const w = p.w,
    owner = w.project()!.id;
  const folderCommand = signal(0);
  const section = signal("dictionary"),
    menu = signal(false),
    tab = signal("custom"),
    search = signal<Record<string, string>>({ custom: "", builtin: "" });
  const modal = signal(""),
    selected = signal<RecordData>({}),
    capture = signal<RecordData | null>(null),
    error = signal(""),
    busy = signal(false);
  const source = signal(""),
    format = signal("kv"),
    preview = signal<RecordData[]>([]),
    checked = signal<string[]>([]);
  const small = () =>
      windowSize().width <= 790 || w.preferences()["compact-ui"] === "true",
    compact = () => windowSize().width < 650;
  const custom = (): RecordData[] => w.project()?.parameterDictionary || [],
    temp = (): RecordData[] => w.dictionaryCaptures()[owner] || [];
  const viewport = signal(Math.max(140, windowSize().height - 72));
  let scroller: any,
    surfaceHeight = 0,
    jumpTimer: ReturnType<typeof setTimeout> | undefined;
  const editing = () =>
    section() === "models" && w.modelState.draft()?.owner === owner;
  let alive = true,
    revision = 0,
    baseline = "",
    refs: Record<string, any> = {},
    opener: any;
  cleanup(() => {
    alive = false;
    if (jumpTimer) clearTimeout(jumpTimer);
    ++revision;
  });
  const owns = () =>
    alive && w.project()?.id === owner && w.pane() === "dictionary";
  const visible = (): RecordData[] =>
    (tab() === "custom" ? custom() : builtinParameters).filter((e) =>
      matchesDictionarySearch(e, search()[tab()] || ""),
    );
  const open = (name: string) => {
    baseline = JSON.stringify(custom());
    ++revision;
    error.set("");
    modal.set(name);
  };
  const close = () => {
    ++revision;
    modal.set("");
    error.set("");
    if (opener)
      setTimeout(() => {
        if (owns() && !modal()) opener?.focus();
      }, 0);
  };
  const move = (page: string) => {
    section.set(page);
    if (jumpTimer) clearTimeout(jumpTimer);
    if (page === "dictionary" || page === "models") {
      jumpTimer = setTimeout(() => {
        if (!owns() || section() !== page) return;
        scroller?.scrollTo({
          y:
            page === "models" && !editing()
              ? Math.max(surfaceHeight, viewport())
              : 0,
          animated: !reduceMotion(),
        });
      }, 35);
    }
    menu.set(false);
    error.set("");
  };
  function edit(entry: RecordData = {}, temporary = false) {
    selected.set(entry);
    capture.set(temporary ? entry : null);
    open("entry");
  }
  const removeCaptures = (saved: RecordData[]) => {
    w.dictionaryCaptures.set({
      ...w.dictionaryCaptures(),
      [owner]: temp().filter((v) => !saved.includes(v)),
    });
  };
  async function write(
    create: (previous: RecordData[]) => RecordData[],
    expected = baseline,
  ) {
    if (!owns()) throw Error("项目已变化，请重新打开字典");
    await w.commitProjectField("parameterDictionary", "project", (v) => {
      const list: RecordData[] = v || [];
      if (JSON.stringify(list) !== expected)
        throw Error("字典已有其他修改，请重新打开");
      return create(list);
    });
  }
  async function saveEntry(value: RecordData) {
    const id = selected().id,
      source = capture(),
      next = { ...value, id: id || crypto.randomUUID() };
    await write((previous) =>
      id ? previous.map((v) => (v.id === id ? next : v)) : [...previous, next],
    );
    if (owns() && source) removeCaptures([source]);
  }
  async function remove(v: RecordData) {
    const expected = JSON.stringify(custom());
    const choice = await AlertDialog.show({
      title: "删除字典参数",
      description: "删除「" + v.key + "」？已应用到接口的参数仍保留。",
      actions: [
        { id: "back", label: "取消", role: "cancel" },
        { id: "delete", label: "删除", role: "destructive" },
      ],
    });
    if (choice.action === "delete")
      await write((list) => list.filter((e) => e.id !== v.id), expected);
  }
  async function saveTemporary() {
    const values = temp().slice();
    if (!values.length) {
      w.say("暂无临时数据");
      return;
    }
    const expected = JSON.stringify(custom()),
      known = new Set(custom().map(identity));
    const fresh = values.filter((v) => !known.has(identity(v)));
    if (fresh.length)
      await write(
        (list) => [
          ...list,
          ...fresh.map((v) => ({ ...v, id: crypto.randomUUID() })),
        ],
        expected,
      );
    if (owns()) removeCaptures(values);
  }
  async function perform(action: () => Promise<void>) {
    if (busy()) return;
    busy.set(true);
    error.set("");
    try {
      await action();
    } catch (e) {
      if (owns()) error.set((e as Error).message);
    } finally {
      busy.set(false);
    }
  }
  async function importEntries() {
    if (modal() === "preview") {
      const ids = new Set(checked());
      if (!ids.size) throw Error("请选择导入项");
      const added = preview()
        .filter((v) => ids.has(v.entry.id))
        .map((v) => v.entry);
      await write((prev) => [...prev, ...added]);
      close();
      return;
    }
    const ticket = revision,
      body = { source: source(), format: format() };
    const incoming = await w.api(
      w.projectPath() + "/dictionary-preview",
      "POST",
      body,
    );
    if (
      !owns() ||
      revision !== ticket ||
      source() !== body.source ||
      format() !== body.format ||
      JSON.stringify(custom()) !== baseline
    )
      throw Error("导入内容或字典已变化，请重新预览");
    if (
      !Array.isArray(incoming) ||
      incoming.some(
        (v) =>
          typeof v?.entry?.id !== "string" ||
          typeof v.entry.key !== "string" ||
          typeof v.entry.type !== "string",
      ) ||
      new Set(incoming.map((v) => v.entry.id)).size !== incoming.length
    )
      throw Error("字典预览结果无效");
    preview.set(incoming);
    checked.set(incoming.filter((v) => !v.duplicate).map((v) => v.entry.id));
    modal.set("preview");
  }
  function switchTab(v: string, focus = false) {
    tab.set(v);
    if (focus) refs[v]?.focus();
  }
  const routes = [
    ["dictionary", "数据字典", "dictionary"],
    ["database-manager", "数据库管理", "▥"],
    ["models", "数据模型", "model"],
  ];
  const nav = (page: string, label: string, ico: string) => (
    <Button
      title={label}
      label={label}
      icon={ico}
      color={colors().text}
      selected={
        section() === page ||
        (page === "database-manager" && section() === "database")
      }
      style={{ minHeight: 30, justifyContent: "flex-start", borderRadius: 4 }}
      onPress={() => move(page)}
    />
  );
  function picker() {
    return (
      <View style={{ gap: 4 }}>
        <Button
          label="＋ 新建"
          outline
          expanded={menu()}
          onPress={() => menu.set(!menu())}
        />
        <If when={menu()}>
          {() => (
            <View style={{ gap: 2 }}>
              <Button
                label="新建数据模型"
                onPress={() => {
                  void w.modelState.begin(w).then((opened) => {
                    if (opened && owns()) move("models");
                  });
                }}
              />
              <Button
                label="新建模型目录"
                onPress={() => {
                  move("models");
                  folderCommand.set(folderCommand() + 1);
                }}
              />
            </View>
          )}
        </If>
      </View>
    );
  }
  function table() {
    return (
      <View
        style={{ borderWidth: 1, borderColor: colors().line, borderRadius: 4 }}
      >
        <View
          style={{
            ...row,
            minHeight: 35,
            gap: 8,
            paddingHorizontal: 8,
            borderBottomWidth: 1,
            borderColor: colors().line,
          }}
        >
          <Label
            bold
            style={{
              width: compact() ? undefined : 200,
              flex: compact() ? 1 : undefined,
            }}
          >
            参数名称
          </Label>
          <Label bold style={{ flex: 1.2 }}>
            参数描述
          </Label>
          <If when={tab() === "custom" && !compact()}>
            {() => (
              <View style={{ ...row, flex: 1.45, gap: 8 }}>
                <Label bold style={{ flex: 1 }}>
                  参数值
                </Label>
                <Label bold style={{ width: 90 }}>
                  操作
                </Label>
              </View>
            )}
          </If>
        </View>
        <Each of={visible()} key={(v) => v.id}>
          {(v) => (
            <View
              style={{
                gap: 4,
                padding: 7,
                borderBottomWidth: 1,
                borderColor: colors().line,
                minHeight: 42,
              }}
            >
              <View style={{ ...row, gap: 8 }}>
                <View
                  style={{
                    width: compact() ? undefined : 200,
                    flex: compact() ? 1 : undefined,
                    minWidth: 0,
                    gap: 3,
                  }}
                >
                  <View
                    style={{
                      ...row,
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 4,
                    }}
                  >
                    <Label wrap>{v().key}</Label>
                    <Label
                      size={11}
                      color={colors().blue}
                      style={{
                        paddingHorizontal: 6,
                        paddingVertical: 3,
                        backgroundColor: colors().panel,
                      }}
                    >
                      {v().type}
                    </Label>
                  </View>
                  <If when={tab() === "custom" && v().note}>
                    {() => (
                      <Label wrap size={12} color={colors().muted}>
                        {v().note}
                      </Label>
                    )}
                  </If>
                </View>
                <Label wrap style={{ flex: 1.2 }}>
                  {v().description || ""}
                </Label>
                <If when={tab() === "custom" && !compact()}>
                  {() => (
                    <View style={{ ...row, gap: 5, flex: 1.45 }}>
                      <Label wrap style={{ flex: 1 }}>
                        {JSON.stringify(dictionaryValue(v()))}
                      </Label>
                      {actions(v())}
                    </View>
                  )}
                </If>
              </View>
              <If when={tab() === "custom" && compact()}>
                {() => (
                  <View style={{ ...row, gap: 5 }}>
                    <Label wrap style={{ flex: 1 }}>
                      {JSON.stringify(dictionaryValue(v()))}
                    </Label>
                    {actions(v())}
                  </View>
                )}
              </If>
            </View>
          )}
        </Each>
      </View>
    );
  }
  function actions(v: RecordData) {
    return (
      <View style={row}>
        <Button title={"编辑 " + v.key} label="编辑" onPress={() => edit(v)} />
        <Button
          title={"删除 " + v.key}
          label="删除"
          color={colors().red}
          onPress={() => void perform(() => remove(v))}
        />
      </View>
    );
  }
  function heading() {
    return (
      <View
        style={{
          ...row,
          height: 38,
          gap: 8,
          alignItems: "flex-end",
          backgroundColor: colors().panel,
        }}
      >
        <View
          style={{
            ...row,
            gap: 5,
            height: 32,
            paddingHorizontal: 14,
            backgroundColor: colors().bg,
            borderTopLeftRadius: 5,
            borderTopRightRadius: 5,
          }}
        >
          <Glyph name="dictionary" size={16} color={colors().blue} />
          <Label id="resource-heading" size={14} bold>
            数据字典
          </Label>
        </View>
        <If when={w.modelState.draft()?.owner === owner}>
          {() => (
            <Button
              label="模型草稿"
              id="model-draft-tab"
              selected={editing()}
              role="tab"
              style={{
                height: 32,
                paddingHorizontal: 12,
                backgroundColor: editing() ? colors().bg : "transparent",
                borderBottomLeftRadius: 0,
                borderBottomRightRadius: 0,
                flexDirection: "row-reverse",
              }}
              color={colors().text}
              onPress={() => move("models")}
            >
              <Glyph name="model" color={colors().green} size={16} />
            </Button>
          )}
        </If>
      </View>
    );
  }
  function dictionary() {
    return (
      <View style={{ paddingHorizontal: 20 }}>
        <View
          role="tablist"
          accessibilityLabel="数据字典"
          style={{
            ...row,
            height: 55,
            gap: 8,
            alignItems: "flex-end",
            borderBottomWidth: 1,
            borderColor: colors().line,
          }}
        >
          <Each
            of={[
              ["custom", "自定义"],
              ["builtin", "系统内置"],
            ]}
          >
            {(v) => (
              <View
                onKeyDown={(e) => {
                  if (
                    ["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)
                  )
                    switchTab(
                      e.key === "Home"
                        ? "custom"
                        : e.key === "End"
                          ? "builtin"
                          : tab() === "custom"
                            ? "builtin"
                            : "custom",
                      true,
                    );
                }}
              >
                <Button
                  role="tab"
                  id={"dictionary-tab-" + v()[0]}
                  bind={(el) => (refs[v()[0]] = el)}
                  selected={tab() === v()[0]}
                  label={v()[1]}
                  style={{
                    height: 42,
                    borderRadius: 0,
                    backgroundColor: "transparent",
                    borderBottomWidth: 2,
                    borderColor:
                      tab() === v()[0] ? colors().blue : "transparent",
                  }}
                  onPress={() => switchTab(v()[0])}
                />
              </View>
            )}
          </Each>
        </View>
        <View
          style={{
            ...row,
            justifyContent: "space-between",
            gap: 8,
            flexWrap: "wrap",
            marginTop: 12,
            marginBottom: 15,
          }}
        >
          <View
            style={{
              ...row,
              gap: 3,
              width: compact() ? undefined : 220,
              flex: compact() ? 1 : undefined,
              minWidth: 142,
              height: 32,
              borderWidth: 1,
              borderColor: colors().line,
              borderRadius: 4,
              paddingHorizontal: 6,
            }}
          >
            <Glyph name="search" size={14} />
            <Field
              label={
                tab() === "custom"
                  ? "搜索自定义参数名称或描述"
                  : "搜索系统内置参数名称或描述"
              }
              value={search()[tab()] || ""}
              placeholder="搜索参数名称或参数描述"
              style={{
                flex: 1,
                borderWidth: 0,
                paddingHorizontal: 1,
                backgroundColor: "transparent",
              }}
              change={(v) => search.set({ ...search(), [tab()]: v })}
            />
          </View>
          <If
            when={tab() === "custom"}
            else={
              <View style={row}>
                <Toggle
                  label="启用内置参数字典"
                  checked={!!w.project()?.settings?.builtinDictionary}
                  change={() =>
                    w.updateProject({
                      settings: {
                        ...w.project()?.settings,
                        builtinDictionary:
                          !w.project()?.settings?.builtinDictionary,
                      },
                    })
                  }
                />
                <Label>启用内置参数字典</Label>
              </View>
            }
          >
            {() => (
              <View style={{ ...row, gap: 8, flexWrap: "wrap" }}>
                <Button
                  label="保存临时数据"
                  outline
                  onPress={() => void perform(saveTemporary)}
                />
                <Button
                  label="导入字典"
                  outline
                  onPress={() => {
                    source.set("");
                    format.set("kv");
                    open("import");
                  }}
                />
                <Button
                  label="新增参数"
                  bind={(v) => (opener = v)}
                  primary
                  onPress={() => edit()}
                />
              </View>
            )}
          </If>
        </View>
        <If
          when={visible().length}
          else={
            <View style={{ gap: 12, alignItems: "center", paddingTop: 2 }}>
              <Glyph name="body-empty" size={48} color={colors().muted} />
              <Label size={14} color={colors().muted}>
                {search()[tab()] ? "无匹配结果" : "暂无数据"}
              </Label>
            </View>
          }
        >
          {table}
        </If>
        <If when={tab() === "custom" && temp().length}>
          {() => (
            <View style={{ gap: 6, marginTop: 24 }}>
              <Label bold>临时数据</Label>
              <Each of={temp()} key={identity}>
                {(v) => (
                  <View style={{ ...row, gap: 6 }}>
                    <Label wrap style={{ flex: 1 }}>
                      {v().key + " · " + v().type + "  " + v().description}
                    </Label>
                    <Button
                      label="保存至字典"
                      onPress={() => edit(v(), true)}
                    />
                  </View>
                )}
              </Each>
            </View>
          )}
        </If>
      </View>
    );
  }
  return (
    <View
      style={{
        flex: 1,
        flexDirection: small() ? "column" : "row",
        minHeight: 0,
      }}
    >
      <If
        when={!small()}
        else={
          <Scroll
            horizontal
            style={{
              height: 34,
              maxHeight: 34,
              backgroundColor: colors().panel,
            }}
          >
            <View style={{ ...row, gap: 2 }}>
              <Each of={routes}>{(r) => nav(r()[0], r()[1], r()[2])}</Each>
            </View>
          </Scroll>
        }
      >
        {() => (
          <View
            style={{
              width:
                windowSize().width >= 1240
                  ? 314
                  : windowSize().width <= 900
                    ? 210
                    : 286,
              paddingHorizontal: 12,
              paddingTop: 50,
              gap: 0,
              backgroundColor: colors().panel,
              borderRightWidth: 1,
              borderColor: colors().line,
            }}
          >
            <Each of={routes}>{(r) => nav(r()[0], r()[1], r()[2])}</Each>
            <View style={{ marginTop: 14 }}>{picker()}</View>
          </View>
        )}
      </If>
      <View style={{ flex: 1, minWidth: 0, minHeight: 0 }}>
        <If when={section() === "dictionary" || section() === "models"}>
          {() => (
            <Scroll
              testID="dictionary-scroll"
              ref={(v) => (scroller = v)}
              onLayout={(e) => {
                const h = e.bounds.size.height;
                if (h > 0 && h !== viewport()) viewport.set(h);
              }}
              style={{ flex: 1, minHeight: 0 }}
            >
              <View
                onLayout={(e) => (surfaceHeight = e.bounds.size.height)}
                style={{
                  minHeight: editing() ? undefined : viewport(),
                  flexShrink: 0,
                }}
              >
                {heading()}
                <If when={!editing()}>{dictionary}</If>
              </View>
              <View
                style={{
                  padding: editing()
                    ? windowSize().width <= 560
                      ? 12
                      : 16
                    : 20,
                  minHeight: editing() ? undefined : viewport(),
                  flexShrink: 0,
                }}
              >
                <DataModels
                  w={w}
                  editing={editing()}
                  showEditor={() => move("models")}
                  back={() => move("dictionary")}
                  afterApply={() => move("models")}
                  folderCommand={folderCommand()}
                  consume={() => folderCommand.set(0)}
                />
              </View>
            </Scroll>
          )}
        </If>
        <If when={section() === "database-manager"}>
          {() => (
            <Scroll style={{ flex: 1, padding: 24 }}>
              <DatabaseManager
                w={w}
                back={() => move("dictionary")}
                configure={() => move("database")}
              />
            </Scroll>
          )}
        </If>
        <If when={section() === "database"}>
          {() => (
            <Scroll style={{ flex: 1, padding: 24 }}>
              <DatabaseConnection
                w={w}
                manage={() => move("database-manager")}
              />
            </Scroll>
          )}
        </If>
        <If when={!!error() && !modal()}>
          {() => (
            <Label wrap color={colors().red} style={{ padding: 8 }}>
              {error()}
            </Label>
          )}
        </If>
      </View>
      <If when={modal() === "entry"}>
        {() => (
          <DictionaryEntry
            entry={selected()}
            editing={!!selected().id}
            save={saveEntry}
            close={close}
          />
        )}
      </If>
      <If when={modal() === "import" || modal() === "preview"}>
        {() => (
          <ShareWindow
            title={modal() === "import" ? "导入参数字典" : "确认字典导入"}
            height={480}
            close={close}
            locked={busy()}
            action={modal() === "import" ? "预览" : "导入选中项"}
            submit={() => void perform(importEntries)}
          >
            <If
              when={modal() === "import"}
              else={
                <View style={{ gap: 6 }}>
                  <Label wrap color={colors().muted}>
                    同名同类型的已有项默认不选。
                  </Label>
                  <Each of={preview()} key={(v) => v.entry.id}>
                    {(v) => (
                      <View style={{ ...row, gap: 5 }}>
                        <ShareCheck
                          label={"导入 " + v().entry.key}
                          on={checked().includes(v().entry.id)}
                          change={() =>
                            checked.set(
                              checked().includes(v().entry.id)
                                ? checked().filter((id) => id !== v().entry.id)
                                : [...checked(), v().entry.id],
                            )
                          }
                        />
                        <Label wrap style={{ flex: 1 }}>
                          {v().entry.key +
                            " · " +
                            v().entry.type +
                            "  " +
                            (v().entry.description || "") +
                            (v().duplicate ? "（已有）" : "")}
                        </Label>
                      </View>
                    )}
                  </Each>
                  <Button
                    label="返回修改"
                    onPress={() => {
                      modal.set("import");
                      error.set("");
                    }}
                  />
                </View>
              }
            >
              {() => (
                <View style={{ gap: 8 }}>
                  <Choice
                    label="导入格式"
                    options={[
                      { value: "kv", label: "key-value" },
                      { value: "json", label: "JSON" },
                      { value: "mysql", label: "MySQL CREATE TABLE" },
                    ]}
                    value={format()}
                    change={format.set}
                  />
                  <Field
                    label="字典来源"
                    placeholder="name: 姓名"
                    value={source()}
                    change={source.set}
                    multiline
                    style={{ height: 220, fontFamily: "monospace" }}
                  />
                </View>
              )}
            </If>
            <If when={!!error()}>
              {() => (
                <Label color={colors().red} wrap>
                  {error()}
                </Label>
              )}
            </If>
          </ShareWindow>
        )}
      </If>
    </View>
  );
}
