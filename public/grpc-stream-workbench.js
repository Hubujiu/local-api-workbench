import { createGrpcStreamController } from "./grpc-stream-model.js";
export {
  createGrpcStreamState,
  createGrpcStreamController,
  invalidateGrpcStream,
} from "./grpc-stream-model.js";
import { uiHTML } from "./workbench-language.js";
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function renderGrpcStream(state, definitions = []) {
  const busy = !!(state.pending || state.cancelPending),
    disabled = busy ? "disabled" : "";
  return uiHTML`<section id="grpc-stream-workbench"><h2>gRPC 交互式流</h2><p>仅已保存的server/client/bidi流式定义；定义编辑与保存请使用上方面板。总期限与消息上限不续期。操作均显式执行，不自动重连或重发。</p><label>已保存定义<select id="grpc-stream-definition" ${disabled}><option value="">请选择</option>${definitions.map((d) => `<option value="${esc(d.id)}" ${d.id === state.definitionId ? "selected" : ""}>${esc(d.name)} · ${esc(d.service)} / ${esc(d.method)}</option>`).join("")}</select></label><label><input type="checkbox" id="grpc-stream-initialEnabled" ${state.initialEnabled ? "checked" : ""} ${disabled}>服务端流：创建时发送一条初始请求（client/bidi不得勾选）</label><label>初始请求 JSON<textarea id="grpc-stream-initialMessage" ${disabled}>${esc(state.initialMessage)}</textarea></label><details><summary>临时metadata与TLS（离开清空，不保存）</summary>${["metadata", "ca", "cert", "key"].map((k) => `<label>${esc(k)}<textarea id="grpc-stream-${k}" autocomplete="off" spellcheck="false" ${disabled}>${esc(state[k])}</textarea></label>`).join("")}</details><p>请求/响应正文及远端错误可能敏感，会进入终态历史。accepted仅指本机写入，非远端业务确认。</p><button id="grpc-stream-start" ${disabled} ${state.uncertainStart ? "disabled" : ""}>创建流（一次尝试）</button><label>原会话ID（手动恢复，不会创建连接）<input id="grpc-stream-sessionId" value="${esc(state.sessionId)}" ${disabled}></label><button id="grpc-stream-refresh" ${disabled}>只读刷新 / 恢复创建回执</button>${state.uncertainStart && state.creationIntentId ? uiHTML`<p>已保存创建意图。即使创建响应完全丢失，也可只读查询同一服务实例的本机回执；不会重建或重发。</p>` : ""}${state.uncertainStart && state.startRecoveryId ? uiHTML`<p>已保留原创建回执ID：${esc(state.startRecoveryId)}。只读刷新可核对恢复，不会创建新流。</p>` : ""}<p id="grpc-stream-status">${esc(state.session ? `${state.session.id} · ${state.session.lifecycle} · ${state.session.requestState} · 保存:${state.session.receiptState ?? "尚未终态"}` : "尚未核对会话")}</p><label>发送消息 JSON<textarea id="grpc-stream-message" ${disabled}>${esc(state.message)}</textarea></label><button id="grpc-stream-send" ${disabled} ${state.uncertainSessions.includes(state.sessionId) || state.uncertainStart || state.persistenceProblems.length ? "disabled" : ""}>发送一条新消息</button><button id="grpc-stream-half-close" ${disabled} ${state.uncertainSessions.includes(state.sessionId) || state.uncertainStart || state.persistenceProblems.length ? "disabled" : ""}>半关闭请求方向</button><button id="grpc-stream-cancel" ${state.cancelPending || (state.pending && !["send", "half-close"].includes(state.pending.kind)) ? "disabled" : ""}>取消并核对保存</button><button id="grpc-stream-reconcile" ${disabled}>终态记录保存核对（可能重试存储）</button><p id="grpc-stream-notice" role="status">${esc(state.notice)}</p>${state.uncertainStart ? uiHTML("<p>创建结果未知：不可直接重试，也不能凭定义认领；请保留迟到回执或原会话ID。</p>") : ""}${state.uncertainSessions.length ? uiHTML`<p>未知发送/半关闭：${esc(state.uncertainSessions.join("、"))}；刷新不会证明远端未执行。</p>` : ""}${state.persistenceProblems.length ? uiHTML`<p>停止/保存待核对：${esc(state.persistenceProblems.join("、"))}</p>` : ""}<pre id="grpc-stream-result">${esc(state.session ? JSON.stringify(state.session, null, 2) : "尚无会话回执")}</pre>${state.lateResult ? uiHTML`<details><summary>迟到回执（未认领，可能敏感）</summary><pre>${esc(JSON.stringify(state.lateResult, null, 2))}</pre></details>` : ""}</section>`;
}
export function bindGrpcStream(root, options) {
  const controller = createGrpcStreamController(options),
    q = (id) => root.querySelector("#grpc-stream-" + id),
    error = (e) => {
      try {
        options.assertCurrent();
        options.state.notice = e.message;
        options.onChange?.();
      } catch {}
    };
  for (const k of [
    "message",
    "initialMessage",
    "metadata",
    "ca",
    "cert",
    "key",
  ])
    if (q(k))
      q(k).oninput = () => {
        try {
          controller.edit(k, q(k).value);
        } catch (e) {
          error(e);
        }
      };
  if (q("sessionId"))
    q("sessionId").onchange = () => {
      try {
        controller.edit("sessionId", q("sessionId").value);
      } catch (e) {
        error(e);
      }
    };
  if (q("definition"))
    q("definition").onchange = () => {
      try {
        controller.edit("definitionId", q("definition").value);
      } catch (e) {
        error(e);
      }
    };
  if (q("initialEnabled"))
    q("initialEnabled").onchange = () => {
      try {
        controller.edit("initialEnabled", q("initialEnabled").checked);
      } catch (e) {
        error(e);
      }
    };
  for (const [id, fn] of Object.entries({
    start: controller.start,
    refresh: controller.poll,
    send: controller.send,
    "half-close": controller.halfClose,
    cancel: controller.cancel,
    reconcile: controller.reconcile,
  }))
    if (q(id)) q(id).onclick = () => Promise.resolve().then(fn).catch(error);
  return controller;
}
