import { uiHTML, uiText } from "./workbench-language.js";
import { formatProtocolEventTime } from "./api-wire-tab.js";
import { prettyResponseJSON } from "./http-success-response.js";
import { protocolMessageListHTML } from "./protocol-message-list.js";
import {
  socketIOBinaryFormat,
  socketIOMessageArguments,
} from "./socketio-payload.js";
import {
  bindSocketIOListenerEditor,
  sameSocketIOListeners,
  socketIOListenerHTML,
  socketIOListenerNames,
} from "./socketio-listeners.js";
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const copy = (x) => structuredClone(x);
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
function definitionFields(definition) {
  return Object.fromEntries(
    fields
      .filter((k) => definition[k] !== undefined)
      .map((k) => [k, copy(definition[k])]),
  );
}
const definitionOf = (state) => definitionFields(state.definition);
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
    const fields = definitionFields(definition);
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
  function persist() {
    if (options.persistEvidence?.(state) !== true)
      throw Error("无法保存本机会话恢复标记，已阻止新的连接或发送");
  }
  function note() {
    try {
      options.persistEvidence?.(state);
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
    if (state.pending || state.stopPending) throw Error("操作期间请勿编辑");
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
        persist();
      }
      return await work(current);
    } catch (error) {
      if (kind !== "connect" || state.pending?.submitted) uncertain(kind, id);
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
        persist();
      }
      const value = await post("socketio-sessions", body);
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
        persist();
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
          persist();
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
            persist();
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
            persist();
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
        persist();
        const result = await post(
          "socketio-sessions/" + encodeURIComponent(s.id) + "/send",
          body,
        );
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
          persist();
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
        persist();
        const result = await post(
          "socketio-sessions/" + encodeURIComponent(s.id) + "/ack",
          { ackId, args },
        );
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
          persist();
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
    let storageFailed = false;
    if (!parallel) setBusy(true, "stop");
    state.stopPending = { token, id };
    state.pendingAckRecovery = null;
    state.pendingSendRecovery = null;
    uncertain("send", id);
    if (!state.stopProblems.includes(id)) state.stopProblems.push(id);
    try {
      persist();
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
        persist();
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

export function syncSocketIOTabPayloadControls(root, state) {
  const format = state.tabPayloadFormat;
  const binary = socketIOBinaryFormat(format);
  root.querySelector("#socketio-payload-format").value = binary
    ? "Binary"
    : format;
  root.querySelector("#socketio-payload-encoding-label").hidden = !binary;
  root.querySelector("#socketio-payload-encoding").value = binary
    ? format
    : "Base64";
  root.querySelector("#socketio-send").disabled =
    !socketIOCanSendTabMessage(state);
}

function socketIOTab(state, tab) {
  const d = state.definition;
  const busy = !!(state.pending || state.stopPending);
  const disabled = busy ? "disabled" : "";
  const connected =
    state.session && ["connecting", "open"].includes(state.session.state);
  const panel = tab.param;
  const options = [
    ["message", "发送消息"],
    ["events", "事件"],
    ["headers", "请求头"],
    ["query", "请求参数"],
    ["cookies", "Cookie"],
    ["settings", "设置"],
  ];
  const text = (id, label, value) =>
    `<label class="wire-code">${label}<textarea id="socketio-${id}" spellcheck="false" ${disabled}>\n${esc(value)}</textarea></label>`;
  const input = (id, label, value, placeholder = "") =>
    `<label>${label}<input id="socketio-${id}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${disabled}></label>`;
  let fields;
  if (panel === "message") {
    const example = tab.messages[tab.messageIndex]?.response;
    const binary = socketIOBinaryFormat(state.tabPayloadFormat);
    const exampleEditor = uiHTML`<details id="socketio-example-editor" class="wire-response-example" ${tab.responseExampleOpen ? "open" : ""}>
      <summary id="socketio-example-toggle">响应示例</summary>
      <div class="wire-fields"><label>示例格式<select id="socketio-example-format" ${disabled}>${["Text", "JSON", "Binary"].map((format) => `<option${example?.format === format ? " selected" : ""}>${format}</option>`).join("")}</select></label><button id="socketio-example-schema" type="button" ${disabled || (example?.format === "JSON" ? "" : "disabled")}>数据结构</button><button id="socketio-example-generate" type="button" ${disabled || (example?.format === "JSON" ? "" : "disabled")}>生成响应示例</button></div>
      ${text("example-body", uiText("响应示例正文"), socketIOResponseExampleBody(example))}
    </details>`;
    const schemaDisabled =
      disabled || (state.tabPayloadFormat === "JSON" ? "" : "disabled");
    fields = uiHTML`<div class="wire-message">${protocolMessageListHTML(tab, esc, Boolean(disabled))}<div>${text("payload", "消息正文", state.tabPayload || "")}<div class="wire-fields">
      <label>格式<select id="socketio-payload-format" ${disabled}><option>Text</option><option ${state.tabPayloadFormat === "JSON" ? "selected" : ""}>JSON</option><option ${binary ? "selected" : ""}>Binary</option><option value="参数数组" ${state.tabPayloadFormat === "参数数组" ? "selected" : ""}>参数数组</option></select></label>
      <label id="socketio-payload-encoding-label" ${binary ? "" : "hidden"}>二进制编码<select id="socketio-payload-encoding" ${disabled}><option>Base64</option><option ${state.tabPayloadFormat === "Hexadecimal" ? "selected" : ""}>Hexadecimal</option></select></label>
      ${input("event", "事件名", state.event, "默认 message")}<label><input id="socketio-expectAck" type="checkbox" ${state.expectAck ? "checked" : ""} ${disabled}>Ack</label><button id="socketio-send" type="button" ${socketIOCanSendTabMessage(state) ? "" : "disabled"}>发送</button></div>
      <div class="wire-fields"><button id="socketio-payload-schema" type="button" ${schemaDisabled}>请求数据结构</button><button id="socketio-payload-generate" type="button" ${schemaDisabled}>从设计请求参数生成</button></div>${exampleEditor}</div></div>`;
  } else if (panel === "events") {
    fields = socketIOListenerHTML(state, esc, disabled);
  } else if (panel === "headers" || panel === "query") {
    fields = text(
      panel,
      panel === "headers" ? "请求头（JSON 对象）" : "请求参数（JSON 对象）",
      state[panel],
    );
  } else if (panel === "cookies") {
    let cookie = "";
    try {
      cookie = JSON.parse(state.headers).cookie || "";
    } catch {}
    fields = input("cookie", "Cookie 请求头", cookie, "name=value");
  } else {
    fields = uiHTML`<div class="wire-fields">${input("path", "Engine.IO 路径", d.path)}<label>协议版本<select id="socketio-version" ${disabled}>${[4, 2].map((value) => `<option ${d.version === value ? "selected" : ""}>${value}</option>`).join("")}</select></label><label>传输<select id="socketio-transport" ${disabled}>${["websocket", "polling", "auto"].map((value) => `<option ${d.transport === value ? "selected" : ""}>${value}</option>`).join("")}</select></label>${input("ackTimeoutMs", "Ack 超时（毫秒）", state.ackTimeoutMs)}</div>${text("auth", "连接认证（JSON 对象）", state.auth)}<details><summary>TLS</summary>${["ca", "cert", "key"].map((key) => text(key, key.toUpperCase(), state[key])).join("")}</details>`;
  }
  const events = state.session?.events || [];
  const response =
    tab.response === "actual" ? state.session?.definition : state.result;
  return uiHTML`<section id="socketio-workbench" class="api-wire-tab" aria-label="Socket.IO 请求">
    <header class="wire-title">${input("name", "会话名称", d.name)}<button type="button" id="socketio-save" ${disabled}>保存</button></header>
    <div class="wire-address">${input("url", "URL", d.url, "输入 Socket.IO URL")}<button type="button" id="socketio-${connected ? "stop" : "connect"}" class="primary" ${disabled || (!connected && state.uncertainStart ? "disabled" : "")}>${uiText(connected ? "断开连接" : "连接")}</button></div>
    <div class="wire-request"><div class="wire-panel-tabs" role="group" aria-label="请求参数">${options.map(([key, label]) => `<button type="button" class="ghost ${panel === key ? "active" : ""}" aria-pressed="${panel === key}" data-tabbed-protocol-panel="${key}">${label}</button>`).join("")}</div>${fields}</div>
    <section class="wire-response"><div class="wire-panel-tabs" role="group" aria-label="响应视图"><button type="button" class="ghost ${tab.response === "result" ? "active" : ""}" data-tabbed-protocol-response="result">实时响应</button><button type="button" class="ghost ${tab.response === "actual" ? "active" : ""}" data-tabbed-protocol-response="actual">实际请求</button></div><p id="socketio-notice" role="status">${esc(uiText(state.refreshError || state.notice || (state.session?.state === "open" ? "连接成功" : state.session?.state || "")))}</p>
    ${tab.response === "result" && events.length ? `<div class="wire-events"><ul id="socketio-events-result">${events.map((entry) => `<li><small>${esc(entry.event || entry.direction)}</small><code>${esc(JSON.stringify(entry.args ?? entry.data ?? ""))}</code><time>${esc(formatProtocolEventTime(entry.at))}</time></li>`).join("")}</ul></div>` : ""}
    ${response ? `<pre id="socketio-result">${esc(JSON.stringify(response, null, 2))}</pre>` : !events.length ? uiHTML('<div class="wire-empty">输入地址并连接后查看响应</div>') : ""}
    </section>
    <details><summary>会话记录与入站确认</summary>
      <div class="wire-fields"><button type="button" id="socketio-list" ${disabled}>列出已有会话</button><label>会话<select id="socketio-session" ${disabled}><option value="">请选择</option>${state.sessions.map((item) => `<option value="${esc(item.id)}" ${item.id === state.session?.id ? "selected" : ""}>${esc(item.definition.name + " · " + item.state)}</option>`).join("")}</select></label><button type="button" id="socketio-refresh" ${disabled}>刷新会话</button></div>
      <label>收到的事件<select id="socketio-incomingAckId"><option value="">请选择收到的事件</option>${events
        .filter((event) => event.ackId)
        .map(
          (event) =>
            `<option value="${esc(event.ackId)}" ${event.ackId === state.incomingAckId ? "selected" : ""}>${esc(event.event)}</option>`,
        )
        .join(
          "",
        )}</select></label>${text("incomingAckArgs", "回应 JSON 参数数组", state.incomingAckArgs)}<button type="button" id="socketio-ack" ${disabled}>回应入站确认</button>
      ${state.stopProblems.length ? uiHTML`<p>停止或记录保存仍需核对：${esc(state.stopProblems.join("、"))}</p>` : ""}
    </details>
  </section>`;
}

export function socketIOResponseExampleBody(example) {
  const body = example?.body ?? "";
  return example?.format === "JSON" ? (prettyResponseJSON(body) ?? body) : body;
}

export function renderSocketIO(state, definitions = [], { tab } = {}) {
  if (tab) return socketIOTab(state, tab);
  const d = state.definition,
    busy = !!(state.pending || state.stopPending),
    disabled = busy ? "disabled" : "";
  return uiHTML`<section id="socketio-workbench"><h1>Socket.IO 事件调试</h1><p>连接与发送只在明确点击后执行，不自动重连或重发。会话列表只读；页面刷新后须人工核对旧会话，不能假定旧连接不存在。</p><label>已保存定义<select id="socketio-definition" ${disabled}><option value="">新建定义</option>${definitions.map((x) => `<option value="${esc(x.id)}" ${x.id === d.id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>${["name", "url", "path"].map((k) => `<label>${{ name: "名称", url: "地址（含命名空间，无认证查询参数）", path: "Engine.IO传输路径" }[k]}<input id="socketio-${k}" value="${esc(d[k])}" ${disabled}></label>`).join("")}<label>协议版本<select id="socketio-version" ${disabled}>${[4, 2].map((x) => `<option value="${x}" ${(d.version ?? 4) === x ? "selected" : ""}>${x}</option>`).join("")}</select></label><label>传输<select id="socketio-transport" ${disabled}>${["websocket", "polling", "auto"].map((x) => `<option ${x === (d.transport || "websocket") ? "selected" : ""}>${x}</option>`).join("")}</select></label><label>监听事件 JSON数组或null（全部）<textarea id="socketio-events" ${disabled}>${esc(state.eventsText)}</textarea></label><button id="socketio-save" ${disabled}>保存定义（不含临时凭据）</button><details><summary>临时连接认证及TLS（离开面板清空）</summary>${["auth", "query", "headers", "ca", "cert", "key"].map((k) => `<label>${esc(k)}<textarea id="socketio-${k}" autocomplete="off" spellcheck="false" ${disabled}>${esc(state[k])}</textarea></label>`).join("")}</details><p>TLS保持证书验证。定义握手模板保持原样；临时认证不保存，但事件正文、ack及地址可能敏感，会进入会话及保存历史。入站确认仅显式回应一次；本地提交不代表远端业务成功。</p><button id="socketio-connect" ${disabled} ${state.uncertainStart ? "disabled" : ""}>显式连接</button><button id="socketio-list" ${disabled}>列出已有会话（不重连）</button><label>人工选择会话<select id="socketio-session" ${disabled}><option value="">请选择</option>${state.sessions.map((s) => `<option value="${esc(s.id)}" ${s.id === state.session?.id ? "selected" : ""}>${esc(s.id)} · ${esc(s.definition.name)} · ${esc(s.state)}</option>`).join("")}</select></label><button id="socketio-refresh" ${disabled}>只读刷新</button><p id="socketio-session-status">${state.session ? esc(state.session.id + " · " + state.session.state) : "尚未选择会话"}</p><label>事件名<input id="socketio-event" value="${esc(state.event)}" ${disabled}></label><label>参数JSON数组<textarea id="socketio-args" ${disabled}>${esc(state.args)}</textarea></label><label><input id="socketio-expectAck" type="checkbox" ${state.expectAck ? "checked" : ""} ${disabled}>等待对端ack</label><label>ack超时毫秒<input id="socketio-ackTimeoutMs" type="number" min="50" max="30000" value="${esc(state.ackTimeoutMs)}" ${disabled}></label><button id="socketio-send" ${disabled} ${state.uncertainStart || state.uncertainSessions.includes(state.session?.id) ? "disabled" : ""}>显式发送事件</button><label>入站确认ID（从当前事件选择）<select id="socketio-incomingAckId" ${disabled}><option value="">请选择收到的事件</option>${(
    state.session?.events || []
  )
    .filter((e) => e.direction === "received" && e.ackId)
    .map(
      (e) =>
        `<option value="${esc(e.ackId)}" ${e.ackId === state.incomingAckId ? "selected" : ""}>${esc(e.event)} · ${esc(e.ackId)}</option>`,
    )
    .join(
      "",
    )}</select></label><label>回应JSON参数数组<textarea id="socketio-incomingAckArgs" ${disabled}>${esc(state.incomingAckArgs)}</textarea></label><button id="socketio-ack" ${disabled}>显式回应入站确认</button><button id="socketio-stop" ${!state.session || state.stopPending || (state.pending && !["send", "ack"].includes(state.pending.kind)) ? "disabled" : ""}>停止并保存记录</button><p id="socketio-notice" role="status">${esc(state.notice)}</p>${state.uncertainStart ? uiHTML("<p>曾有未知连接结果；列表不能证明未创建连接，不能直接重试。</p>") : ""}${state.uncertainSessions.length ? uiHTML`<p>未知发送/停止记录：${esc(state.uncertainSessions.join("、"))}。只读刷新或停止不会证明远端未执行。</p>` : ""}${state.stopProblems.length ? uiHTML`<p id="socketio-stop-warning">停止或记录保存仍需核对：${esc(state.stopProblems.join("、"))}；后续发送ack不能消除此证据。</p>` : ""}<pre id="socketio-stop-result">${esc(state.session && state.stopReceipts[state.session.id] ? JSON.stringify(state.stopReceipts[state.session.id], null, 2) : "尚无停止保存回执")}</pre><pre id="socketio-result">${esc(state.result ? JSON.stringify(state.result, null, 2) : "尚无发送回执")}</pre><details><summary>实际会话冻结定义（发送目标）</summary><pre>${esc(state.session ? JSON.stringify(state.session.definition, null, 2) : "尚无会话")}</pre></details><pre id="socketio-events-result">${esc(state.session ? JSON.stringify(state.session.events, null, 2) : "尚无会话事件")}</pre>${state.lateResult ? uiHTML`<details><summary>迟到回执（需核对，可能敏感）</summary><pre>${esc(JSON.stringify(state.lateResult, null, 2))}</pre></details>` : ""}</section>`;
}
export function bindSocketIO(root, options) {
  const controller = createSocketIOController(options),
    q = (id) => root.querySelector("#socketio-" + id),
    error = (e) => {
      try {
        options.assertCurrent();
        options.state.notice = e.message;
        options.onChange?.();
      } catch {}
    };
  bindSocketIOListenerEditor(root, options.state, controller, {
    ...options,
    error,
  });
  for (const k of [
    "name",
    "url",
    "path",
    "events",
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
    "ackTimeoutMs",
  ]) {
    const el = q(k);
    if (el)
      el.oninput = () => {
        try {
          controller.edit(k, el.value);
          if (k === "event") options.onMessageEdit?.();
        } catch (e) {
          error(e);
        }
      };
  }
  for (const k of ["version", "transport", "expectAck", "incomingAckId"]) {
    const el = q(k);
    if (el)
      el.onchange = () => {
        try {
          controller.edit(k, k === "expectAck" ? el.checked : el.value);
          if (k === "expectAck") options.onMessageEdit?.();
        } catch (e) {
          error(e);
        }
      };
  }
  if (q("definition"))
    q("definition").onchange = () => {
      try {
        controller.select(q("definition").value);
      } catch (e) {
        error(e);
      }
    };
  if (q("session"))
    q("session").onchange = () => {
      try {
        controller.chooseSession(q("session").value);
      } catch (e) {
        error(e);
      }
    };
  for (const [id, fn] of Object.entries({
    save: controller.save,
    connect: controller.connect,
    list: controller.list,
    refresh: controller.poll,
    send: () => {
      const payload = q("payload");
      if (payload) {
        const args = socketIOMessageArguments(
          options.state.tabPayloadFormat,
          payload.value,
        );
        controller.edit("args", JSON.stringify(args));
      }
      return controller.send();
    },
    ack: controller.acknowledge,
    stop: controller.stop,
  })) {
    if (q(id)) q(id).onclick = () => Promise.resolve().then(fn).catch(error);
  }
  if (q("payload")) {
    q("payload").oninput = () => {
      options.state.tabPayload = q("payload").value;
      q("send").disabled = !socketIOCanSendTabMessage(options.state);
      options.onMessageEdit?.();
    };
    q("payload-format").onchange = () => {
      const format = q("payload-format").value;
      options.state.tabPayloadFormat = format === "Binary" ? "Base64" : format;
      syncSocketIOTabPayloadControls(root, options.state);
      options.onMessageEdit?.();
    };
    q("payload-encoding").onchange = () => {
      options.state.tabPayloadFormat = q("payload-encoding").value;
      options.onMessageEdit?.();
    };
  }
  if (q("cookie"))
    q("cookie").onchange = () => {
      try {
        const headers = JSON.parse(options.state.headers);
        if (q("cookie").value) headers.cookie = q("cookie").value;
        else delete headers.cookie;
        controller.edit("headers", JSON.stringify(headers));
      } catch (failure) {
        error(failure);
      }
    };
  return controller;
}
