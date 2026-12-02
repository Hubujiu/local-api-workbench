import { Picker, View, effect, signal, windowSize } from "nsh";
import { AlertDialog } from "nsh/base";
import {
  designQueryMetadata,
  designQueryTypes,
  prepareDesignQueryType,
  provisionalQueryDefaults,
  changedProvisionalQuery,
  provisionalQueryRow,
} from "../../public/design-query-model.js";
import {
  formFileRepresentation,
  prepareFormTypeChange,
} from "../../public/form-field-types.js";
import { parseDynamicEdits } from "../../public/dynamic-value-model.js";
import { DynamicFields } from "./PlanHTTPFields";
import { dynamicFields } from "./plan-http-form";
import { Button, Choice, Field, Label, colors, options, row } from "./controls";
import { DictionaryParameter } from "./DictionaryParameter";
import { ShareCheck } from "./SharePicker";
import { ShareWindow } from "./ShareWindow";
import type { RecordData, Workspace } from "./workspace";

const smallButton = { height: 24, paddingHorizontal: 4, borderRadius: 3 };
const cell = { flex: 1, minWidth: 0 };
type Group = "headers" | "query" | "path" | "form";
export function DynamicPair(p: {
  w: Workspace;
  group: Group | "cookies";
  index: number;
  close: () => void;
}) {
  const request = p.w.current()!,
    entry = request[p.group][p.index];
  const fields = signal<RecordData>(dynamicFields(entry.dynamic)),
    error = signal("");
  function apply() {
    try {
      if (
        p.w.current()?.id !== request.id ||
        p.w.current()?.[p.group]?.[p.index] !== entry
      )
        throw Error("参数草稿已经变化，请重新打开");
      const spec = parseDynamicEdits(fields(), entry.dynamic);
      const next = { ...entry };
      if (spec) next.dynamic = spec;
      else delete next.dynamic;
      p.w.replacePair(p.group, p.index, next);
      p.close();
    } catch (e) {
      error.set((e as Error).message);
    }
  }
  return (
    <ShareWindow
      title="编辑动态值"
      form
      width={560}
      height={550}
      action="确定"
      close={p.close}
      submit={apply}
    >
      <DynamicFields value={fields()} change={fields.set} />
      <If when={!!error()}>
        {() => (
          <Label color={colors().red} wrap>
            {error()}
          </Label>
        )}
      </If>
    </ShareWindow>
  );
}

export function DesignPairs(p: {
  w: Workspace;
  group: Group;
  debug?: boolean;
}) {
  const w = p.w,
    r = () => w.current()!,
    rows = (): RecordData[] => r()?.[p.group] || [];
  const compose = () => p.group === "headers" || p.group === "query",
    query = () => p.group === "query";
  const narrow = () => windowSize().width < 760;
  const draft = w.queryOptions;
  const blank = signal(""),
    dialog = signal<{
      mode: "choose" | "define" | "dynamic";
      index: number;
    } | null>(null);
  let owner = "",
    previousLength = 0;
  const nameRefs = new Map<number, any>();
  effect(() => {
    const next = [w.project()?.id, r()?.id, p.group].join("/");
    if (owner !== next || (previousLength > 0 && !rows().length)) {
      owner = next;
      blank.set("");
      dialog.set(null);
    }
    previousLength = rows().length;
  });
  function write(list: RecordData[]) {
    w.edit({ [p.group]: list });
  }
  function patch(i: number, fields: RecordData) {
    if (rows()[i]) w.replacePair(p.group, i, { ...rows()[i], ...fields });
  }
  function name(i: number, key: string) {
    if (i < rows().length) {
      patch(i, { key });
      return;
    }
    const entry = provisionalQueryRow(
      key,
      query() && !rows().length ? draft() : provisionalQueryDefaults,
    );
    if (!entry) {
      blank.set(key);
      return;
    }
    blank.set("");
    write([...rows(), entry]);
    draft.set({ ...provisionalQueryDefaults });
  }
  function focusName(i: number) {
    nameRefs.get(i)?.focus();
  }
  async function type(i: number, value: string) {
    const entry = rows()[i],
      request = r(),
      group = p.group,
      change = prepareFormTypeChange(entry, value, r().bodyType);
    if (!change) return;
    if (change.confirm) {
      const choice = await AlertDialog.show({
        title: "更改字段类型",
        description: "切换类型将清除原字段值和文件。",
        actions: [
          { id: "cancel", label: "取消", role: "cancel" },
          { id: "change", label: "更改", role: "destructive" },
        ],
      });
      if (choice.action !== "change") return;
    }
    if (
      w.current()?.id === request.id &&
      p.group === group &&
      rows()[i] === entry
    )
      w.replacePair(group, i, change.row);
  }
  async function pick(i: number) {
    const request = r(),
      entry = rows()[i],
      group = p.group;
    const owns = () =>
      w.current()?.id === request.id &&
      p.group === group &&
      rows()[i] === entry &&
      r().bodyType === "form-data";
    const [file] = await Picker.pickFiles({
      multiple: false,
      maxSize: 6 * 1024 * 1024,
    });
    if (!file || !owns()) return;
    if (file.status === "tooLarge") throw Error("文件不能超过 6 MiB");
    if (!file.file) throw Error("未能读取文件");
    const bytes = new Uint8Array(await file.file.arrayBuffer());
    if (!owns()) return;
    let data = "";
    for (let offset = 0; offset < bytes.length; offset += 8192)
      data += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
    patch(i, {
      filename: file.file.name,
      value: btoa(data),
      requiresFile: false,
    });
  }
  function setType(i: number, value: string) {
    if (i === rows().length) {
      draft.set({ ...draft(), type: value });
      return;
    }
    const schema = prepareDesignQueryType(rows()[i], value);
    if (schema) patch(i, { schema });
  }
  const separateActions = () =>
    !narrow() && p.group !== "path" && p.group !== "form" && rows().length > 0;
  const provisional = () => query() && !rows().length;
  const indices = () =>
    Array.from({ length: rows().length + Number(compose()) }, (_, i) => i);
  return (
    <View style={{ gap: 6 }}>
      <If when={p.group === "headers"}>
        {() => (
          <Button
            label="公共参数（Header）"
            icon="⚙"
            style={{ alignSelf: "flex-start", height: 29 }}
            onPress={() => {
              w.settingsSection.set("parameters");
              w.pane.set("settings");
            }}
          />
        )}
      </If>
      <View
        style={{ borderWidth: 1, borderColor: colors().line, borderRadius: 4 }}
      >
        <View
          style={{
            ...row,
            minHeight: 33,
            gap: 4,
            borderBottomWidth: 1,
            borderColor: colors().line,
            paddingHorizontal: 5,
          }}
        >
          <View style={{ width: 27, alignItems: "center" }}>
            <If when={provisional()}>
              {() => (
                <ShareCheck
                  label="启用待命名 Query 参数（表头）"
                  on={draft().enabled}
                  change={() =>
                    draft.set({ ...draft(), enabled: !draft().enabled })
                  }
                />
              )}
            </If>
          </View>
          <Label color={colors().secondary} style={cell}>
            参数名
          </Label>
          <View style={{ ...row, ...cell, gap: 3 }}>
            <If when={query()}>
              {() => (
                <Button
                  title="空值 Query 参数添加等号"
                  label="="
                  selected={r().queryAddEqual !== false}
                  style={{ ...smallButton, height: 20, width: 19 }}
                  onPress={() =>
                    w.edit({ queryAddEqual: r().queryAddEqual === false })
                  }
                />
              )}
            </If>
            <Label color={colors().secondary}>参数值</Label>
          </View>
          <Label color={colors().secondary} style={cell}>
            {p.group === "form" ? "操作" : "描述"}
          </Label>
          <If when={separateActions()}>
            {() => (
              <Label color={colors().secondary} style={{ width: 151 }}>
                操作
              </Label>
            )}
          </If>
        </View>
        <Each of={indices()} key={(i) => i}>
          {(index) => {
            const i = () => index(),
              item = (): RecordData => rows()[i()] || {},
              pending = () => i() === rows().length;
            const suggested = () => pending() && provisional(),
              linked = () => p.group === "path" && w.linkedPath(r(), item());
            const meta = () =>
              query() && !pending() ? designQueryMetadata(item()) : null;
            const file = () =>
              !pending() &&
              (p.group === "form"
                ? formFileRepresentation(item())
                : item().type === "file");
            const actions = () => (
              <View
                style={{
                  ...row,
                  gap: 3,
                  flexWrap: "wrap",
                  justifyContent: "flex-end",
                }}
              >
                <Button
                  title={"编辑动态值 " + (item().key || i() + 1)}
                  label={item().dynamic ? "动态✓" : "动态"}
                  size={12}
                  outline
                  style={smallButton}
                  onPress={() => dialog.set({ mode: "dynamic", index: i() })}
                />
                <Button
                  title={"为参数 " + (i() + 1) + " 选择字典项"}
                  label="字典"
                  size={12}
                  outline
                  style={smallButton}
                  onPress={() => dialog.set({ mode: "choose", index: i() })}
                />
                <Button
                  title={"定义参数 " + (item().key || i() + 1)}
                  label="定义"
                  size={12}
                  outline
                  style={smallButton}
                  onPress={() => dialog.set({ mode: "define", index: i() })}
                />
                <Button
                  title="删除参数"
                  icon="close"
                  size={12}
                  outline
                  style={smallButton}
                  onPress={() => write(rows().filter((_, j) => j !== i()))}
                />
              </View>
            );
            return (
              <View
                style={{
                  paddingHorizontal: 5,
                  borderBottomWidth: i() < indices().length - 1 ? 1 : 0,
                  borderColor: colors().line,
                }}
              >
                <View
                  style={{ ...row, minHeight: 36, gap: 4, paddingVertical: 2 }}
                >
                  <View style={{ width: 27, alignItems: "center" }}>
                    <If when={!linked()}>
                      {() => (
                        <If
                          when={pending() && !suggested()}
                          else={
                            <ShareCheck
                              label={
                                suggested()
                                  ? "启用待命名 Query 参数"
                                  : "启用参数"
                              }
                              on={
                                suggested()
                                  ? draft().enabled
                                  : item().enabled !== false
                              }
                              change={() =>
                                suggested()
                                  ? draft.set({
                                      ...draft(),
                                      enabled: !draft().enabled,
                                    })
                                  : patch(i(), {
                                      enabled: item().enabled === false,
                                    })
                              }
                            />
                          }
                        >
                          {() => (
                            <Button
                              title="添加参数"
                              label="＋"
                              color={colors().blue}
                              style={smallButton}
                              onPress={() => focusName(i())}
                            />
                          )}
                        </If>
                      )}
                    </If>
                  </View>
                  <View
                    style={{
                      ...row,
                      ...cell,
                      gap: 2,
                      flexWrap: narrow() ? "wrap" : "nowrap",
                    }}
                  >
                    <If when={suggested()}>
                      {() => (
                        <Button
                          title="添加 Query 参数"
                          label="＋"
                          color={colors().blue}
                          style={smallButton}
                          onPress={() => focusName(i())}
                        />
                      )}
                    </If>
                    <Field
                      id={"design-" + p.group + "-key-" + i()}
                      label={
                        pending()
                          ? "新" + (query() ? "Query" : "Header") + "参数名"
                          : "参数名"
                      }
                      bind={(v) => nameRefs.set(i(), v)}
                      revealStart
                      disabled={linked()}
                      value={pending() ? blank() : String(item().key ?? "")}
                      change={(v) => name(i(), v)}
                      style={{
                        ...cell,
                        minWidth: 35,
                        height: 28,
                        paddingHorizontal: 3,
                        borderColor: "transparent",
                      }}
                    />
                    <If when={suggested() || !!meta()?.type}>
                      {() => (
                        <Choice
                          label={
                            suggested()
                              ? "待命名 Query 参数类型"
                              : "Query 参数类型"
                          }
                          value={suggested() ? draft().type : meta()!.type!}
                          options={options(designQueryTypes)}
                          menuWidth={128}
                          color={colors().green}
                          style={{ height: 25, paddingHorizontal: 3 }}
                          change={(v) => w.act(() => setType(i(), v))}
                        />
                      )}
                    </If>
                    <If when={linked()}>
                      {() => (
                        <Label size={11} color={colors().green}>
                          {p.debug ? "string" : "string · 必填"}
                        </Label>
                      )}
                    </If>
                  </View>
                  <View
                    style={{
                      ...row,
                      ...cell,
                      gap: 2,
                      flexWrap: narrow() ? "wrap" : "nowrap",
                    }}
                  >
                    <If when={linked() && p.debug}>
                      {() => <Label color={colors().red}>*</Label>}
                    </If>
                    <If when={suggested() || !!meta()}>
                      {() => (
                        <Button
                          title={
                            suggested()
                              ? "待命名 Query 参数必填"
                              : "Query 参数必填"
                          }
                          label="*"
                          selected={
                            suggested() ? draft().required : meta()!.required
                          }
                          color={
                            (suggested() ? draft().required : meta()?.required)
                              ? colors().red
                              : colors().muted
                          }
                          style={{ ...smallButton, width: 18 }}
                          onPress={() =>
                            suggested()
                              ? draft.set({
                                  ...draft(),
                                  required: !draft().required,
                                })
                              : patch(i(), { required: !item().required })
                          }
                        />
                      )}
                    </If>
                    <If when={!pending()}>
                      {() => (
                        <>
                          <If
                            when={
                              p.group === "form" &&
                              (r().bodyType === "form-data" || file())
                            }
                          >
                            {() => (
                              <Choice
                                label="字段类型"
                                value={file() ? "file" : "text"}
                                options={[
                                  { value: "text", label: "文本" },
                                  ...(r().bodyType === "form-data" || file()
                                    ? [{ value: "file", label: "文件" }]
                                    : []),
                                ]}
                                change={(v) => w.act(() => type(i(), v))}
                                style={{ height: 27, paddingHorizontal: 3 }}
                              />
                            )}
                          </If>
                          <If
                            when={file()}
                            else={
                              <Field
                                id={"design-" + p.group + "-value-" + i()}
                                label="参数值"
                                value={String(item().value ?? "")}
                                placeholder="参数值 / {{变量}}"
                                change={(v) => patch(i(), { value: v })}
                                style={{
                                  ...cell,
                                  minWidth: 38,
                                  height: 28,
                                  paddingHorizontal: 3,
                                }}
                              />
                            }
                          >
                            {() => (
                              <If
                                when={
                                  p.group === "form" &&
                                  r().bodyType === "form-data" &&
                                  item().type === "file"
                                }
                                else={
                                  <Label color={colors().muted} wrap>
                                    文件数据未作为文本显示。
                                  </Label>
                                }
                              >
                                {() => (
                                  <Button
                                    label={item().filename || "选择文件"}
                                    size={12}
                                    outline
                                    onPress={() => w.act(() => pick(i()))}
                                  />
                                )}
                              </If>
                            )}
                          </If>
                        </>
                      )}
                    </If>
                  </View>
                  <View style={cell}>
                    <If when={!!item().description}>
                      {() => (
                        <Label wrap size={12}>
                          {item().description}
                        </Label>
                      )}
                    </If>
                    <If
                      when={
                        !pending() &&
                        !linked() &&
                        !narrow() &&
                        !separateActions()
                      }
                    >
                      {actions}
                    </If>
                  </View>
                  <If when={separateActions()}>
                    {() => (
                      <View style={{ width: 151 }}>
                        <If when={!pending()}>{actions}</If>
                      </View>
                    )}
                  </If>
                </View>
                <If when={!pending() && !linked() && narrow()}>{actions}</If>
              </View>
            );
          }}
        </Each>
      </View>
      <If when={!compose()}>
        {() => (
          <Button
            label="＋ 添加参数"
            outline
            style={{ alignSelf: "flex-start" }}
            onPress={() => {
              const pos = rows().length;
              write([...rows(), { key: "", value: "", enabled: true }]);
              focusName(pos);
            }}
          />
        )}
      </If>
      <If when={provisional() && changedProvisionalQuery(draft())}>
        {() => (
          <View style={{ ...row, gap: 6, flexWrap: "wrap" }}>
            <Label wrap color={colors().muted} style={{ flex: 1 }}>
              待命名 Query 参数选项尚未加入接口，填写参数名后才能保存。
            </Label>
            <Button
              label="重置待命名选项"
              onPress={() => {
                draft.set({ ...provisionalQueryDefaults });
                focusName(0);
              }}
            />
          </View>
        )}
      </If>
      <If when={dialog()}>
        {() => (
          <If
            when={dialog()!.mode === "dynamic"}
            else={
              <DictionaryParameter
                w={w}
                group={p.group}
                index={dialog()!.index}
                mode={dialog()!.mode as "define" | "choose"}
                close={() => dialog.set(null)}
              />
            }
          >
            {() => (
              <DynamicPair
                w={w}
                group={p.group}
                index={dialog()!.index}
                close={() => dialog.set(null)}
              />
            )}
          </If>
        )}
      </If>
    </View>
  );
}
