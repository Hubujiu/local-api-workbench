import { cleanup, Picker, signal, View, windowSize, type JSX } from "nsh";
import { AlertDialog } from "nsh/base";
import { parseLoadCSV } from "../../public/load-data.js";
import { loadTiming } from "../../public/load-timing.js";
import {
  Button,
  Choice,
  Field,
  Glyph,
  Label,
  caption,
  colors,
  points,
  row,
} from "./controls";
import type { RecordData, Workspace } from "./workspace";

function SetupRow(p: { label: string; children: JSX.Element }) {
  const stacked = () => windowSize().width <= 700;
  return (
    <View
      style={{
        flexDirection: stacked() ? "column" : "row",
        alignItems: stacked() ? "stretch" : "center",
        minHeight: 48,
        gap: stacked() ? 6 : 0,
        marginBottom: stacked() ? 10 : 0,
      }}
    >
      <Label
        style={{
          width: stacked()
            ? undefined
            : Math.min(328, Math.round(windowSize().width * 0.32)),
        }}
      >
        {p.label}
      </Label>
      <View
        style={{ flexGrow: 1, flexBasis: stacked() ? "auto" : 0, minWidth: 0 }}
      >
        {p.children}
      </View>
    </View>
  );
}
const defaults = {
  mode: "count",
  duration: "10",
  count: "10",
  concurrency: "1",
  csv: "",
  file: "",
};
const reasons: Record<string, string> = {
  count: "请求数完成",
  "count-limit": "达到请求上限",
  duration: "达到持续时长",
  cancelled: "手动取消",
};
function LoadReport(p: { data: RecordData }) {
  const width = signal(850);
  const stats = () => {
    const v = p.data;
    return [
      ["已记录", v.count],
      ["停止原因", reasons[v.stopReason] || "未知"],
      ["通过", v.passed],
      ["未通过（含中断）", v.count - v.passed],
      ["总耗时", v.elapsed + " ms"],
      ["主请求调用", v.mainRequests ?? v.count],
      ["脚本子请求", v.scriptRequests ?? 0],
      ["P50", v.timingSamples === 0 ? "—" : v.p50 + " ms"],
      ["P95", v.timingSamples === 0 ? "—" : v.p95 + " ms"],
    ];
  };
  return (
    <View style={{ gap: 12 }}>
      <View
        onLayout={(e) => width.set(e.bounds.size.width)}
        style={{
          display: "grid",
          gap: 12,
          gridTemplateColumns:
            windowSize().width <= 650 || width() < 545
              ? "1fr 1fr"
              : "1fr 1fr 1fr 1fr",
        }}
      >
        <Each of={stats()} key={(v) => v[0]}>
          {(v) => (
            <View
              style={{
                minWidth: 0,
                padding: 18,
                gap: 9,
                backgroundColor: colors().panel,
                borderRadius: 6,
              }}
            >
              <Label wrap>{v()[0]}</Label>
              <Label bold wrap size={26}>
                {String(v()[1])}
              </Label>
            </View>
          )}
        </Each>
      </View>
      <Label
        id="load-records"
        wrap
        size={12}
        style={{
          fontFamily: "monospace",
          lineHeight: points(19),
          padding: 14,
          userSelect: "text",
        }}
      >
        {JSON.stringify(p.data.results, null, 2)}
      </Label>
    </View>
  );
}
export function LoadWorkspace(p: { w: Workspace }) {
  const w = p.w,
    owner = w.project()!.id,
    id = w.selected(),
    key = JSON.stringify([owner, id]);
  const form = signal(w.loadOptions.get(key) || { ...defaults }),
    help = signal(false),
    problem = signal(""),
    confirming = signal(false),
    picking = signal(false);
  const receipt = () => (w.loadRun()?.owner === key ? w.loadRun() : null),
    busy = () => !!w.running() || w.saving() || w.lifecycle(),
    disabled = () => busy() || confirming(),
    owns = () =>
      live &&
      w.pane() === "apis" &&
      w.mode() === "一键压测" &&
      w.project()?.id === owner &&
      w.selected() === id;
  let live = true;
  cleanup(() => {
    live = false;
  });
  function update(values: Partial<typeof defaults>) {
    const next = { ...form(), ...values };
    form.set(next);
    w.loadOptions.set(key, next);
    problem.set("");
  }
  async function pick() {
    if (disabled() || picking()) return;
    const before = form().csv;
    picking.set(true);
    problem.set("");
    try {
      const [chosen] = await Picker.pickFiles({
        multiple: false,
        maxSize: 65536,
        filters: [{ name: "CSV", extensions: ["csv"] }],
      });
      if (!chosen) return;
      if (!chosen.file || chosen.file.size > 65536)
        throw Error("压测CSV超过64 KiB");
      const text = new TextDecoder("utf-8", { fatal: true }).decode(
        await chosen.file.arrayBuffer(),
      );
      parseLoadCSV(text);
      if (owns() && !disabled() && form().csv === before)
        update({ csv: text, file: chosen.name });
    } catch (e) {
      if (owns()) problem.set((e as Error).message);
    } finally {
      picking.set(false);
    }
  }
  async function start() {
    if (disabled() || picking() || !owns()) return;
    confirming.set(true);
    problem.set("");
    const scope = w.current()!,
      env = w.environment(),
      options = form(),
      path = w.projectPath();
    try {
      w.checkDraft(id);
      const timing = loadTiming({
        mode: options.mode,
        durationSeconds: Number(options.duration),
      });
      parseLoadCSV(options.csv);
      const count = Number(options.count),
        concurrency = Number(options.concurrency);
      if (
        !Number.isInteger(count) ||
        count < 1 ||
        count > 100 ||
        !Number.isInteger(concurrency) ||
        concurrency < 1 ||
        concurrency > 10
      )
        throw Error("压测次数须为1至100整数，并发须为1至10整数");
      const { action } = await AlertDialog.show({
        title: "开始压测",
        description:
          "确认你有权对当前接口执行此次压测，以及其中脚本和子请求可能产生的副作用？\n" +
          scope.method +
          " " +
          scope.url +
          "\n最多 " +
          count +
          " 次，并发 " +
          concurrency +
          (timing.mode === "duration"
            ? "，最多 " + timing.durationSeconds + " 秒"
            : "") +
          "。",
        actions: [
          { id: "cancel", label: "取消", role: "cancel" },
          { id: "run", label: "开始压测" },
        ],
      });
      if (
        action !== "run" ||
        !owns() ||
        busy() ||
        w.current() !== scope ||
        w.environment() !== env ||
        form() !== options
      )
        return;
      w.checkDraft(id);
      const runId = crypto.randomUUID(),
        attempt = { id: runId, owner: key, running: true, stopping: false };
      w.loadRun.set(attempt);
      w.running.set(runId);
      try {
        const result = await w.api(path + "/load", "POST", {
          ...timing,
          request: scope,
          environmentId: env,
          runId,
          count,
          concurrency,
          dataCSV: options.csv,
        });
        if (
          !Array.isArray(result?.results) ||
          !Number.isInteger(result.count) ||
          result.count !== result.results.length
        )
          throw Error("压测结果回执不完整");
        if (w.loadRun()?.id === runId)
          w.loadRun.set({ ...attempt, running: false, result });
      } catch (e) {
        if (w.loadRun()?.id === runId)
          w.loadRun.set({
            ...attempt,
            running: false,
            error: (e as Error).message,
          });
      } finally {
        if (w.running() === runId) w.running.set("");
      }
    } catch (e) {
      if (owns()) problem.set((e as Error).message);
    } finally {
      confirming.set(false);
    }
  }
  async function stop() {
    const attempt = receipt();
    if (
      !owns() ||
      !attempt?.running ||
      attempt.stopping ||
      w.running() !== attempt.id
    )
      return;
    try {
      await w.cancelRun();
    } catch (e) {
      if (owns()) problem.set((e as Error).message);
    }
  }
  const numeric = { width: 120, height: 34 };
  return (
    <View style={{ flexGrow: 1, minWidth: 0 }}>
      <View style={{ minHeight: windowSize().width >= 1240 ? 404 : undefined }}>
        <View style={{ borderBottomWidth: 1, borderColor: colors().line }}>
          <View
            style={{
              alignSelf: "flex-start",
              height: windowSize().width >= 1240 ? 43 : 38,
              justifyContent: "center",
              borderBottomColor: colors().blue,
              borderBottomWidth: 2,
              paddingHorizontal: 8,
            }}
          >
            <Label color={colors().blue} size={14}>
              {caption("压测设置")}
            </Label>
          </View>
        </View>
        <View style={{ paddingTop: 8 }}>
          <SetupRow label={caption("导入 CSV（可选）")}>
            <View
              style={{
                ...row,
                gap: 8,
                borderWidth: 1,
                borderRadius: 5,
                borderColor: colors().edge,
                height: 32,
                maxWidth: 340,
                paddingHorizontal: 5,
              }}
            >
              <Button
                id="load-file"
                label="选择文件"
                outline
                style={{ height: 24 }}
                disabled={disabled() || picking()}
                onPress={pick}
              />
              <Label color={colors().muted} style={{ flex: 1 }}>
                {form().file || "未选择文件"}
              </Label>
            </View>
          </SetupRow>
          <SetupRow label={caption("并发数")}>
            <Field
              id="load-concurrency"
              label="压测并发数"
              value={form().concurrency}
              change={(v) => update({ concurrency: v })}
              disabled={disabled()}
              style={numeric}
            />
          </SetupRow>
          <SetupRow label={caption("模式")}>
            <View style={{ ...row, gap: 8, flexWrap: "wrap" }}>
              <Choice
                id="load-mode"
                label="压测模式"
                value={form().mode}
                options={[
                  { value: "count", label: "按请求数" },
                  { value: "duration", label: "按持续时长" },
                ]}
                change={(v) => update({ mode: v })}
                disabled={disabled()}
                style={{
                  width: 108,
                  height: 38,
                  borderWidth: 1,
                  borderColor: colors().edge,
                  borderRadius: 5,
                }}
              />
              <View style={{ ...row, gap: 5, flexWrap: "wrap" }}>
                <Label>请求数 / 上限</Label>
                <Field
                  id="load-count"
                  label="请求数 / 上限"
                  value={form().count}
                  change={(v) => update({ count: v })}
                  disabled={disabled()}
                  style={numeric}
                />
              </View>
              <View style={{ ...row, gap: 5, flexWrap: "wrap" }}>
                <Label>时长（秒，仅时长模式）</Label>
                <Field
                  id="load-duration"
                  label="时长（秒）"
                  value={form().duration}
                  change={(v) => update({ duration: v })}
                  disabled={disabled()}
                  style={numeric}
                />
              </View>
            </View>
          </SetupRow>
        </View>
        <View style={{ gap: 8, marginVertical: 9 }}>
          <Label>参数化数据（UTF-8 CSV，可选）</Label>
          <Label color={colors().muted} wrap>
            首行为变量名，后续行依次循环供 {"{{变量名}}"}{" "}
            使用，仅覆盖本次运行。最多 64 KiB、100 行、50
            列；数据只保留在当前页面会话，不保存到项目。
          </Label>
          <Field
            id="load-csv"
            label="参数化 CSV 数据"
            multiline
            placeholder={"id,name\n1,示例"}
            value={form().csv}
            change={(csv) => update({ csv, file: "" })}
            disabled={disabled()}
            style={{
              height: 101,
              maxWidth: 640,
              fontFamily: "monospace",
              padding: 8,
            }}
          />
        </View>
        <View style={{ ...row, gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          <Button
            id="load-start"
            label="开始压测"
            primary
            style={{ height: 35, paddingHorizontal: 12 }}
            disabled={disabled() || picking()}
            onPress={start}
          />
          <If when={receipt()?.running}>
            {() => (
              <Button
                id="load-stop"
                label={receipt()?.stopping ? "正在停止…" : "停止"}
                outline
                disabled={receipt()?.stopping}
                onPress={stop}
              />
            )}
          </If>
          <Button
            id="load-help"
            icon={help() ? "chevron-down" : "chevron-right"}
            label="压测范围与安全说明"
            expanded={help()}
            color={colors().muted}
            onPress={() => help.set(!help())}
          />
        </View>
        <If when={help()}>
          {() => (
            <View style={{ gap: 8, marginBottom: 12 }}>
              <Label wrap color={colors().muted}>
                仅对你有权测试的接口使用。最多 100 次主请求执行、并发
                10，支持取消。包含脚本、动态值和断言；每次执行的变量独立，不回写项目。脚本子请求另计。P50/P95
                是主请求耗时，逐次 elapsed 另含脚本等待。
              </Label>
              <Label wrap color={colors().muted}>
                按时长模式限定 1 至 60
                秒，仍受请求上限约束。先到时长或请求上限即停止。到时会中断尚未完成的请求和脚本，并保留记录。
              </Label>
            </View>
          )}
        </If>
        <If when={!!problem()}>
          {() => (
            <Label wrap color={colors().red} style={{ marginBottom: 10 }}>
              {problem()}
            </Label>
          )}
        </If>
      </View>
      <View
        style={{
          flexGrow: 1,
          minHeight: 190,
          borderTopWidth: 1,
          borderColor: colors().line,
          paddingVertical: 12,
        }}
      >
        <If
          when={receipt()?.result}
          else={
            <View
              style={{
                flexGrow: 1,
                gap: 20,
                justifyContent: "center",
                alignItems: "center",
                padding: 12,
              }}
            >
              <View style={{ opacity: 0.45 }}>
                <Glyph name="body-empty" size={68} color={colors().blue} />
              </View>
              <Label
                id="load-status"
                wrap
                color={receipt()?.error ? colors().red : colors().muted}
              >
                {receipt()?.error ||
                  (receipt()?.running ? "压测运行中…" : "暂无压测结果")}
              </Label>
            </View>
          }
        >
          {() => <LoadReport data={receipt()!.result!} />}
        </If>
      </View>
    </View>
  );
}
