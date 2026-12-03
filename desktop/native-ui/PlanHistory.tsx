import { View, signal, type JSX } from "nsh";
import { assertionState } from "../../public/assertion-state.js";
import { Button, Label, colors, row } from "./controls";
import type { NativePlans } from "./plan-state";
import type { Workspace, RecordData } from "./workspace";

function Disclosure(p: {
  label: string;
  title?: string;
  initial?: boolean;
  heading?: () => JSX.Element;
  color?: string;
  children: () => JSX.Element;
}) {
  const expanded = signal(!!p.initial);
  return (
    <View style={{ gap: 4 }}>
      <Button
        expanded={expanded()}
        title={p.title || p.label}
        icon={expanded() ? "chevron-down" : "chevron-right"}
        color={p.color}
        style={{
          justifyContent: "flex-start",
          minHeight: 32,
          height: undefined,
          paddingVertical: 5,
          flexShrink: 1,
        }}
        onPress={() => expanded.set(!expanded())}
      >
        {p.heading ? (
          p.heading()
        ) : (
          <Label wrap color={p.color || colors().secondary} style={{ flex: 1 }}>
            {p.label}
          </Label>
        )}
      </Button>
      <If when={expanded()}>{p.children}</If>
    </View>
  );
}
function Evidence(p: { label: string; value: unknown }) {
  return (
    <Disclosure label={p.label}>
      {() => (
        <Label
          wrap
          style={{
            padding: 10,
            backgroundColor: colors().subtle,
            fontFamily: "monospace",
            userSelect: "text",
          }}
        >
          {typeof p.value === "string"
            ? p.value
            : JSON.stringify(p.value ?? null, null, 2)}
        </Label>
      )}
    </Disclosure>
  );
}
function StepResult(p: { item: RecordData; index: number }) {
  const s = p.item,
    assertions: RecordData[] = s.assertions || [],
    failed = assertions.filter((a) => assertionState(a) === "failed"),
    mismatch = failed[0];
  const compact =
    s.status === "failed" &&
    !!s.response &&
    !s.error &&
    failed.length === 1 &&
    mismatch.target === "status" &&
    mismatch.op === "eq" &&
    Number.isInteger(mismatch.actual) &&
    Number.isInteger(mismatch.value) &&
    mismatch.actual === s.response.status &&
    mismatch.actual !== mismatch.value;
  return (
    <Disclosure
      label={
        p.index +
        1 +
        ". " +
        s.status +
        "  " +
        (s.name || "") +
        "  " +
        (s.response?.request?.method || s.request?.method || "") +
        " " +
        (s.response?.request?.url || s.request?.url || "") +
        " · " +
        (s.response?.status || "") +
        " " +
        (s.response?.duration || 0) +
        "ms" +
        (compact
          ? "  接口返回状态码 " + mismatch.actual + "，期望 " + mismatch.value
          : "")
      }
      initial={s.status === "failed" && !compact}
      color={
        s.status === "passed"
          ? colors().green
          : s.status === "failed"
            ? colors().red
            : colors().muted
      }
    >
      {() => (
        <View style={{ gap: 5, paddingLeft: 12 }}>
          <If when={!!s.error}>
            {() => (
              <Label color={colors().red} wrap>
                {s.error}
              </Label>
            )}
          </If>
          <Label bold>断言结果</Label>
          <Each of={assertions}>
            {(a) => (
              <Label
                wrap
                color={
                  assertionState(a()) === "skipped"
                    ? colors().muted
                    : a().passed
                      ? colors().green
                      : colors().red
                }
              >
                {(assertionState(a()) === "skipped"
                  ? "跳过 · "
                  : a().passed
                    ? "✓ "
                    : "× ") +
                  (a().phase === "before"
                    ? "前置 · "
                    : a().phase === "after"
                      ? "后置 · "
                      : "") +
                  (a().name ||
                    [a().target, a().op, JSON.stringify(a().value)].join(" ")) +
                  (a().error ? "：" + a().error : "")}
              </Label>
            )}
          </Each>
          <If when={!assertions.length}>
            {() => <Label color={colors().muted}>无断言记录</Label>}
          </If>
          <Evidence
            label={s.requestUnresolved ? "请求配置（未发送）" : "请求"}
            value={s.request}
          />
          <Evidence label="响应" value={s.response || "未收到响应"} />
          <Evidence label="脚本与操作日志" value={s.logs || []} />
          <If when={s.subrequests?.length}>
            {() => <Evidence label="脚本HTTP子请求" value={s.subrequests} />}
          </If>
          <Evidence label="提取变量" value={s.extracted || {}} />
          <Evidence label="完整步骤证据 JSON" value={s} />
        </View>
      )}
    </Disclosure>
  );
}
export function PlanHistory(p: { w: Workspace; s: NativePlans }) {
  const { s, w } = p;
  const runs = (): RecordData[] => s.history() || w.project()?.runs || [];
  const verdict = (v: string) =>
    (
      ({ passed: "通过", failed: "失败", cancelled: "已取消" }) as Record<
        string,
        string
      >
    )[v] || "结果待核对";
  async function saveRecord(r: RecordData) {
    if (w.project()?.id !== s.owner || !w.desktop?.saveFile)
      throw Error("系统保存服务不可用");
    if (
      await w.desktop.saveFile(
        "run-" + r.id + ".json",
        new Blob([JSON.stringify(r, null, 2)], { type: "application/json" }),
      )
    )
      w.say("记录已导出");
  }
  return (
    <View style={{ gap: 10, paddingHorizontal: 24, minHeight: 80 }}>
      <If
        when={
          !!s.last() &&
          s.last()?.recordSaved !== true &&
          !runs().some((r) => r.id === s.last()?.id)
        }
      >
        {() => (
          <Disclosure
            label={"本次执行 · 尚未确认保存 · " + s.last()!.planName}
            initial
          >
            {() => (
              <View style={{ gap: 6, paddingHorizontal: 8 }}>
                <Label wrap color={colors().amber}>
                  {s.last()!.persistenceError || "执行记录保存未确认"}
                </Label>
                <Each of={s.last()!.results as RecordData[]}>
                  {(v, i) => <StepResult item={v()} index={i()} />}
                </Each>
                <Button
                  label="导出本次回执"
                  outline
                  onPress={() => s.act(() => saveRecord(s.last()!))}
                />
              </View>
            )}
          </Disclosure>
        )}
      </If>
      <If
        when={runs().length}
        else={<Label color={colors().muted}>暂无执行记录</Label>}
      >
        {() => (
          <View style={{ gap: 8 }}>
            <Label color={colors().muted}>
              为避免本地文件过大，执行记录仅保留最近 50 条
            </Label>
            <Each of={runs()} key={(r) => r.id}>
              {(r) => (
                <View
                  style={{
                    gap: 6,
                    padding: 10,
                    borderRadius: 7,
                    borderWidth: 1,
                    borderColor: colors().line,
                    backgroundColor: colors().bg,
                  }}
                >
                  <Disclosure
                    label={r().planName}
                    heading={() => (
                      <View
                        style={{ ...row, flexWrap: "wrap", gap: 9, flex: 1 }}
                      >
                        <Label size={12} color={colors().muted}>
                          {(
                            { manual: "人工", mcp: "AI", cli: "CLI" } as Record<
                              string,
                              string
                            >
                          )[r().source] ||
                            (r().id === s.last()?.id ? "人工" : "来源未知")}
                        </Label>
                        <Label bold>{"业务流程执行 · " + r().planName}</Label>
                        <Label color={colors().muted}>
                          {new Date(r().createdAt).toLocaleString()}
                        </Label>
                        <Label
                          bold
                          color={
                            r().status === "passed"
                              ? colors().green
                              : r().status === "failed"
                                ? colors().red
                                : colors().muted
                          }
                        >
                          {verdict(r().status)}
                        </Label>
                      </View>
                    )}
                    title={"执行记录 " + r().planName}
                    initial={r().id === s.last()?.id}
                  >
                    {() => (
                      <View style={{ gap: 6 }}>
                        <Each of={(r().results || []) as RecordData[]}>
                          {(step, i) => (
                            <StepResult item={step()} index={i()} />
                          )}
                        </Each>
                        <Label
                          wrap
                          color={colors().muted}
                          style={{ userSelect: "text" }}
                        >
                          {"快照 SHA256: " + (r().planHash || "")}
                        </Label>
                        <Button
                          label="导出证据 JSON"
                          outline
                          onPress={() => s.act(() => saveRecord(r()))}
                        />
                      </View>
                    )}
                  </Disclosure>
                </View>
              )}
            </Each>
          </View>
        )}
      </If>
    </View>
  );
}
