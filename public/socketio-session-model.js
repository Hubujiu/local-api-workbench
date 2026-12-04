import {
  socketIOListenerNames,
  sameSocketIOListeners,
} from "./socketio-listener-model.js";
// Session receipts and definition fields are JSON data in both desktop runtimes.
const copy = (x) => JSON.parse(JSON.stringify(x));
const canonical = (x) =>
  JSON.stringify(x, (_key, value) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map((key) => [key, value[key]]),
        )
      : value,
  );
const plain = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const fields = [
  "id",
  "name",
  "url",
  "path",
  "events",
  "version",
  "transport",
  "handshake",
];
export function socketIODefinitionFields(definition) {
  return Object.fromEntries(
    fields
      .filter((k) => definition[k] !== undefined)
      .map((k) => [k, copy(definition[k])]),
  );
}
const definitionOf = (state) => socketIODefinitionFields(state.definition);
export function createSocketIOState() {
  const state = {
    revision: 0,
    definition: {
      name: "Socket.IO",
      url: "http://localhost:3000",
      path: "/socket.io/",
      events: null,
      version: 4,
      transport: "websocket",
    },
    saved: null,
    eventsText: "null",
    listenerRows: [],
    auth: "{}",
    query: "{}",
    headers: "{}",
    ca: "",
    cert: "",
    key: "",
    event: "",
    args: "[]",
    incomingAckId: "",
    incomingAckArgs: "[]",
    incomingAckReceipts: [],
    pendingAckRecovery: null,
    pendingSendRecovery: null,
    creationIntent: null,
    expectAck: true,
    ackTimeoutMs: 5000,
    sessions: [],
    session: null,
    result: null,
    lateResult: null,
    pending: null,
    stopPending: null,
    uncertainStart: false,
    uncertainSessions: [],
    stopProblems: [],
    stopReceipts: {},
    notice: "",
    refreshError: "",
  };
  Object.defineProperties(state, {
    draftDirty: {
      get: () =>
        state.eventsText !== JSON.stringify(state.saved?.events ?? null) ||
        JSON.stringify(definitionOf(state)) !==
          JSON.stringify(state.saved || definitionOf(createSocketIOState())),
    },
    selectedId: { get: () => state.definition.id || "" },
  });
  return state;
}
export function selectSocketIO(state, definition) {
  if (state.pending || state.stopPending) throw Error("请等待当前操作结束");
  const keep = {
    revision: state.revision + 1,
    sessions: state.sessions,
    session: state.session,
    result: state.result,
    lateResult: state.lateResult,
    uncertainStart: state.uncertainStart,
    uncertainSessions: state.uncertainSessions,
    stopProblems: state.stopProblems,
    stopReceipts: state.stopReceipts,
    incomingAckReceipts: state.incomingAckReceipts,
    pendingAckRecovery: state.pendingAckRecovery,
    pendingSendRecovery: state.pendingSendRecovery,
    creationIntent: state.creationIntent,
  };
  Object.assign(state, createSocketIOState(), keep);
  if (definition) {
    state.definition = copy(definition);
    state.saved = definitionOf(state);
    state.eventsText = JSON.stringify(state.definition.events ?? null);
  }
}
export function invalidateSocketIO(state) {
  state.revision++;
  for (const k of ["auth", "query", "headers"]) state[k] = "{}";
  for (const k of ["ca", "cert", "key"]) state[k] = "";
  if (state.pending?.kind === "connect" && state.pending.submitted)
    state.uncertainStart = true;
  if (
    ["send", "ack"].includes(state.pending?.kind) &&
    !state.uncertainSessions.includes(state.pending.sessionId)
  )
    state.uncertainSessions.push(state.pending.sessionId);
  if (
    state.stopPending?.id &&
    !state.uncertainSessions.includes(state.stopPending.id)
  )
    state.uncertainSessions.push(state.stopPending.id);
  if (
    state.stopPending?.id &&
    !state.stopProblems.includes(state.stopPending.id)
  )
    state.stopProblems.push(state.stopPending.id);
  state.notice =
    "已离开面板，临时凭据已清空。现有连接可能继续；返回后只读刷新，不会自动连接或重发。";
}
function snapshot(value, id) {
  if (
    !plain(value) ||
    typeof value.id !== "string" ||
    !value.id ||
    value.type !== "socketio" ||
    !["connecting", "open", "closed", "error"].includes(value.state) ||
    !Array.isArray(value.events) ||
    !plain(value.definition) ||
    (id && value.id !== id)
  )
    throw Error("会话回执无效，请核对，不会自动重试");
  return value;
}
function credentials(state) {
  const out = {};
  for (const k of ["auth", "query", "headers"]) {
    out[k] = JSON.parse(state[k]);
    if (!plain(out[k])) throw Error(k + "须为JSON对象");
  }
  const tls = Object.fromEntries(
    ["ca", "cert", "key"].filter((k) => state[k]).map((k) => [k, state[k]]),
  );
  if (Object.keys(tls).length) out.tls = tls;
  return out;
}
export function createSocketIOController(options) {
  const {
    state,
    assertCurrent,
    setBusy,
    saveDefinition,
    post,
    get,
    uid,
    onChange = () => {},
  } = options;
  const check = () => assertCurrent();
  const connectionKey = (definition) => {
    const fields = socketIODefinitionFields(definition);
    if (options.liveListeners) delete fields.events;
    return canonical(fields);
  };
  const savedSessionMatches = (session) =>
    state.saved &&
    (options.liveListeners
      ? connectionKey(state.definition) === connectionKey(state.saved)
      : !state.draftDirty) &&
    connectionKey(session.definition) === connectionKey(state.saved);
  const draftSessionMatches = (session) =>
    options.draftId &&
    state.connectedDraft?.sessionId === session.id &&
    state.connectedDraft.definition ===
      connectionKey({
        ...definitionOf(state),
        id: options.draftId,
        ...(options.liveListeners
          ? {}
          : { events: JSON.parse(state.eventsText) }),
      });
  function persist(next = () => undefined) {
    const proceed = (saved) => {
      if (saved !== true)
        throw Error("无法保存本机会话恢复标记，已阻止新的连接或发送");
      return next();
    };
    const saved = options.persistEvidence?.(state);
    return saved?.then ? saved.then(proceed) : proceed(saved);
  }
  function note() {
    try {
      Promise.resolve(options.persistEvidence?.(state)).catch(() => {});
    } catch {}
  }
  const refresh = () => {
    try {
      check();
      onChange();
    } catch {}
  };
  const uncertain = (kind, id) => {
    if (kind === "connect") state.uncertainStart = true;
    if (["send", "ack"].includes(kind) && !state.uncertainSessions.includes(id))
      state.uncertainSessions.push(id);
  };
  function select(id) {
    check();
    if (state.pending || state.stopPending) throw Error("请等待当前操作结束");
    const d = (options.definitions || []).find((x) => x.id === id);
    if (id && !d) throw Error("定义不存在");
    if (state.draftDirty && options.confirmDiscard?.() !== true) {
      refresh();
      return false;
    }
    selectSocketIO(state, d);
    refresh();
    return true;
  }
  function edit(field, value) {
    check();
    if (
      (state.pending && state.pending.kind !== "background-refresh") ||
      state.stopPending
    )
      throw Error("操作期间请勿编辑");
    if (
      [
        "auth",
        "query",
        "headers",
        "ca",
        "cert",
        "key",
        "event",
        "args",
        "incomingAckId",
        "incomingAckArgs",
        "expectAck",
        "ackTimeoutMs",
      ].includes(field)
    )
      state[field] = value;
    else if (
      ["name", "url", "path", "events", "version", "transport"].includes(field)
    ) {
      if (field === "events") {
        state.eventsText = value;
        state.revision++;
        return;
      }
      if (field === "version") value = Number(value);
      state.definition[field] = value;
    } else throw Error("不支持的编辑字段");
    state.revision++;
  }
  function editListeners(rows, all) {
    if (!options.liveListeners) throw Error("请在接口标签页编辑监听事件");
    edit("events", all ? "null" : JSON.stringify(socketIOListenerNames(rows)));
    state.listenerRows = rows;
    options.onListenerEdit?.();
  }
  async function applyListeners() {
    check();
    const session = state.session;
    if (!options.liveListeners || session?.state !== "open") return refresh();
    if (
      state.uncertainStart ||
      !(draftSessionMatches(session) || savedSessionMatches(session))
    ) {
      state.notice = "当前连接与编辑设置不匹配，未应用监听";
      return refresh();
    }
    const events = JSON.parse(state.eventsText);
    if (sameSocketIOListeners(session.listeningEvents, events))
      return refresh();
    return operation(
      "watch",
      async (current) => {
        const value = await post(
          "socketio-sessions/" + encodeURIComponent(session.id) + "/watch",
          { events },
        );
        current();
        const applied = snapshot(value, session.id);
        if (
          applied.state !== "open" ||
          connectionKey(applied.definition) !==
            connectionKey(session.definition) ||
          !sameSocketIOListeners(applied.listeningEvents, events)
        )
          throw Error("监听回执未确认，请刷新会话");
        state.session = applied;
        state.notice = "监听已应用到当前连接";
      },
      session.id,
    );
  }
  async function operation(kind, work, id) {
    check();
    if (state.pending || state.stopPending) throw Error("已有操作进行中");
    setBusy(true, kind);
    const token = {},
      version = state.revision,
      background = kind === "background-refresh";
    state.pending = { kind, token, sessionId: id };
    if (!background) state.notice = state.refreshError = "";
    refresh();
    const current = () => {
      check();
      if (state.pending?.cancelledBeforeDispatch)
        throw Error("已取消尚未提交的操作");
      if (state.revision !== version || state.pending?.token !== token)
        throw Error("视图已变化，迟到结果未应用");
    };
    try {
      if (
        ["send", "ack"].includes(kind) ||
        (kind === "connect" && !options.ownerReceipts)
      ) {
        state.pending.submitted = true;
        uncertain(kind, id);
        return await persist(() => {
          current();
          return work(current);
        });
      }
      return await work(current);
    } catch (error) {
      if (
        !state.pending?.cancelledBeforeDispatch &&
        (kind !== "connect" || state.pending?.submitted)
      )
        uncertain(kind, id);
      note();
      try {
        current();
        state[background ? "refreshError" : "notice"] =
          (["connect", "send", "ack"].includes(kind)
            ? "结果未知，不会自动重发。"
            : "") + (error.message || "操作失败");
      } catch {}
      return undefined;
    } finally {
      if (state.pending?.token === token) state.pending = null;
      if (!state.stopPending) setBusy(false, kind);
      refresh();
    }
  }
  async function save() {
    check();
    if (state.stopProblems.length)
      throw Error("停止或记录保存结果待核对，已阻止新的保存操作");
    const d = definitionOf(state);
    d.events = JSON.parse(state.eventsText);
    if (
      d.events !== null &&
      (!Array.isArray(d.events) || d.events.some((x) => typeof x !== "string"))
    )
      throw Error("监听事件须为JSON字符串数组或null");
    d.id ||= options.draftId || uid();
    return operation("save", async (current) => {
      const result = await saveDefinition(d);
      current();
      if (!result || result.id !== d.id)
        throw Error("定义保存回执不匹配，请重新加载核对");
      state.definition = copy(result);
      state.saved = definitionOf(state);
      state.eventsText = JSON.stringify(state.definition.events ?? null);
      state.notice = "定义已保存；临时认证及TLS材料未保存。";
    });
  }
  async function connect() {
    check();
    if (state.stopProblems.length)
      throw Error("停止或记录保存结果待核对，已阻止新的连接");
    if (state.uncertainStart)
      throw Error("前次连接结果未知；请列出会话并人工核对，不能直接重试连接");
    if (state.session && ["open", "connecting"].includes(state.session.state))
      throw Error("当前仍有连接，请先停止并核对");
    const saved = state.saved && !state.draftDirty;
    if (!saved && !options.draftId) throw Error("请先保存定义");
    const definition = saved
      ? state.saved
      : {
          ...definitionOf(state),
          id: options.draftId,
          events: JSON.parse(state.eventsText),
        };
    if (!definition.url) throw Error("请输入 Socket.IO URL");
    const target = saved
      ? { definitionId: definition.id }
      : { draft: definition };
    const body = { ...target, ...credentials(state) };
    return operation("connect", async (current) => {
      if (options.ownerReceipts) {
        const r = await post("socketio-creation-intents", target);
        current();
        if (
          r?.phase !== "reserved" ||
          r.definitionId !== definition.id ||
          ![r.instanceId, r.intentId].every(
            (id) => typeof id === "string" && /^[a-f0-9-]{36}$/.test(id),
          )
        )
          throw Error("Socket.IO 创建意图回执无效");
        state.creationIntent = {
          instanceId: r.instanceId,
          intentId: r.intentId,
          definitionId: r.definitionId,
        };
        body.creationIntent = {
          instanceId: r.instanceId,
          intentId: r.intentId,
        };
        state.uncertainStart = true;
        state.pending.submitted = true;
      }
      const dispatch = () => {
        current();
        return post("socketio-sessions", body);
      };
      const value = await (options.ownerReceipts
        ? persist(dispatch)
        : dispatch());
      try {
        current();
      } catch (e) {
        state.lateResult = value;
        throw e;
      }
      state.session = snapshot(value);
      state.connectedDraft = saved
        ? null
        : {
            sessionId: state.session.id,
            definition: connectionKey(definition),
          };
      state.uncertainStart = false;
      try {
        await persist();
      } catch (e) {
        state.uncertainStart = true;
        throw e;
      }
      state.result = null;
      state.notice =
        options.draftId && state.session.state === "open"
          ? "连接成功"
          : "已收到连接创建回执，不代表已连接；请手动刷新。不会自动重连。";
    });
  }
  async function list() {
    return operation("list", async (current) => {
      const values = await get("socketio-sessions");
      current();
      if (!Array.isArray(values)) throw Error("会话列表回执无效");
      state.sessions = values.map((x) => snapshot(x));
      state.notice =
        "只读列出服务实例保留的会话；未连接或重放。未知连接不会按定义自动认领。";
    });
  }
  function chooseSession(id) {
    check();
    if (state.pending || state.stopPending) throw Error("请等待当前操作结束");
    const value = state.sessions.find((x) => x.id === id);
    if (!value) throw Error("请先列出并明确选择会话");
    state.revision++;
    state.session = copy(value);
    state.result = null;
    state.notice =
      "已选择现有会话，仅用于读取/停止；不会重连。发送仍须检查会话定义及未知结果。";
    refresh();
  }
  async function poll({ background = false } = {}) {
    if (state.uncertainStart && state.creationIntent) {
      const intent = state.creationIntent;
      return operation("refresh", async (current) => {
        const r = await get(
          "socketio-creation-intents/" +
            intent.instanceId +
            "/" +
            intent.intentId,
        );
        current();
        if (
          r?.instanceId !== intent.instanceId ||
          r.intentId !== intent.intentId ||
          r.definitionId !== intent.definitionId
        )
          throw Error("Socket.IO 创建意图不匹配");
        if (r.sessionId && r.session?.definition?.id === intent.definitionId) {
          state.session = snapshot(r.session, r.sessionId);
        } else if (
          !["expired", "failed-before-submit"].includes(r.phase) ||
          r.sessionId
        ) {
          throw Error("创建结果仍未知，请稍后只读刷新");
        }
        state.uncertainStart = false;
        try {
          await persist();
        } catch (error) {
          state.uncertainStart = true;
          throw error;
        }
        state.notice = r.sessionId
          ? "已按原创建回执恢复会话。"
          : "已确认原创建意图未提交。";
      });
    }
    const id = state.session?.id;
    if (!id) throw Error("请先选择会话");
    return operation(
      background ? "background-refresh" : "refresh",
      async (current) => {
        const value = await get("socketio-sessions/" + encodeURIComponent(id));
        current();
        const previous = state.session?.state;
        state.session = snapshot(value, id);
        state.refreshError = "";
        const sent = state.pendingSendRecovery;
        if (
          sent?.sessionId === id &&
          !state.uncertainStart &&
          !state.stopProblems.includes(id) &&
          state.session.ownerSends?.some(
            (r) =>
              r.id === sent.id &&
              r.sequence === sent.sequence &&
              ["sent", "acknowledged", "ack-rejected"].includes(r.status),
          )
        ) {
          state.uncertainSessions = state.uncertainSessions.filter(
            (x) => x !== id,
          );
          state.pendingSendRecovery = null;
          try {
            await persist();
          } catch (error) {
            uncertain("send", id);
            state.pendingSendRecovery = sent;
            throw error;
          }
          const acknowledged =
            state.result?.remoteOutcome === "acknowledged" &&
            state.result.ownerOperation?.id === sent.id &&
            state.result.ownerOperation.sequence === sent.sequence;
          if (!background || !acknowledged)
            state.notice = "已核对原发送的本地回执。远端业务结果请单独确认。";
          return;
        }
        const pending = state.pendingAckRecovery;
        const confirmed =
          pending?.sessionId === id &&
          !state.uncertainStart &&
          !state.stopProblems.includes(id) &&
          state.session.events.some(
            (e) =>
              e.direction === "ack-sent" &&
              e.ackId === pending.ackId &&
              e.localSubmission === "submitted",
          );
        if (confirmed) {
          if (
            !state.incomingAckReceipts.some(
              (e) => e.sessionId === id && e.ackId === pending.ackId,
            )
          ) {
            if (state.incomingAckReceipts.length >= 1000)
              throw Error("确认回执达到上限，保留未知标记");
            state.incomingAckReceipts.push({ ...pending });
          }
          state.uncertainSessions = state.uncertainSessions.filter(
            (x) => x !== id,
          );
          state.pendingAckRecovery = null;
          try {
            await persist();
          } catch (error) {
            uncertain("ack", id);
            state.pendingAckRecovery = pending;
            throw error;
          }
        }
        if (confirmed)
          state.notice =
            "已只读核对原入站确认的本机提交回执，未重发；不代表远端收到或业务成功。";
        else if (!background)
          state.notice = "已只读刷新；未知发送标记保持，不会补存执行记录。";
        else if (state.session.state !== previous)
          state.notice =
            {
              open: "连接成功",
              closed: "已断开连接",
              error: "连接失败",
            }[state.session.state] || state.notice;
      },
      id,
    );
  }
  async function send() {
    check();
    if (state.stopProblems.length)
      throw Error("停止或记录保存结果待核对，已阻止新的发送");
    const s = state.session;
    if (!s || s.state !== "open") throw Error("当前会话未打开，请先刷新核对");
    if (state.uncertainStart || state.uncertainSessions.includes(s.id))
      throw Error("前次结果未知，不能重发；请核对远端并停止会话");
    if (!draftSessionMatches(s) && !savedSessionMatches(s))
      throw Error("当前会话与请求设置不匹配，请断开后重新连接");
    const args = JSON.parse(state.args);
    if (!Array.isArray(args)) throw Error("事件参数须为JSON数组");
    const body = {
      event: options.draftId && !state.event.trim() ? "message" : state.event,
      args,
      ...(state.expectAck ? { ackTimeoutMs: Number(state.ackTimeoutMs) } : {}),
    };
    if (options.ownerReceipts) {
      const sequence = s.ownerSequence + 1;
      if (!Number.isSafeInteger(sequence) || sequence < 1)
        throw Error("请先只读刷新会话取得发送序列");
      body.ownerOperation = { sequence, id: crypto.randomUUID() };
    }
    return operation(
      "send",
      async (current) => {
        state.pendingAckRecovery = null;
        if (body.ownerOperation) {
          state.pendingSendRecovery = {
            sessionId: s.id,
            ...body.ownerOperation,
          };
        }
        const result = await persist(() => {
          current();
          state.pending.dispatched = true;
          return post(
            "socketio-sessions/" + encodeURIComponent(s.id) + "/send",
            body,
          );
        });
        try {
          current();
        } catch (e) {
          state.lateResult = result;
          throw e;
        }
        if (
          !plain(result) ||
          ![
            "sent",
            "acknowledged",
            "ack-timeout",
            "disconnected",
            "ack-rejected",
          ].includes(result.status) ||
          !["unknown", "acknowledged"].includes(result.remoteOutcome) ||
          (["sent", "ack-timeout", "disconnected"].includes(result.status) &&
            result.remoteOutcome !== "unknown") ||
          (["acknowledged", "ack-rejected"].includes(result.status) &&
            result.remoteOutcome !== "acknowledged") ||
          (result.status === "acknowledged" && !Array.isArray(result.args))
        )
          throw Error("发送回执无效");
        if (body.ownerOperation) {
          if (
            result.ownerOperation?.id !== body.ownerOperation.id ||
            result.ownerOperation.sequence !== body.ownerOperation.sequence ||
            result.ownerOperation.status !== result.status
          )
            throw Error("原发送回执不匹配，请只读刷新");
          s.ownerSequence = body.ownerOperation.sequence;
        }
        state.result = result;
        if (result.remoteOutcome === "unknown") uncertain("send", s.id);
        else if (!state.stopProblems.includes(s.id))
          state.uncertainSessions = state.uncertainSessions.filter(
            (x) => x !== s.id,
          );
        try {
          await persist();
        } catch (e) {
          uncertain("send", s.id);
          throw e;
        }
        state.notice =
          result.remoteOutcome === "acknowledged"
            ? "收到对端ack，仅表示对端确认，不保证业务恰好执行一次。"
            : "未确认远端结果，不会自动重发；请核对后停止会话。";
      },
      s.id,
    );
  }
  async function acknowledge() {
    check();
    if (state.incomingAckReceipts.length >= 1000)
      throw Error("本页确认回执达到1000项上限；已阻止新回应，请先停止核对会话");
    const s = state.session;
    if (!s || s.state !== "open") throw Error("请先只读刷新打开的会话");
    if (
      state.stopProblems.length ||
      state.uncertainStart ||
      state.uncertainSessions.includes(s.id)
    )
      throw Error("前次结果待核对，不能回应或重发");
    if (!savedSessionMatches(s)) throw Error("会话与已保存定义不匹配");
    const ackId = state.incomingAckId;
    if (
      !s.events.some((e) => e.direction === "received" && e.ackId === ackId) ||
      s.events.some((e) => e.direction === "ack-sent" && e.ackId === ackId) ||
      state.incomingAckReceipts.some(
        (e) => e.sessionId === s.id && e.ackId === ackId,
      )
    )
      throw Error("请选择当前会话尚未回应的入站确认；过期状态由服务核对");
    const args = JSON.parse(state.incomingAckArgs);
    if (!Array.isArray(args) || args.length > 100)
      throw Error("确认参数须为至多100项JSON数组");
    return operation(
      "ack",
      async (current) => {
        state.pendingAckRecovery = { sessionId: s.id, ackId };
        state.pendingSendRecovery = null;
        const result = await persist(() => {
          current();
          state.pending.dispatched = true;
          return post(
            "socketio-sessions/" + encodeURIComponent(s.id) + "/ack",
            { ackId, args },
          );
        });
        try {
          current();
        } catch (e) {
          state.lateResult = result;
          throw e;
        }
        if (!plain(result) || result.acknowledged !== true)
          throw Error("确认回执无效");
        // Suppress this consumed ID even before the next read. This is local receipt, not delivery proof.
        state.incomingAckReceipts.push({ sessionId: s.id, ackId });
        state.pendingAckRecovery = null;
        state.result = {
          ackId,
          locallySubmitted: true,
          remoteOutcome: "unknown",
        };
        if (!state.stopProblems.includes(s.id))
          state.uncertainSessions = state.uncertainSessions.filter(
            (x) => x !== s.id,
          );
        try {
          await persist();
        } catch (e) {
          uncertain("ack", s.id);
          state.pendingAckRecovery = { sessionId: s.id, ackId };
          throw e;
        }
        state.notice =
          "本地已提交确认，不代表远端收到或业务执行成功；不会重发此确认。";
      },
      s.id,
    );
  }
  async function stop() {
    check();
    const id = state.session?.id;
    if (!id) throw Error("请先选择会话");
    if (state.stopPending) return;
    if (state.pending && !["send", "ack"].includes(state.pending.kind))
      throw Error("请等待当前操作结束");
    const token = {},
      version = state.revision,
      parallel = !!state.pending,
      previousUnknown = state.uncertainSessions.includes(id);
    if (parallel && !state.pending.dispatched)
      state.pending.cancelledBeforeDispatch = true;
    let storageFailed = false;
    if (!parallel) setBusy(true, "stop");
    state.stopPending = { token, id };
    state.pendingAckRecovery = null;
    state.pendingSendRecovery = null;
    uncertain("send", id);
    if (!state.stopProblems.includes(id)) state.stopProblems.push(id);
    try {
      const saving = persist();
      if (saving?.then) await saving;
    } catch {
      storageFailed = true;
    }
    state.notice =
      "请求停止只关闭本机连接，不证明远端未执行。" +
      (storageFailed
        ? "恢复标记保存失败，刷新可能丢失结果；仍尝试安全停止。"
        : "");
    refresh();
    try {
      const result = await post(
        "socketio-sessions/" + encodeURIComponent(id) + "/stop",
        {},
      );
      check();
      if (state.revision !== version || state.session?.id !== id) {
        state.lateResult = result;
        uncertain("send", id);
        if (!state.stopProblems.includes(id)) state.stopProblems.push(id);
        note();
        return;
      }
      snapshot(result, id);
      if (
        typeof result.recordSaved !== "boolean" ||
        !["closed", "error"].includes(result.state)
      )
        throw Error("停止保存回执不完整");
      state.session = result;
      state.notice = result.recordSaved
        ? "本机会话已停止，记录已保存。停止不能撤回已发送事件。"
        : "本机会话已停止，但记录未保存；请核对存储，不要重发业务事件。";
      state.stopReceipts[id] = result;
      if (result.recordSaved) {
        state.stopProblems = state.stopProblems.filter((x) => x !== id);
        if (!previousUnknown)
          state.uncertainSessions = state.uncertainSessions.filter(
            (x) => x !== id,
          );
      } else {
        uncertain("send", id);
        if (!state.stopProblems.includes(id)) state.stopProblems.push(id);
      }
      try {
        await persist();
      } catch {
        storageFailed = true;
      }
      if (storageFailed)
        state.notice +=
          "恢复标记保存失败，刷新可能丢失本次回执，请保留核对；不会自动重试。";
      return result;
    } catch (error) {
      uncertain("send", id);
      if (!state.stopProblems.includes(id)) state.stopProblems.push(id);
      note();
      try {
        check();
        if (state.revision === version)
          state.notice =
            "停止结果未知；只读刷新核对，不会自动重试或重发。" +
            (storageFailed ? "恢复标记保存失败，刷新可能丢失结果。" : "");
      } catch {}
    } finally {
      if (state.stopPending?.token === token) state.stopPending = null;
      if (!state.pending) setBusy(false, "stop");
      refresh();
    }
  }
  return {
    select,
    edit,
    editListeners,
    applyListeners,
    save,
    connect,
    list,
    chooseSession,
    poll,
    send,
    acknowledge,
    stop,
  };
}
export function socketIOCanSendTabMessage(state) {
  return (
    state.session?.state === "open" &&
    !state.pending &&
    !state.stopPending &&
    !state.uncertainSessions.includes(state.session.id) &&
    Boolean(state.tabPayload?.trim())
  );
}

export function encodeSocketIOEvidence(state) {
  return JSON.stringify({
    version: 1,
    pendingAckRecovery: state.pendingAckRecovery || null,
    pendingSendRecovery: state.pendingSendRecovery || null,
    creationIntent: state.creationIntent || null,
    uncertainStart: !!state.uncertainStart,
    uncertainSessions: state.uncertainSessions,
    stopProblems: state.stopProblems,
    sessionId: state.session?.id || null,
    sessionClosed:
      state.session?.state === "closed" || state.session?.state === "error",
  });
}
export function readSocketIOEvidence(state, raw) {
  if (!raw) return;
  const value = JSON.parse(raw);
  const boundedId = (id) =>
    typeof id === "string" && /^[A-Za-z0-9_-]{1,200}$/.test(id);
  const uuid = (id) => typeof id === "string" && /^[a-f0-9-]{36}$/.test(id);
  if (
    value.version !== 1 ||
    (value.creationIntent != null &&
      (!uuid(value.creationIntent.instanceId) ||
        !uuid(value.creationIntent.intentId) ||
        !boundedId(value.creationIntent.definitionId))) ||
    (value.pendingSendRecovery != null &&
      (!uuid(value.pendingSendRecovery.id) ||
        !boundedId(value.pendingSendRecovery.sessionId) ||
        !Number.isSafeInteger(value.pendingSendRecovery.sequence) ||
        value.pendingSendRecovery.sequence < 1)) ||
    (value.pendingAckRecovery != null &&
      (typeof value.pendingAckRecovery !== "object" ||
        [
          value.pendingAckRecovery.sessionId,
          value.pendingAckRecovery.ackId,
        ].some(
          (x) => typeof x !== "string" || !/^[A-Za-z0-9_-]{1,200}$/.test(x),
        ))) ||
    typeof value.uncertainStart !== "boolean" ||
    !Array.isArray(value.uncertainSessions) ||
    value.uncertainSessions.some(
      (x) => typeof x !== "string" || !/^[A-Za-z0-9_-]{1,200}$/.test(x),
    ) ||
    value.uncertainSessions.length > 100 ||
    !Array.isArray(value.stopProblems) ||
    value.stopProblems.length > 100 ||
    value.stopProblems.some(
      (x) => typeof x !== "string" || !/^[A-Za-z0-9_-]{1,200}$/.test(x),
    ) ||
    (value.sessionId !== null &&
      (typeof value.sessionId !== "string" ||
        !/^[A-Za-z0-9_-]{1,200}$/.test(value.sessionId)))
  )
    throw Error("无效恢复记录");
  if (value.creationIntent) {
    const { instanceId, intentId, definitionId } = value.creationIntent;
    state.creationIntent = { instanceId, intentId, definitionId };
  }
  if (value.pendingSendRecovery) {
    const { id, sequence, sessionId } = value.pendingSendRecovery;
    state.pendingSendRecovery = { id, sequence, sessionId };
  }
  state.pendingAckRecovery = value.pendingAckRecovery
    ? {
        sessionId: value.pendingAckRecovery.sessionId,
        ackId: value.pendingAckRecovery.ackId,
      }
    : null;
  state.uncertainStart = value.uncertainStart;
  state.uncertainSessions = value.uncertainSessions;
  state.stopProblems = value.stopProblems;
  if (value.sessionId)
    state.session = {
      id: value.sessionId,
      type: "socketio",
      state: value.sessionClosed ? "closed" : "connecting",
      events: [],
      definition: {},
    };
  state.notice =
    "已恢复本页操作标记；状态尚未核实，请只读刷新或列出会话。不会自动重连或重发。";
}
export function markSocketIOEvidenceUnavailable(state) {
  state.uncertainStart = true;
  state.notice =
    "无法读取操作恢复标记，新连接已阻止。请核对原服务会话，不会自动重试。";
}
