import { signal, Storage } from "nsh";
import {
  createGrpcStreamController,
  createGrpcStreamState,
  encodeGrpcStreamEvidence,
  invalidateGrpcStream,
  markGrpcEvidenceUnavailable,
  readGrpcStreamEvidence,
} from "../../public/grpc-stream-model.js";
import { grpcSchemaSource } from "../../public/grpc-schema-model.js";
import type { RecordData, Workspace } from "./workspace";

type StreamState = Omit<
  ReturnType<typeof createGrpcStreamState>,
  | "session"
  | "pending"
  | "cancelPending"
  | "lateResult"
  | "uncertainSessions"
  | "persistenceProblems"
> & {
  session: RecordData | null;
  pending: { kind: string } | null;
  cancelPending: object | null;
  lateResult: RecordData | null;
  uncertainSessions: string[];
  persistenceProblems: string[];
};

export function createNativeGrpcStream(project: string, definitionId: string) {
  const state: StreamState = createGrpcStreamState();
  state.definitionId = definitionId;
  const snapshot = signal<StreamState>({ ...state });
  const ready = signal(false);
  const publish = () => snapshot.set({ ...state });
  const key = "native.grpc.stream." + JSON.stringify([project, definitionId]);
  let load: Promise<void> | undefined;
  let writes = Promise.resolve();

  function initialize(w: Workspace) {
    return (load ??= (async () => {
      try {
        const raw = await Storage.getItem(key);
        if (!w.serviceInstance()) throw Error("缺少本地服务实例");
        if (raw) {
          const saved = JSON.parse(raw);
          if (
            typeof saved.service !== "string" ||
            typeof saved.evidence !== "string"
          )
            throw Error("恢复记录无效");
          if (saved.service === w.serviceInstance()) {
            readGrpcStreamEvidence(saved.evidence, state);
            if (state.definitionId !== definitionId)
              throw Error("恢复记录与当前定义不匹配");
          } else {
            state.notice = "本地服务已重启。上次连接的终态可在运行记录中查看。";
          }
        }
      } catch {
        markGrpcEvidenceUnavailable(state);
      } finally {
        ready.set(true);
        publish();
      }
    })());
  }
  function bind(
    w: Workspace,
    current: () => boolean,
    dirty: () => boolean,
    busy: (on: boolean) => void,
  ) {
    const base = "/projects/" + encodeURIComponent(project) + "/";
    const check = () => {
      if (!current() || w.project()?.id !== project || !ready())
        throw Error("当前流面板已变化");
    };
    const ensureSaved = () => {
      if (w.dirty() || dirty() || w.saving() || w.lifecycle())
        throw Error("请先保存当前修改，再操作交互式流");
    };
    function checkDefinition(result: RecordData) {
      if (result.type === "grpc" && result.definitionId !== definitionId)
        throw Error("会话与当前定义不匹配");
      return result;
    }
    return createGrpcStreamController({
      state,
      creationIntents: true,
      ownerOperationReceipts: true,
      get definitions() {
        return w.project()?.settings?.grpcDefinitions || [];
      },
      assertCurrent: check,
      assertCanSubmit: ensureSaved,
      setBusy(on: boolean, kind: string) {
        if (on && !["refresh", "cancel", "reconcile"].includes(kind))
          ensureSaved();
        busy(on);
        publish();
      },
      inspectDefinition: (definition: RecordData) =>
        w.api(base + "grpc-schema", "POST", grpcSchemaSource(definition)),
      onChange: publish,
      persistEvidence() {
        // Capture the exact operation ledger now. A later write must never overtake it.
        const data = JSON.stringify({
          service: w.serviceInstance(),
          evidence: encodeGrpcStreamEvidence(state),
        });
        const write = writes.then(() => Storage.setItem(key, data));
        writes = write.catch(() => {});
        return write.then(() => true);
      },
      async get(action: string) {
        check();
        const result = await w.api(base + action);
        if (result.session) checkDefinition(result.session);
        return checkDefinition(result);
      },
      async post(action: string, body: RecordData) {
        check();
        if (/\/(cancel|reconcile)$/.test(action)) {
          if (
            !state.session ||
            state.session.id !== state.sessionId ||
            state.session.definitionId !== definitionId
          )
            throw Error("请先刷新核对原会话");
        } else ensureSaved();
        return checkDefinition(await w.api(base + action, "POST", body));
      },
    });
  }
  function leave() {
    invalidateGrpcStream(state);
    publish();
  }
  const needsClosure = () =>
    !!(
      state.uncertainStart ||
      state.persistenceProblems.length ||
      (state.sessionId &&
        (!state.session ||
          state.session.lifecycle !== "terminal" ||
          !state.session.recordSaved))
    );
  async function close(w: Workspace) {
    const controller = bind(
      w,
      () => true,
      () => false,
      () => {},
    );
    if (
      state.uncertainStart ||
      !state.session ||
      state.session.id !== state.sessionId
    )
      await controller.poll();
    if (state.session?.lifecycle === "active") await controller.cancel();
    else if (
      state.session?.lifecycle === "terminal" &&
      !state.session.recordSaved
    )
      await controller.reconcile();
    if (needsClosure())
      throw Error(state.notice || "请核对流会话的终态后再关闭");
    await writes;
  }
  return {
    snapshot,
    publish,
    ready,
    initialize,
    bind,
    leave,
    needsClosure,
    close,
  };
}
