import { Picker, Scroll, View, cleanup, effect, signal, windowSize } from "nsh";
import { AlertDialog } from "nsh/base";
import { caption, Button, Choice, Field, Label, colors, row } from "./controls";
import type { RecordData, Workspace } from "./workspace";
import {
  defaultNamedQuery,
  prepareGraphQLNamedQueryChange,
  readGraphQLNamedQueries,
  readGraphQLNamedResponse,
} from "../../public/graphql-named-queries.js";
import {
  prepareGraphQLEdit,
  readGraphQLEditor,
} from "../../public/graphql-editor.js";
import {
  LOCAL_SCHEMA_LIMIT,
  readCachedGraphQLSchema,
  readLocalGraphQLSchema,
} from "../../public/graphql-schema-model.js";
import {
  buildGraphQLFieldQuery,
  pathKey,
  selectedLeaves,
} from "../../public/graphql-field-selection.js";

export function NamedQueries(p: { w: Workspace }) {
  const w = p.w,
    request = () => w.current()!,
    data = () => readGraphQLNamedQueries(request());
  const menu = signal(""),
    value = signal(""),
    form = signal(""),
    format = signal("JSON");
  const available = () =>
    !w.graphqlDrafts()[w.selected()] && !w.saving() && !w.running();
  function apply(action: RecordData) {
    if (!available()) throw Error("请先完成当前编辑或请求");
    const current = request(),
      previous = data()?.activeId;
    const patch = prepareGraphQLNamedQueryChange(current, action);
    if (patch) {
      if (previous !== patch.graphqlNamedQueries.activeId)
        w.clearResult(current.id);
      w.edit(patch);
    }
    menu.set("");
    form.set("");
  }
  function editResponse(id: string) {
    const example = readGraphQLNamedResponse(request(), id);
    format.set(example?.format || "JSON");
    value.set(example?.body || "");
    form.set("response");
  }
  async function remove(id: string) {
    const current = request();
    const answer = await AlertDialog.show({
      title: "删除查询",
      description: "删除此条查询？",
      actions: [
        { id: "cancel", label: "取消", role: "cancel" },
        { id: "delete", label: "确定", role: "destructive" },
      ],
    });
    if (answer.action === "delete" && request() === current)
      apply({ type: "delete", id });
  }
  const compact = () => windowSize().width < 790;
  return (
    <If when={data()}>
      {() => (
        <View
          style={{
            width: compact() ? undefined : 188,
            maxHeight: compact() ? 135 : undefined,
            padding: 8,
            gap: 5,
            backgroundColor: colors().panel,
            borderWidth: 1,
            borderColor: colors().line,
          }}
        >
          <If
            when={compact()}
            else={
              <Scroll style={{ flex: 1, minHeight: 30 }}>
                <Each of={data()?.items || []} key={(i) => i.id}>
                  {(i) => (
                    <View
                      style={{
                        ...row,
                        backgroundColor:
                          i().id === data()?.activeId
                            ? colors().hover
                            : "transparent",
                        borderRadius: 4,
                      }}
                    >
                      <Button
                        label={i().name}
                        selected={i().id === data()?.activeId}
                        style={{
                          flex: 1,
                          minWidth: 0,
                          justifyContent: "flex-start",
                          backgroundColor: "transparent",
                        }}
                        disabled={!available()}
                        onPress={() =>
                          w.act(() => apply({ type: "select", id: i().id }))
                        }
                      />
                      <Button
                        title={"查询操作 " + i().name}
                        icon="more"
                        size={13}
                        style={{ width: 24, paddingHorizontal: 0 }}
                        onPress={() => {
                          form.set("");
                          menu.set(menu() === i().id ? "" : i().id);
                        }}
                      />
                    </View>
                  )}
                </Each>
              </Scroll>
            }
          >
            {() => (
              <View style={row}>
                <Choice
                  label={caption("GraphQL 查询列表")}
                  value={data()?.activeId || ""}
                  options={(data()?.items || []).map((i) => ({
                    value: i.id,
                    label: i.name,
                  }))}
                  change={(id) => w.act(() => apply({ type: "select", id }))}
                  style={{ flex: 1 }}
                />
                <Button
                  title={caption("查询操作")}
                  icon="more"
                  onPress={() => {
                    form.set("");
                    menu.set(menu() ? "" : data()!.activeId);
                  }}
                />
              </View>
            )}
          </If>
          <If when={menu() && !form()}>
            {() => (
              <View style={{ ...row, flexWrap: "wrap" }}>
                <Button
                  label={caption("重命名")}
                  onPress={() => {
                    value.set(
                      data()?.items.find((i) => i.id === menu())?.name || "",
                    );
                    form.set("rename");
                  }}
                />
                <If when={(data()?.items.length || 0) > 1}>
                  {() => (
                    <Button
                      label={caption("删除")}
                      onPress={() => w.act(() => remove(menu()))}
                    />
                  )}
                </If>
                <Button
                  label={caption("编辑响应示例")}
                  onPress={() => editResponse(menu())}
                />
              </View>
            )}
          </If>
          <If when={form()}>
            {() => (
              <View style={{ gap: 4 }}>
                <If when={form() === "response"}>
                  {() => (
                    <Choice
                      label={caption("示例格式")}
                      value={format()}
                      options={[
                        { value: "JSON", label: "JSON" },
                        { value: "Text", label: "Text" },
                      ]}
                      change={format.set}
                    />
                  )}
                </If>
                <Field
                  label={form() === "rename" ? "查询名称" : "响应示例正文"}
                  multiline={form() === "response"}
                  value={value()}
                  change={value.set}
                  style={{ height: form() === "response" ? 55 : 30 }}
                />
                <View style={row}>
                  <Button
                    label={caption("取消")}
                    onPress={() => {
                      menu.set("");
                      form.set("");
                    }}
                  />
                  <Button
                    label="应用"
                    primary
                    onPress={() =>
                      w.act(() => {
                        const old = readGraphQLNamedResponse(request(), menu());
                        apply(
                          form() === "rename"
                            ? { type: "rename", id: menu(), name: value() }
                            : {
                                type: "response",
                                id: menu(),
                                response: {
                                  ...old,
                                  format: format(),
                                  body: value(),
                                },
                              },
                        );
                      })
                    }
                  />
                </View>
              </View>
            )}
          </If>
          <Button
            label={caption("＋ 新建查询")}
            outline
            disabled={!available()}
            style={{
              height: 26,
              borderStyle: "dashed",
              borderColor: colors().blue,
            }}
            onPress={() =>
              w.act(() =>
                apply({
                  type: "add",
                  id: crypto.randomUUID(),
                  name: defaultNamedQuery(data()!.items),
                }),
              )
            }
          />
        </View>
      )}
    </If>
  );
}

type Schema = {
  roots: readonly { name: string; role: string }[];
  types: readonly { name: string; kind: string }[];
  fields?: Map<string, RecordData[]>;
};
export function SchemaDirectory(p: { w: Workspace }) {
  const w = p.w,
    current = () => w.current()!;
  const local = signal<Schema | null>(
      w.localGraphQLSchemas.get(w.selected()) || null,
    ),
    cached = signal<Schema | null>(null),
    running = signal(false),
    filter = signal(""),
    limit = signal(45);
  const showRoot = signal(""),
    leaves = signal(new Map<string, string[]>()),
    message = signal("");
  const schema = () => local() || cached();
  let controller: AbortController | undefined,
    active = true,
    previousCache: unknown,
    previousNamed: string | undefined;
  cleanup(() => {
    active = false;
    controller?.abort();
  });
  effect(() => {
    const cache = current().graphqlSchemaCache;
    if (cache === previousCache) return;
    previousCache = cache;
    try {
      cached.set(cache ? readCachedGraphQLSchema(cache) : null);
    } catch (e) {
      cached.set(null);
      message.set((e as Error).message);
    }
  });
  effect(() => {
    const id = current().graphqlNamedQueries?.activeId || "default";
    if (previousNamed !== id) {
      previousNamed = id;
      leaves.set(new Map());
    }
  });
  function install(info: Schema) {
    filter.set("");
    limit.set(45);
    showRoot.set(info.roots[0]?.name || "");
    leaves.set(new Map());
  }
  async function fetchSchema() {
    if (
      running() ||
      w.running() ||
      w.saving() ||
      w.graphqlDrafts()[w.selected()]
    )
      return;
    const request = current(),
      env = w.environment(),
      abort = new AbortController();
    controller = abort;
    running.set(true);
    message.set("");
    try {
      const result = await w.api(
        w.projectPath() + "/graphql-schema",
        "POST",
        { request, environmentId: env },
        abort.signal,
      );
      if (
        abort.signal.aborted ||
        !active ||
        current() !== request ||
        w.environment() !== env
      )
        return;
      const next = readCachedGraphQLSchema(result.cache);
      w.localGraphQLSchemas.delete(request.id);
      local.set(null);
      install(next);
      w.edit({ graphqlSchemaCache: result.cache });
      message.set("已更新 GraphQL Schema");
    } catch (e) {
      if (active)
        message.set(
          abort.signal.aborted ? "已取消获取 Schema" : (e as Error).message,
        );
    } finally {
      if (active && controller === abort) {
        running.set(false);
        controller = undefined;
      }
    }
  }
  async function pick() {
    const request = current();
    const [item] = await Picker.pickFiles({
      multiple: false,
      maxSize: LOCAL_SCHEMA_LIMIT,
    });
    if (!active || current() !== request || !item) return;
    if (!item.file || item.status === "tooLarge")
      throw Error("请选择不超过 2 MiB 的 Schema JSON 文件");
    const summary = readLocalGraphQLSchema(
      new Uint8Array(await item.file.arrayBuffer()),
    );
    if (active && current() === request) {
      w.localGraphQLSchemas.set(request.id, summary);
      local.set(summary);
      install(summary);
      message.set("已载入本地类型目录");
    }
  }
  function toggle(field: RecordData) {
    const fields = schema()?.fields;
    if (!fields) return;
    const paths = selectedLeaves(fields, field, [rootName(), field.name]),
      next = new Map(leaves());
    const remove = paths.every((path: string[]) => next.has(pathKey(path)));
    for (const path of paths) {
      if (remove) next.delete(pathKey(path));
      else next.set(pathKey(path), path);
    }
    if (next.size > 500) throw Error("请选择不超过 500 个 GraphQL 字段");
    leaves.set(next);
  }
  const rootName = () => showRoot() || schema()?.roots[0]?.name || "";
  const filtered = () =>
    schema()?.types.filter((t) =>
      (t.name + " " + t.kind).toLowerCase().includes(filter().toLowerCase()),
    ) || [];
  return (
    <Scroll
      style={{
        flex: 1,
        minWidth: 0,
        borderWidth: 1,
        borderColor: colors().line,
        padding: 7,
      }}
    >
      <View style={{ gap: 6 }}>
        <View style={{ ...row, flexWrap: "wrap", gap: 4 }}>
          <Label bold style={{ flex: 1 }}>
            GraphQL Schema
          </Label>
          <Button
            label={running() ? "取消" : schema() ? "刷新" : "获取 Schema"}
            disabled={!running() && !current().url}
            onPress={() =>
              running() ? controller?.abort() : w.act(fetchSchema)
            }
          />
          <If when={schema()}>
            {() => (
              <Button
                label={caption("清除")}
                onPress={() => {
                  w.localGraphQLSchemas.delete(w.selected());
                  local.set(null);
                  if (current().graphqlSchemaCache)
                    w.edit({ graphqlSchemaCache: undefined });
                  filter.set("");
                  leaves.set(new Map());
                  message.set("");
                }}
              />
            )}
          </If>
        </View>
        <If
          when={schema()}
          else={<Label color={colors().muted}>{caption("暂无数据")}</Label>}
        >
          {() => (
            <View style={{ gap: 5 }}>
              <Field
                label="筛选 Schema"
                placeholder={caption("名称或类别")}
                value={filter()}
                change={(v) => {
                  filter.set(v);
                  limit.set(45);
                }}
              />
              <If when={schema()?.fields}>
                {() => (
                  <View style={{ gap: 4 }}>
                    <Choice
                      label={caption("操作根类型")}
                      value={rootName()}
                      options={schema()!.roots.map((r) => ({
                        value: r.name,
                        label: r.role + " · " + r.name,
                      }))}
                      change={showRoot.set}
                    />
                    <Each
                      of={(schema()?.fields?.get(rootName()) || [])
                        .filter((f) =>
                          (f.name + " " + f.type.label)
                            .toLowerCase()
                            .includes(filter().toLowerCase()),
                        )
                        .slice(0, limit())}
                      key={(f) => f.name}
                    >
                      {(f) => (
                        <Button
                          label={f().name + " · " + f().type.label}
                          selected={[...leaves().values()].some(
                            (path) =>
                              path[0] === rootName() && path[1] === f().name,
                          )}
                          style={{ justifyContent: "flex-start", height: 26 }}
                          onPress={() => w.act(() => toggle(f()))}
                        />
                      )}
                    </Each>
                    <Button
                      label="应用所选字段"
                      outline
                      disabled={
                        !leaves().size ||
                        Boolean(w.graphqlDrafts()[w.selected()])
                      }
                      onPress={() =>
                        w.act(() => {
                          const request = current(),
                            fields: RecordData =
                              readGraphQLEditor(request) || {},
                            query = buildGraphQLFieldQuery(
                              schema(),
                              {
                                leaves: leaves(),
                                arguments: new Map(),
                                root: rootName(),
                              },
                              fields.query || "",
                            );
                          w.edit({
                            body: prepareGraphQLEdit(request, { query }),
                          });
                        })
                      }
                    />
                  </View>
                )}
              </If>
              <Each of={filtered().slice(0, limit())} key={(t) => t.name}>
                {(t) => (
                  <Label color={colors().muted} size={12}>
                    {t().name} · {t().kind}
                  </Label>
                )}
              </Each>
              <If
                when={
                  filtered().length > limit() ||
                  (schema()?.fields?.get(rootName())?.length || 0) > limit()
                }
              >
                {() => (
                  <Button
                    label="显示更多"
                    onPress={() => limit.set(limit() + 45)}
                  />
                )}
              </If>
            </View>
          )}
        </If>
        <Button
          label={caption("打开本地 Schema JSON")}
          outline
          disabled={running()}
          onPress={() => w.act(pick)}
        />
        <If when={message()}>
          {() => (
            <Label size={12} wrap color={colors().muted}>
              {message()}
            </Label>
          )}
        </If>
      </View>
    </Scroll>
  );
}
