import { Scroll, View, cleanup, signal, windowSize, type JSX } from "nsh";
import {
  addSchemaBranch,
  addSchemaProperty,
  combinations,
  constraintFields,
  editSchemaNode,
  editSchemaReference,
  object,
  removeSchemaBranch,
  removeSchemaProperty,
  schemaRows,
  schemaTypes,
} from "../../public/schema-edit-model.js";
import { copyProjectData } from "../../public/project-data-copy.js";
import { Button, Choice, Field, Label, colors, options, row } from "./controls";
import { ShareCheck } from "./SharePicker";
import { ShareWindow } from "./ShareWindow";
import type { RecordData } from "./workspace";

type SchemaRow = {
  path: (string | number)[];
  name: string;
  depth: number;
  required: boolean;
  schema: any;
};
type Operation = "edit" | "add" | "ref" | "branch";
type Form = {
  op: Operation;
  row: SchemaRow;
  name: string;
  type: string;
  description: string;
  example: string;
  required: boolean;
  ref: string;
  kind: string;
  constraints: Record<string, string>;
};
function typeLabel(node: any) {
  if (!object(node)) return String(node);
  if (node.$ref) return "$ref";
  return Array.isArray(node.type)
    ? node.type.join(" | ")
    : node.type || "未指定";
}
function constraintValue(node: RecordData, key: string) {
  return !Object.hasOwn(node, key)
    ? ""
    : key === "enum"
      ? JSON.stringify(node[key])
      : String(node[key]);
}
export function VisualSchema(p: {
  title: string;
  initial: any;
  metadata?: JSX.Element;
  close: () => void;
  apply: (schema: any) => void;
}) {
  const draft = signal(copyProjectData(p.initial)),
    form = signal<Form | null>(null),
    expanded = signal(false),
    error = signal("");
  const compact = () => windowSize().width < 790;
  const entries = (): { rows: SchemaRow[]; problem: string } => {
    try {
      return { rows: schemaRows(draft()) as SchemaRow[], problem: "" };
    } catch (e) {
      return { rows: [], problem: (e as Error).message };
    }
  };
  const height = () =>
    Math.min(
      windowSize().height * 0.94,
      form()
        ? 800
        : Math.min(
            630,
            Math.max(308, 256 + entries().rows.length * 37) +
              (p.metadata ? (compact() ? 134 : 84) : 0) +
              (error() ? 36 : 0),
          ),
    );
  const committed = (proceed: () => void) => {
    try {
      error.set("");
      proceed();
    } catch (e) {
      error.set((e as Error).message);
    }
  };
  const update = (v: Partial<Form>) => {
    if (form()) form.set({ ...form()!, ...v });
  };
  let first: any,
    lastTrigger: any,
    timer: ReturnType<typeof setTimeout> | undefined;
  const focus = (target: () => any) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => target()?.focus(), 50);
  };
  cleanup(() => {
    if (timer) clearTimeout(timer);
  });
  function requireIdle() {
    if (form()) throw Error("请先应用或放弃当前字段编辑");
  }
  function open(r: SchemaRow, op: Operation, trigger: any) {
    requireIdle();
    const node = object(r.schema) ? r.schema : {};
    lastTrigger = trigger;
    form.set({
      op,
      row: r,
      name: op === "add" ? "" : r.name,
      type:
        op === "branch"
          ? "string"
          : typeof node.type === "string"
            ? node.type
            : "",
      description: typeof node.description === "string" ? node.description : "",
      example: Object.hasOwn(node, "example")
        ? JSON.stringify(node.example)
        : "",
      required: r.required,
      ref: typeof node.$ref === "string" ? node.$ref : "",
      kind: "oneOf",
      constraints: Object.fromEntries(
        Object.keys(constraintFields).map((k) => [k, constraintValue(node, k)]),
      ),
    });
    expanded.set(false);
    focus(() => first);
  }
  function nextSchema() {
    const f = form(),
      schema = draft();
    if (!f) return schema;
    const path = f.row.path;
    if (f.op === "add") return addSchemaProperty(schema, path, f.name);
    if (f.op === "branch") return addSchemaBranch(schema, path, f.kind, f.type);
    if (f.op === "ref") return editSchemaReference(schema, path, f.ref);
    const base = f.row.schema,
      patch: RecordData = {};
    if (f.name !== f.row.name) patch.name = f.name;
    if (f.type && f.type !== base.type) patch.type = f.type;
    if (f.description !== (base.description || ""))
      patch.description = f.description;
    if (
      f.example !==
      (Object.hasOwn(base, "example") ? JSON.stringify(base.example) : "")
    )
      patch.example = f.example;
    if (f.required !== f.row.required) patch.required = f.required;
    const changed = Object.entries(f.constraints).filter(
      ([k, v]) => constraintValue(base, k) !== v,
    );
    if (changed.length) patch.constraints = Object.fromEntries(changed);
    return Object.keys(patch).length
      ? editSchemaNode(schema, path, patch)
      : schema;
  }
  function end() {
    form.set(null);
    error.set("");
    focus(() => lastTrigger);
  }
  function apply() {
    const schema = nextSchema();
    schemaRows(schema);
    p.apply(schema);
    p.close();
  }
  const action = (title: string, op: Operation, r: () => SchemaRow) => {
    let trigger: any;
    return (
      <Button
        label={title}
        title={title + " " + r().name}
        outline
        size={12}
        style={{ height: 26, paddingHorizontal: 5 }}
        bind={(v) => (trigger = v)}
        onPress={() => committed(() => open(r(), op, trigger))}
      />
    );
  };
  const headCell = (label: string, flex: number) => (
    <Label size={12} bold color={colors().secondary} style={{ flex }}>
      {label}
    </Label>
  );
  function tree() {
    return (
      <View
        style={{ minHeight: 0, flex: form() && !compact() ? 1.2 : undefined }}
      >
        <Scroll
          horizontal
          style={{
            height: Math.min(
              form() && compact() ? 135 : 280,
              Math.max(74, 37 + entries().rows.length * 37),
            ),
            flexShrink: 0,
          }}
        >
          <View
            style={{
              minWidth: form()
                ? compact()
                  ? 550
                  : Math.max(490, Math.min(1000, windowSize().width - 24) * 0.5)
                : Math.max(560, Math.min(1000, windowSize().width - 24) - 42),
            }}
          >
            <View
              style={{
                ...row,
                height: 33,
                paddingHorizontal: 6,
                gap: 4,
                backgroundColor: colors().panel,
              }}
            >
              {headCell("字段", 1.1)}
              {headCell("类型", 0.75)}
              {headCell("必填", 0.45)}
              {headCell("说明", 0.8)}
              {headCell("操作", 2.7)}
            </View>
            <Scroll style={{ flex: 1, minHeight: 0 }}>
              <Each of={entries().rows} key={(v) => JSON.stringify(v.path)}>
                {(r) => (
                  <View
                    style={{
                      ...row,
                      minHeight: 37,
                      paddingHorizontal: 6,
                      gap: 4,
                      borderBottomWidth: 1,
                      borderColor: colors().line,
                    }}
                  >
                    <Label
                      wrap
                      size={12}
                      style={{
                        flex: 1.1,
                        paddingLeft: Math.min(r().depth * 10, 46),
                      }}
                    >
                      {r().name}
                    </Label>
                    <Label wrap size={12} style={{ flex: 0.75 }}>
                      {typeLabel(r().schema)}
                    </Label>
                    <Label size={12} style={{ flex: 0.45 }}>
                      {r().required ? "是" : "否"}
                    </Label>
                    <Label wrap size={12} style={{ flex: 0.8 }}>
                      {r().schema?.description || ""}
                    </Label>
                    <View
                      style={{
                        ...row,
                        gap: 3,
                        flex: 2.7,
                        flexWrap: "wrap",
                        paddingVertical: 3,
                      }}
                    >
                      <If when={object(r().schema) && !r().schema.$ref}>
                        {() => action("编辑", "edit", r)}
                      </If>
                      <If when={object(r().schema)}>
                        {() => action("引用", "ref", r)}
                      </If>
                      <If
                        when={
                          object(r().schema) &&
                          !r().schema.$ref &&
                          (!r().schema.type || r().schema.type === "object")
                        }
                      >
                        {() => action("加字段", "add", r)}
                      </If>
                      <If when={object(r().schema) && !r().schema.$ref}>
                        {() => action("组合", "branch", r)}
                      </If>
                      <If
                        when={
                          r().path.at(-2) === "properties" ||
                          combinations.includes(String(r().path.at(-2)))
                        }
                      >
                        {() => (
                          <Button
                            label={
                              r().path.at(-2) === "properties"
                                ? "删除"
                                : "删分支"
                            }
                            title={"删除 " + r().name}
                            size={12}
                            outline
                            onPress={() =>
                              committed(() => {
                                requireIdle();
                                draft.set(
                                  r().path.at(-2) === "properties"
                                    ? removeSchemaProperty(draft(), r().path)
                                    : removeSchemaBranch(draft(), r().path),
                                );
                              })
                            }
                          />
                        )}
                      </If>
                    </View>
                  </View>
                )}
              </Each>
            </Scroll>
          </View>
        </Scroll>
      </View>
    );
  }
  return (
    <ShareWindow
      title={p.title}
      height={height()}
      width={1000}
      form
      splitEditor
      close={p.close}
      action="确定"
      submit={() => committed(apply)}
    >
      {p.metadata}
      <View
        style={{
          backgroundColor: colors().panel,
          padding: 11,
          minHeight: 48,
          justifyContent: "center",
          marginTop: 5,
          marginBottom: 10,
          borderLeftWidth: 3,
          borderColor: colors().blue,
          borderRadius: 4,
        }}
      >
        <Label wrap color={colors().secondary}>
          支持对象、数组、组合分支和本地 JSON Pointer 引用。高级结构可用 JSON
          编辑。
        </Label>
      </View>
      <If when={!!(error() || entries().problem)}>
        {() => (
          <Label wrap color={colors().red}>
            {error() || entries().problem}
          </Label>
        )}
      </If>
      <View
        style={{
          flex: 1,
          minHeight: 0,
          flexDirection: compact() ? "column" : "row",
          gap: 16,
        }}
      >
        {tree()}
        <If when={form()}>
          {() => (
            <View style={{ flex: 1, minWidth: 0, minHeight: 0, gap: 8 }}>
              <Scroll style={{ flex: 1, minHeight: 0 }}>
                <View style={{ gap: 6 }}>
                  <Label bold>
                    {
                      {
                        add: "添加字段",
                        edit: "编辑字段",
                        ref: "编辑引用",
                        branch: "添加组合分支",
                      }[form()!.op]
                    }
                  </Label>
                  <If when={form()!.op === "ref"}>
                    {() => (
                      <View style={{ gap: 6 }}>
                        <Label>本地 JSON Pointer</Label>
                        <Field
                          label="本地 JSON Pointer"
                          bind={(v) => (first = v)}
                          value={form()!.ref}
                          change={(ref) => update({ ref })}
                          placeholder="#/properties/id"
                        />
                      </View>
                    )}
                  </If>
                  <If when={form()!.op === "branch"}>
                    {() => (
                      <View style={{ gap: 6 }}>
                        <Label>组合方式</Label>
                        <Choice
                          label="组合方式"
                          value={form()!.kind}
                          options={options(combinations)}
                          change={(kind) => update({ kind })}
                        />
                        <Label>分支类型</Label>
                        <Choice
                          label="分支类型"
                          value={form()!.type}
                          options={options(schemaTypes)}
                          change={(type) => update({ type })}
                        />
                      </View>
                    )}
                  </If>
                  <If when={form()!.op === "add" || form()!.op === "edit"}>
                    {() => (
                      <View style={{ gap: 6 }}>
                        <Label>字段名称</Label>
                        <Field
                          label="字段名称"
                          id="schema-field-name"
                          bind={(v) => (first = v)}
                          disabled={
                            form()!.op === "edit" &&
                            form()!.row.path.at(-2) !== "properties"
                          }
                          value={form()!.name}
                          change={(name) => update({ name })}
                          submit={() =>
                            committed(() => {
                              draft.set(nextSchema());
                              end();
                            })
                          }
                        />
                      </View>
                    )}
                  </If>
                  <If when={form()!.op === "edit"}>
                    {() => (
                      <View style={{ gap: 7 }}>
                        <Label>类型</Label>
                        <Choice
                          style={{
                            height: 34,
                            borderWidth: 1,
                            borderColor: colors().edge,
                            justifyContent: "space-between",
                          }}
                          label="字段类型"
                          value={form()!.type}
                          options={[
                            { value: "", label: "保持现有类型" },
                            ...options(schemaTypes),
                          ]}
                          change={(type) => update({ type })}
                        />
                        <View style={row}>
                          <ShareCheck
                            label="必填"
                            on={form()!.required}
                            disabled={form()!.row.path.at(-2) !== "properties"}
                            change={() =>
                              update({ required: !form()!.required })
                            }
                          />
                          <Label>必填</Label>
                        </View>
                        <Label>说明</Label>
                        <Field
                          label="字段说明"
                          value={form()!.description}
                          change={(description) => update({ description })}
                        />
                        <Label>示例（JSON）</Label>
                        <Field
                          label="字段示例 JSON"
                          multiline
                          style={{ height: 68 }}
                          value={form()!.example}
                          change={(example) => update({ example })}
                        />
                        <Button
                          label="范围、格式与枚举"
                          expanded={expanded()}
                          icon={expanded() ? "chevron-down" : "chevron-right"}
                          style={{ alignSelf: "flex-start" }}
                          onPress={() => expanded.set(!expanded())}
                        />
                        <If when={expanded()}>
                          {() => (
                            <View style={{ ...row, flexWrap: "wrap", gap: 7 }}>
                              <Each of={Object.entries(constraintFields)}>
                                {(v) => (
                                  <View
                                    style={{
                                      width: compact() ? 131 : 155,
                                      gap: 4,
                                    }}
                                  >
                                    <Label wrap size={12}>
                                      {v()[1]}
                                    </Label>
                                    <Field
                                      label={v()[1]}
                                      value={form()!.constraints[v()[0]]}
                                      change={(text) =>
                                        update({
                                          constraints: {
                                            ...form()!.constraints,
                                            [v()[0]]: text,
                                          },
                                        })
                                      }
                                    />
                                  </View>
                                )}
                              </Each>
                            </View>
                          )}
                        </If>
                      </View>
                    )}
                  </If>
                </View>
              </Scroll>
              <View style={{ ...row, gap: 6, flexWrap: "wrap" }}>
                <Button
                  label="应用字段"
                  outline
                  onPress={() =>
                    committed(() => {
                      draft.set(nextSchema());
                      end();
                    })
                  }
                />
                <Button label="放弃字段编辑" outline onPress={end} />
              </View>
            </View>
          )}
        </If>
      </View>
    </ShareWindow>
  );
}
