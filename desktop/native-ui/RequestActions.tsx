import { Scroll, View, signal } from "nsh";
import { AlertDialog } from "nsh/base";
import { caption, Button, Choice, Field, Label, colors, row } from "./controls";
import type { RecordData, Workspace } from "./workspace";
import {
  addHTTPPreWait,
  isHTTPPreWait,
  supportsHTTPPreWait,
  validateHTTPPreWaits,
} from "../../public/http-pre-wait.js";
import { scriptDialectNotice } from "../../public/script-dialect.js";
import { scriptURLModeNotice } from "../../public/script-url-mode.js";

export function RequestActions(p: { w: Workspace; phase: "before" | "after" }) {
  const w = p.w,
    phase = p.phase,
    scriptKey = phase + "Script",
    current = () => w.current()!;
  const operations = (): RecordData[] => current()[phase] || [];
  const menu = signal(false),
    advanced = signal(false),
    scriptOpen = signal(Boolean(current()[scriptKey]));
  const source = signal<string | null>(null),
    problem = signal("");
  const write = (rows: RecordData[]) => {
    if (phase === "before") validateHTTPPreWaits(current(), rows);
    w.edit({ [phase]: rows });
  };
  function apply() {
    try {
      const rows = JSON.parse(source()!);
      if (
        !Array.isArray(rows) ||
        rows.some((r) => !r || typeof r !== "object" || Array.isArray(r))
      )
        throw Error("请输入操作对象数组");
      write(rows);
      source.set(null);
      problem.set("");
    } catch (e) {
      problem.set((e as Error).message);
    }
  }
  function addWait() {
    const draft = { ...current(), before: operations().slice() };
    addHTTPPreWait(draft);
    write(draft.before);
    menu.set(false);
  }
  function move(index: number, step: number) {
    const rows = operations().slice();
    const [item] = rows.splice(index, 1);
    rows.splice(index + step, 0, item);
    write(rows);
  }
  async function changeMode(
    key: "scriptDialect" | "scriptURLMode",
    value: string,
  ) {
    const request = current();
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
    if (choice.action !== "change" || current() !== request) return;
    w.edit(
      key === "scriptDialect"
        ? { scriptDialect: value }
        : {
            scriptURLMode: value === "sdk" ? "sdk" : undefined,
            scriptURLRuntime: undefined,
          },
    );
  }
  return (
    <Scroll style={{ flex: 1 }}>
      <View style={{ gap: 8, paddingVertical: 12 }}>
        <Each of={operations().map((_, index) => index)} key={(i) => i}>
          {(i) => {
            const operation = () => operations()[i()] || {};
            return (
              <View
                style={{
                  ...row,
                  minHeight: 34,
                  gap: 5,
                  paddingHorizontal: 8,
                  borderWidth: 1,
                  borderRadius: 5,
                  borderColor: colors().line,
                }}
              >
                <Label style={{ flex: 1 }}>
                  {isHTTPPreWait(operation())
                    ? "等待 · " + operation().milliseconds + " ms"
                    : operation().name || operation().type}
                </Label>
                <Button
                  title={caption("上移")}
                  icon="arrow-up"
                  disabled={i() === 0}
                  onPress={() => w.act(() => move(i(), -1))}
                />
                <Button
                  title={caption("下移")}
                  icon="arrow-down"
                  disabled={i() === operations().length - 1}
                  onPress={() => w.act(() => move(i(), 1))}
                />
                <Button
                  title="移除操作"
                  icon="close"
                  onPress={() =>
                    w.act(() => write(operations().filter((_, n) => n !== i())))
                  }
                />
              </View>
            );
          }}
        </Each>
        <If when={scriptOpen()}>
          {() => (
            <View
              style={{
                gap: 6,
                padding: 8,
                borderWidth: 1,
                borderColor: colors().line,
                borderRadius: 5,
              }}
            >
              <View style={{ ...row }}>
                <Label bold style={{ flex: 1 }}>
                  {caption("自定义脚本")}
                </Label>
                <Button
                  label={caption("收起")}
                  onPress={() => scriptOpen.set(false)}
                />
              </View>
              <Field
                label={phase === "before" ? "前置脚本" : "后置脚本"}
                multiline
                value={current()[scriptKey] || ""}
                change={(v) => w.edit({ [scriptKey]: v })}
                style={{ height: 110, fontFamily: "monospace" }}
              />
            </View>
          )}
        </If>
        <Button
          label="＋ 添加操作项"
          outline
          style={{ alignSelf: "flex-start" }}
          onPress={() => menu.set(!menu())}
        />
        <If when={menu()}>
          {() => (
            <View style={{ ...row, gap: 5, flexWrap: "wrap" }}>
              <Button
                label={caption("自定义脚本")}
                onPress={() => {
                  scriptOpen.set(true);
                  menu.set(false);
                }}
              />
              <If when={phase === "before" && supportsHTTPPreWait(current())}>
                {() => (
                  <Button
                    label={caption("等待")}
                    onPress={() => w.act(addWait)}
                  />
                )}
              </If>
              <If when={phase === "after"}>
                {() => (
                  <View style={row}>
                    <Button
                      label="打开断言"
                      onPress={() => w.parameter.set("assertions")}
                    />
                    <Button
                      label="打开提取变量"
                      onPress={() => w.parameter.set("extract")}
                    />
                  </View>
                )}
              </If>
            </View>
          )}
        </If>
        <Button
          label={caption("脚本与高级设置")}
          icon={advanced() ? "chevron-down" : "helper-pane-right"}
          style={{ alignSelf: "flex-start" }}
          onPress={() => advanced.set(!advanced())}
        />
        <If when={advanced()}>
          {() => (
            <View style={{ gap: 8 }}>
              <Label color={colors().muted}>{caption("脚本兼容模式")}</Label>
              <Choice
                label={caption("脚本兼容模式")}
                value={current().scriptDialect || "legacy"}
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
                change={(v) => w.act(() => changeMode("scriptDialect", v))}
                style={{ alignSelf: "flex-start" }}
              />
              <Label color={colors().muted}>URL 脚本模式</Label>
              <Choice
                label="URL 脚本模式"
                value={current().scriptURLMode || "string"}
                options={[
                  { value: "string", label: "原有 URL 字符串" },
                  { value: "sdk", label: "SDK URL 对象（有界子集）" },
                ]}
                change={(v) => w.act(() => changeMode("scriptURLMode", v))}
                style={{ alignSelf: "flex-start" }}
              />
              <Button
                label="继承项目与当前目录脚本"
                selected={current().inheritSharedScripts !== false}
                style={{ alignSelf: "flex-start" }}
                onPress={() =>
                  w.edit({
                    inheritSharedScripts:
                      current().inheritSharedScripts === false,
                  })
                }
              />
              <Button
                label="编辑声明式操作"
                outline
                style={{ alignSelf: "flex-start" }}
                onPress={() => {
                  source.set(JSON.stringify(operations(), null, 2));
                  problem.set("");
                }}
              />
              <If when={source() !== null}>
                {() => (
                  <View style={{ gap: 5 }}>
                    <Field
                      label="声明式操作 JSON"
                      multiline
                      value={source() || ""}
                      change={source.set}
                      style={{ height: 120, fontFamily: "monospace" }}
                    />
                    <If when={problem()}>
                      {() => (
                        <Label wrap color={colors().red}>
                          {problem()}
                        </Label>
                      )}
                    </If>
                    <View style={{ ...row, gap: 6 }}>
                      <Button
                        label={caption("取消")}
                        onPress={() => source.set(null)}
                      />
                      <Button label="应用" primary onPress={apply} />
                    </View>
                  </View>
                )}
              </If>
            </View>
          )}
        </If>
      </View>
    </Scroll>
  );
}
