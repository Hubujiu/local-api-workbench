import { Clipboard, Scroll, View, signal } from "nsh";
import { AlertDialog } from "nsh/base";
import { caption, Button, Field, Label, colors, row } from "./controls";
import { mockURL } from "../../public/mock-target.js";
import type { RecordData, Workspace } from "./workspace";

export function RequestModes(p: { w: Workspace }) {
  const w = p.w,
    r = () => w.current()!;
  const title = signal(""),
    schema = signal(""),
    error = signal(""),
    runs = signal("10"),
    workers = signal("1"),
    result = signal<RecordData | null>(null),
    active = signal("");
  const cases = () =>
    (w.project()?.cases || []).filter(
      (c: RecordData) => c.sourceRequestId === r().id,
    ) as RecordData[];
  async function snapshot() {
    const owner = r().id,
      project = w.project()!.id;
    if (w.dirty()) await w.save();
    if (w.dirty() || r().id !== owner || w.project()?.id !== project) return;
    const receipt = await w.api(w.projectPath() + "/cases", "POST", {
      name: title().trim() || r().name,
      sourceRequestId: owner,
      request: r(),
      environmentId: w.environment(),
    });
    if (w.project()?.id === project) {
      await w.refresh();
      title.set("");
      w.say("用例已保存");
    }
    return receipt;
  }
  async function run(request: RecordData, batch: boolean) {
    if (active()) return;
    const project = w.project()!.id,
      id = r().id,
      count = Number(runs()),
      concurrency = Number(workers());
    if (batch) {
      if (
        !Number.isInteger(count) ||
        count < 1 ||
        !Number.isInteger(concurrency) ||
        concurrency < 1 ||
        concurrency > count
      )
        throw Error("请输入有效的执行次数和并发数");
      const choice = await AlertDialog.show({
        title: "开始压测",
        description:
          "向当前请求地址发送 " +
          count +
          " 次请求，并发数 " +
          concurrency +
          "。",
        actions: [
          { id: "cancel", label: "取消", role: "cancel" },
          { id: "run", label: "开始" },
        ],
      });
      if (
        choice.action !== "run" ||
        w.project()?.id !== project ||
        w.current()?.id !== id
      )
        return;
    }
    const runId = crypto.randomUUID();
    active.set(runId);
    try {
      const res = await w.api(
        w.projectPath() + (batch ? "/load" : "/execute"),
        "POST",
        {
          request,
          environmentId: w.environment(),
          runId,
          ...(batch ? { count, concurrency, dataCSV: "" } : {}),
        },
      );
      if (w.project()?.id === project && w.current()?.id === id)
        result.set(res);
      if (!w.dirty() && w.project()?.id === project) await w.refresh();
    } finally {
      active.set("");
    }
  }
  const list = () => r().examples || [];
  return (
    <Scroll style={{ flex: 1, padding: 16, backgroundColor: colors().bg }}>
      <View style={{ gap: 12 }}>
        <Label size={17} bold>
          {w.mode()}
        </Label>
        <If when={w.mode() === "设计"}>
          {() => (
            <View style={{ gap: 8 }}>
              <Label>{caption("接口名称")}</Label>
              <Field
                label={caption("接口名称")}
                value={r().name}
                change={(name) => w.edit({ name })}
              />
              <Label>接口说明</Label>
              <Field
                label="接口说明"
                multiline
                value={r().description || ""}
                change={(description) => w.edit({ description })}
                style={{ height: 72 }}
              />
              <Label>{caption("请求数据结构")}</Label>
              <Field
                label={caption("请求 JSON Schema")}
                value={schema() || JSON.stringify(r().schema || {}, null, 2)}
                multiline
                change={(v) => {
                  schema.set(v);
                  try {
                    const next = JSON.parse(v);
                    if (
                      !next ||
                      typeof next !== "object" ||
                      Array.isArray(next)
                    )
                      throw Error();
                    w.edit({ schema: next });
                    error.set("");
                  } catch {
                    error.set("请输入合法的 JSON Schema");
                  }
                }}
                style={{ height: 155, fontFamily: "monospace" }}
              />
              <If when={error()}>
                {() => <Label color={colors().red}>{error()}</Label>}
              </If>
            </View>
          )}
        </If>
        <If when={w.mode() === "接口用例"}>
          {() => (
            <View style={{ gap: 8 }}>
              <View style={{ ...row, gap: 8 }}>
                <Field
                  label={caption("用例名称")}
                  placeholder={caption("用例名称")}
                  value={title()}
                  change={title.set}
                  style={{ flex: 1 }}
                />
                <Button
                  label="保存当前接口为用例"
                  outline
                  onPress={() => w.act(snapshot)}
                />
              </View>
              <Each of={cases()} key={(c) => c.id}>
                {(item) => (
                  <View
                    style={{
                      ...row,
                      gap: 8,
                      borderBottomWidth: 1,
                      borderColor: colors().line,
                      paddingVertical: 6,
                    }}
                  >
                    <Label style={{ flex: 1 }}>{item().name}</Label>
                    <Button
                      label={caption("执行")}
                      disabled={!!active()}
                      onPress={() => w.act(() => run(item().request, false))}
                    />
                  </View>
                )}
              </Each>
              <If when={!cases().length}>
                {() => <Label color={colors().muted}>暂无接口用例</Label>}
              </If>
            </View>
          )}
        </If>
        <If when={w.mode() === "一键压测"}>
          {() => (
            <View style={{ gap: 10 }}>
              <View style={{ ...row, gap: 8 }}>
                <Label>执行次数</Label>
                <Field
                  label="执行次数"
                  value={runs()}
                  change={runs.set}
                  style={{ width: 80 }}
                />
                <Label>{caption("并发数")}</Label>
                <Field
                  label={caption("并发数")}
                  value={workers()}
                  change={workers.set}
                  style={{ width: 80 }}
                />
              </View>
              <Button
                label={active() ? "取消压测" : "开始压测"}
                primary
                style={{ alignSelf: "flex-start" }}
                onPress={() =>
                  w.act(() =>
                    active()
                      ? w.api("/cancel", "POST", { id: active() })
                      : run(r(), true),
                  )
                }
              />
            </View>
          )}
        </If>
        <If when={w.mode() === "Mock"}>
          {() => (
            <View style={{ gap: 8 }}>
              <View style={{ ...row, gap: 8 }}>
                <Label color={colors().muted} style={{ flex: 1 }}>
                  {mockURL(w.origin(), w.project()!.id, r().id)}
                </Label>
                <Button
                  label="复制 Mock 地址"
                  outline
                  onPress={() =>
                    w.act(() =>
                      Clipboard.write({
                        text: mockURL(w.origin(), w.project()!.id, r().id),
                      }),
                    )
                  }
                />
              </View>
              <Each
                of={list().map((_: any, i: number) => i) as number[]}
                key={(i) => i}
              >
                {(index) => (
                  <View
                    style={{
                      gap: 5,
                      borderWidth: 1,
                      borderColor: colors().line,
                      borderRadius: 5,
                      padding: 8,
                    }}
                  >
                    <Field
                      label="示例名称"
                      value={list()[index()].name || ""}
                      change={(name) =>
                        w.edit({
                          examples: list().map((v: any, i: number) =>
                            i === index() ? { ...v, name } : v,
                          ),
                        })
                      }
                    />
                    <Field
                      label={caption("响应正文")}
                      value={list()[index()].body || ""}
                      multiline
                      change={(body) =>
                        w.edit({
                          examples: list().map((v: any, i: number) =>
                            i === index() ? { ...v, body } : v,
                          ),
                        })
                      }
                      style={{ height: 100, fontFamily: "monospace" }}
                    />
                  </View>
                )}
              </Each>
              <Button
                label="＋ 响应示例"
                outline
                style={{ alignSelf: "flex-start" }}
                onPress={() =>
                  w.edit({
                    examples: [
                      ...list(),
                      { name: "新响应示例", status: 200, body: "{}" },
                    ],
                  })
                }
              />
            </View>
          )}
        </If>
        <If when={result()}>
          {() => (
            <Label wrap style={{ fontFamily: "monospace", userSelect: "text" }}>
              {JSON.stringify(result(), null, 2)}
            </Label>
          )}
        </If>
      </View>
    </Scroll>
  );
}
