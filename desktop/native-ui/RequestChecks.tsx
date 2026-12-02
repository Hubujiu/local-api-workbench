import { Scroll, signal, View, windowSize, type JSX } from "nsh";
import { sameProjectData } from "../../public/project-data-copy.js";
import { Button, Choice, Field, Label, colors, options, row } from "./controls";
import { ShareWindow } from "./ShareWindow";
import type { RecordData, Workspace } from "./workspace";

const scopes = [
  ["runtime", "运行时"],
  ["local", "本请求"],
  ["environment", "环境（保存）"],
  ["global", "全局（保存）"],
].map(([value, label]) => ({ value, label }));
const sources = [
  ["json", "Response JSON"],
  ["header", "Response Header"],
  ["cookie", "Response Cookie"],
  ["duration", "响应时间 (ms)"],
  ["text", "完整响应文本"],
  ["regex", "文本正则"],
  ["xml", "XML / XPath"],
].map(([value, label]) => ({ value, label }));
const examples = {
  assertions: [{ target: "status", op: "eq", value: 200 }],
  extract: [
    { name: "token", source: "json", path: "$.token" },
    {
      name: "xmlName",
      source: "xml",
      path: "/x:root/x:name/text()",
      namespaces: { x: "urn:example" },
      scope: "runtime",
    },
  ],
};
type Group = keyof typeof examples;
const prefix = "debug-extract-group/";
function withOriginal(
  choices: { value: string; label: string }[],
  value: string,
) {
  return value && !choices.some((c) => c.value === value)
    ? [...choices, { value, label: value }]
    : choices;
}

function AdvancedChecks(p: {
  w: Workspace;
  group: Group;
  apply: (rows: RecordData[]) => void;
  close: () => void;
}) {
  const w = p.w,
    owner = w.project()!.id,
    id = w.selected(),
    original = w.current()![p.group] || [];
  const raw = signal(JSON.stringify(original, null, 2)),
    error = signal("");
  let field: any;
  function apply() {
    try {
      if (
        w.project()?.id !== owner ||
        w.selected() !== id ||
        w.mode() !== "调试" ||
        w.parameter() !== p.group ||
        !sameProjectData(w.current()?.[p.group] || [], original)
      )
        throw Error("接口或操作规则已变化，请重新打开编辑器");
      const rules = JSON.parse(raw());
      if (
        !Array.isArray(rules) ||
        rules.some((v) => !v || typeof v !== "object" || Array.isArray(v))
      )
        throw Error("请填写规则对象数组");
      p.apply(rules);
      p.close();
    } catch (e) {
      error.set((e as Error).message);
    }
  }
  return (
    <ShareWindow
      title={"编辑 " + p.group}
      width={760}
      height={575}
      framed
      form
      action="确定"
      submit={apply}
      close={p.close}
      focus={() => field?.focus()}
    >
      <Label>示例</Label>
      <Label
        wrap
        size={12}
        style={{
          padding: 8,
          fontFamily: "monospace",
          backgroundColor: colors().panel,
          userSelect: "text",
        }}
      >
        {JSON.stringify(examples[p.group], null, 2)}
      </Label>
      <Field
        id="debug-rules-json"
        label="规则 JSON"
        multiline
        value={raw()}
        change={raw.set}
        bind={(v) => (field = v)}
        style={{
          height: Math.max(160, Math.min(270, windowSize().height * 0.37)),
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
export function RequestChecks(p: { w: Workspace; group: Group }) {
  const w = p.w,
    id = w.selected(),
    group = p.group,
    assertion = group === "assertions";
  const rows = () => (w.current()?.[group] || []) as RecordData[],
    width = signal(850),
    advanced = signal(false);
  const typed = signal<Record<number, string>>({});
  let advancedButton: any;
  const labels = assertion
    ? ["目标", "操作", "预期值（JSON 或文本）", ""]
    : ["变量名", "保存至", "来源", "路径 / 头名 / Cookie / 正则", "捕获组", ""];
  const small = () => width() < (assertion ? 525 : 740),
    grid = () => ({
      display: "grid" as const,
      gridTemplateColumns: small()
        ? "1fr 1fr"
        : assertion
          ? "3fr 1.78fr 3fr .76fr"
          : "2fr 1.5fr 1.8fr 2fr .65fr .52fr",
      gap: 8,
      alignItems: "center" as const,
      paddingHorizontal: 7,
    });
  const edit = (list: RecordData[]) => w.edit({ [group]: list });
  const invalid = (i: number) => w.designInputs()[id]?.[prefix + i];
  const pending = () =>
    Object.entries(w.designInputs()[id] || {}).filter(([k]) =>
      k.startsWith(prefix),
    );
  function patch(i: number, values: RecordData) {
    edit(rows().map((r, index) => (index === i ? { ...r, ...values } : r)));
  }
  function remove(i: number) {
    if (!assertion) {
      const affected = pending().filter(
        ([key]) => Number(key.slice(prefix.length)) >= i,
      );
      for (const [key] of affected) w.pendingDesign(id, key);
      for (const [key, value] of affected) {
        const index = Number(key.slice(prefix.length));
        if (index > i) w.pendingDesign(id, prefix + (index - 1), value);
      }
    } else typed.set({});
    edit(rows().filter((_, index) => index !== i));
  }
  function groupNumber(i: number, text: string) {
    const n = Number(text);
    if (!text.trim() || !Number.isInteger(n) || n < 0 || n > 99) {
      w.pendingDesign(id, prefix + i, {
        text,
        error: "正则捕获组须为 0 至 99 的整数",
      });
      return;
    }
    w.pendingDesign(id, prefix + i);
    patch(i, { group: n });
  }
  const selectStyle = {
    borderWidth: 1,
    borderColor: colors().edge,
    borderRadius: 5,
    height: 37,
  };
  function cell(label: string, control: JSX.Element) {
    return (
      <View style={{ minWidth: 0, gap: 3 }}>
        <If when={small() && !!label}>
          {() => (
            <Label size={12} color={colors().muted}>
              {label}
            </Label>
          )}
        </If>
        {control}
      </View>
    );
  }
  return (
    <Scroll style={{ flex: 1, paddingVertical: 10 }}>
      <View
        onLayout={(e) => width.set(e.bounds.size.width)}
        style={{ gap: 12 }}
      >
        <View style={{ borderBottomWidth: 1, borderColor: colors().line }}>
          <If when={!small()}>
            {() => (
              <View
                style={{
                  ...grid(),
                  minHeight: 32,
                  backgroundColor: colors().panel,
                }}
              >
                <Each of={labels}>
                  {(text) => <Label bold>{text()}</Label>}
                </Each>
              </View>
            )}
          </If>
          <Each of={rows().map((_, i) => i)} key={(i) => i}>
            {(index) => {
              const item = () => rows()[index()] || {},
                update = (values: RecordData) => patch(index(), values);
              return (
                <View
                  style={{
                    ...grid(),
                    paddingVertical: 8,
                    borderTopWidth: 1,
                    borderColor: colors().line,
                  }}
                >
                  <If
                    when={assertion}
                    else={
                      <>
                        {cell(
                          labels[0],
                          <Field
                            id={"extract-name-" + index()}
                            label="提取变量名"
                            value={item().name || ""}
                            change={(name) => update({ name })}
                          />,
                        )}
                        {cell(
                          labels[1],
                          <Choice
                            label="变量保存至"
                            value={item().scope || "runtime"}
                            options={withOriginal(
                              scopes,
                              item().scope || "runtime",
                            )}
                            change={(scope) => update({ scope })}
                            style={selectStyle}
                            menuWidth={134}
                          />,
                        )}
                        {cell(
                          labels[2],
                          <Choice
                            label="提取来源"
                            value={item().source || "json"}
                            options={withOriginal(
                              sources,
                              item().source || "json",
                            )}
                            change={(source) => update({ source })}
                            style={selectStyle}
                            menuWidth={170}
                          />,
                        )}
                        {cell(
                          labels[3],
                          <Field
                            id={"extract-path-" + index()}
                            label="提取路径"
                            placeholder="$.data.token 或 /token=(.+)/"
                            value={item().path ?? ""}
                            change={(path) => update({ path })}
                          />,
                        )}
                        {cell(
                          labels[4],
                          <Field
                            id={"extract-group-" + index()}
                            label="正则捕获组"
                            value={
                              invalid(index())?.text ??
                              String(item().group ?? 0)
                            }
                            change={(text) => groupNumber(index(), text)}
                          />,
                        )}
                      </>
                    }
                  >
                    {() => (
                      <>
                        {cell(
                          labels[0],
                          <Field
                            id={"assert-target-" + index()}
                            label="断言目标"
                            placeholder="status / $.data.id / duration"
                            value={item().target ?? ""}
                            change={(target) => update({ target })}
                          />,
                        )}
                        {cell(
                          labels[1],
                          <Choice
                            label="断言操作"
                            value={item().op || "eq"}
                            options={withOriginal(
                              options([
                                "eq",
                                "neq",
                                "contains",
                                "exists",
                                "lt",
                                "gt",
                              ]),
                              item().op || "eq",
                            )}
                            change={(op) => update({ op })}
                            style={{ ...selectStyle, maxWidth: 100 }}
                            menuWidth={110}
                          />,
                        )}
                        {cell(
                          labels[2],
                          <Field
                            id={"assert-value-" + index()}
                            label="断言预期值"
                            value={
                              typed()[index()] ??
                              JSON.stringify(item().value) ??
                              ""
                            }
                            change={(text) => {
                              typed.set({ ...typed(), [index()]: text });
                              let value: any = text;
                              try {
                                value = JSON.parse(text);
                              } catch {}
                              update({ value });
                            }}
                          />,
                        )}
                      </>
                    )}
                  </If>
                  <Button
                    id={group + "-remove-" + index()}
                    title={assertion ? "删除断言" : "删除提取变量"}
                    icon="close"
                    outline
                    style={{
                      alignSelf: small() ? "flex-end" : "center",
                      width: 30,
                      height: 27,
                    }}
                    onPress={() => remove(index())}
                  />
                </View>
              );
            }}
          </Each>
        </View>
        <View style={{ ...row, gap: 6, flexWrap: "wrap" }}>
          <Button
            id="add-debug-rule"
            label={assertion ? "＋ 添加断言" : "＋ 提取变量"}
            outline
            style={{ height: 35 }}
            onPress={() =>
              edit([
                ...rows(),
                assertion
                  ? { target: "status", op: "eq", value: 200 }
                  : { name: "token", path: "$.token" },
              ])
            }
          />
          <Button
            label="JSON 高级编辑"
            outline
            style={{ height: 35 }}
            bind={(v) => (advancedButton = v)}
            onPress={() => advanced.set(true)}
          />
        </View>
        <If when={!assertion && pending().length > 0}>
          {() => (
            <Label wrap color={colors().red}>
              正则捕获组须为 0 至 99 的整数
            </Label>
          )}
        </If>
        <View
          style={{
            padding: 12,
            backgroundColor: colors().panel,
            borderLeftWidth: 3,
            borderColor: colors().blue,
          }}
        >
          <Label wrap color={colors().secondary}>
            {assertion
              ? "status 为状态码，duration 为毫秒，body 为原文；JSON 路径如 $.data.id；响应头使用 header:content-type。"
              : "默认运行时变量可传递给后续步骤；本请求变量不跨请求。环境或全局变量会保存到项目。响应时间与完整文本不需要路径。正则捕获组 0 为完整匹配，XML/XPath 从 1 开始，可在高级 JSON 中设置 namespaces。"}
          </Label>
        </View>
        <If when={advanced()}>
          {() => (
            <AdvancedChecks
              w={w}
              group={group}
              apply={(list) => {
                if (!assertion)
                  for (const [key] of pending()) w.pendingDesign(id, key);
                typed.set({});
                edit(list);
              }}
              close={() => {
                advanced.set(false);
                setTimeout(() => advancedButton?.focus(), 0);
              }}
            />
          )}
        </If>
      </View>
    </Scroll>
  );
}
