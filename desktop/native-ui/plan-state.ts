import { signal, Storage } from "nsh";
import { AlertDialog } from "nsh/base";
import { snapshotInterfaceForPlan } from "../../public/plan-snapshots.js";
import { createPlanHistoryRefresh } from "../../public/plan-history-refresh.js";
import type { RecordData, Workspace } from "./workspace";

import { copyProjectData } from "../../public/project-data-copy.js";
export const copyPlanData: <T>(value: T) => T = copyProjectData;
type Draft = { data: RecordData; base: RecordData | null };
type RunMarker = { id: string; project: string; plan: string; service: string };
export function createPlanState(w: Workspace, owner: string) {
  const tab = signal("plans"),
    selected = signal(""),
    drafts = signal<Record<string, Draft>>({});
  const pending = signal(false),
    activeRun = signal(""),
    last = signal<RecordData | null>(null),
    uncertain = signal<RunMarker | null>(null);
  const notice = signal(""),
    problem = signal(""),
    history = signal<RecordData[] | null>(null),
    reading = signal(false);
  const route = "/projects/" + encodeURIComponent(owner),
    key = "native.plan.run." + owner;
  const currentOwner = () => w.project()?.id === owner;
  const saved = () =>
    (currentOwner() ? w.project()?.plans || [] : []) as RecordData[];
  let sending = false,
    cancelRequested = false;
  const ready = async () => {
    const raw = await Storage.getItem(key);
    if (!raw) return;
    const record = JSON.parse(raw);
    if (
      record.project !== owner ||
      typeof record.id !== "string" ||
      !record.id ||
      typeof record.plan !== "string"
    )
      throw Error("请核对本机计划执行记录");
    uncertain.set(record);
  };
  const initialized = ready().catch((e) => {
    problem.set(e.message);
    throw e;
  });
  void initialized.catch(() => {});
  const rows = saved;
  const current = () =>
    drafts()[selected()]?.data || saved().find((p) => p.id === selected());
  const changed = () =>
    Object.values(drafts()).some(
      (d) => d.base || d.data.name || d.data.description || d.data.steps.length,
    );
  function select(id: string) {
    selected.set(id);
    tab.set("plans");
    problem.set("");
  }
  function edit(patch: RecordData) {
    const item = current();
    if (!item || pending() || activeRun()) return;
    const id = item.id,
      existing = drafts()[id];
    drafts.set({
      ...drafts(),
      [id]: {
        data: { ...item, ...patch, id },
        base: existing ? existing.base : item,
      },
    });
  }
  function create(request?: RecordData) {
    if (pending() || activeRun()) return;
    const existing = Object.values(drafts()).find((d) => !d.base);
    if (existing && !request) {
      select(existing.data.id);
      return;
    }
    const id = crypto.randomUUID();
    const data = {
      id,
      name: request ? "业务流程验证" : "",
      description: "",
      environmentId: w.environment(),
      statusPolicy: "strict200",
      steps: request ? [snapshot(request)] : [],
    };
    drafts.set({ ...drafts(), [id]: { data, base: null } });
    select(id);
  }
  function snapshot(req: RecordData) {
    return {
      id: crypto.randomUUID(),
      name: req.name,
      enabled: true,
      request: snapshotInterfaceForPlan(req, copyPlanData),
    };
  }
  function add(ids: string[]) {
    const item = current();
    if (!item || !ids.length) return;
    const append = ids.map((id) => {
      const req = w.requests().find((r) => r.id === id);
      if (!req) throw Error("所选接口已变化，请重新选择");
      return snapshot(req);
    });
    edit({ steps: [...item.steps, ...append] });
  }
  function forget(id: string) {
    const next = { ...drafts() };
    delete next[id];
    drafts.set(next);
  }
  async function save(id = selected()) {
    const draft = drafts()[id];
    if (!draft) return;
    if (!draft.data.name.trim()) throw Error("计划名称不能为空");
    if (pending() || activeRun() || !currentOwner())
      throw Error("请等待当前计划操作完成");
    pending.set(true);
    try {
      const saved = await w.savePlan(
        { ...draft.data, name: draft.data.name.trim(), source: "manual" },
        draft.base,
      );
      if (!currentOwner() || saved.id !== id) throw Error("计划项目已变化");
      if (drafts()[id] === draft) forget(id);
      notice.set("计划已保存");
    } finally {
      pending.set(false);
    }
  }
  async function remove() {
    const item = current(),
      local = drafts()[selected()];
    if (!item || pending() || activeRun()) return;
    if (!local || local.base) {
      const result = await AlertDialog.show({
        title: "删除执行计划",
        description: "删除这个执行计划？已有执行记录仍保留。",
        actions: [
          { id: "cancel", label: "取消", role: "cancel" },
          { id: "delete", label: "删除", role: "destructive" },
        ],
      });
      if (result.action !== "delete" || current() !== item || !currentOwner())
        return;
      pending.set(true);
      try {
        await w.commitProjectField("plans", "project", (records) => {
          if (
            JSON.stringify(
              records.find((v: RecordData) => v.id === item.id),
            ) !== JSON.stringify(local?.base || item)
          )
            throw Error("计划已更新，请重新选择");
          return records.filter((v: RecordData) => v.id !== item.id);
        });
      } finally {
        pending.set(false);
      }
    }
    forget(item.id);
    selected.set("");
  }
  const refreshHistory = createPlanHistoryRefresh(copyPlanData);
  async function refresh() {
    if (!currentOwner() || reading()) return;
    const project = w.project()!,
      previous = last(),
      previousRuns = project.runs;
    reading.set(true);
    try {
      const result = await refreshHistory({
        owner: project,
        read: () => w.api(route),
        isCurrent: () =>
          currentOwner() &&
          tab() === "runs" &&
          !activeRun() &&
          last() === previous &&
          w.project()?.runs === previousRuns,
      });
      history.set(result);
      notice.set("已刷新已保存记录");
    } finally {
      reading.set(false);
    }
  }
  async function validate(candidate: RecordData) {
    const project = w.project(),
      version = project?.configRevision ?? project?.revision;
    if (!currentOwner()) throw Error("项目已变化");
    const r = await w.api(route + "/plans-validate", "POST", {
      ...candidate,
      projectConfigRevision: version,
    });
    if (
      !currentOwner() ||
      (w.project()?.configRevision ?? w.project()?.revision) !== version ||
      r?.valid !== true ||
      r.project_id !== owner ||
      r.projectConfigRevision !== version
    )
      throw Error("计划预检回执不匹配，请重新核对");
  }
  async function run() {
    await initialized;
    const plan = current();
    if (
      !plan ||
      !currentOwner() ||
      pending() ||
      activeRun() ||
      w.running() ||
      w.lifecycle() ||
      w.saving()
    )
      return;
    if (uncertain()) throw Error("请先核对上一次执行记录");
    if (drafts()[plan.id]) await save(plan.id);
    if (
      selected() !== plan.id ||
      !currentOwner() ||
      activeRun() ||
      w.running() ||
      w.lifecycle() ||
      w.saving()
    )
      throw Error("执行目标已变化");
    const id = crypto.randomUUID(),
      marker = {
        id,
        project: owner,
        plan: plan.id,
        service: w.serviceInstance(),
      };
    cancelRequested = false;
    sending = false;
    activeRun.set(id);
    w.running.set(id);
    let dispatched = false,
      acknowledged = false;
    try {
      const disk = await w.api(route),
        live = w.project();
      if (cancelRequested) return;
      if (
        !currentOwner() ||
        selected() !== plan.id ||
        JSON.stringify(disk.plans.find((v: RecordData) => v.id === plan.id)) !==
          JSON.stringify(saved().find((v) => v.id === plan.id)) ||
        disk._diskFingerprint !== live?._diskFingerprint ||
        activeRun() !== id
      )
        throw Error("计划已变化或已取消，请核对");
      await Storage.setItem(key, JSON.stringify(marker));
      if (activeRun() !== id || !currentOwner() || cancelRequested) {
        await Storage.removeItem(key);
        return;
      }
      dispatched = true;
      sending = true;
      const result = await w.api(route + "/run", "POST", {
        planId: plan.id,
        runId: id,
      });
      if (
        result?.planId !== plan.id ||
        !result.id ||
        !Array.isArray(result.results)
      )
        throw Error("执行回执不匹配");
      if (currentOwner()) {
        last.set(result);
        if (selected() === plan.id) tab.set("runs");
      }
      if (result.recordSaved !== true || result.recordId !== result.id) {
        throw Error(
          result.persistenceError || "执行记录尚未确认保存，请核对上一次执行",
        );
      }
      acknowledged = true;
      if (currentOwner()) {
        history.set(
          [
            result,
            ...(history() || w.project()?.runs || []).filter(
              (v: RecordData) => v.id !== result.id,
            ),
          ].slice(0, 50),
        );
      }
      await Storage.removeItem(key);
      if (currentOwner()) {
        const updated = await w.api(route);
        w.adoptPlanExecution(disk, updated, id, result.id);
      }
    } catch (e) {
      if (dispatched && !acknowledged) uncertain.set(marker);
      if (acknowledged)
        throw Error(
          "执行记录已保存，项目状态需重新核对：" + (e as Error).message,
        );
      throw e;
    } finally {
      sending = false;
      if (w.running() === id) w.running.set("");
      activeRun.set("");
    }
  }
  const stopping = signal(""),
    stoppedId = signal("");
  async function stop() {
    const id = activeRun() || uncertain()?.id;
    if (!id || stopping() || stoppedId() === id || !currentOwner()) return;
    if (activeRun() && !sending) {
      cancelRequested = true;
      notice.set("尚未开始，已取消");
      return;
    }
    if (!activeRun() && uncertain()?.service !== w.serviceInstance())
      throw Error("原服务已重启，请核对执行记录");
    stopping.set(id);
    try {
      const stopped = await w.api("/cancel", "POST", { id });
      if (stopped?.ok !== true) throw Error("停止回执不匹配");
      stoppedId.set(id);
      notice.set("已请求停止");
    } finally {
      stopping.set("");
    }
  }
  async function reconcile() {
    await initialized;
    const marker = uncertain();
    if (!marker || reading()) return;
    tab.set("runs");
    await refresh();
    const result = await AlertDialog.show({
      title: "核对上次执行",
      description: "请先核对执行记录。确认后可手动启动下一次执行。",
      actions: [
        { id: "back", label: "返回", role: "cancel" },
        { id: "checked", label: "已核对" },
      ],
    });
    if (
      result.action === "checked" &&
      currentOwner() &&
      marker === uncertain()
    ) {
      await Storage.removeItem(key);
      uncertain.set(null);
    }
  }
  function act(action: () => void | Promise<void>) {
    problem.set("");
    void Promise.resolve()
      .then(action)
      .catch((e) => problem.set(e.message));
  }
  return {
    owner,
    tab,
    selected,
    drafts,
    rows,
    current,
    changed,
    pending,
    activeRun,
    uncertain,
    stopping,
    stoppedId,
    last,
    history,
    notice,
    problem,
    reading,
    create,
    select,
    edit,
    add,
    save,
    remove,
    run,
    stop,
    refresh,
    validate,
    reconcile,
    act,
    discard: () => {
      drafts.set({});
      if (!saved().some((r) => r.id === selected())) selected.set("");
    },
  };
}
export type NativePlans = ReturnType<typeof createPlanState>;
