import { signal, Storage } from "nsh";
import {
  createSocketIOController,
  createSocketIOState,
  encodeSocketIOEvidence,
  invalidateSocketIO,
  markSocketIOEvidenceUnavailable,
  readSocketIOEvidence,
  selectSocketIO,
  socketIODefinitionFields,
} from "../../public/socketio-session-model.js";
import { socketIOListenerRows } from "../../public/socketio-listener-model.js";
import type { RecordData, Workspace } from "./workspace";

export type ListenerRow = {
  name: string;
  description: string;
  enabled: boolean;
};
export type SocketMessage = {
  name: string;
  format: string;
  body: string;
  requestSchema?: RecordData;
  response?: { format: string; body: string; schema?: RecordData };
};
const newMessage = (name: string): SocketMessage => ({
  name,
  format: "Text",
  body: "",
});

export function createNativeSocketIO(
  project: string,
  initial: RecordData,
  saved: boolean,
  editor?: RecordData,
) {
  const id: string = initial.id;
  const state: RecordData = createSocketIOState();
  if (saved) selectSocketIO(state, initial);
  else {
    state.definition = { ...initial };
    state.eventsText = JSON.stringify(initial.events ?? null);
  }
  state.listenerRows = socketIOListenerRows(
    initial.events,
    editor?.listenerRows,
  );
  state.event = editor?.event || "";
  state.expectAck = editor?.expectAck === true;
  const messages = signal<SocketMessage[]>(
    editor?.messages?.length ? editor.messages.slice() : [newMessage("消息")],
  );
  const active = signal(
    Math.min(editor?.activeMessage || 0, messages().length - 1),
  );
  const panel = signal("发送消息"),
    response = signal("实时响应");
  const snapshot = signal<RecordData>({ ...state }),
    ready = signal(false);
  const key = "native.socketio.session." + JSON.stringify([project, id]);
  const publish = () => snapshot.set({ ...state });
  let load: Promise<void> | undefined,
    writes = Promise.resolve(),
    recorded = "",
    service = "";

  function initialize(w: Workspace) {
    return (load ??= (async () => {
      try {
        const raw = await Storage.getItem(key);
        service = w.serviceInstance();
        if (!service) throw Error("缺少本地服务实例");
        if (raw) {
          const value = JSON.parse(raw);
          if (
            typeof value.service !== "string" ||
            typeof value.evidence !== "string"
          )
            throw Error("会话记录无效");
          if (value.service === w.serviceInstance()) {
            readSocketIOEvidence(state, value.evidence);
            if (
              state.creationIntent &&
              state.creationIntent.definitionId !== id
            )
              throw Error("会话与当前定义不匹配");
            if (
              state.session?.state === "closed" &&
              value.recorded === state.session.id
            )
              recorded = value.recorded;
          } else
            state.notice = "本地服务已重启。上次连接的终态可在运行记录中查看。";
        }
      } catch {
        markSocketIOEvidenceUnavailable(state);
      } finally {
        ready.set(true);
        publish();
      }
    })());
  }
  function bind(
    w: Workspace,
    current: () => boolean,
    busy: (on: boolean) => void,
  ) {
    const base = "/projects/" + encodeURIComponent(project) + "/";
    const check = () => {
      if (
        !current() ||
        !ready() ||
        service !== w.serviceInstance() ||
        w.project()?.id !== project
      )
        throw Error("当前连接面板已变化");
    };
    const checkOwner = (s: RecordData) => {
      if (s.type === "socketio" && s.definition?.id !== id)
        throw Error("会话不属于当前定义");
      return s;
    };
    return createSocketIOController({
      state,
      draftId: id,
      ownerReceipts: true,
      liveListeners: true,
      assertCurrent: check,
      uid: () => crypto.randomUUID(),
      onChange: publish,
      setBusy(on: boolean, kind: string) {
        if (kind !== "background-refresh") busy(on);
        publish();
      },
      async get(action: string) {
        check();
        const result = await w.api(base + action);
        if (Array.isArray(result))
          return result.filter(
            (s: RecordData) => s.type === "socketio" && s.definition?.id === id,
          );
        if (result.session) checkOwner(result.session);
        return checkOwner(result);
      },
      async post(action: string, body: RecordData) {
        const selected = state.session;
        const originalStop =
          selected?.definition?.id === id &&
          action ===
            "socketio-sessions/" + encodeURIComponent(selected.id) + "/stop" &&
          !!service &&
          w.serviceInstance() === service;
        if (!originalStop) check();
        if (
          action.startsWith("socketio-sessions/") &&
          state.session?.definition?.id !== id
        )
          throw Error("请先刷新核对原会话");
        return checkOwner(await w.api(base + action, "POST", body));
      },
      persistEvidence() {
        if (state.stopReceipts[state.session?.id]?.recordSaved)
          recorded = state.session.id;
        const value = JSON.stringify({
          service,
          evidence: encodeSocketIOEvidence(state),
          recorded,
        });
        const write = writes.then(() => Storage.setItem(key, value));
        writes = write.catch(() => {});
        return write.then(() => true);
      },
    });
  }
  function leave() {
    invalidateSocketIO(state);
    publish();
  }
  function acceptSaved(definition: RecordData) {
    state.definition = { ...definition };
    state.saved = socketIODefinitionFields(definition);
    state.eventsText = JSON.stringify(definition.events ?? null);
    publish();
  }
  const needsClosure = () =>
    !!(
      state.uncertainStart ||
      state.stopProblems.length ||
      (state.session && recorded !== state.session.id)
    );
  async function close(w: Workspace) {
    await initialize(w);
    const controller = bind(
      w,
      () => true,
      () => {},
    );
    if (
      state.uncertainStart ||
      (state.session && state.session.definition?.id !== id)
    )
      await controller.poll();
    if (state.session && !state.uncertainStart && needsClosure())
      await controller.stop();
    if (needsClosure()) throw Error(state.notice || "请核对会话的停止回执");
    await writes;
  }
  const editorData = () => ({
    messages: messages(),
    activeMessage: active(),
    event: state.event,
    expectAck: state.expectAck,
    ...(state.listenerRows.length ? { listenerRows: state.listenerRows } : {}),
  });
  return {
    snapshot,
    ready,
    initialize,
    bind,
    leave,
    acceptSaved,
    needsClosure,
    close,
    publish,
    messages,
    active,
    panel,
    response,
    editorData,
  };
}
