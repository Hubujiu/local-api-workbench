import { signal } from "nsh";
import type { RecordData, Workspace } from "./workspace";

export type CaptureTarget = {
  project: string;
  type: string;
  address: string;
  port?: number;
  definitionId?: string;
};
type Capture = {
  target: CaptureTarget;
  runId: string;
  recordId?: string;
  phase:
    | "running"
    | "stopping"
    | "unknown"
    | "completed"
    | "partial"
    | "failed"
    | "cancelled";
  result?: RecordData;
  notice?: string;
};

const terminal = new Set(["completed", "partial", "failed", "cancelled"]);
const keyFor = (t: CaptureTarget) =>
  JSON.stringify([
    t.project,
    t.type,
    t.definitionId || "",
    t.address,
    t.port || 0,
  ]);

export function createProtocolCapture(w: {
  api: Workspace["api"];
  project: () => RecordData | null;
  lifecycle: () => boolean;
}) {
  const entries = signal<Record<string, Capture>>({});
  const running = signal("");
  const checking = signal("");
  const current = (target: CaptureTarget) => entries()[keyFor(target)];
  function update(
    target: CaptureTarget,
    runId: string,
    delta: Partial<Capture>,
  ) {
    const own = current(target);
    if (own?.runId === runId)
      entries.set({ ...entries(), [keyFor(target)]: { ...own, ...delta } });
  }
  const path = (target: CaptureTarget) =>
    "/projects/" + encodeURIComponent(target.project);

  async function capture(target: CaptureTarget, input: RecordData) {
    if (
      running() ||
      checking() ||
      w.lifecycle() ||
      w.project()?.id !== target.project
    )
      return;
    const existing = current(target);
    if (existing?.phase === "unknown")
      throw Error("请先核对此次采集的运行记录");
    const key = keyFor(target);
    const runId = crypto.randomUUID();
    const next = { ...entries() };
    if (Object.keys(next).length >= 20 && !existing) {
      const settled = Object.keys(next).find((key) =>
        terminal.has(next[key].phase),
      );
      if (!settled) throw Error("请先核对已有采集");
      delete next[settled];
    }
    entries.set({ ...next, [key]: { target, runId, phase: "running" } });
    running.set(runId);
    try {
      const receipt = await w.api(
        path(target) + "/protocol",
        "POST",
        { ...input, runId },
        undefined,
        undefined,
        runId,
      );
      if (receipt?.runId !== runId) throw Error("采集回执的运行标识不匹配");
      const recordId = receipt.recordId || receipt.attemptedRecordId;
      const cancelled = current(target)?.phase === "stopping";
      const phase =
        receipt.recordSaved !== true ||
        typeof receipt.recordId !== "string" ||
        !receipt.recordId ||
        cancelled
          ? "unknown"
          : receipt.error
            ? "failed"
            : receipt.cancelled
              ? "cancelled"
              : receipt.timedOut || receipt.limited || receipt.partial
                ? "partial"
                : "completed";
      update(target, runId, {
        phase,
        result: receipt,
        recordId,
        notice: receipt.persistenceError,
      });
    } catch (error) {
      const failure = error as Error & { rejectedBeforeCommit?: boolean };
      update(target, runId, {
        phase: failure.rejectedBeforeCommit ? "failed" : "unknown",
        notice: failure.message,
      });
    } finally {
      if (running() === runId) running.set("");
    }
  }
  async function cancel(target: CaptureTarget) {
    const attempt = current(target);
    if (attempt?.phase !== "running" || attempt.runId !== running()) return;
    update(target, attempt.runId, { phase: "stopping" });
    try {
      const receipt = await w.api("/cancel", "POST", { id: attempt.runId });
      if (!receipt?.ok) throw Error("取消回执不匹配");
    } catch (error) {
      if (running() === attempt.runId)
        update(target, attempt.runId, {
          phase: "running",
          notice: (error as Error).message,
        });
    }
  }
  async function check(target: CaptureTarget) {
    const attempt = current(target);
    if (
      attempt?.phase !== "unknown" ||
      running() ||
      checking() ||
      w.project()?.id !== target.project
    )
      return;
    checking.set(attempt.runId);
    try {
      const result = await w.api(
        path(target) + "/protocol-runs?type=" + encodeURIComponent(target.type),
      );
      const matches = Array.isArray(result)
        ? result.filter(
            (entry: RecordData) =>
              entry.runId === attempt.runId &&
              typeof entry.id === "string" &&
              !!entry.id &&
              (!attempt.recordId || attempt.recordId === entry.id) &&
              entry.type === target.type &&
              entry.definition?.type === target.type &&
              (target.definitionId
                ? entry.definition.id === target.definitionId
                : entry.definition.url === target.address) &&
              (target.type !== "tcp" ||
                entry.definition.port === target.port) &&
              terminal.has(entry.status),
          )
        : [];
      if (matches.length !== 1) {
        update(target, attempt.runId, { notice: "未找到这次采集的运行记录" });
        return;
      }
      const [record] = matches;
      update(target, attempt.runId, {
        phase: record.status,
        recordId: record.id,
        result: record.result || { error: record.error },
        notice: "",
      });
    } catch (error) {
      update(target, attempt.runId, { notice: (error as Error).message });
    } finally {
      if (checking() === attempt.runId) checking.set("");
    }
  }

  return { current, running, checking, capture, cancel, check };
}

export type NativeProtocolCapture = ReturnType<typeof createProtocolCapture>;
