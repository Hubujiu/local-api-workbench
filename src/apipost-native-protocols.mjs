import { redactNativeGrpcMetadata } from "./apipost-grpc-metadata.mjs";
import { nativeProtocolHandshake } from "./apipost-protocol-handshake.mjs";
import { prepareExtendedProtocol } from "./apipost-extended-protocols.mjs";
import { normalizeProtocol } from "./protocol-definitions.mjs";
const types = new Set([
  "websocket2",
  "socket",
  "socket_method",
  "sse",
  "socketio",
  "grpc",
]);
export const isApipostNativeProtocol = (type) => types.has(type);
const object = (x) => x && typeof x === "object" && !Array.isArray(x);
const empty = (x) =>
  x == null ||
  x === "" ||
  (Array.isArray(x) && !x.length) ||
  (object(x) && !Object.keys(x).length);
function fail(label) {
  throw Error(
    "Apipost原生协议暂不支持或无效: " + label + "；不会静默丢弃执行语义",
  );
}
function text(x, label, max = 65536) {
  if (typeof x !== "string" || !x.isWellFormed() || Buffer.byteLength(x) > max)
    fail(label);
  return x;
}
function no(value, label) {
  if (!empty(value)) fail(label);
}
function keys(value, allowed, label) {
  if (!object(value) || Object.keys(value).some((k) => !allowed.includes(k)))
    fail(label);
}
function noTasks(request, label) {
  no(request?.pre_tasks, label + "前置任务");
  no(request?.post_tasks, label + "后置任务");
}
function noAuth(request) {
  if (request?.auth && !["inherit", "noauth"].includes(request.auth.type))
    fail("认证需显式运行时提供");
}
function noInherited(request) {
  if (request !== undefined)
    keys(
      request,
      [
        "auth",
        "header",
        "query",
        "cookie",
        "restful",
        "body",
        "pre_tasks",
        "post_tasks",
      ],
      "协议继承配置",
    );
  no(request?.body?.raw, "继承正文");
  noTasks(request, "继承");
  noAuth(request);
  for (const k of ["header", "query", "cookie", "restful", "body"])
    no(request?.[k]?.parameter, "继承" + k);
}
function urlQuery(node) {
  const value = text(node.url, "URL", 8192);
  if (value.includes("{{")) fail("URL模板");
  let url;
  try {
    url = new URL(value);
  } catch {
    fail("URL");
  }
  const query = node.request?.query;
  if (query !== undefined)
    keys(query, ["parameter", "query_add_equal"], "Query");
  if (query?.query_add_equal !== undefined && query.query_add_equal !== 1)
    fail("Query等号策略");
  const rows = query?.parameter ?? [];
  if (!Array.isArray(rows) || rows.length > 1000) fail("Query行");
  // Consume the exact URL mirror as a multiset; append only additional rows.
  const mirrors = new Map();
  for (const [k, v] of url.searchParams) {
    const key = JSON.stringify([k, v]);
    mirrors.set(key, (mirrors.get(key) || 0) + 1);
  }
  for (const row of rows) {
    keys(
      row,
      [
        "description",
        "field_type",
        "is_checked",
        "key",
        "not_null",
        "param_id",
        "value",
      ],
      "Query行",
    );
    const k = text(row.key ?? "", "Query键", 8192),
      v = text(row.value ?? "", "Query值", 8192);
    if (!k) continue;
    if (row.is_checked !== undefined && row.is_checked !== 1)
      fail("停用Query行");
    if (k.includes("{{") || v.includes("{{")) fail("Query模板");
    const key = JSON.stringify([k, v]),
      count = mirrors.get(key) || 0;
    if (count) mirrors.set(key, count - 1);
    else {
      const encoded = new URLSearchParams([[k, v]]).toString();
      url.search += (url.search ? "&" : "?") + encoded;
    }
  }
  return url.href;
}
function noHTTPExtras(request) {
  noAuth(request);
  noTasks(request, "协议");
  for (const k of ["header", "cookie", "restful"]) {
    if (request?.[k] !== undefined)
      keys(
        request[k],
        k === "cookie" ? ["parameter", "cookie_encode"] : ["parameter"],
        k + "配置",
      );
    no(request?.[k]?.parameter, k + "参数");
  }
}
function rawBody(body, label, textVariables = false) {
  if (!object(body)) fail(label);
  if (
    !["text", "raw", "json", "xml", "html", "javascript", "none"].includes(
      body.mode,
    )
  )
    fail(label + "模式");
  if (body.mode === "none") {
    no(body.raw, label);
    no(body.parameter, label);
    return undefined;
  }
  no(body.binary, label + "二进制");
  const rows = body.parameter ?? [];
  if (!Array.isArray(rows) || rows.some((r) => !object(r) || r.key || r.value))
    fail(label + "结构参数");
  const raw = text(body.raw ?? "", label);
  if (raw.includes("{{") && !textVariables) fail(label + "模板");
  return raw;
}
// Native adapters deliberately accept a narrower name vocabulary than the
// canonical runtime's own-key lookup. Dots/hyphens are names, not traversal or
// operators. normalizeProtocol remains the final delimiter/size validator.
function textTemplateMode(raw, label) {
  if (!raw?.includes("{{")) return {};
  let offset = 0;
  while (offset < raw.length) {
    const start = raw.indexOf("{{", offset);
    if (start < 0) break;
    const end = raw.indexOf("}}", start + 2);
    if (end < 0) fail(label + "变量占位符格式");
    const name = raw.slice(start + 2, end).trim();
    if (
      !/^[\p{L}\p{M}\p{N}_.-]{1,200}$/u.test(name) ||
      ["__proto__", "prototype", "constructor"].includes(name)
    )
      fail(label + "变量名称（仅整键文本替换）");
    offset = end + 2;
  }
  return { templateMode: "variables" };
}
export function prepareNativeProtocols(
  source,
  resource,
  { clipboard, resolveSocketIOModelId } = {},
) {
  const nodes = source.apis,
    native = nodes.filter((n) => types.has(n?.target_type));
  const wireTabEditors = {},
    tcpWorkspaces = {};
  if (!native.length)
    return {
      nodes,
      protocols: [],
      sources: [],
      socketio: [],
      grpc: [],
      plans: [],
      protocolSettings: {},
    };
  if (native.length > 1000) fail("资源数量");
  const ids = new Map();
  for (const n of nodes) {
    if (!object(n) || typeof n.target_id !== "string" || ids.has(n.target_id))
      fail("资源ID");
    ids.set(n.target_id, n);
  }
  const protocols = [],
    sources = [],
    socketio = [],
    grpc = [],
    plans = [];
  const folder = (node) => {
    const names = [],
      seen = new Set([node.target_id]);
    let id = node.parent_id;
    while (id && id !== "0") {
      if (seen.has(id) || seen.size > 30) fail("父目录环");
      seen.add(id);
      const parent = ids.get(id);
      if (!parent || !["folder", "socket"].includes(parent.target_type))
        fail("父目录");
      if (
        clipboard &&
        parent.target_type === "socket" &&
        (node.target_type !== "socket_method" || id !== node.parent_id)
      )
        fail("剪贴板 TCP 父子关系");
      if (parent.target_type === "folder") noInherited(parent.request);
      if (!clipboard || parent.target_type === "folder")
        names.unshift(text(parent.name, "目录名称", 200));
      id = parent.parent_id;
    }
    return names.join("/");
  };
  noInherited(source.global?.global_param);
  for (const node of native) {
    keys(
      node,
      [
        "target_id",
        "target_type",
        "project_id",
        "name",
        "parent_id",
        "sort",
        "version",
        "status",
        "mark_id",
        "method",
        "url",
        "description",
        "tags",
        "attribute_info",
        "is_locked",
        "is_exampled",
        "is_socket",
        "protocol",
        "request",
        "response",
        "config",
        "message",
        "ack",
        "msg_data",
        "protos",
        ...(node.target_type === "socketio"
          ? ["active_id", "children", "is_changed", "has_changed"]
          : []),
      ],
      "资源字段",
    );
    for (const flag of ["is_changed", "has_changed"])
      if (node[flag] !== undefined && node[flag] !== -1) fail("资源变更状态");
    no(node.children, "资源子项");
    if (node.project_id !== undefined && node.project_id !== source.project_id)
      fail("项目身份");
    no(node.tags, "标签");
    no(node.attribute_info, "属性");
    const name = text(node.name, "名称", 200),
      path = folder(node),
      request = node.request ?? {};
    const organization = clipboard ? { ...clipboard(node), folder: path } : {};
    if (clipboard) {
      no(node.response, "剪贴板协议响应示例");
      if (node.target_type !== "socket") no(node.description, "剪贴板协议描述");
    }
    if (!["websocket2", "socketio"].includes(node.target_type)) {
      no(node.config, "非WebSocket配置");
      no(node.message, "非WebSocket消息");
    } else if (node.method !== undefined && node.method !== "")
      fail("WebSocket方法");
    const sourceNotes = [];
    const sourceCopy = structuredClone(node);
    if (node.target_type === "grpc" && redactNativeGrpcMetadata(sourceCopy))
      sourceNotes.push(
        "原版gRPC已启用metadata在观察样本中未上线路；仅迁移名称声明并删除所有源值，须显式运行时重绑定；不复现忽略metadata的行为",
      );
    // Inactive provider editors can contain credentials; never retain them.
    if (sourceCopy.request?.auth)
      sourceCopy.request.auth = { type: sourceCopy.request.auth.type };
    const add = (suffix, definition) => {
      const saved = normalizeProtocol({
        id: resource("protocol", suffix),
        name,
        folder: path,
        ...organization,
        ...definition,
      });
      protocols.push(saved);
      return saved;
    };
    if (["socketio", "grpc"].includes(node.target_type)) {
      const handshake =
        node.target_type === "socketio"
          ? nativeProtocolHandshake(request, sourceCopy, "socketio")
          : undefined;
      const extended = prepareExtendedProtocol(node, {
        handshake,
        resource,
        text,
        no,
        keys,
        fail,
        noInherited,
        noHTTPExtras,
        rawBody,
        resolveSocketIOModelId,
        ...(clipboard ? { clipboard: true } : {}),
      });
      if (clipboard) {
        no(handshake?.requiredHeaders, "剪贴板握手绑定");
        const definitions = [...extended.socketio, ...extended.grpc];
        if (definitions.length !== 1) fail("剪贴板协议须包含一个已配置的端点");
        const definition = { ...definitions[0], ...organization, name };
        if (extended.editor) wireTabEditors[definition.id] = extended.editor;
        (node.target_type === "socketio" ? socketio : grpc).push(definition);
      } else {
        if (extended.editor)
          wireTabEditors[extended.socketio[0].id] = extended.editor;
        socketio.push(...extended.socketio);
        grpc.push(...extended.grpc);
      }
      plans.push(...extended.plans);
      sourceNotes.push(...(extended.notes || []));
    } else if (node.target_type === "socket") {
      keys(request, ["end_func", "timeout"], "TCP客户端");
      keys(request.end_func ?? {}, ["name", "option"], "TCP结束条件");
      if (request.end_func?.name !== "none" || !empty(request.end_func.option))
        fail("TCP结束条件");
      if (
        !Number.isInteger(request.timeout) ||
        request.timeout < 1 ||
        request.timeout > 30
      )
        fail("TCP超时");
      if (node.method !== "TCP") fail("TCP客户端类型");
      // Connection containers are retained as folders plus inert source metadata.
      const endpoint = text(node.url, "TCP地址", 8192);
      if (endpoint.includes("{{")) fail("TCP地址模板");
      let u;
      try {
        u = new URL("tcp://" + endpoint);
      } catch {
        fail("TCP地址");
      }
      if (
        !u.port ||
        u.username ||
        u.password ||
        u.pathname ||
        u.search ||
        u.hash
      )
        fail("TCP地址");
      if (clipboard) {
        const { id } = add(node.target_id, {
          type: "tcp",
          url: u.hostname.replace(/^\[|\]$/g, ""),
          port: Number(u.port),
          completion: "first-data",
          duration: request.timeout * 1000,
        });
        tcpWorkspaces[id] = {
          description: text(node.description ?? "", "TCP描述"),
        };
      }
    } else if (node.target_type === "socket_method") {
      keys(request, ["body", "configs", "post_tasks"], "TCP方法");
      noTasks(request, "TCP");
      const parent = ids.get(node.parent_id);
      if (parent?.target_type !== "socket") fail("TCP方法父客户端");
      if (node.method !== "TCP") fail("TCP方法类型");
      keys(request.configs ?? {}, ["charset", "func"], "TCP配置");
      if (request.configs.charset !== "utf8") fail("TCP字符集");
      keys(request.configs.func ?? {}, ["request", "response"], "TCP加工");
      no(request.configs.func.request, "TCP请求加工");
      no(request.configs.func.response, "TCP响应加工");
      const u = new URL("tcp://" + parent.url),
        message = rawBody(request.body, "TCP正文", true);
      const { id } = add(node.target_id, {
        type: "tcp",
        url: u.hostname.replace(/^\[|\]$/g, ""),
        port: Number(u.port),
        message: message ?? "",
        ...textTemplateMode(message, "TCP正文"),
        completion: "first-data",
        duration: parent.request.timeout * 1000,
      });
      if (clipboard)
        tcpWorkspaces[id] = {
          parentId: resource("protocol", parent.target_id),
        };
    } else if (node.target_type === "websocket2") {
      keys(request, ["header", "query", "cookie"], "WebSocket请求");
      noTasks(request, "WebSocket");
      const handshake = nativeProtocolHandshake(
        request,
        sourceCopy,
        "websocket",
      );
      if (clipboard) no(handshake?.requiredHeaders, "剪贴板握手绑定");
      keys(
        node.config ?? {},
        [
          "certificate_verification",
          "information_size",
          "reconnect_num",
          "reconnect_time",
          "shake_hands_timeout",
        ],
        "WebSocket配置",
      );
      const config = node.config;
      if (
        ![-1, 1].includes(config.certificate_verification) ||
        config.information_size !== 5 ||
        config.reconnect_num !== 5 ||
        config.reconnect_time !== 5000 ||
        config.shake_hands_timeout !== 0
      )
        fail("WebSocket非默认配置");
      if (
        !Array.isArray(node.message) ||
        (!clipboard && !node.message.length) ||
        node.message.length > 100
      )
        fail("WebSocket消息");
      const seen = new Set();
      const messages = [];
      const connection = {
        type: "websocket",
        ...(handshake ? { handshake } : {}),
        url: urlQuery(node),
      };
      for (const message of node.message) {
        keys(
          message,
          ["param_id", "name", "request", "response"],
          "WebSocket消息",
        );
        if (typeof message.param_id !== "string" || seen.has(message.param_id))
          fail("WebSocket消息ID");
        seen.add(message.param_id);
        const binary = ["base64", "hexadecimal"].includes(
          message.request?.mode,
        );
        let payload;
        if (binary) {
          // Native binary sends have a narrower literal-only contract than text.
          keys(message.request, ["mode", "raw"], "WebSocket二进制正文");
          payload = {
            encoding: message.request.mode === "base64" ? "base64" : "hex",
            data: text(message.request.raw, "WebSocket二进制正文"),
          };
          // add() runs normalizeProtocol, sharing the canonical strict codec and
          // decoded-size limit with every saved definition and transport.
        } else {
          payload = rawBody(message.request, "WebSocket正文", true);
          if (message.request.mode !== "text") fail("WebSocket消息模式");
        }
        const messageName = text(message.name, "消息名称", 200);
        const definition = {
          ...connection,
          message: payload ?? "",
          ...(!binary && (payload ?? "") === ""
            ? { sendEmptyMessage: true }
            : {}),
          ...(!binary ? textTemplateMode(payload, "WebSocket正文") : {}),
        };
        if (clipboard) {
          no(message.response?.raw, "剪贴板 WebSocket 响应示例");
          const { id } = messages.length
            ? normalizeProtocol(definition)
            : add(node.target_id, definition);
          messages.push({
            name: messageName,
            format: binary
              ? payload.encoding === "hex"
                ? "Hex"
                : "Base64"
              : "Text",
            body: binary ? payload.data : (payload ?? ""),
          });
          if (messages.length === 1) wireTabEditors[id] = { messages };
        } else {
          add(node.target_id + ":" + message.param_id, {
            ...definition,
            name: name + " / " + messageName,
          });
        }
      }
      if (clipboard && !messages.length) add(node.target_id, connection);
    } else {
      keys(
        request,
        [
          "auth",
          "body",
          "cookie",
          "header",
          "post_tasks",
          "pre_tasks",
          "query",
          "restful",
        ],
        "SSE请求",
      );
      noTasks(request, "SSE");
      if (request.restful !== undefined)
        keys(request.restful, ["parameter"], "SSE路径配置");
      no(request.restful?.parameter, "SSE路径参数");
      const handshake = nativeProtocolHandshake(request, sourceCopy, "sse");
      if (clipboard) no(handshake?.requiredHeaders, "剪贴板握手绑定");
      if (!["", "http/1.1", undefined].includes(node.protocol))
        fail("SSE协议版本");
      if (node.method !== undefined && !["GET", "POST"].includes(node.method))
        fail("SSE方法");
      const body = rawBody(request.body, "SSE正文", true);
      add(node.target_id, {
        type: "sse",
        ...(handshake ? { handshake } : {}),
        url: urlQuery(node),
        method: node.method,
        ...(body !== undefined ? { body } : {}),
        ...textTemplateMode(body, "SSE正文"),
      });
    }
    sources.push({
      id: resource("protocol-source", node.target_id),
      sourceProjectId: source.project_id,
      sourceTargetId: node.target_id,
      source: sourceCopy,
      notes: [
        ...sourceNotes,
        ...(["websocket2", "sse", "socketio"].includes(node.target_type) &&
        (sourceCopy.request?.header?.parameter?.some(
          (r) => r.value === undefined,
        ) ||
          sourceCopy.request?.cookie?.parameter?.length ||
          !["inherit", "noauth", undefined].includes(node.request?.auth?.type))
          ? [
              "握手凭据/未知Header源值已移除，执行前须显式提供运行时Headers；来源记录不可直接重放",
            ]
          : []),
        "原生协议受限迁移；源描述/响应示例与配置保留为惰性元数据，不执行。",
        "不导入认证编辑器中的停用提供方秘密；不自动继承Header/Cookie/认证/脚本。",
        "保持TLS校验与有界采集，不沿用无限握手或关闭证书校验；重连配置仅保留，不自动重连。",
        "TCP客户端超时转换为有界毫秒默认时限；固定计划冻结实际所选时限。",
      ],
    });
  }
  if (Buffer.byteLength(JSON.stringify(sources)) > 1024 * 1024)
    fail("来源元数据超过1MiB");
  return {
    protocols,
    sources,
    socketio,
    grpc,
    plans,
    protocolSettings: {
      ...(Object.keys(wireTabEditors).length ? { wireTabEditors } : {}),
      ...(Object.keys(tcpWorkspaces).length ? { tcpWorkspaces } : {}),
    },
    nodes: nodes.flatMap((n) =>
      !types.has(n.target_type)
        ? [n]
        : n.target_type === "socket" && !clipboard
          ? [
              {
                target_id: n.target_id,
                target_type: "folder",
                parent_id: n.parent_id,
                name: n.name,
                sort: n.sort,
                request: {},
              },
            ]
          : [],
    ),
  };
}
