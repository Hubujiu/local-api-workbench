import { AlertDialog } from "nsh/base";
import { caseRunOrder } from "../../public/case-folder-model.js";
import { caseEvidence, runCaseBatch } from "../../public/case-batch.js";
import { sameProjectData } from "../../public/project-data-copy.js";
import type { RecordData, Workspace } from "./workspace";

export function createCaseActions(
  w: Workspace,
  project: string,
  source: string,
  owns: () => boolean,
) {
  const key = JSON.stringify([project, source]),
    state = w.caseSession(key);
  const rows = () => caseRunOrder(w.project()!, source) as RecordData[];
  const locked = () => w.saving() || w.lifecycle() || !!w.running();
  async function prepare(confirmDraft = false) {
    if (!owns() || locked()) throw Error("请等待当前请求或保存结束");
    w.checkDraft();
    if (w.dirty()) {
      if (confirmDraft) {
        const { action } = await AlertDialog.show({
          title: "保存当前改动",
          description: "当前有未保存修改，先保存再保存用例？",
          actions: [
            { id: "cancel", label: "取消", role: "cancel" },
            { id: "save", label: "保存" },
          ],
        });
        if (action !== "save") throw Error("已取消，当前草稿仍保留");
        if (!owns() || locked()) throw Error("当前接口已变化");
      }
      await w.save();
    }
    if (!owns() || locked() || w.dirty())
      throw Error("项目或接口草稿已变化，请重新确认");
  }
  async function changeList(
    field: "cases" | "caseFolders",
    mutate: (p: RecordData) => void,
  ) {
    const opened = w.project()!,
      previous = opened[field] || [];
    await prepare();
    await w.commitProjectField(field, "project", (value, snapshot) => {
      if (!owns() || !sameProjectData(value || [], previous))
        throw Error("用例或分组已变化，请重新选择");
      const next = { ...snapshot };
      mutate(next);
      return next[field];
    });
  }
  function record(id: string, data: RecordData, open: boolean) {
    state.evidence.set({ ...state.evidence(), [id]: { data, open } });
  }
  async function run(ids: string[], single = false) {
    const env = w.environment(),
      selected = new Set(ids);
    const intended = rows().filter((item) => selected.has(item.id));
    if (
      !ids.length ||
      ids.length > 100 ||
      selected.size !== ids.length ||
      intended.length !== ids.length
    )
      throw Error("单次运行须选择当前接口的1至100个不同用例");
    await prepare();
    if (!owns() || locked()) return;
    const items = rows().filter((item) => selected.has(item.id));
    if (!sameProjectData(items, intended) || w.environment() !== env)
      throw Error("用例或环境已变化，请重新确认");
    const batchId = crypto.randomUUID(),
      path = w.projectPath();
    let dispatched = "",
      cancelled = false,
      stopping = false;
    async function stop() {
      cancelled = true;
      if (stopping || !dispatched) return;
      stopping = true;
      try {
        await w.api("/cancel", "POST", { id: dispatched });
      } finally {
        stopping = false;
      }
    }
    const previous = { ...state.evidence() };
    for (const id of ids) delete previous[id];
    state.evidence.set(previous);
    w.caseRun.set({ key, stop });
    w.running.set(batchId);
    const initial = {
      running: true,
      total: items.length,
      completed: 0,
      passed: 0,
      failed: 0,
      cancelled: false,
      stoppedOnError: false,
    };
    state.batch.set(single ? null : initial);
    async function execute(item: RecordData) {
      dispatched = crypto.randomUUID();
      try {
        const result = await w.api(path + "/execute", "POST", {
          request: { ...item.request, name: item.name, serviceSnapshot: true },
          functions: item.functions,
          environmentId: env,
          runId: dispatched,
        });
        record(item.id, single ? result : caseEvidence(result), single);
        await w.refreshCaseRun(project, result);
        return result;
      } finally {
        dispatched = "";
      }
    }
    try {
      if (single) {
        try {
          await execute(items[0]);
        } catch (e) {
          if (!state.evidence()[items[0].id])
            record(
              items[0].id,
              { outcome: "error", error: (e as Error).message },
              true,
            );
          throw e;
        }
      } else {
        const summary = await runCaseBatch(items, execute, {
          shouldStop: () => cancelled || w.project()?.id !== project,
          onProgress: (progress: RecordData) =>
            state.batch.set({ ...initial, ...progress }),
        });
        state.batch.set({
          ...initial,
          ...summary,
          running: false,
          currentName: undefined,
        });
        for (const entry of summary.results as RecordData[])
          if (entry.error && !state.evidence()[entry.id])
            record(entry.id, { outcome: "error", error: entry.error }, false);
        for (const item of items)
          if (!state.evidence()[item.id])
            record(
              item.id,
              {
                outcome: "not-run",
                reason: summary.cancelled
                  ? "本批次已取消，未发送此用例"
                  : "本批次已停止，未发送此用例",
              },
              false,
            );
      }
    } catch (e) {
      if (!single && state.batch()?.running)
        state.batch.set({
          ...state.batch()!,
          running: false,
          stoppedOnError: true,
          currentName: undefined,
        });
      throw e;
    } finally {
      if (w.running() === batchId) {
        w.running.set("");
        w.caseRun.set(null);
      }
    }
  }
  return { key, state, rows, locked, prepare, changeList, run };
}
export type CaseActions = ReturnType<typeof createCaseActions>;
