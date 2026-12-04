const plain = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const add = (xs, id) => {
  if (id && !xs.includes(id)) xs.push(id);
};
export function createGrpcStreamState() {
  return {
    revision: 0,
    definitionId: "",
    sessionId: "",
    sessionIdKnown: false,
    session: null,
    pending: null,
    cancelPending: null,
    uncertainStart: false,
    startRecoveryId: "",
    creationIntentId: "",
    creationInstanceId: "",
    pendingOwnerOperation: null,
    uncertainSessions: [],
    persistenceProblems: [],
    notice: "",
    lateResult: null,
    metadata: "[]",
    ca: "",
    cert: "",
    key: "",
    message: "{}",
    initialMessage: "{}",
    initialEnabled: false,
  };
}
export function invalidateGrpcStream(state) {
  state.revision++;
  state.metadata = "[]";
  for (const k of ["ca", "cert", "key"]) state[k] = "";
  state.notice =
    "已离开面板并清除临时凭据；流可能继续，返回后只能显式刷新，不自动重发。";
}
function snapshot(value, id) {
  if (
    !plain(value) ||
    typeof value.id !== "string" ||
    !value.id ||
    value.type !== "grpc" ||
    (id && id !== value.id) ||
    !["active", "terminal"].includes(value.lifecycle) ||
    !plain(value.streaming) ||
    typeof value.streaming.request !== "boolean" ||
    typeof value.streaming.response !== "boolean" ||
    !Array.isArray(value.messages) ||
    !Array.isArray(value.requestMessages) ||
    typeof value.recordSaved !== "boolean" ||
    ![null, "pending", "saved", "unknown", "failed"].includes(
      value.receiptState,
    )
  )
    throw Error("gRPC会话回执无效，勿重发");
  return value;
}
export function createGrpcStreamController(options) {
  const {
    state,
    assertCurrent,
    setBusy,
    post,
    get,
    onChange = () => {},
  } = options;
  const check = () => assertCurrent();
  const refresh = () => {
    try {
      check();
      onChange();
    } catch {}
  };
  function persist(next = () => undefined) {
    const proceed = (saved) => {
      if (saved !== true) throw Error("无法保存恢复标记，已阻止新操作");
      return next();
    };
    const saved = options.persistEvidence?.(state);
    return saved?.then ? saved.then(proceed) : proceed(saved);
  }
  const note = () => {
    try {
      Promise.resolve(options.persistEvidence?.(state)).catch(() => {});
    } catch {}
  };
  function apply(value, id) {
    const result = snapshot(value, id);
    state.session = result;
    state.sessionId = result.id;
    state.sessionIdKnown = true;
    if (
      result.requestMessages.some((m) =>
        ["unknown", "failed"].includes(m.sendState),
      )
    )
      add(state.uncertainSessions, result.id);
    if (result.lifecycle === "terminal") {
      if (result.recordSaved && result.receiptState === "saved")
        state.persistenceProblems = state.persistenceProblems.filter(
          (x) => x !== result.id,
        );
      else add(state.persistenceProblems, result.id);
    }
    return result;
  }
  function recoverOwnerOperation(value) {
    const pending = state.pendingOwnerOperation;
    if (!pending || pending.sessionId !== value.id) return false;
    const ledger = value.ownerOperations;
    if (!ledger || ledger.instanceId !== pending.instanceId) return false;
    const receipt = ledger.receipts?.find(
      (r) => r.operationId === pending.operationId && r.kind === pending.kind,
    );
    if (
      !receipt ||
      ![
        pending.kind === "send" ? "locally-written" : "half-closed",
        "failed-before-submit",
      ].includes(receipt.state)
    )
      return false;
    // Never erase independent transport failures exposed by this same snapshot.
    if (
      value.requestMessages.some((m) =>
        ["unknown", "failed"].includes(m.sendState),
      )
    )
      return false;
    state.uncertainSessions = state.uncertainSessions.filter(
      (id) => id !== value.id,
    );
    return true;
  }
  function edit(k, value) {
    check();
    if (state.pending || state.cancelPending) throw Error("请等待当前操作结束");
    if (
      ![
        "definitionId",
        "sessionId",
        "metadata",
        "ca",
        "cert",
        "key",
        "message",
        "initialMessage",
        "initialEnabled",
      ].includes(k)
    )
      throw Error("字段不支持");
    if (
      k === "definitionId" &&
      value &&
      !(options.definitions || []).some((d) => d.id === value)
    )
      throw Error("定义不存在");
    if (k === "sessionId") {
      value = String(value).trim();
      if (
        state.sessionId &&
        (state.sessionIdKnown ||
          state.session ||
          state.uncertainSessions.includes(state.sessionId) ||
          state.persistenceProblems.includes(state.sessionId)) &&
        value !== state.sessionId &&
        (!state.session ||
          state.session.lifecycle !== "terminal" ||
          !state.session.recordSaved)
      )
        throw Error("原会话尚未核对终态保存，不能更换或清空ID");
      if (value.length > 200) throw Error("会话ID过长");
      if (value === state.sessionId) return;
      state.session = null;
      state.sessionIdKnown = false;
    }
    state[k] = value;
    state.revision++;
    if (["definitionId", "sessionId"].includes(k)) {
      note();
      if (k === "definitionId") refresh();
    }
  }
  async function operation(kind, work, id) {
    check();
    if (state.pending || state.cancelPending) throw Error("已有操作进行中");
    setBusy(true, kind);
    const token = {},
      version = state.revision;
    state.pending = { kind, id, token };
    state.notice = "";
    refresh();
    const current = () => {
      check();
      if (state.revision !== version || state.pending?.token !== token)
        throw Error("视图已变化，迟到回执保留待核对");
    };
    try {
      return await work(current);
    } catch (error) {
      note();
      try {
        current();
        state.notice = error.message || "操作失败，勿重发";
      } catch {}
    } finally {
      if (state.pending?.token === token) state.pending = null;
      if (!state.cancelPending) setBusy(false, kind);
      refresh();
    }
  }
  function requireNew() {
    if (state.uncertainStart || state.persistenceProblems.length)
      throw Error("已有连接或保存结果未确认，禁止新网络操作");
  }
  async function start() {
    check();
    requireNew();
    if (
      (state.sessionId && !state.session) ||
      state.session?.lifecycle === "active"
    )
      throw Error("已有活动流，请先取消并核对");
    if (state.uncertainSessions.length)
      throw Error("已有发送结果未知，请核对，不能重启重放");
    if (!(options.definitions || []).some((d) => d.id === state.definitionId))
      throw Error("请选择已保存的流式定义");
    const metadata = JSON.parse(state.metadata);
    if (!Array.isArray(metadata)) throw Error("metadata须为JSON数组");
    const tls = Object.fromEntries(
      ["ca", "cert", "key"].filter((k) => state[k]).map((k) => [k, state[k]]),
    );
    const body = {
      definitionId: state.definitionId,
      metadata,
      ...(Object.keys(tls).length ? { tls } : {}),
      ...(state.initialEnabled
        ? { message: JSON.parse(state.initialMessage) }
        : {}),
    };
    return operation("start", async (current) => {
      const definition = options.definitions.find(
        (d) => d.id === state.definitionId,
      );
      const schema = await options.inspectDefinition(definition);
      current();
      const method = schema?.services
        ?.find((s) => s.name === definition.service)
        ?.methods?.find((m) => m.name === definition.method);
      if (
        !method ||
        typeof method.requestStream !== "boolean" ||
        typeof method.responseStream !== "boolean"
      )
        throw Error("已保存定义的方法信息无效");
      if (!method.requestStream && !method.responseStream)
        throw Error("此定义是单次调用，请使用上方面板");
      if (state.initialEnabled === method.requestStream)
        throw Error(
          method.requestStream
            ? "client/bidi流不能提供初始请求，请取消勾选"
            : "服务端流须勾选初始请求",
        );
      const previous = {
        sessionId: state.sessionId,
        sessionIdKnown: state.sessionIdKnown,
        session: state.session,
        startRecoveryId: state.startRecoveryId,
        creationIntentId: state.creationIntentId,
        creationInstanceId: state.creationInstanceId,
      };
      if (options.creationIntents) {
        const receipt = await post("grpc-creation-intents", {
          definitionId: body.definitionId,
        });
        current();
        if (
          !receipt ||
          !/^[a-f0-9-]{36}$/.test(receipt.intentId) ||
          !/^[a-f0-9-]{36}$/.test(receipt.instanceId) ||
          receipt.definitionId !== body.definitionId ||
          receipt.phase !== "reserved"
        )
          throw Error("gRPC创建意图回执无效");
        state.creationIntentId = receipt.intentId;
        state.creationInstanceId = receipt.instanceId;
        body.creationIntent = {
          intentId: receipt.intentId,
          instanceId: receipt.instanceId,
        };
      }
      state.uncertainStart = true;
      state.startRecoveryId = "";
      state.sessionId = "";
      state.sessionIdKnown = false;
      state.session = null;
      const value = await persist(() => {
        try {
          current();
          options.assertCanSubmit?.();
        } catch (error) {
          // Leaving while the write is pending cannot create a transport.
          Object.assign(state, previous, { uncertainStart: false });
          throw error;
        }
        return post("grpc-sessions", body);
      });
      state.startRecoveryId = snapshot(value).id;
      try {
        current();
      } catch (e) {
        state.lateResult = value;
        throw e;
      }
      apply(value);
      state.uncertainStart = false;
      try {
        await persist();
      } catch (e) {
        state.uncertainStart = true;
        throw e;
      }
      state.notice =
        "已收到本机创建回执；手动刷新读取流。不自动重连，不保证远端业务恰好一次。";
    });
  }
  async function poll() {
    if (state.uncertainStart && state.creationIntentId) {
      return operation("refresh", async (current) => {
        const receipt = await get(
          "grpc-creation-intents/" +
            encodeURIComponent(state.creationInstanceId) +
            "/" +
            encodeURIComponent(state.creationIntentId),
        );
        current();
        if (
          !receipt ||
          receipt.instanceId !== state.creationInstanceId ||
          receipt.intentId !== state.creationIntentId ||
          receipt.definitionId !== state.definitionId ||
          receipt.retry_safe !== false
        )
          throw Error("gRPC创建意图回执不匹配，禁止重放");
        if (
          receipt.phase !== "created" ||
          !receipt.sessionId ||
          !receipt.session
        )
          throw Error("gRPC创建结果尚不可确认，禁止重放或重建");
        snapshot(receipt.session, receipt.sessionId);
        state.startRecoveryId = receipt.sessionId;
        apply(receipt.session, receipt.sessionId);
        state.uncertainStart = false;
        try {
          await persist();
        } catch (error) {
          state.uncertainStart = true;
          throw error;
        }
        state.notice =
          "已只读恢复本机创建回执；未重新创建或发送，不保证远端业务结果。";
      });
    }
    const id = state.sessionId || state.startRecoveryId;
    if (!id) throw Error("请输入原会话ID；没有创建回执时不能猜测或重建连接");
    if (
      state.uncertainStart &&
      state.startRecoveryId &&
      id !== state.startRecoveryId
    )
      throw Error("须读取原创建回执的会话ID，不能以其他会话消除未知创建标记");
    return operation(
      "refresh",
      async (current) => {
        const value = await get("grpc-sessions/" + encodeURIComponent(id));
        current();
        apply(value, id);
        const recoveredOperation = recoverOwnerOperation(value);
        const recoveredStart =
          state.uncertainStart && state.startRecoveryId === id;
        if (recoveredStart) state.uncertainStart = false;
        try {
          await persist();
        } catch (error) {
          if (recoveredStart) state.uncertainStart = true;
          if (recoveredOperation) add(state.uncertainSessions, id);
          throw error;
        }
        state.notice =
          (recoveredStart
            ? "已按原创建回执ID只读恢复本地会话；未重新创建流。"
            : "只读刷新；") +
          (recoveredOperation
            ? "已核对原操作的本机回执，未重发；远端业务结果仍未知。"
            : "未知发送标记保持，不代表远端业务成功。") +
          "终态记录状态与网络结果分别显示。";
      },
      id,
    );
  }
  async function transmit(kind) {
    check();
    requireNew();
    const s = state.session;
    if (
      !s ||
      s.id !== state.sessionId ||
      s.lifecycle !== "active" ||
      !s.streaming.request ||
      s.requestState !== "writable"
    )
      throw Error("当前请求流不可写，请先刷新核对");
    if (state.uncertainSessions.includes(s.id))
      throw Error("前次发送结果未知，不得重发或半关闭");
    if (s.requestMessages.some((m) => m.sendState === "pending"))
      throw Error("本地发送仍在等待回调/drain，请刷新");
    const body = kind === "send" ? { message: JSON.parse(state.message) } : {};
    let pendingOwnerOperation = null;
    if (options.ownerOperationReceipts) {
      const ledger = s.ownerOperations;
      if (
        !ledger ||
        !Number.isSafeInteger(ledger.sequence) ||
        ledger.sequence < 0 ||
        ledger.sequence >= Number.MAX_SAFE_INTEGER ||
        typeof ledger.instanceId !== "string"
      )
        throw Error("请先只读刷新，取得本机操作序列，不能猜测或重发");
      pendingOwnerOperation = {
        sessionId: s.id,
        instanceId: ledger.instanceId,
        operationId: String(ledger.sequence + 1) + ":" + crypto.randomUUID(),
        kind,
      };
      body.ownerOperation = {
        instanceId: pendingOwnerOperation.instanceId,
        operationId: pendingOwnerOperation.operationId,
      };
    }
    return operation(
      kind,
      async (current) => {
        add(state.uncertainSessions, s.id);
        state.pendingOwnerOperation = pendingOwnerOperation;
        const value = await persist(() => {
          try {
            current();
            options.assertCanSubmit?.();
            if (state.cancelPending || state.session?.lifecycle !== "active")
              throw Error("流已停止，本次操作未发送");
          } catch (error) {
            state.pendingOwnerOperation = null;
            state.uncertainSessions = state.uncertainSessions.filter(
              (id) => id !== s.id,
            );
            throw error;
          }
          return post(
            "grpc-sessions/" + encodeURIComponent(s.id) + "/" + kind,
            body,
          );
        });
        try {
          current();
        } catch (e) {
          state.lateResult = value;
          throw e;
        }
        // A concurrent cancellation owns the newer terminal snapshot and uncertainty.
        if (
          state.cancelPending ||
          state.persistenceProblems.includes(s.id) ||
          state.session?.lifecycle === "terminal"
        ) {
          state.lateResult = value;
          note();
          return;
        }
        apply(value, s.id);
        const unknown =
          value.requestMessages.some((m) =>
            ["unknown", "failed"].includes(m.sendState),
          ) ||
          (kind === "half-close" &&
            !["halfClosed", "halfClosing"].includes(value.requestState));
        if (pendingOwnerOperation) recoverOwnerOperation(value);
        if (!pendingOwnerOperation && !unknown)
          state.uncertainSessions = state.uncertainSessions.filter(
            (x) => x !== s.id,
          );
        try {
          await persist();
        } catch (e) {
          add(state.uncertainSessions, s.id);
          throw e;
        }
        state.notice =
          kind === "send"
            ? "仅收到本机发送快照；pending/accepted不是远端确认，勿重发同一业务消息。"
            : "已请求半关闭，仍须等待最终状态；不代表RPC成功。";
      },
      s.id,
    );
  }
  async function terminal(kind) {
    check();
    const id = state.sessionId;
    if (!id) throw Error("请输入原会话ID");
    if (state.cancelPending) return;
    if (state.pending && !["send", "half-close"].includes(state.pending.kind))
      throw Error("请等待当前操作结束");
    if (kind === "reconcile" && state.session?.lifecycle !== "terminal")
      throw Error("请先刷新核对终态");
    const token = {},
      version = state.revision,
      parallel = !!state.pending;
    if (!parallel) setBusy(true, kind);
    state.cancelPending = { id, token };
    state.sessionIdKnown = true;
    add(state.persistenceProblems, id);
    let storageFailed = false;
    try {
      const saving = persist();
      if (saving) await saving;
    } catch {
      storageFailed = true;
    }
    refresh();
    try {
      check();
      if (state.revision !== version || state.sessionId !== id)
        throw Error("视图已变化，终态操作未提交");
      const value = await post(
        "grpc-sessions/" + encodeURIComponent(id) + "/" + kind,
        {},
      );
      check();
      if (state.revision !== version || state.sessionId !== id) {
        state.lateResult = value;
        note();
        return;
      }
      const result = apply(value, id);
      if (result.lifecycle !== "terminal") throw Error("终态回执不完整");
      state.notice =
        (result.recordSaved
          ? "终态记录已确认保存。"
          : "流已终止，但记录尚未确认保存。") +
        "取消不能撤回远端操作；核对仅重试同一记录保存，不重放业务。";
      try {
        await persist();
      } catch {
        storageFailed = true;
      }
      if (storageFailed)
        state.notice += "恢复标记保存失败，刷新可能丢失证据，请保留回执。";
      return result;
    } catch (error) {
      add(state.persistenceProblems, id);
      note();
      try {
        check();
        if (state.revision === version)
          state.notice =
            "停止或保存结果未知；请只读核对。" +
            (storageFailed ? "恢复标记保存失败，刷新可能丢失证据。" : "");
      } catch {}
    } finally {
      if (state.cancelPending?.token === token) state.cancelPending = null;
      if (!state.pending) setBusy(false, kind);
      refresh();
    }
  }
  return {
    edit,
    start,
    poll,
    send: () => transmit("send"),
    halfClose: () => transmit("half-close"),
    cancel: () => terminal("cancel"),
    reconcile: () => terminal("reconcile"),
  };
}

export function encodeGrpcStreamEvidence(state) {
  return JSON.stringify({
    version: 1,
    definitionId: state.definitionId || "",
    sessionId: state.sessionId || "",
    sessionIdKnown: !!state.sessionIdKnown,
    uncertainStart: !!state.uncertainStart,
    startRecoveryId: state.startRecoveryId || "",
    creationIntentId: state.creationIntentId || "",
    creationInstanceId: state.creationInstanceId || "",
    pendingOwnerOperation: state.pendingOwnerOperation || null,
    uncertainSessions: state.uncertainSessions,
    persistenceProblems: state.persistenceProblems,
  });
}

export function readGrpcStreamEvidence(raw, state) {
  if (!raw) return;
  const value = JSON.parse(raw),
    validId = (x) => typeof x === "string" && /^[A-Za-z0-9_-]{0,200}$/.test(x);
  if (
    value.version !== 1 ||
    !validId(value.definitionId) ||
    !validId(value.sessionId) ||
    (value.startRecoveryId !== undefined && !validId(value.startRecoveryId)) ||
    [value.creationIntentId, value.creationInstanceId].some(
      (x) => x !== undefined && !validId(x),
    ) ||
    (value.pendingOwnerOperation != null &&
      (!validId(value.pendingOwnerOperation.sessionId) ||
        !validId(value.pendingOwnerOperation.instanceId) ||
        typeof value.pendingOwnerOperation.operationId !== "string" ||
        !/^[1-9][0-9]{0,15}:[a-f0-9-]{36}$/.test(
          value.pendingOwnerOperation.operationId,
        ) ||
        !["send", "half-close"].includes(value.pendingOwnerOperation.kind))) ||
    typeof value.sessionIdKnown !== "boolean" ||
    typeof value.uncertainStart !== "boolean" ||
    [value.uncertainSessions, value.persistenceProblems].some(
      (xs) =>
        !Array.isArray(xs) ||
        xs.length > 100 ||
        xs.some((x) => !validId(x) || !x),
    )
  )
    throw Error("无效恢复记录");
  for (const key of [
    "definitionId",
    "sessionId",
    "sessionIdKnown",
    "uncertainStart",
    "uncertainSessions",
    "persistenceProblems",
  ])
    state[key] = value[key];
  state.startRecoveryId = value.startRecoveryId || "";
  state.creationIntentId = value.creationIntentId || "";
  state.creationInstanceId = value.creationInstanceId || "";
  state.pendingOwnerOperation = value.pendingOwnerOperation || null;
  state.notice = "已恢复操作标记；请显式读取会话核对，不会自动连接或重发。";
}

export function markGrpcEvidenceUnavailable(state) {
  state.uncertainStart = true;
  state.notice = "无法读取恢复标记，新连接已阻止；请核对原会话，不会自动重试。";
}
