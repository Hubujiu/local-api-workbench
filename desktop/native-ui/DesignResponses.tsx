import { View, effect, signal, windowSize } from "nsh";
import {
  responseSelection,
  record,
  editableRoot,
  simpleRootType,
  quickRootTypes,
  schemaKind,
  editDesignResponseRoot,
  editDesignResponseHeader,
  addDesignResponseStringHeader,
  scopedResponseExamples,
  supportsDesignExamples,
  designExampleTarget,
  prepareDesignExampleBody,
} from "../../public/design-response-model.js";
import {
  editRequestResponseDefinition,
  editRequestResponseSettings,
} from "../../public/response-definition-model.js";
import { schemaRows } from "../../public/schema-edit-model.js";
import { sameProjectData } from "../../public/project-data-copy.js";
import { DesignHeading } from "./DesignMetadata";
import { DesignTabs } from "./DesignTabs";
import { BodyEditor } from "./BodyEditor";
import { ResponseExampleDialog } from "./ResponseExampleDialog";
import { ShareWindow } from "./ShareWindow";
import { VisualSchema } from "./VisualSchema";
import { Button, Choice, Field, Label, colors, options, row } from "./controls";
import type { RecordData, Workspace } from "./workspace";

type DefinitionDialog = {
  kind: "schema" | "header" | "example";
  id: string;
  project: string;
  source: RecordData | undefined;
  index: number;
  media: string;
  key?: string;
  exampleIndex?: number;
};
type InlineKind = "header" | "settings" | "example" | "root";
const rawConflict = "响应定义 JSON 与行内草稿同时修改，请先撤回其中一项";
const notes = {
  header: "新增响应头有未应用的修改，请先添加或取消。",
  settings: "响应设置有未应用的修改，请先应用或取消。",
  example: "示例正文有未应用的修改，请先应用或取消。",
  root: "根节点有未应用的修改，请先应用或取消。",
};
const columns = { flex: 1, minWidth: 0 };
const emptySchema = () => ({ type: "object", properties: {} });
function definitionRows(schema: any) {
  try {
    return schemaRows(schema) as RecordData[];
  } catch {
    return [];
  }
}
export function DesignResponses(p: { w: Workspace }) {
  const w = p.w,
    r = () => w.current()!,
    definitions = (): RecordData[] => r()?.responses || [];
  const revision = signal(0),
    dialog = signal<DefinitionDialog | null>(null),
    raw = signal(""),
    error = signal("");
  const view = (): RecordData => {
    void revision();
    return w.designResponseViews.get(r()?.id) || {};
  };
  function setView(patch: RecordData) {
    w.designResponseViews.set(r().id, { ...view(), ...patch });
    revision.set(revision() + 1);
  }
  const pick = () => responseSelection(definitions(), view()),
    item = (): RecordData => pick().definition || {},
    media = (): string => pick().media || "",
    schema = (): any => item().content?.[media()]?.schema;
  const inline = () => w.designInputs()[r()?.id]?.["response.inline"]?.data;
  const invalid = () => w.designInputs()[r()?.id]?.["response.json"];
  const headerText = signal(""),
    headerName = signal(""),
    status = signal(""),
    description = signal(""),
    mediaText = signal("");
  let lastId = "",
    lastDefinitions: unknown;
  effect(() => {
    const id = r()?.id,
      defs = r()?.responses,
      issue = invalid();
    if (id !== lastId) {
      error.set("");
      dialog.set(null);
    }
    if (issue) raw.set(issue.text);
    else if (id !== lastId || lastDefinitions !== defs)
      raw.set(JSON.stringify(defs || [], null, 2));
    lastId = id;
    lastDefinitions = defs;
  });
  function guard() {
    if (inline()) throw Error(notes[inline()!.kind as InlineKind]);
    if (invalid()) throw Error(invalid()!.error);
  }
  function run(fn: () => void) {
    try {
      error.set("");
      fn();
    } catch (e) {
      error.set((e as Error).message);
    }
  }
  function choose(patch: RecordData) {
    run(() => {
      guard();
      setView(patch);
    });
  }
  function rawEdit(text: string) {
    raw.set(text);
    try {
      const next = JSON.parse(text);
      if (!Array.isArray(next) || next.some((def) => !record(def)))
        throw Error("响应定义必须是有效 JSON 对象数组");
      if (inline()) throw Error(rawConflict);
      w.pendingDesign(r().id, "response.json");
      if (!sameProjectData(next, definitions())) {
        lastDefinitions = next;
        w.edit({ responses: next });
      }
    } catch (e) {
      w.pendingDesign(r().id, "response.json", {
        text,
        error: (e as Error).message,
      });
    }
  }
  function restoreRaw() {
    w.pendingDesign(r().id, "response.json");
    raw.set(JSON.stringify(definitions(), null, 2));
    error.set("");
  }
  function restoreInline() {
    const buffered = invalid();
    w.pendingDesign(r().id, "response.inline");
    error.set("");
    if (buffered?.error === rawConflict) rawEdit(buffered.text);
  }
  function stage(
    kind: InlineKind,
    fields: RecordData,
    initial: RecordData = {},
  ) {
    run(() => {
      if (invalid()) throw Error("请先修正或撤回响应定义 JSON");
      const old = inline();
      if (
        old &&
        (old.kind !== kind ||
          old.definition !== item() ||
          old.media !== media())
      )
        throw Error(notes[old.kind as InlineKind]);
      const data = old || {
        kind,
        definition: item(),
        media: media(),
        values: initial,
      };
      w.pendingDesign(r().id, "response.inline", {
        text: "",
        error: notes[kind],
        data: { ...data, values: { ...data.values, ...fields } },
      });
    });
  }
  function applyInline(kind: InlineKind, edit: (data: RecordData) => void) {
    run(() => {
      const data = inline();
      if (
        invalid() ||
        !data ||
        kind !== data.kind ||
        data.definition !== item() ||
        data.media !== media()
      )
        throw Error("响应或 JSON 草稿已变化，请取消后再编辑");
      edit(data.values);
      restoreInline();
    });
  }
  function setDefinition(next: RecordData) {
    const index = pick().index;
    w.edit({
      responses: definitions().map((def, i) => (i === index ? next : def)),
    });
  }
  function open(
    kind: DefinitionDialog["kind"],
    newItem = false,
    key?: string,
    exampleIndex?: number,
  ) {
    run(() => {
      guard();
      const index = newItem ? -1 : pick().index,
        source = definitions()[index],
        type = (!newItem && media()) || "application/json";
      status.set(
        String(
          source?.status ??
            (definitions().some((v) => String(v.status) === "200")
              ? ""
              : "200"),
        ),
      );
      description.set(String(source?.description || ""));
      mediaText.set(type);
      headerName.set(key || "");
      headerText.set(
        JSON.stringify(
          source?.headers?.[key || ""] || { schema: { type: "string" } },
          null,
          2,
        ),
      );
      dialog.set({
        kind,
        id: r().id,
        project: w.project()!.id,
        source,
        index,
        media: type,
        key,
        exampleIndex,
      });
    });
  }
  function owns(d: DefinitionDialog) {
    guard();
    if (
      r()?.id !== d.id ||
      w.project()?.id !== d.project ||
      (d.index >= 0 && definitions()[d.index] !== d.source)
    )
      throw Error("响应定义已经变化，请重新打开");
  }
  function saveDefinition(schema: any) {
    const d = dialog()!;
    owns(d);
    const patch = editRequestResponseDefinition(r(), d.index, {
      status: status(),
      description: description(),
      mediaType: mediaText().trim(),
      sourceMediaType: d.media,
      schema,
    });
    w.edit(patch);
    setView({
      status: status().trim(),
      media: mediaText().trim(),
      view: "body",
      bodyView: "schema",
      exampleKey: "",
    });
  }
  function saveHeader() {
    run(() => {
      const d = dialog()!;
      owns(d);
      const next = editDesignResponseHeader(
        d.source,
        d.key ?? null,
        headerName(),
        JSON.parse(headerText()),
      );
      setDefinition(next);
      dialog.set(null);
    });
  }
  const examples = (): RecordData[] => r()?.examples || [];
  const scoped = (): { example: RecordData; index: number }[] =>
    scopedResponseExamples(examples(), item().status, media());
  const example = (): RecordData =>
    designExampleTarget(
      scoped(),
      view().exampleKey === "new"
        ? "new"
        : view().exampleKey
          ? examples()[Number(view().exampleKey)]
          : undefined,
    );
  const schemaScope = () => JSON.stringify([String(item().status), media()]);
  const collapsed = () => !!view().collapsed?.[schemaScope()];
  const compact = () => windowSize().width < 700;
  const fieldStyle = { height: 31 };
  function inlineActions(
    kind: InlineKind,
    label: string,
    apply: () => void,
    enabled = true,
  ) {
    return (
      <View
        style={{ ...row, gap: 5, justifyContent: "flex-end", flexWrap: "wrap" }}
      >
        <Button
          label="取消"
          disabled={inline()?.kind !== kind}
          onPress={restoreInline}
        />
        <Button
          id={"apply-response-" + kind}
          label={label}
          primary
          disabled={inline()?.kind !== kind || !enabled || !!invalid()}
          onPress={apply}
        />
      </View>
    );
  }
  function headerPanel() {
    const draft = () => (inline()?.kind === "header" ? inline()!.values : {});
    return (
      <View style={{ gap: 7 }}>
        <View
          style={{
            ...row,
            padding: 6,
            gap: 6,
            borderBottomWidth: 1,
            borderColor: colors().line,
          }}
        >
          <Each of={["参数名", "示例值", "描述"]}>
            {(name) => (
              <Label style={columns} color={colors().secondary}>
                {name()}
              </Label>
            )}
          </Each>
        </View>
        <Each of={Object.keys(item().headers || {})} key={(v) => v}>
          {(name) => {
            const value = () => item().headers?.[name()] || {};
            return (
              <View
                style={{
                  ...row,
                  gap: 6,
                  borderBottomWidth: 1,
                  borderColor: colors().line,
                  paddingHorizontal: 4,
                }}
              >
                <View style={{ ...row, ...columns, flexWrap: "wrap" }}>
                  <Button
                    title={"编辑响应头 " + name()}
                    label={name()}
                    color={colors().blue}
                    onPress={() => open("header", false, name())}
                  />
                  <Label size={11} color={colors().green}>
                    {value().$ref ? "$ref" : value().schema?.type || ""}
                  </Label>
                </View>
                <Label wrap style={columns}>
                  {Object.hasOwn(value(), "example")
                    ? JSON.stringify(value().example)
                    : ""}
                </Label>
                <Label wrap style={columns}>
                  {value().description || ""}
                </Label>
              </View>
            );
          }}
        </Each>
        <View style={{ ...row, gap: 5 }}>
          <Each
            of={[
              ["name", "响应头名称"],
              ["example", "示例值"],
              ["description", "描述"],
            ]}
          >
            {(f) => (
              <Field
                label={f()[1]}
                id={"response-header-" + f()[0]}
                placeholder={f()[1]}
                value={draft()[f()[0]] || ""}
                change={(v) => stage("header", { [f()[0]]: v })}
                style={{ ...columns, ...fieldStyle }}
              />
            )}
          </Each>
        </View>
        <View
          style={{
            ...row,
            gap: 4,
            flexWrap: "wrap",
            justifyContent: "space-between",
          }}
        >
          <Button label="使用 JSON 添加响应头" onPress={() => open("header")} />
          {inlineActions(
            "header",
            "添加到草稿",
            () =>
              applyInline("header", (v) =>
                setDefinition(
                  addDesignResponseStringHeader(item(), {
                    name: v.name,
                    example: v.example || "",
                    description: v.description || "",
                  }),
                ),
              ),
            !!draft().name?.trim(),
          )}
        </View>
      </View>
    );
  }
  function settingsPanel() {
    const draft = () => (inline()?.kind === "settings" ? inline()!.values : {}),
      defaults = () => ({
        status: String(item().status ?? ""),
        description: item().description || "",
      });
    const delays = () =>
      examples()
        .filter((ex) => String(ex.status) === String(item().status))
        .map(
          (ex) =>
            (ex.name || "未命名") +
            "：" +
            (ex.delayMs == null ? "未单独设置" : ex.delayMs + " ms"),
        )
        .join(" · ");
    return (
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: compact() ? "column" : "row", gap: 10 }}>
          <View style={{ flex: compact() ? undefined : 1, gap: 4 }}>
            <Label>响应说明</Label>
            <Field
              id="response-settings-description"
              label="响应说明"
              multiline
              value={draft().description ?? defaults().description}
              change={(v) => stage("settings", { description: v }, defaults())}
              style={{ height: 45 }}
            />
          </View>
          <View style={{ flex: compact() ? undefined : 1, gap: 4 }}>
            <Label>HTTP 状态</Label>
            <Field
              id="response-settings-status"
              label="HTTP 状态"
              placeholder="200 / 4XX / default"
              value={draft().status ?? defaults().status}
              change={(v) => stage("settings", { status: v }, defaults())}
            />
          </View>
        </View>
        <Label wrap color={colors().secondary}>
          {"内容格式　" + (pick().mediaTypes.join(" · ") || "未定义")}
        </Label>
        <Label wrap color={colors().secondary}>
          {"示例延迟　" + (delays() || "尚无响应示例")}
        </Label>
        {inlineActions("settings", "应用响应设置", () =>
          applyInline("settings", (v) => {
            w.edit(editRequestResponseSettings(r(), pick().index, v));
            setView({ status: v.status.trim() });
          }),
        )}
      </View>
    );
  }
  function examplesPanel() {
    const available = () =>
      supportsDesignExamples(
        item(),
        media(),
        r().openapiExampleBindingsVersion === 1,
      );
    const fields = () => (inline()?.kind === "example" ? inline()!.values : {});
    return (
      <View style={{ gap: 7 }}>
        <If
          when={available()}
          else={
            <Label wrap color={colors().muted}>
              此状态或媒体类型的示例请在响应定义 JSON 中编辑。
            </Label>
          }
        >
          {() => (
            <View style={{ gap: 7 }}>
              <View style={{ ...row, gap: 5, flexWrap: "wrap" }}>
                <If when={scoped().length > 0}>
                  {() => (
                    <Choice
                      label="响应示例"
                      value={example().key}
                      options={[
                        { value: "", label: "选择示例" },
                        ...scoped().map(({ example, index }, i) => ({
                          value: String(index),
                          label: i + 1 + ". " + (example.name || "未命名示例"),
                        })),
                        { value: "new", label: "新示例正文" },
                      ]}
                      change={(key) => choose({ exampleKey: key })}
                    />
                  )}
                </If>
                <Button
                  label="＋ 新建示例"
                  onPress={() => open("example", false, undefined, -1)}
                />
              </View>
              <If
                when={!!example().key}
                else={
                  <Label wrap color={colors().muted}>
                    请选择一个示例，或写入新示例正文。
                  </Label>
                }
              >
                {() => (
                  <View style={{ gap: 6 }}>
                    <BodyEditor
                      id="design-example-body"
                      label="JSON 示例正文"
                      value={fields().body ?? example().example?.body ?? ""}
                      language="json"
                      font={13}
                      line={18}
                      decorations={[]}
                      bind={() => {}}
                      owner={() =>
                        [r().id, item().status, media(), example().key].join(
                          "/",
                        )
                      }
                      onInput={(body) => {
                        if (body === (example().example?.body ?? "")) {
                          if (inline()?.kind === "example") restoreInline();
                        } else
                          stage(
                            "example",
                            { body },
                            {
                              existing: example().example,
                              index: example().index,
                            },
                          );
                      }}
                      style={{
                        height: 130,
                        borderWidth: 1,
                        borderColor: colors().line,
                      }}
                      styles={{
                        gutter: { backgroundColor: colors().panel },
                        lineNumber: { color: colors().muted },
                      }}
                    />
                    {inlineActions(
                      "example",
                      example().example ? "应用示例正文" : "添加示例到草稿",
                      () =>
                        applyInline("example", (v) => {
                          if (
                            v.existing !== example().example ||
                            v.index !== example().index
                          )
                            throw Error("示例已经变化，请重新选择");
                          const next = prepareDesignExampleBody(
                            item(),
                            media(),
                            r().openapiExampleBindingsVersion === 1,
                            v.existing,
                            v.body,
                          );
                          if (v.existing)
                            w.exampleDrafts.assertReplaceable(v.existing);
                          const all = [...examples()];
                          const index = v.existing ? v.index : all.length;
                          all[index] = next;
                          w.edit({ examples: all });
                          setView({ exampleKey: String(index) });
                        }),
                    )}
                  </View>
                )}
              </If>
            </View>
          )}
        </If>
        <View style={{ ...row, gap: 4, flexWrap: "wrap" }}>
          <Each of={scoped()} key={(ex) => ex.index}>
            {(entry) => (
              <Button
                label={entry().example.name || "未命名示例"}
                outline
                onPress={() => open("example", false, undefined, entry().index)}
              />
            )}
          </Each>
        </View>
      </View>
    );
  }
  function bodyTree() {
    const rows = () => definitionRows(schema()),
      root = () => schema() ?? {},
      editable = () => editableRoot(root());
    const drafts = () => (inline()?.kind === "root" ? inline()!.values : {});
    const editableType = () =>
      editable() &&
      !scoped().length &&
      simpleRootType(root(), item().content?.[media()] || {});
    return (
      <If
        when={schema() !== undefined && rows().length > 0}
        else={
          <Label wrap color={colors().muted}>
            {schema() === undefined
              ? "此响应尚未定义 Body 结构。"
              : "此结构可在响应定义 JSON 中编辑。"}
          </Label>
        }
      >
        {() => (
          <View style={{ gap: 4 }}>
            <View
              style={{
                ...row,
                gap: 4,
                minHeight: 32,
                borderBottomWidth: 1,
                borderColor: colors().line,
              }}
            >
              <Button
                label="根节点"
                icon={
                  rows().length > 1
                    ? collapsed()
                      ? "chevron-right"
                      : "chevron-down"
                    : undefined
                }
                expanded={rows().length > 1 ? !collapsed() : undefined}
                onPress={() =>
                  choose({
                    collapsed: {
                      ...view().collapsed,
                      [schemaScope()]: !collapsed(),
                    },
                  })
                }
              />
              <If when={editable() && root().type === "object"}>
                {() => (
                  <Button
                    title="添加根字段"
                    label="＋"
                    color={colors().blue}
                    onPress={() => stage("root", { action: "add", value: "" })}
                  />
                )}
              </If>
              <If
                when={editableType()}
                else={
                  <Label size={12} color={colors().green}>
                    {schemaKind(schema())}
                  </Label>
                }
              >
                {() => (
                  <Choice
                    label="根节点类型"
                    value={root().type || ""}
                    options={[
                      { value: "", label: "未指定" },
                      ...options(quickRootTypes),
                    ]}
                    change={(v) =>
                      run(() => {
                        guard();
                        setDefinition(
                          editDesignResponseRoot(item(), media(), "type", v),
                        );
                      })
                    }
                    color={colors().green}
                  />
                )}
              </If>
              <View style={{ flex: 1, minWidth: 0 }}>
                <If
                  when={editable()}
                  else={<Label>{root().description || ""}</Label>}
                >
                  {() => (
                    <Button
                      title="编辑根节点描述"
                      label={root().description || "描述"}
                      style={{ alignSelf: "flex-start" }}
                      onPress={() =>
                        stage("root", {
                          action: "description",
                          value: root().description || "",
                        })
                      }
                    />
                  )}
                </If>
              </View>
            </View>
            <If when={inline()?.kind === "root"}>
              {() => (
                <View style={{ gap: 4 }}>
                  <Field
                    label={
                      drafts().action === "add" ? "根字段名称" : "根节点描述"
                    }
                    value={drafts().value || ""}
                    change={(value) => stage("root", { value })}
                  />
                  {inlineActions("root", "应用到草稿", () =>
                    applyInline("root", (v) =>
                      setDefinition(
                        editDesignResponseRoot(
                          item(),
                          media(),
                          v.action,
                          v.value,
                        ),
                      ),
                    ),
                  )}
                </View>
              )}
            </If>
            <If when={!collapsed()}>
              {() => (
                <Each
                  of={rows().slice(1)}
                  key={(node) => JSON.stringify(node.path)}
                >
                  {(node) => (
                    <View
                      style={{
                        ...row,
                        minHeight: 29,
                        gap: 6,
                        paddingLeft: Math.min(
                          compact() ? 45 : 125,
                          node().depth * 14,
                        ),
                        borderBottomWidth: 1,
                        borderColor: colors().line,
                      }}
                    >
                      <Label wrap style={columns}>
                        {node().name}
                      </Label>
                      <Label size={12} color={colors().green} style={columns}>
                        {schemaKind(node().schema) +
                          (node().required ? "　必填" : "")}
                      </Label>
                      <Label wrap style={columns}>
                        {node().schema?.description || ""}
                      </Label>
                    </View>
                  )}
                </Each>
              )}
            </If>
          </View>
        )}
      </If>
    );
  }
  return (
    <View style={{ gap: 9 }}>
      <DesignHeading label="设计响应参数" icon="▤" />
      <View
        onKeyDown={(e) => {
          if (e.key === "Escape" && inline()) restoreInline();
        }}
        style={{ gap: 0 }}
      >
        <View style={{ ...row, gap: 4, alignItems: "center" }}>
          <View style={columns}>
            <DesignTabs
              id="design-response"
              label="响应状态"
              height={39}
              variant="status"
              tabs={definitions().map((d, i) => [
                String(i),
                d.description
                  ? d.description + "（" + d.status + "）"
                  : String(d.status || "无效定义"),
              ])}
              value={String(pick().index)}
              change={(i) =>
                choose({
                  status: String(definitions()[Number(i)].status),
                  media: "",
                  exampleKey: undefined,
                })
              }
            />
          </View>
          <Button
            id="new-response-schema"
            label="＋ 新建响应"
            color={colors().blue}
            onPress={() => open("schema", true)}
          />
        </View>
        <View
          style={{
            padding: 12,
            borderWidth: 1,
            borderColor: colors().line,
            borderRadius: 4,
          }}
        >
          <If
            when={pick().index >= 0}
            else={
              <Label wrap color={colors().muted} style={{ padding: 12 }}>
                尚未定义响应。可新建响应或直接编辑 JSON。
              </Label>
            }
          >
            {() => (
              <View style={{ gap: 8 }}>
                <DesignTabs
                  id="design-response-view"
                  label="响应定义视图"
                  height={32}
                  variant="buttons"
                  tabs={[
                    ["body", "Body"],
                    ["headers", "Header"],
                    ["settings", "期望设置"],
                  ]}
                  value={view().view || "body"}
                  change={(key) => choose({ view: key })}
                />
                <If when={view().view === "headers"}>{headerPanel}</If>
                <If when={view().view === "settings"}>{settingsPanel}</If>
                <If when={!view().view || view().view === "body"}>
                  {() => (
                    <View style={{ gap: 6 }}>
                      <View style={{ ...row, gap: 4, flexWrap: "wrap" }}>
                        <Button
                          label="数据结构"
                          selected={view().bodyView !== "examples"}
                          onPress={() => choose({ bodyView: "schema" })}
                        />
                        <Button
                          label="示例"
                          selected={view().bodyView === "examples"}
                          onPress={() => choose({ bodyView: "examples" })}
                        />
                        <If
                          when={pick().mediaTypes.length > 1}
                          else={
                            <Label size={12} color={colors().muted}>
                              {media()}
                            </Label>
                          }
                        >
                          {() => (
                            <Choice
                              label="响应 Content-Type"
                              value={media()}
                              options={options(pick().mediaTypes)}
                              change={(type) =>
                                choose({ media: type, exampleKey: undefined })
                              }
                            />
                          )}
                        </If>
                        <If when={view().bodyView !== "examples"}>
                          {() => (
                            <Button
                              label="编辑结构"
                              outline
                              onPress={() => open("schema")}
                            />
                          )}
                        </If>
                      </View>
                      <If
                        when={view().bodyView === "examples"}
                        else={bodyTree()}
                      >
                        {examplesPanel}
                      </If>
                    </View>
                  )}
                </If>
              </View>
            )}
          </If>
        </View>
        <View
          style={{
            marginTop: 10,
            borderRadius: 4,
            borderWidth: 1,
            borderColor: colors().line,
            paddingHorizontal: 12,
            paddingVertical: 8,
            gap: 8,
          }}
        >
          <Label color={colors().secondary}>响应定义 JSON</Label>
          <If when={r().openapiExampleBindingsVersion === 1}>
            {() => (
              <Label wrap color={colors().muted}>
                可在此编辑 Schema。可视编辑响应状态时会同步绑定的示例。
              </Label>
            )}
          </If>
          <Field
            id="response-definitions"
            label="响应定义 JSON"
            multiline
            value={raw()}
            change={rawEdit}
            style={{ height: 112, fontFamily: "monospace" }}
          />
          <If when={!!invalid()}>
            {() => (
              <View style={{ ...row, gap: 6 }}>
                <Label wrap color={colors().red} style={{ flex: 1 }}>
                  {invalid()?.error}
                </Label>
                <Button label="撤回响应 JSON" onPress={restoreRaw} />
              </View>
            )}
          </If>
        </View>
        <If when={!!error() && !dialog()}>
          {() => (
            <Label wrap color={colors().red}>
              {error()}
            </Label>
          )}
        </If>
      </View>
      <If when={dialog()?.kind === "schema"}>
        {() => (
          <VisualSchema
            title="编辑响应定义"
            initial={
              dialog()!.source?.content?.[dialog()!.media]?.schema ??
              emptySchema()
            }
            close={() => dialog.set(null)}
            apply={saveDefinition}
            metadata={
              <View style={{ gap: 5 }}>
                <View style={{ ...row, gap: 8, flexWrap: "wrap" }}>
                  <Each
                    of={[
                      ["status", "状态"],
                      ["media", "Content-Type"],
                      ["description", "说明"],
                    ]}
                  >
                    {(f) => (
                      <View style={{ flex: 1, minWidth: 82, gap: 3 }}>
                        <Label size={12}>{f()[1]}</Label>
                        <Field
                          id={"response-schema-" + f()[0]}
                          label={f()[1]}
                          value={
                            f()[0] === "status"
                              ? status()
                              : f()[0] === "media"
                                ? mediaText()
                                : description()
                          }
                          change={(v) =>
                            (f()[0] === "status"
                              ? status
                              : f()[0] === "media"
                                ? mediaText
                                : description
                            ).set(v)
                          }
                        />
                      </View>
                    )}
                  </Each>
                </View>
                <Label wrap size={12} color={colors().muted}>
                  更换 Content-Type 会添加新类型，原有类型及示例会保留。
                </Label>
              </View>
            }
          />
        )}
      </If>
      <If when={dialog()?.kind === "example"}>
        {() => (
          <ResponseExampleDialog
            w={w}
            index={dialog()!.exampleIndex ?? -1}
            definition={dialog()!.source}
            media={dialog()!.media}
            close={() => dialog.set(null)}
            saved={(ex) =>
              setView({ exampleKey: String(examples().indexOf(ex)) })
            }
          />
        )}
      </If>
      <If when={dialog()?.kind === "header"}>
        {() => (
          <ShareWindow
            title="响应头定义"
            form
            width={580}
            height={405}
            action="确定"
            submit={saveHeader}
            close={() => {
              dialog.set(null);
              error.set("");
            }}
          >
            <Label>响应头名称</Label>
            <Field
              label="响应头名称"
              value={headerName()}
              change={headerName.set}
            />
            <Label>响应头定义 JSON</Label>
            <Field
              label="响应头定义 JSON"
              multiline
              value={headerText()}
              change={headerText.set}
              style={{ height: 145, fontFamily: "monospace" }}
            />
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
