import { Clipboard, View, signal, windowSize, cleanup, effect } from "nsh";
import { AlertDialog } from "nsh/base";
import {
  addSchemaProperty,
  schemaRows,
} from "../../public/schema-edit-model.js";
import { assertModelSchema } from "../../public/model-edit.js";
import {
  changeWorkspaceModelFieldType,
  isModelTypeProperty,
  orderedTypes,
} from "../../public/model-field-type.js";
import {
  isModelRequiredProperty,
  setWorkspaceModelFieldRequired,
} from "../../public/model-workspace-required.js";
import {
  modelFolderPath,
  orderedModelItems,
} from "../../public/model-folders.js";
import {
  removeEmptyModelFolder,
  saveModelFolder,
} from "../../public/model-folder-actions.js";
import {
  inferSchemaFromJSON,
  inferSchemaFromMySQL,
} from "../../public/schema-inference.js";
import { copyProjectData } from "../../public/project-data-copy.js";
import {
  Button,
  Choice,
  Field,
  Glyph,
  Label,
  colors,
  row,
  options,
} from "./controls";
import { BodyEditor } from "./BodyEditor";
import { ShareWindow } from "./ShareWindow";
import type { Workspace, RecordData } from "./workspace";

export function DataModels(p: {
  w: Workspace;
  folderCommand: number;
  editing: boolean;
  showEditor: () => void;
  back: () => void;
  afterApply: () => void;
  consume: () => void;
}) {
  const w = p.w,
    state = w.modelState,
    owner = w.project()!.id,
    draft = state.draft;
  const more = signal(false);
  const open = signal(""),
    raw = signal(""),
    format = signal("json"),
    sample = signal(""),
    generated = signal<any>(undefined),
    error = signal(""),
    busy = signal(false);
  const folder = signal<RecordData>({}),
    oldFolder = signal<RecordData | null>(null),
    closed = signal<string[]>([]),
    expanded = signal(true);
  const folders = (): RecordData[] => w.project()?.modelFolders || [],
    models = (): RecordData[] => w.project()?.dictionary || [];
  const fieldRefs = new Map<string, { focus(): void }>();
  let addControl: any,
    rawControl: any,
    rawTrigger: any,
    nameControl: any,
    folderName: any;
  let focusTimer: ReturnType<typeof setTimeout> | undefined;
  let mounted = true,
    ticket = 0,
    modalOwner = signal<ReturnType<typeof draft>>(null);
  cleanup(() => {
    mounted = false;
    if (focusTimer) clearTimeout(focusTimer);
    ++ticket;
  });
  const current = () => mounted && owner === w.project()?.id;
  function focusControl(target: () => { focus(): void } | undefined) {
    if (focusTimer) clearTimeout(focusTimer);
    focusTimer = setTimeout(() => {
      if (current()) target()?.focus();
    }, 45);
  }
  const canAdd = () => {
    const schema = draft()?.schema;
    return (
      !!schema &&
      typeof schema === "object" &&
      !Array.isArray(schema) &&
      !schema.$ref &&
      (!schema.type || schema.type === "object")
    );
  };
  const fieldWidth = () =>
    Math.min(
      248,
      Math.max(
        96,
        (windowSize().width - (windowSize().width <= 790 ? 90 : 390)) * 0.29,
      ),
    );
  const typeCaption = (schema: any): string => {
    if (typeof schema === "boolean") return String(schema);
    if (schema?.$ref) return "$ref";
    return Array.isArray(schema?.type)
      ? schema.type.join(" | ")
      : schema?.type || "未指定";
  };
  const tableRow = () => ({
    ...row,
    minHeight: 32,
    paddingHorizontal: windowSize().width <= 850 ? 8 : 12,
    gap: windowSize().width <= 850 ? 8 : 12,
    borderBottomWidth: 1,
    borderColor: colors().line,
  });
  const typeChip = (type: string) => (
    <Label
      size={12}
      color={colors().blue}
      style={{
        borderRadius: 12,
        paddingHorizontal: 8,
        paddingVertical: 3,
        backgroundColor: colors().panel,
      }}
    >
      {type}
    </Label>
  );
  const picks = () => [
    { value: "", label: "根目录" },
    ...folders().map((v) => ({
      value: v.id,
      label: modelFolderPath(folders(), v.id),
    })),
  ];
  function act(action: () => void | Promise<void>) {
    error.set("");
    void Promise.resolve()
      .then(action)
      .catch((e) => {
        if (current()) error.set(e.message);
      });
  }
  function listSchema() {
    try {
      return { rows: schemaRows(draft()!.schema).slice(1), error: "" };
    } catch (e) {
      return { rows: [], error: (e as Error).message };
    }
  }
  function close() {
    ++ticket;
    if (open() === "raw") focusControl(() => rawTrigger);
    open.set("");
    error.set("");
    generated.set(undefined);
  }
  function editFolder(v: RecordData | null = null) {
    oldFolder.set(v);
    folder.set(v ? { ...v } : { name: "", parentId: "", description: "" });
    error.set("");
    open.set("folder");
  }
  effect(() => {
    if (p.folderCommand) {
      p.consume();
      editFolder();
    }
  });
  let showedEditor = false;
  effect(() => {
    const editing = p.editing;
    if (editing && !showedEditor) focusControl(() => nameControl);
    showedEditor = editing;
  });
  function editRaw() {
    if (draft()?.pending.length) throw Error("请先确认或取消正在添加的字段");
    modalOwner.set(draft());
    more.set(false);
    raw.set(JSON.stringify(draft()!.schema, null, 2));
    format.set("json");
    sample.set("");
    generated.set(undefined);
    open.set("raw");
  }
  function ownsDraft() {
    if (!current() || !draft() || modalOwner() !== draft())
      throw Error("模型草稿已变化，请重新打开");
  }
  function save() {
    if (open() === "folder") {
      const old = oldFolder(),
        project = w.project()!;
      if (
        !current() ||
        (old &&
          JSON.stringify(folders().find((v) => v.id === old.id)) !==
            JSON.stringify(old))
      )
        throw Error("模型目录已有修改，请重新打开");
      const next = { ...project };
      saveModelFolder(next, old?.id, folder(), crypto.randomUUID());
      w.updateProject({ modelFolders: next.modelFolders });
    } else {
      ownsDraft();
      const schema = JSON.parse(raw());
      assertModelSchema(schema);
      state.change({ schema });
    }
    close();
  }
  async function infer() {
    ownsDraft();
    if (busy()) return;
    const id = ++ticket,
      source = sample(),
      f = format();
    busy.set(true);
    try {
      const proposal =
        f === "json"
          ? inferSchemaFromJSON(source)
          : f === "mysql"
            ? inferSchemaFromMySQL(source)
            : await w.desktop?.inferXMLSchema?.(source);
      if (proposal === undefined) throw Error("XML 解析服务不可用");
      if (id !== ticket || source !== sample() || f !== format()) return;
      ownsDraft();
      generated.set(proposal);
    } finally {
      busy.set(false);
    }
  }
  async function deleteFolder(v: RecordData) {
    const result = await AlertDialog.show({
      title: "删除空模型目录",
      description: "删除「" + v.name + "」？",
      actions: [
        { id: "cancel", label: "取消", role: "cancel" },
        { id: "delete", label: "删除", role: "destructive" },
      ],
    });
    if (result.action !== "delete" || !current()) return;
    const next = { ...w.project()! };
    removeEmptyModelFolder(next, v.id);
    w.updateProject({ modelFolders: next.modelFolders });
  }
  async function edit(v: RecordData | null = null) {
    if (await state.begin(w, v)) {
      p.showEditor();
      expanded.set(true);
      error.set("");
      focusControl(() => nameControl);
    }
  }
  function group(parent: string, depth = 0): any {
    return (
      <View style={{ gap: 7, paddingLeft: depth ? 12 : 0 }}>
        <Each
          of={
            orderedModelItems(
              models().filter((m) => (m.folderId || "") === parent),
              (m: RecordData) => m.sort,
            ) as RecordData[]
          }
          key={(m) => m.id || m.name}
        >
          {(m) => (
            <View
              style={{
                padding: 12,
                gap: 8,
                borderWidth: 1,
                borderRadius: 6,
                borderColor: colors().line,
              }}
            >
              <View style={{ ...row, flexWrap: "wrap", gap: 6 }}>
                <Label bold wrap style={{ flex: 1, minWidth: 70 }}>
                  {m().name}
                </Label>
                <Button
                  label="编辑"
                  outline
                  title={"编辑模型 " + m().name}
                  onPress={() => act(() => edit(m()))}
                />
                <Button
                  label="应用到当前接口"
                  outline
                  disabled={!w.current()}
                  onPress={() => {
                    w.edit({ schema: copyProjectData(m().schema) });
                    w.select(w.selected());
                    w.mode.set("设计");
                  }}
                />
              </View>
              <Label
                wrap
                style={{
                  fontFamily: "monospace",
                  backgroundColor: colors().panel,
                  padding: 10,
                  userSelect: "text",
                }}
              >
                {JSON.stringify(m().schema, null, 2)}
              </Label>
            </View>
          )}
        </Each>
        <Each
          of={
            orderedModelItems(
              folders().filter((f) => (f.parentId || "") === parent),
              (f: RecordData) => f.sort,
            ) as RecordData[]
          }
          key={(v) => v.id}
        >
          {(v) => (
            <View
              style={{
                gap: 4,
                borderWidth: 1,
                borderRadius: 6,
                borderColor: colors().line,
                padding: 12,
              }}
            >
              <View style={{ ...row, flexWrap: "wrap", gap: 5 }}>
                <Button
                  icon={
                    closed().includes(v().id) ? "chevron-right" : "chevron-down"
                  }
                  expanded={!closed().includes(v().id)}
                  label={v().name}
                  style={{ flex: 1, justifyContent: "flex-start" }}
                  onPress={() =>
                    closed.set(
                      closed().includes(v().id)
                        ? closed().filter((id) => id !== v().id)
                        : [...closed(), v().id],
                    )
                  }
                />
                <Button label="编辑目录" onPress={() => editFolder(v())} />
                <Button
                  label="删除空目录"
                  color={colors().red}
                  disabled={
                    models().some((m) => m.folderId === v().id) ||
                    folders().some((f) => f.parentId === v().id)
                  }
                  onPress={() => act(() => deleteFolder(v()))}
                />
              </View>
              <If when={!closed().includes(v().id)}>
                {() => (
                  <View style={{ gap: 4 }}>
                    <If when={v().description}>
                      {() => (
                        <Label color={colors().muted} wrap>
                          {v().description}
                        </Label>
                      )}
                    </If>
                    {group(v().id, depth + 1)}
                    <If
                      when={
                        !models().some((m) => m.folderId === v().id) &&
                        !folders().some((f) => f.parentId === v().id)
                      }
                    >
                      {() => <Label color={colors().muted}>空模型目录</Label>}
                    </If>
                  </View>
                )}
              </If>
            </View>
          )}
        </Each>
      </View>
    );
  }
  function beginField(after?: string) {
    const d = draft()!;
    if (!canAdd()) throw Error("当前根节点不能添加字段，请使用 Raw 编辑");
    if (d.pending.length >= 20) throw Error("请先确认或取消已有字段");
    const pending = d.pending.slice(),
      id = crypto.randomUUID();
    const index =
      after === undefined
        ? pending.length
        : pending.findIndex((v) => v.id === after) + 1;
    if (after && !index) throw Error("字段草稿已变化，请重新添加");
    pending.splice(index, 0, { id, name: "" });
    state.change({ pending });
    expanded.set(true);
    focusControl(() => fieldRefs.get(id));
  }
  function finishField(id: string, accept: boolean) {
    const d = draft()!;
    const index = d.pending.findIndex((v) => v.id === id);
    if (index === -1) return;
    let schema = d.schema;
    try {
      if (accept) schema = addSchemaProperty(schema, [], d.pending[index].name);
    } catch (e) {
      focusControl(() => fieldRefs.get(id));
      throw e;
    }
    const pending = d.pending.filter((v) => v.id !== id);
    state.change({ schema, pending });
    const neighbor = pending[index] || pending.at(-1);
    focusControl(() => (neighbor ? fieldRefs.get(neighbor.id) : addControl));
  }
  const updateFolder = (k: string, v: string) =>
    folder.set({ ...folder(), [k]: v });
  return (
    <View style={{ gap: 12 }}>
      <If
        when={p.editing && draft()?.owner === owner}
        else={
          <View style={{ gap: 12 }}>
            <View style={{ ...row, flexWrap: "wrap", gap: 8 }}>
              <View style={{ flex: 1, minWidth: 120, gap: 6 }}>
                <Label bold size={23}>
                  数据模型
                </Label>
                <Label color={colors().muted} wrap>
                  统一管理可复用的字段定义与枚举
                </Label>
              </View>
              <Button
                label="＋ 新建目录"
                outline
                onPress={() => editFolder()}
              />
              <Button
                label="＋ 新建数据模型"
                primary
                onPress={() => act(() => edit())}
              />
            </View>
            {group("")}
            <If when={!models().length && !folders().length}>
              {() => <Label color={colors().muted}>暂无数据模型</Label>}
            </If>
          </View>
        }
      >
        {() => (
          <View style={{ gap: 0 }}>
            <View
              style={{
                ...row,
                flexDirection: windowSize().width <= 560 ? "column" : "row",
                alignItems: windowSize().width <= 560 ? "stretch" : "center",
                gap: 8,
              }}
            >
              <Field
                bind={(v) => (nameControl = v)}
                label="模型名称"
                value={draft()!.name}
                placeholder="输入模型名称，建议使用代码模型名称或其同义词"
                change={(name) => state.change({ name })}
                style={{
                  flex: windowSize().width <= 560 ? undefined : 1,
                  height: 32,
                  fontSize: 16,
                  paddingHorizontal: 2,
                  borderColor: "transparent",
                }}
              />
              <View style={{ ...row, gap: 8, justifyContent: "flex-end" }}>
                <Button
                  label="放弃草稿"
                  outline
                  onPress={() =>
                    act(async () => {
                      if (await state.discard()) p.back();
                    })
                  }
                />
                <Button
                  primary
                  title="保存模型"
                  label="应用到项目草稿"
                  onPress={() =>
                    act(() => {
                      state.apply(w);
                      p.afterApply();
                    })
                  }
                />
              </View>
            </View>
            <View style={{ ...row, gap: 6, marginTop: 4, marginBottom: 6 }}>
              <Label>模型目录</Label>
              <Choice
                label="模型目录"
                value={draft()!.folderId}
                options={picks()}
                change={(folderId) => state.change({ folderId })}
                style={{
                  height: 27,
                  width: Math.min(152, windowSize().width * 0.4),
                  justifyContent: "space-between",
                  borderWidth: 1,
                  borderColor: colors().line,
                }}
              />
              <View style={{ flex: 1 }} />
              <Button
                label="返回字典"
                style={{ height: 26 }}
                onPress={p.back}
              />
            </View>
            <View
              style={{
                borderWidth: 1,
                borderColor: colors().line,
                borderRadius: 4,
                minHeight: 112,
                paddingBottom: 30,
              }}
            >
              <View style={{ ...tableRow(), minHeight: 37 }}>
                <Label style={{ flex: 1 }} size={14}>
                  数据结构
                </Label>
                <Button
                  bind={(v) => (rawTrigger = v)}
                  label="Raw编辑"
                  onPress={() => act(editRaw)}
                />
              </View>
              <View style={{ ...tableRow(), minHeight: 42 }}>
                <View style={{ width: fieldWidth(), alignItems: "flex-start" }}>
                  <Button
                    label="根节点"
                    expanded={expanded()}
                    icon={expanded() ? "chevron-down" : "chevron-right"}
                    size={12}
                    style={{ paddingHorizontal: 0 }}
                    onPress={() => expanded.set(!expanded())}
                  />
                </View>
                <View style={{ ...row, gap: 4 }}>
                  <If when={canAdd()}>
                    {() => (
                      <Button
                        bind={(v) => (addControl = v)}
                        icon="model-add"
                        size={16}
                        title="添加根字段"
                        color={colors().green}
                        style={{ height: 24, width: 21, paddingHorizontal: 0 }}
                        onPress={() => act(() => beginField())}
                      />
                    )}
                  </If>
                  {typeChip(typeCaption(draft()!.schema))}
                </View>
                <Label wrap color={colors().muted} style={{ flex: 1 }}>
                  {draft()!.schema?.description || ""}
                </Label>
              </View>
              <If when={expanded()}>
                {() => (
                  <View>
                    <If when={!!listSchema().error}>
                      {() => (
                        <Label wrap color={colors().amber}>
                          {listSchema().error}
                        </Label>
                      )}
                    </If>
                    <Each
                      of={listSchema().rows as RecordData[]}
                      key={(r) => JSON.stringify(r.path)}
                    >
                      {(r, i) => (
                        <View style={tableRow()}>
                          <Label
                            wrap
                            style={{
                              width: fieldWidth(),
                              paddingLeft: Math.min(8, r().depth) * 8,
                            }}
                          >
                            {r().name}
                          </Label>
                          <View
                            style={{
                              width: windowSize().width < 650 ? 72 : 108,
                              alignItems: "flex-start",
                            }}
                          >
                            <If
                              when={isModelTypeProperty(r())}
                              else={typeChip(typeCaption(r().schema))}
                            >
                              {() => (
                                <Choice
                                  label={r().name + " 的字段类型"}
                                  value={r().schema.type}
                                  options={options(orderedTypes)}
                                  color={colors().blue}
                                  style={{
                                    height: 25,
                                    borderRadius: 12,
                                    backgroundColor: colors().panel,
                                  }}
                                  change={(v) =>
                                    act(() =>
                                      state.change({
                                        schema: changeWorkspaceModelFieldType(
                                          draft()!.schema,
                                          i(),
                                          v,
                                        ),
                                      }),
                                    )
                                  }
                                />
                              )}
                            </If>
                          </View>
                          <View style={{ flex: 1, minWidth: 22 }}>
                            <If
                              when={isModelRequiredProperty(r())}
                              else={
                                <Label size={12}>
                                  {r().required ? "必填" : ""}
                                </Label>
                              }
                            >
                              {() => (
                                <View
                                  role="checkbox"
                                  accessibilityLabel={r().name + " 必需"}
                                  accessibilityState={{
                                    checked: !!r().required,
                                  }}
                                  focusable
                                  onPress={() =>
                                    act(() =>
                                      state.change({
                                        schema: setWorkspaceModelFieldRequired(
                                          draft()!.schema,
                                          i(),
                                          !r().required,
                                        ),
                                      }),
                                    )
                                  }
                                  hoverStyle={{
                                    backgroundColor: colors().hover,
                                  }}
                                  focusVisibleStyle={{
                                    outlineWidth: 2,
                                    outlineColor: colors().blue,
                                  }}
                                  style={{
                                    height: 22,
                                    width: 22,
                                    borderRadius: 4,
                                    alignItems: "center",
                                    justifyContent: "center",
                                    borderWidth: 1,
                                    borderColor: r().required
                                      ? colors().blue
                                      : colors().line,
                                    backgroundColor: r().required
                                      ? colors().soft
                                      : colors().bg,
                                  }}
                                >
                                  <Label
                                    color={
                                      r().required
                                        ? colors().blue
                                        : colors().muted
                                    }
                                    size={16}
                                  >
                                    ∗
                                  </Label>
                                </View>
                              )}
                            </If>
                          </View>
                          <Label
                            wrap
                            style={{ flex: 1.2 }}
                            color={colors().muted}
                          >
                            {r().schema?.description || ""}
                          </Label>
                        </View>
                      )}
                    </Each>
                    <Each of={draft()!.pending} key={(v) => v.id}>
                      {(v) => (
                        <View
                          style={{
                            ...tableRow(),
                            flexWrap:
                              windowSize().width < 500 ? "wrap" : "nowrap",
                          }}
                        >
                          <View style={{ width: fieldWidth(), paddingLeft: 8 }}>
                            <Field
                              label="新字段名称"
                              cancel={() =>
                                act(() => finishField(v().id, false))
                              }
                              bind={(node) => {
                                if (node) fieldRefs.set(v().id, node);
                                else fieldRefs.delete(v().id);
                              }}
                              value={v().name}
                              placeholder="请输入字段名称"
                              change={(name) =>
                                state.change({
                                  pending: draft()!.pending.map((r) =>
                                    r.id === v().id ? { ...r, name } : r,
                                  ),
                                })
                              }
                              submit={() =>
                                act(() => finishField(v().id, true))
                              }
                              style={{ height: 28 }}
                            />
                          </View>
                          <View
                            style={{
                              width: windowSize().width < 650 ? 24 : 108,
                              alignItems: "flex-start",
                            }}
                          >
                            <Button
                              icon="model-add"
                              size={16}
                              title="在此字段后添加"
                              style={{
                                height: 24,
                                width: 22,
                                paddingHorizontal: 0,
                              }}
                              color={colors().green}
                              onPress={() => act(() => beginField(v().id))}
                            />
                          </View>
                          <View style={{ ...row, gap: 3 }}>
                            <Button
                              label="确认字段"
                              title="确认"
                              style={{ paddingHorizontal: 4 }}
                              onPress={() =>
                                act(() => finishField(v().id, true))
                              }
                            />
                            <Button
                              label="取消字段"
                              style={{ paddingHorizontal: 4 }}
                              onPress={() =>
                                act(() => finishField(v().id, false))
                              }
                            />
                          </View>
                        </View>
                      )}
                    </Each>
                  </View>
                )}
              </If>
            </View>
            <Label color={colors().muted} wrap style={{ marginTop: 12 }}>
              应用后仍是本地草稿。使用「保存项目」写入磁盘。
            </Label>
          </View>
        )}
      </If>
      <If when={!!error() && !open()}>
        {() => (
          <Label wrap color={colors().red}>
            {error()}
          </Label>
        )}
      </If>
      <If when={open() === "folder"}>
        {() => (
          <ShareWindow
            title="模型目录"
            form
            focus={() => folderName?.focus()}
            height={410}
            action="保存"
            close={close}
            submit={() => act(save)}
          >
            <Label>目录名称</Label>
            <Field
              label="目录名称"
              bind={(v) => (folderName = v)}
              value={folder().name || ""}
              change={(v) => updateFolder("name", v)}
            />
            <Label>父目录</Label>
            <Choice
              label="上级目录"
              options={picks().filter((v) => v.value !== oldFolder()?.id)}
              value={folder().parentId || ""}
              change={(v) => updateFolder("parentId", v)}
            />
            <Label>说明</Label>
            <Field
              label="目录说明"
              multiline
              value={folder().description || ""}
              style={{ height: 70 }}
              change={(v) => updateFolder("description", v)}
            />
            <Label wrap color={colors().muted}>
              移动目录会保留模型和子目录的 ID。仅空目录可以删除。
            </Label>
            <If when={!!error()}>
              {() => (
                <Label wrap color={colors().red}>
                  {error()}
                </Label>
              )}
            </If>
          </ShareWindow>
        )}
      </If>
      <If when={open() === "raw"}>
        {() => (
          <ShareWindow
            title="Raw"
            height={518}
            width={880}
            form
            focus={() => {
              rawControl?.focus();
              rawControl?.setSelection(0, 0);
            }}
            footerTools={
              <Button
                label="更多"
                expanded={more()}
                icon={more() ? "chevron-down" : "chevron-right"}
                onPress={() => more.set(!more())}
              />
            }
            action="应用到模型草稿"
            close={close}
            submit={() => act(save)}
            locked={busy()}
          >
            <BodyEditor
              id="model-raw"
              label="模型 Schema JSON"
              value={raw()}
              language="json"
              font={13}
              line={19}
              decorations={[]}
              bind={(c) => (rawControl = c)}
              owner={() => modalOwner()}
              onInput={raw.set}
              style={{
                height: Math.max(
                  110,
                  Math.min(more() ? 150 : 398, windowSize().height - 156),
                ),
                borderWidth: 1,
                borderColor: colors().edge,
                borderRadius: 4,
                backgroundColor: colors().bg,
              }}
              styles={{
                content: {
                  paddingHorizontal: 8,
                  paddingVertical: 7,
                  color: colors().text,
                  backgroundColor: colors().bg,
                },
                gutter: {
                  width: 42,
                  paddingTop: 7,
                  paddingRight: 7,
                  alignItems: "flex-end",
                  borderRightWidth: 1,
                  borderRightColor: colors().line,
                  backgroundColor: colors().panel,
                },
                lineNumber: { color: colors().muted },
                activeLineNumber: { color: colors().muted },
              }}
            />
            <If when={more()}>
              {() => (
                <View style={{ gap: 8 }}>
                  <View style={{ ...row, flexWrap: "wrap", gap: 6 }}>
                    <Button
                      label="格式化"
                      onPress={() =>
                        act(() =>
                          raw.set(JSON.stringify(JSON.parse(raw()), null, 2)),
                        )
                      }
                    />
                    <Button
                      label="复制"
                      onPress={() =>
                        act(async () => {
                          await Clipboard.writeText(raw());
                        })
                      }
                    />
                  </View>
                  <Label bold>从 JSON / XML / MySQL DDL 生成 Schema</Label>
                  <Choice
                    label="样例格式"
                    value={format()}
                    options={[
                      { value: "json", label: "JSON 样例" },
                      { value: "xml", label: "XML" },
                      { value: "mysql", label: "MySQL CREATE TABLE" },
                    ]}
                    change={(v) => {
                      format.set(v);
                      generated.set(undefined);
                    }}
                  />
                  <Field
                    label="模型样例"
                    multiline
                    value={sample()}
                    change={(v) => {
                      sample.set(v);
                      generated.set(undefined);
                    }}
                    style={{ height: 95, fontFamily: "monospace" }}
                  />
                  <Button
                    label="生成预览"
                    disabled={busy() || !sample().trim()}
                    onPress={() => act(infer)}
                  />
                  <If when={generated() !== undefined}>
                    {() => (
                      <View style={{ gap: 6 }}>
                        <Label
                          wrap
                          style={{
                            fontFamily: "monospace",
                            userSelect: "text",
                          }}
                        >
                          {JSON.stringify(generated(), null, 2)}
                        </Label>
                        <Button
                          label="使用预览"
                          onPress={() => {
                            raw.set(JSON.stringify(generated(), null, 2));
                            generated.set(undefined);
                          }}
                        />
                      </View>
                    )}
                  </If>
                </View>
              )}
            </If>
            <If when={!!error()}>
              {() => (
                <Label wrap color={colors().red}>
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
