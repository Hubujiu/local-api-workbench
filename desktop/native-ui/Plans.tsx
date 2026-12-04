import { Scroll, View, signal, windowSize, cleanup } from "nsh";
import {
  isHTTPPlanStep,
  planStepSummary,
} from "../../public/plan-step-types.js";
import { PlanHistory } from "./PlanHistory";
import { PlanInspection, PlanPicker } from "./PlanSources";
import { PlanStepEditor, PlanStructure } from "./PlanStepEditor";
import { ShareWindow } from "./ShareWindow";
import { ShareCheck } from "./SharePicker";
import { Button, Choice, Field, Label, colors, row } from "./controls";
import type { NativePlans } from "./plan-state";
import type { RecordData, Workspace } from "./workspace";

export function Plans(p: { w: Workspace; s: NativePlans }) {
  const { w, s } = p;
  const modal = signal(""),
    text = signal(""),
    error = signal(""),
    busy = signal(false);
  const stepId = signal(""),
    inspection = signal(""),
    menuOwner = signal<RecordData | null>(null);
  const compact = () => windowSize().width <= 700,
    locked = () => s.pending() || !!s.activeRun() || busy();
  const current = s.current,
    existing = () =>
      !!current() &&
      (!s.drafts()[s.selected()] || !!s.drafts()[s.selected()].base);
  const envs = (): RecordData[] => w.project()?.environments || [],
    env = () =>
      envs().find(
        (e) => e.id === (current()?.environmentId || w.environment()),
      );
  const tint = (field: string) =>
    current()?.provenance?.fields?.[field] === "ai"
      ? colors().amber
      : colors().text;
  let nameField: any, focusTimer: ReturnType<typeof setTimeout> | undefined;
  cleanup(() => {
    if (focusTimer) clearTimeout(focusTimer);
  });

  function newPlan() {
    s.create();
    inspection.set("");
    const id = s.selected();
    if (focusTimer) clearTimeout(focusTimer);
    focusTimer = setTimeout(() => {
      if (s.selected() === id && s.tab() === "plans") nameField?.focus();
    }, 50);
  }
  async function change(patch: RecordData) {
    const stored = existing();
    s.edit(patch);
    if (stored) await s.save();
  }
  function edit(kind: string, step?: RecordData) {
    if (locked() || !current()) return;
    menuOwner.set(current()!);
    stepId.set(step?.id || "");
    text.set(kind === "json" ? JSON.stringify(current(), null, 2) : "");
    error.set("");
    modal.set(kind);
  }
  function verify() {
    if (
      !current() ||
      current() !== menuOwner() ||
      menuOwner()?.id !== s.selected()
    )
      throw Error("计划或草稿已变化，请重新打开编辑器");
  }
  async function saveJson() {
    if (busy()) return;
    busy.set(true);
    try {
      verify();
      const candidate = JSON.parse(text());
      if (candidate?.id !== current()!.id || !Array.isArray(candidate.steps))
        throw Error("请保留计划 ID 和步骤数组");
      await s.validate(candidate);
      verify();
      await replace(candidate);
      modal.set("");
    } catch (e) {
      error.set((e as Error).message);
    } finally {
      busy.set(false);
    }
  }
  async function replace(candidate: RecordData) {
    verify();
    await change(candidate);
  }
  function move(from: number, to: number) {
    const list = [...(current()?.steps || [])];
    if (locked() || to < 0 || to >= list.length || from === to) return;
    const [target] = list.splice(from, 1);
    list.splice(to, 0, target);
    s.act(() => change({ steps: list }));
  }
  const bounds = new Map<string, any>();
  async function drop(original: RecordData, origin: number, delta: number) {
    if (!current() || Math.abs(delta) < 5) return;
    const list: RecordData[] = current()!.steps;
    const from = list.findIndex((v) => v.id === original.id);
    if (from < 0) return;
    const boxes = await Promise.all(
      list.map((v) => bounds.get(v.id)?.measureInWindow()),
    );
    if (current()?.steps !== list) return;
    const y = origin + delta;
    let to = boxes.findIndex((box) => box && y < box.y + box.height);
    if (to < 0) to = list.length - 1;
    move(from, to);
  }
  function nested(items: RecordData[], prefix: string, disabled: boolean): any {
    return (
      <View style={{ gap: 4, paddingLeft: 16 }}>
        <Each of={items} key={(n) => n.id}>
          {(n, i) => (
            <View style={{ gap: 3 }}>
              <Label
                wrap
                color={
                  disabled || n().enabled === false
                    ? colors().muted
                    : colors().secondary
                }
              >
                {prefix +
                  "." +
                  (i() + 1) +
                  " · " +
                  planStepSummary(n()).kind +
                  "  " +
                  (n().name || "") +
                  "  " +
                  planStepSummary(n()).detail}
              </Label>
              <If when={!!n().steps?.length}>
                {() =>
                  nested(
                    n().steps,
                    prefix + "." + (i() + 1),
                    disabled || n().enabled === false,
                  )
                }
              </If>
            </View>
          )}
        </Each>
      </View>
    );
  }
  function workflow(plan: RecordData) {
    return (
      <View style={{ gap: 9 }}>
        <Label bold size={15} style={{ marginBottom: 4 }}>
          执行步骤
        </Label>
        <PlanPicker w={w} s={s} />
        <Each of={plan.steps as RecordData[]} key={(item) => item.id}>
          {(step, i) => (
            <View
              ref={(v) => bounds.set(step().id, v)}
              style={{
                gap: 4,
                padding: 6,
                borderWidth: 1,
                borderColor: colors().line,
                borderRadius: 6,
              }}
            >
              <View
                style={{
                  ...row,
                  flexWrap: compact() ? "wrap" : "nowrap",
                  gap: 5,
                }}
              >
                <View
                  accessibilityLabel={"移动步骤 " + (i() + 1)}
                  role="button"
                  focusable={!locked()}
                  onPanEnd={(e) => {
                    if (!e.cancelled)
                      s.act(() => drop(step(), e.origin.y, e.translation.y));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowUp" || e.key === "ArrowDown")
                      move(i(), i() + (e.key === "ArrowDown" ? 1 : -1));
                  }}
                  style={{
                    width: 24,
                    height: 30,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                  focusVisibleStyle={{
                    outlineWidth: 2,
                    outlineColor: colors().blue,
                  }}
                >
                  <Label color={colors().muted}>⠿</Label>
                </View>
                <ShareCheck
                  label={"启用步骤 " + (i() + 1)}
                  on={step().enabled !== false}
                  disabled={locked()}
                  change={() =>
                    s.act(() =>
                      change({
                        steps: plan.steps.map((v: RecordData) =>
                          v.id === step().id
                            ? { ...v, enabled: v.enabled === false }
                            : v,
                        ),
                      }),
                    )
                  }
                />
                <Label color={colors().muted}>{String(i() + 1)}</Label>
                <Label bold size={11} color={colors().blue}>
                  {planStepSummary(step()).kind}
                </Label>
                <View style={{ flex: 1, minWidth: 95 }}>
                  <Button
                    label={step().name || planStepSummary(step()).kind}
                    title={"查看步骤 " + (i() + 1)}
                    color={
                      plan.provenance?.steps?.[step().id] === "ai"
                        ? colors().amber
                        : colors().text
                    }
                    style={{
                      justifyContent: "flex-start",
                      paddingHorizontal: 0,
                    }}
                    onPress={() => {
                      if (isHTTPPlanStep(step()))
                        inspection.set(
                          inspection() === step().id ? "" : step().id,
                        );
                      else edit("step", step());
                    }}
                  />
                  <Label color={colors().muted} size={12}>
                    {planStepSummary(step()).detail}
                  </Label>
                </View>
                <Button
                  title={"上移步骤 " + (i() + 1)}
                  label="↑"
                  disabled={i() === 0 || locked()}
                  onPress={() => move(i(), i() - 1)}
                />
                <Button
                  label={
                    isHTTPPlanStep(step())
                      ? "编辑"
                      : ["if", "repeat"].includes(step().type)
                        ? "编辑循环/条件"
                        : "编辑 JSON"
                  }
                  disabled={locked()}
                  onPress={() => edit("step", step())}
                />
                <Button
                  title={"移除步骤 " + (i() + 1)}
                  label="移除"
                  color={colors().red}
                  disabled={locked()}
                  onPress={() =>
                    s.act(() =>
                      change({
                        steps: plan.steps.filter(
                          (v: RecordData) => v.id !== step().id,
                        ),
                      }),
                    )
                  }
                />
              </View>
              <If when={step().enabled === false}>
                {() => (
                  <Label color={colors().muted}>已禁用（含上层禁用）</Label>
                )}
              </If>
              <If when={step().steps?.length}>
                {() =>
                  nested(
                    step().steps,
                    String(i() + 1),
                    step().enabled === false,
                  )
                }
              </If>
              <If when={isHTTPPlanStep(step()) && inspection() === step().id}>
                {() => <PlanInspection request={step().request} />}
              </If>
            </View>
          )}
        </Each>
        <If when={!plan.steps.length}>
          {() => (
            <Label color={colors().muted}>请添加需要按顺序执行的接口</Label>
          )}
        </If>
        <View style={{ ...row, justifyContent: "flex-end" }}>
          <Button
            id="plan-save"
            label="保存计划"
            style={{ width: 90, height: 32, marginTop: 5 }}
            primary
            disabled={locked()}
            onPress={() => s.act(() => s.save())}
          />
        </View>
      </View>
    );
  }
  const control = () => ({
    height: 32,
    backgroundColor: "transparent",
    borderColor: colors().line,
    borderWidth: 1,
    borderRadius: 5,
  });
  return (
    <Scroll
      testID="plans-page"
      style={{ flex: 1, minHeight: 0, backgroundColor: colors().bg }}
    >
      <View
        style={{
          paddingHorizontal: compact() ? 16 : 32,
          paddingVertical: compact() ? 20 : 24,
          gap: 16,
        }}
      >
        <View style={{ gap: 2, minHeight: 49 }}>
          <Label bold size={19}>
            AI执行计划
          </Label>
          <Label color={colors().muted} wrap>
            手动编排接口步骤，执行后查看报告；AI 可通过已授权的 MCP
            连接协助操作。
          </Label>
        </View>
        <View style={{ ...row, gap: 8, flexWrap: "wrap" }}>
          <View
            role="tablist"
            style={{
              ...row,
              padding: 2,
              borderRadius: 4,
              backgroundColor: colors().panel,
            }}
          >
            <Each
              of={[
                ["plans", "执行计划"],
                ["runs", "执行记录"],
              ]}
            >
              {(t) => (
                <Button
                  id={"plan-tab-" + t()[0]}
                  role="tab"
                  label={t()[1]}
                  selected={s.tab() === t()[0]}
                  color={s.tab() === t()[0] ? colors().text : colors().muted}
                  style={{
                    height: 28,
                    paddingHorizontal: 10,
                    borderRadius: 3,
                    backgroundColor:
                      s.tab() === t()[0] ? colors().hover : "transparent",
                  }}
                  onPress={() => s.tab.set(t()[0])}
                />
              )}
            </Each>
          </View>
          <If when={s.tab() === "runs"}>
            {() => (
              <Button
                label="刷新执行记录"
                disabled={s.reading() || locked()}
                onPress={() => s.act(s.refresh)}
              />
            )}
          </If>
        </View>
        <If when={s.uncertain()}>
          {() => (
            <View style={{ ...row, flexWrap: "wrap", gap: 6 }}>
              <Label wrap color={colors().amber}>
                上一次执行的回执仍待核对
              </Label>
              <Button
                disabled={s.reading()}
                label="核对执行记录"
                outline
                onPress={() => s.act(s.reconcile)}
              />
              <If when={s.uncertain()?.service === w.serviceInstance()}>
                {() => (
                  <Button
                    label="停止待核对的执行"
                    disabled={
                      !!s.stopping() || s.stoppedId() === s.uncertain()?.id
                    }
                    onPress={() => s.act(s.stop)}
                  />
                )}
              </If>
            </View>
          )}
        </If>
        <View
          style={{
            backgroundColor: colors().panel,
            borderRadius: 8,
            paddingVertical: 24,
            minHeight: s.tab() === "plans" ? 468 : 132,
          }}
        >
          <If
            when={s.tab() === "runs"}
            else={
              <View
                style={{
                  flexDirection: compact() ? "column" : "row",
                  minHeight: 420,
                }}
              >
                <View
                  style={{
                    width: compact() ? undefined : 264,
                    paddingLeft: 24,
                    paddingRight: 16,
                    gap: 8,
                    borderRightWidth: compact() ? 0 : 1,
                    borderBottomWidth: compact() ? 1 : 0,
                    paddingBottom: compact() ? 12 : 0,
                    borderColor: colors().line,
                  }}
                >
                  <View style={{ ...row, gap: 8 }}>
                    <Label bold style={{ flex: 1 }}>
                      执行计划
                    </Label>
                    <Button
                      id="plan-new"
                      primary
                      label="新建计划"
                      disabled={locked()}
                      style={{ height: 28, paddingHorizontal: 15 }}
                      onPress={newPlan}
                    />
                  </View>
                  <Each of={s.rows()} key={(it) => it.id}>
                    {(it) => (
                      <Button
                        title={"选择计划 " + (it().name || "新建计划")}
                        label={
                          s.drafts()[it().id]?.data.name ||
                          it().name ||
                          "新建计划"
                        }
                        selected={s.selected() === it().id}
                        style={{ justifyContent: "flex-start" }}
                        onPress={() => s.select(it().id)}
                      />
                    )}
                  </Each>
                  <If when={!s.rows().length}>
                    {() => <Label color={colors().muted}>暂无执行计划</Label>}
                  </If>
                </View>
                <View
                  style={{
                    flex: 1,
                    minWidth: 0,
                    paddingHorizontal: 24,
                    paddingTop: compact() ? 12 : 0,
                    gap: 12,
                  }}
                >
                  <If
                    when={!!current()}
                    else={
                      <Label color={colors().muted}>
                        请选择或新建一个执行计划
                      </Label>
                    }
                  >
                    {() => (
                      <View style={{ gap: 14 }}>
                        <View style={{ ...row, flexWrap: "wrap", gap: 5 }}>
                          <Label bold size={17} style={{ flexGrow: 1 }}>
                            执行计划编辑器
                          </Label>
                          <If when={existing()}>
                            {() => (
                              <Button
                                id="plan-run"
                                style={{ minWidth: 112, height: 32 }}
                                label={s.activeRun() ? "执行中…" : "执行计划"}
                                primary
                                disabled={locked() || !!s.uncertain()}
                                onPress={() => s.act(s.run)}
                              />
                            )}
                          </If>
                          <If when={s.activeRun()}>
                            {() => (
                              <Button
                                label="停止"
                                disabled={
                                  !!s.stopping() ||
                                  s.stoppedId() === s.activeRun()
                                }
                                onPress={() => s.act(s.stop)}
                              />
                            )}
                          </If>
                          <Button
                            label="删除计划"
                            style={{ minWidth: 90, height: 32 }}
                            outline
                            color={colors().red}
                            disabled={locked()}
                            onPress={() => s.act(s.remove)}
                          />
                        </View>
                        <If when={existing() && !!current()?.updatedAt}>
                          {() => (
                            <Label size={12} color={colors().muted}>
                              {"最近修改：" +
                                new Date(current()!.updatedAt).toLocaleString()}
                            </Label>
                          )}
                        </If>
                        <If
                          when={
                            Object.values(
                              current()?.provenance?.fields || {},
                            ).includes("ai") ||
                            Object.values(
                              current()?.provenance?.steps || {},
                            ).includes("ai")
                          }
                        >
                          {() => (
                            <Label color={colors().amber} wrap>
                              橙色内容由 AI 创建或修改；你可以检查并直接修改。
                            </Label>
                          )}
                        </If>
                        <View style={{ gap: 13 }}>
                          <Label bold size={14}>
                            计划名称
                          </Label>
                          <Field
                            id="plan-name"
                            bind={(v) => (nameField = v)}
                            label="计划名称"
                            placeholder="例如：用户下单验证"
                            disabled={locked()}
                            value={current()?.name || ""}
                            change={(name) => s.edit({ name })}
                            style={{ ...control(), color: tint("name") }}
                          />
                        </View>
                        <View style={{ gap: 13 }}>
                          <Label bold size={14}>
                            计划说明
                          </Label>
                          <Field
                            id="plan-description"
                            label="计划说明"
                            placeholder="说明该执行计划的验证目标"
                            disabled={locked()}
                            value={current()?.description || ""}
                            change={(description) => s.edit({ description })}
                            multiline
                            style={{
                              ...control(),
                              height: 44,
                              color: tint("description"),
                            }}
                          />
                        </View>
                        <View style={{ gap: 13 }}>
                          <Label bold size={14}>
                            执行环境
                          </Label>
                          <View style={{ ...row, gap: 4 }}>
                            <Choice
                              label="执行环境"
                              value={env()?.id || ""}
                              disabled={locked()}
                              options={[
                                ...(!env()
                                  ? [{ value: "", label: "环境不可用" }]
                                  : []),
                                ...envs().map((e) => ({
                                  value: e.id,
                                  label: e.name,
                                })),
                              ]}
                              change={(environmentId) =>
                                s.act(() => change({ environmentId }))
                              }
                              style={{ ...control(), flex: 1 }}
                            />
                            <Button
                              title="查看执行环境"
                              label="查看"
                              disabled={!env()}
                              onPress={() => edit("env")}
                            />
                          </View>
                        </View>
                        {workflow(current()!)}
                        <If when={existing()}>
                          {() => (
                            <View
                              style={{
                                gap: 7,
                                borderTopWidth: 1,
                                paddingTop: 10,
                                borderColor: colors().line,
                              }}
                            >
                              <Label>成功状态规则</Label>
                              <Choice
                                label="成功状态规则"
                                disabled={locked()}
                                value={
                                  current()?.statusPolicy === "strict200"
                                    ? "strict200"
                                    : "assertions"
                                }
                                options={[
                                  {
                                    value: "assertions",
                                    label: "默认 2xx，可用状态断言指定预期错误",
                                  },
                                  {
                                    value: "strict200",
                                    label:
                                      "原版兼容：仅 200，断言不能豁免非 200",
                                  },
                                ]}
                                change={(statusPolicy) =>
                                  s.act(() => change({ statusPolicy }))
                                }
                                style={control()}
                              />
                              <View
                                style={{ ...row, gap: 6, flexWrap: "wrap" }}
                              >
                                <Button
                                  label="编辑 JSON"
                                  outline
                                  disabled={locked()}
                                  onPress={() => edit("json")}
                                />
                                <Button
                                  label="编辑步骤结构"
                                  outline
                                  disabled={locked()}
                                  onPress={() => edit("structure")}
                                />
                              </View>
                            </View>
                          )}
                        </If>
                      </View>
                    )}
                  </If>
                </View>
              </View>
            }
          >
            {() => <PlanHistory w={w} s={s} />}
          </If>
        </View>
        <If when={!!s.problem() || !!s.notice()}>
          {() => (
            <Label wrap color={s.problem() ? colors().red : colors().muted}>
              {s.problem() || s.notice()}
            </Label>
          )}
        </If>
        <If when={modal() === "env" && env()}>
          {() => (
            <ShareWindow
              title={env()!.name}
              height={420}
              close={() => modal.set("")}
            >
              <PlanInspection project={w.project()!} environment={env()} />
            </ShareWindow>
          )}
        </If>
        <If when={modal() === "json"}>
          {() => (
            <ShareWindow
              title="编辑计划 JSON"
              height={560}
              locked={busy()}
              close={() => modal.set("")}
              action="保存"
              submit={() => void saveJson()}
            >
              <Field
                label="计划 JSON"
                value={text()}
                multiline
                change={text.set}
                style={{ height: 350, fontFamily: "monospace" }}
              />
              <Label color={colors().red} wrap>
                {error()}
              </Label>
            </ShareWindow>
          )}
        </If>
        <If when={modal() === "structure"}>
          {() => (
            <PlanStructure
              w={w}
              s={s}
              initial={menuOwner()!}
              save={replace}
              close={() => modal.set("")}
            />
          )}
        </If>
        <If when={modal() === "step"}>
          {() => (
            <PlanStepEditor
              step={menuOwner()!.steps.find(
                (v: RecordData) => v.id === stepId(),
              )}
              close={() => modal.set("")}
              save={async (step) => {
                verify();
                const candidate = {
                  ...current()!,
                  steps: current()!.steps.map((v: RecordData) =>
                    v.id === stepId() ? step : v,
                  ),
                };
                await s.validate(candidate);
                verify();
                await change({ steps: candidate.steps });
              }}
            />
          )}
        </If>
      </View>
    </Scroll>
  );
}
