import { View, signal, windowSize, cleanup } from "nsh";
import { AlertDialog } from "nsh/base";
import { Button, Choice, Field, Label, caption, colors, row } from "./controls";
import { ProjectDialog } from "./ProjectDialog";
import { SettingRow, Toggle } from "./SettingRow";
import {
  attributeTypes,
  validateAttributeDefinitions,
  validateAttributeValues,
} from "../../public/attribute-model.js";
import { validateParameterDescriptions } from "../../public/parameter-description-model.js";
import type { RecordData, Workspace } from "./workspace";

export const resourceDefinitions = {
  functions: {
    title: "自定义函数",
    add: "新建函数",
    label: "名称",
    detail: "类型",
    help: "参数处理函数使用 text 作为输入。保存前请测试当前代码与输入。",
  },
  statusCodes: {
    title: "状态码字典",
    add: "新增错误码",
    label: "代码",
    detail: "说明",
    help: "当前接口文档会使用最新的业务错误码及说明。",
  },
  attributes: {
    title: "接口属性",
    add: "新增接口属性",
    label: "显示名称",
    detail: "稳定标识",
    help: "维护在接口与文档中使用的属性。停用属性会保留已有值。",
  },
  parameterDescriptions: {
    title: "参数说明库",
    add: "新增说明",
    label: "参数名",
    detail: "说明",
    help: "在参数定义窗口中选择要复用的说明。更改说明库不会改写已采用的说明。",
  },
  mockFieldRules: {
    title: "智能 Mock 匹配",
    add: "新建字段规则",
    label: "名称 / 匹配字段",
    detail: "Mock 数据",
    help: "按字段名通配符和字段类型选择数据生成规则。规则从上到下匹配。",
  },
} as const;
export type ResourceKey = keyof typeof resourceDefinitions;
function columns(key: ResourceKey, item: RecordData) {
  if (key === "functions")
    return [item.name, item.kind === "transform" ? "参数处理" : "共享脚本"];
  if (key === "statusCodes") return [String(item.code), item.label];
  if (key === "attributes") return [item.label, item.key + " · " + item.type];
  if (key === "parameterDescriptions") return [item.key, item.description];
  return [item.name + " · " + item.pattern, item.mock];
}
const formFields: Record<ResourceKey, string[][]> = {
  statusCodes: [
    ["code", "错误码"],
    ["label", "说明", "multi"],
    ["httpHint", "同时用于 HTTP 状态提示（仅100至599）", "check"],
  ],
  parameterDescriptions: [
    ["key", "参数名"],
    ["description", "说明", "multi"],
  ],
  attributes: [
    ["key", "稳定标识"],
    ["label", "显示名称"],
    ["type", "类型", "select"],
    ["enabled", "在接口与文档中启用", "check"],
    ["description", "填写提示", "multi"],
    ["options", "选项（JSON）", "multi"],
  ],
  functions: [
    ["name", "函数名称"],
    ["body", "函数主体", "code"],
    ["input", "测试输入（JSON）", "code"],
  ],
  mockFieldRules: [
    ["name", "规则名称"],
    ["pattern", "字段通配符"],
    ["type", "字段类型", "select"],
    ["mock", "Mock 表达式 / JSON 常量"],
    ["ignoreCase", "忽略字段名大小写", "check"],
  ],
};
function draft(key: ResourceKey, existing?: RecordData): RecordData {
  if (key === "functions")
    return {
      ...existing,
      name: existing?.name || "",
      kind: existing?.kind || (existing ? "script" : "transform"),
      body: existing?.body ?? "return text;",
      input: '"示例"',
    };
  if (key === "attributes")
    return {
      type: "string",
      enabled: true,
      ...existing,
      options: JSON.stringify(existing?.options || [], null, 2),
    };
  if (key === "mockFieldRules")
    return {
      id: crypto.randomUUID(),
      name: "",
      pattern: "{name,*_name}",
      type: "string",
      mock: "@cname()",
      ignoreCase: false,
      enabled: true,
      ...existing,
    };
  return { ...existing };
}
function readRecord(key: ResourceKey, record: RecordData) {
  const r = { ...record };
  if (key === "functions") {
    delete r.input;
    r.name = r.name.trim();
  }
  if (key === "attributes") {
    r.key = String(r.key || "").trim();
    r.label = String(r.label || "").trim();
    if (["select", "multiselect"].includes(r.type))
      r.options = JSON.parse(r.options);
    else delete r.options;
  }
  if (key === "statusCodes") {
    const code = String(r.code ?? "").trim(),
      numeric = Number(code);
    if (!code || !r.label?.trim()) throw Error("请输入错误码和说明");
    r.code =
      Number.isSafeInteger(numeric) && String(numeric) === code
        ? numeric
        : code;
    r.httpHint = !!r.httpHint;
  }
  if (key === "parameterDescriptions") {
    r.key = String(r.key || "").trim();
    r.description = r.description || "";
  }
  return r;
}
export function ProjectResources(p: { w: Workspace; section: ResourceKey }) {
  const w = p.w,
    key = p.section,
    spec = resourceDefinitions[key],
    owner = w.project()!.id;
  const rows = (): RecordData[] => w.project()?.settings?.[key] || [];
  const mode = signal<"row" | "json" | "bulk" | "">(""),
    record = signal<RecordData>({}),
    source = signal(""),
    preview = signal(""),
    tested = signal(""),
    testing = signal(false);
  let index = -1,
    baseline = "",
    first: any,
    opener: any,
    addButton: any,
    sequence = 0;
  const update = (name: string, value: any) => {
    record.set({ ...record(), [name]: value });
    tested.set("");
    preview.set("");
  };
  function edit(which: "row" | "json" | "bulk", i = -1, from?: any) {
    baseline = JSON.stringify(rows());
    index = i;
    opener = from || addButton;
    sequence++;
    record.set(draft(key, rows()[i]));
    preview.set("");
    tested.set("");
    testing.set(false);
    source.set(
      which === "bulk"
        ? rows()
            .map((r) => String(r.code) + ": " + JSON.stringify(r.label))
            .join("\n")
        : JSON.stringify(rows(), null, 2),
    );
    mode.set(which);
  }
  function close() {
    sequence++;
    mode.set("");
    setTimeout(() => opener?.focus(), 0);
  }
  let live = true;
  cleanup(() => {
    live = false;
    sequence++;
  });
  function active(stamp: number) {
    return (
      live &&
      w.project()?.id === owner &&
      w.pane() === "settings" &&
      sequence === stamp &&
      !!mode()
    );
  }
  function guarded(previous: RecordData[] | undefined, expected: string) {
    if (
      JSON.stringify(previous || []) !== expected ||
      JSON.stringify(rows()) !== expected
    )
      throw Error("资源已变化，请重新打开编辑");
  }
  async function write(next: RecordData[], expected: string) {
    await w.commitProjectField(key, "settings", (previous, snapshot) => {
      guarded(previous, expected);
      if (!Array.isArray(next)) throw Error("请输入 JSON 数组");
      if (key === "attributes") {
        validateAttributeDefinitions(next);
        for (const document of [
          ...snapshot.requests,
          ...snapshot.documents,
          ...w.project()!.requests,
          ...w.project()!.documents,
        ])
          validateAttributeValues(document.attributes, next);
      }
      if (key === "parameterDescriptions") validateParameterDescriptions(next);
      return next;
    });
  }
  async function testFunction() {
    const stamp = ++sequence,
      fingerprint = JSON.stringify(record());
    tested.set("");
    preview.set("");
    testing.set(true);
    try {
      const value = await w.api(w.projectPath() + "/function-preview", "POST", {
        function: readRecord(key, record()),
        value: JSON.parse(record().input),
      });
      if (!active(stamp) || JSON.stringify(record()) !== fingerprint) return;
      if (
        !value ||
        !Object.hasOwn(value, "value") ||
        !Array.isArray(value.logs)
      )
        throw Error("测试回执无效");
      tested.set(fingerprint);
      preview.set(
        JSON.stringify(value.value, null, 2) +
          (value.logs.length ? "\n" + value.logs.join("\n") : ""),
      );
    } catch (e) {
      if (active(stamp)) preview.set((e as Error).message);
    } finally {
      if (active(stamp)) testing.set(false);
    }
  }
  async function save() {
    const stamp = sequence;
    if (!active(stamp)) throw Error("项目已变化，请重新打开编辑");
    let next: RecordData[];
    if (mode() === "json") next = JSON.parse(source());
    else if (mode() === "bulk") {
      const text = source();
      const result = await w.api(
        w.projectPath() + "/error-codes-preview",
        "POST",
        { source: text },
      );
      if (!active(stamp) || text !== source() || !Array.isArray(result.codes))
        throw Error("批量预览已过期，请重试");
      next = result.codes.map((r: RecordData) => ({
        ...r,
        httpHint:
          rows().find((item) => String(item.code) === String(r.code))
            ?.httpHint === true,
      }));
    } else {
      if (key === "functions" && tested() !== JSON.stringify(record()))
        throw Error("请先测试当前函数代码和输入");
      const item = readRecord(key, record());
      next = [...rows()];
      if (index < 0) next.push(item);
      else next[index] = item;
    }
    await write(next, baseline);
  }
  async function remove(i: number) {
    const existing = rows(),
      expected = JSON.stringify(existing);
    const choice = await AlertDialog.show({
      title: caption("确认删除"),
      description: columns(key, existing[i]).join(" · "),
      actions: [
        { id: "cancel", label: caption("取消"), role: "cancel" },
        { id: "delete", label: caption("删除"), role: "destructive" },
      ],
    });
    if (choice.action === "delete" && w.project()?.id === owner)
      await write(
        existing.filter((_, n) => n !== i),
        expected,
      );
  }
  const options = () =>
    key === "attributes"
      ? attributeTypes
      : record().apipostSource
        ? ["integer", "number", "string"]
        : ["any", "string", "integer", "number", "boolean", "object", "array"];
  const narrow = () => windowSize().width < 690;
  return (
    <View style={{ gap: 14 }}>
      <Label wrap color={colors().secondary}>
        {caption(spec.help)}
      </Label>
      <View style={{ ...row, flexWrap: "wrap", gap: 8 }}>
        <Button
          id={"new-" + key}
          label={caption(spec.add)}
          primary
          bind={(v) => {
            addButton = v;
          }}
          onPress={() => edit("row")}
        />
        <If when={key === "statusCodes"}>
          {() => (
            <Button
              label={caption("批量编辑")}
              outline
              onPress={() => edit("bulk")}
            />
          )}
        </If>
        <If
          when={["statusCodes", "parameterDescriptions", "attributes"].includes(
            key,
          )}
        >
          {() => (
            <Button
              label={caption("JSON 高级编辑")}
              outline
              onPress={() => edit("json")}
            />
          )}
        </If>
      </View>
      <View
        style={{
          borderWidth: 1,
          borderColor: colors().line,
          borderRadius: 6,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            ...row,
            gap: 12,
            minHeight: 35,
            paddingHorizontal: 10,
            backgroundColor: colors().subtle,
          }}
        >
          <Label bold style={{ flex: 1 }}>
            {caption(spec.label)}
          </Label>
          <Label bold style={{ flex: 1 }}>
            {caption(spec.detail)}
          </Label>
          <Label size={12} color={colors().muted}>
            {caption("操作")}
          </Label>
        </View>
        <Each of={rows()}>
          {(item, i) => {
            let button: any;
            return (
              <View
                style={{
                  ...row,
                  minHeight: 42,
                  gap: narrow() ? 4 : 10,
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderTopWidth: 1,
                  borderColor: colors().line,
                }}
              >
                <If when={key === "mockFieldRules"}>
                  {() => (
                    <Toggle
                      label="启用字段规则"
                      checked={item().enabled !== false}
                      change={(enabled) =>
                        w.act(() =>
                          write(
                            rows().map((v, n) =>
                              n === i() ? { ...v, enabled } : v,
                            ),
                            JSON.stringify(rows()),
                          ),
                        )
                      }
                    />
                  )}
                </If>
                <Label wrap style={{ flex: 1, minWidth: 0 }}>
                  {columns(key, item())[0]}
                </Label>
                <Label
                  wrap
                  color={colors().secondary}
                  style={{ flex: 1, minWidth: 0 }}
                >
                  {columns(key, item())[1]}
                </Label>
                <Button
                  title={caption("编辑")}
                  label={narrow() ? undefined : caption("编辑")}
                  icon={narrow() ? "protocol-markdown" : undefined}
                  bind={(v) => {
                    button = v;
                  }}
                  onPress={() => edit("row", i(), button)}
                />
                <Button
                  title={caption("删除")}
                  icon="♲"
                  color={colors().muted}
                  onPress={() => w.act(() => remove(i()))}
                />
              </View>
            );
          }}
        </Each>
      </View>
      <If when={mode()}>
        {() => (
          <ProjectDialog
            title={
              mode() === "row"
                ? index < 0
                  ? spec.add
                  : "编辑" + spec.title
                : mode() === "bulk"
                  ? "批量编辑错误码"
                  : "JSON 高级编辑"
            }
            focus={() => first?.focus()}
            close={close}
            save={save}
            height={
              mode() === "row" && key === "parameterDescriptions" ? 310 : 470
            }
          >
            <If
              when={mode() === "row"}
              else={
                <Field
                  label={caption(
                    mode() === "bulk" ? "批量编辑错误码" : "JSON 高级编辑",
                  )}
                  multiline
                  bind={(v) => {
                    first = v;
                  }}
                  value={source()}
                  change={source.set}
                  style={{ height: 260, fontFamily: "monospace", padding: 8 }}
                />
              }
            >
              {() => (
                <Each
                  of={formFields[key].filter(
                    ([id]) =>
                      id !== "options" ||
                      ["select", "multiselect"].includes(record().type),
                  )}
                  key={(x) => x[0]}
                >
                  {(f, i) => (
                    <View style={{ gap: 5 }}>
                      <If
                        when={f()[2] === "check"}
                        else={
                          <Label color={colors().secondary}>
                            {caption(f()[1])}
                          </Label>
                        }
                      >
                        {() => (
                          <SettingRow label={f()[1]}>
                            <Toggle
                              label={f()[1]}
                              checked={!!record()[f()[0]]}
                              change={(v) => update(f()[0], v)}
                            />
                          </SettingRow>
                        )}
                      </If>
                      <If when={f()[2] === "select"}>
                        {() => (
                          <Choice
                            label={caption(f()[1])}
                            value={record()[f()[0]]}
                            change={(v) => update(f()[0], v)}
                            options={options().map((value) => ({
                              value,
                              label: value,
                            }))}
                          />
                        )}
                      </If>
                      <If when={!["check", "select"].includes(f()[2])}>
                        {() => (
                          <Field
                            id={"resource-input-" + f()[0]}
                            label={caption(f()[1])}
                            value={String(record()[f()[0]] ?? "")}
                            change={(v) => update(f()[0], v)}
                            bind={(v) => {
                              if (i() === 0) first = v;
                            }}
                            disabled={
                              index >= 0 &&
                              ((key === "functions" && f()[0] === "name") ||
                                (key === "attributes" && f()[0] === "key"))
                            }
                            multiline={["multi", "code"].includes(f()[2])}
                            style={{
                              height: ["multi", "code"].includes(f()[2])
                                ? 70
                                : 32,
                              padding: 7,
                              fontFamily:
                                f()[2] === "code" ? "monospace" : "sans-serif",
                            }}
                          />
                        )}
                      </If>
                    </View>
                  )}
                </Each>
              )}
            </If>
            <If when={key === "functions"}>
              {() => (
                <View style={{ gap: 6 }}>
                  <Button
                    label={caption("测试函数")}
                    outline
                    disabled={testing()}
                    onPress={() => void testFunction()}
                  />
                  <Label wrap color={colors().secondary}>
                    {preview() || caption("尚未测试")}
                  </Label>
                </View>
              )}
            </If>
          </ProjectDialog>
        )}
      </If>
    </View>
  );
}
