import { isDeepStrictEqual } from "node:util";
import {
  socketIOCombinations,
  socketIOModelReference,
  socketIOReferenceModelId,
  validateSocketIOExampleSchema,
} from "../public/socketio-example-schema.js";
import {
  socketIOBinaryFormat,
  socketIOMessageArguments,
} from "../public/socketio-payload.js";
import { readNativeGrpcMetadata } from "./apipost-grpc-metadata.mjs";
import {
  normalizeSocketIODefinition,
  validateSocketIOEvent,
} from "./socketio.mjs";
import { snapshotSocketIOStep } from "./socketio-plan.mjs";
import { normalizeGrpcDefinition, inspectGrpcSchema } from "./grpc.mjs";
import { snapshotGrpcStep } from "./grpc-plan.mjs";

const socketIOMessageFormats = {
  text: "Text",
  json: "JSON",
  base64: "Base64",
  hexadecimal: "Hexadecimal",
};

function defaultGrpcClipboardResponses(response) {
  if (response === undefined || isDeepStrictEqual(response, { example: [] }))
    return true;
  if (!Array.isArray(response?.example)) return false;
  const names =
    response.example[0]?.expect?.name === "成功"
      ? ["成功", "失败"]
      : ["Success", "Failure"];
  const expected = {
    example: ["200", "404"].map((code, index) => ({
      example_id: String(index + 1),
      expect: {
        code,
        name: names[index],
        content_type: "json",
        is_default: index ? -1 : 1,
        mock: "",
        schema: { type: "object", properties: {} },
        sleep: 0,
        verify_type: "schema",
      },
      headers: [],
      raw: "",
      raw_parameter: [],
    })),
  };
  return isDeepStrictEqual(response, expected);
}

export function parseNativeGrpcMessage(raw, fail) {
  if (raw.includes("{{")) fail("gRPC消息模板");
  if (!raw.trim()) return null;
  let value;
  try {
    value = JSON.parse(raw);
  } catch {
    fail("gRPC消息JSON");
  }
  let count = 0;
  const check = (x, depth = 0) => {
    if (++count > 10000 || depth > 32) fail("gRPC消息结构");
    if (
      typeof x === "number" &&
      (!Number.isFinite(x) || (Number.isInteger(x) && !Number.isSafeInteger(x)))
    )
      fail("gRPC消息精确数字");
    if (x && typeof x === "object")
      for (const [k, v] of Object.entries(x)) {
        if (["__proto__", "prototype", "constructor"].includes(k))
          fail("gRPC消息保留字段");
        check(v, depth + 1);
      }
  };
  check(value);
  if (!value || typeof value !== "object" || Array.isArray(value))
    fail("gRPC消息对象");
  return value;
}

function normalizeNativeSocketIOSchema(schema, resolveModelId, depth = 0) {
  if (
    !schema ||
    typeof schema !== "object" ||
    Array.isArray(schema) ||
    depth > 24
  )
    return schema;
  const next = { ...schema };
  if (
    schema.properties &&
    typeof schema.properties === "object" &&
    !Array.isArray(schema.properties)
  ) {
    const placeholders = new Set();
    const fields = [];
    for (const [key, field] of Object.entries(schema.properties)) {
      if (
        /^[a-f0-9]{10,24}$/.test(key) &&
        isDeepStrictEqual(field, { "x-tmp-properties": true })
      )
        placeholders.add(key);
      else
        fields.push([
          key,
          normalizeNativeSocketIOSchema(field, resolveModelId, depth + 1),
        ]);
    }
    next.properties = Object.fromEntries(fields);
    for (const key of ["required", "x-schema-orders"])
      if (Array.isArray(schema[key]) && placeholders.size)
        next[key] = schema[key].filter((name) => !placeholders.has(name));
  }
  const refs = schema["x-schema-refs"];
  if (
    resolveModelId &&
    refs &&
    typeof refs === "object" &&
    !Array.isArray(refs)
  )
    next["x-schema-refs"] = Object.fromEntries(
      Object.entries(refs).map(([slot, reference]) => {
        const sourceId = socketIOReferenceModelId(reference);
        const targetId = sourceId && resolveModelId(sourceId);
        return [
          slot,
          targetId
            ? { ...reference, ...socketIOModelReference(targetId) }
            : reference,
        ];
      }),
    );
  if (schema.items !== undefined)
    next.items = normalizeNativeSocketIOSchema(
      schema.items,
      resolveModelId,
      depth + 1,
    );
  for (const key of socketIOCombinations)
    if (Array.isArray(schema[key]))
      next[key] = schema[key].map((branch) =>
        normalizeNativeSocketIOSchema(branch, resolveModelId, depth + 1),
      );
  return next;
}

function socketIOResponseExample(response, resolveModelId) {
  if (
    !response ||
    typeof response !== "object" ||
    Array.isArray(response) ||
    Object.keys(response).some(
      (key) => !["mode", "raw", "raw_parameter", "raw_schema"].includes(key),
    ) ||
    !["text", "json", "binary"].includes(response.mode) ||
    (response.raw_parameter !== undefined &&
      !isDeepStrictEqual(response.raw_parameter, []))
  )
    return null;
  const body = response.raw ?? "";
  if (typeof body !== "string" || !body.isWellFormed() || body.includes("{{"))
    return null;
  const schema = normalizeNativeSocketIOSchema(
    response.raw_schema,
    resolveModelId,
  );
  if (schema !== undefined) {
    try {
      validateSocketIOExampleSchema(schema);
    } catch {
      return null;
    }
  }
  return {
    format: { text: "Text", json: "JSON", binary: "Binary" }[response.mode],
    body,
    ...(schema && !isDeepStrictEqual(schema, { type: "object" })
      ? { schema }
      : {}),
  };
}

export function prepareExtendedProtocol(
  node,
  {
    resource,
    text,
    no,
    keys,
    fail,
    noInherited,
    noHTTPExtras,
    rawBody,
    handshake,
    clipboard,
    resolveSocketIOModelId,
  },
) {
  if (Buffer.byteLength(JSON.stringify(node)) > 1024 * 1024)
    fail("扩展协议来源超过1MiB");
  const definitions = [],
    plans = [],
    notes = [];
  let editor;
  const plan = (suffix, name, step) =>
    plans.push({
      id: resource("native-message-plan", suffix),
      name: "导入消息 / " + name,
      description:
        "从原生已保存协议消息生成的单次冻结执行入口；不是原版执行计划或既有运行结果，不自动执行。",
      steps: [step],
    });
  if (node.target_type === "socketio") {
    keys(
      node.request ?? {},
      ["header", "query", "cookie", "event"],
      "Socket.IO请求",
    );

    no(node.request.query?.parameter, "Socket.IO Query");
    keys(
      node.config ?? {},
      [
        "certificate_verification",
        "reconnect_num",
        "reconnect_time",
        "shake_hands_path",
        "shake_hands_timeout",
        "socket_version",
      ],
      "Socket.IO配置",
    );
    const c = node.config;
    if (
      ![-1, 1].includes(c.certificate_verification) ||
      c.reconnect_num !== 5 ||
      c.reconnect_time !== 5000 ||
      c.shake_hands_timeout !== 0 ||
      !["v2", "v4"].includes(c.socket_version)
    )
      fail("Socket.IO非默认配置/版本");
    if (![-1, 1].includes(node.ack) || typeof node.msg_data !== "string")
      fail("Socket.IO消息设置");
    if (node.active_id !== undefined)
      text(node.active_id, "Socket.IO所选消息", 200);
    if (node.url?.includes("{{")) fail("Socket.IO地址模板");
    if (node.msg_data) validateSocketIOEvent(node.msg_data);
    const listeners = node.request.event ?? {};
    keys(listeners, ["parameter"], "Socket.IO监听事件");
    const rows = listeners.parameter ?? [];
    if (!Array.isArray(rows) || rows.length > 100) fail("Socket.IO监听事件");
    const listenerIds = new Set();
    const listenerRows = rows.map((row) => {
      const label = "Socket.IO监听事件行";
      keys(
        row,
        [
          "description",
          "field_type",
          "is_checked",
          "key",
          "not_null",
          "param_id",
          "schema",
          "value",
        ],
        label,
      );
      const id = text(row.param_id, label + "ID", 200);
      if (
        !id ||
        listenerIds.has(id) ||
        !["1", "-1"].includes(row.value) ||
        row.is_checked !== 1 ||
        row.not_null !== 1 ||
        row.field_type !== "string" ||
        !isDeepStrictEqual(row.schema, { type: "string" })
      )
        fail(label);
      listenerIds.add(id);
      const name = text(row.key, label + "名称", 512);
      validateSocketIOEvent(name);
      return {
        name,
        enabled: row.value === "1",
        description: text(row.description ?? "", label + "说明", 8192),
      };
    });
    const definition = normalizeSocketIODefinition({
      ...(handshake ? { handshake } : {}),
      id: resource("socketio", node.target_id),
      name: node.name,
      url: text(node.url, "Socket.IO地址", 8192),
      path: c.shake_hands_path,
      events: listenerRows.filter((row) => row.enabled).map((row) => row.name),
      version: Number(c.socket_version.slice(1)),
      transport: "auto",
    });
    definitions.push(definition);
    if (!Array.isArray(node.message) || node.message.length > 100)
      fail("Socket.IO消息列表");
    const ids = new Set();
    const messages = [];
    for (const m of node.message) {
      const label = clipboard ? "剪贴板 Socket.IO 消息" : "Socket.IO消息";
      keys(m, ["name", "param_id", "request", "response"], label);
      if (typeof m.param_id !== "string" || ids.has(m.param_id))
        fail(label + " ID");
      ids.add(m.param_id);
      if (!Object.hasOwn(socketIOMessageFormats, m.request?.mode))
        fail("Socket.IO正文模式");
      const format = socketIOMessageFormats[m.request.mode];
      const wireBody = socketIOBinaryFormat(format)
        ? { ...m.request, mode: "text" }
        : m.request;
      const body = rawBody(wireBody, "Socket.IO正文") ?? "";
      const name = text(m.name, "消息名称", 200);
      if (clipboard) {
        keys(m.request, ["mode", "raw", "raw_parameter", "raw_schema"], label);
        no(m.request.raw_parameter, label + "参数生成规则");
      }
      let requestSchema = normalizeNativeSocketIOSchema(
        m.request.raw_schema,
        resolveSocketIOModelId,
      );
      if (requestSchema !== undefined) {
        try {
          validateSocketIOExampleSchema(requestSchema);
        } catch {
          if (clipboard) fail(label + " Schema");
          requestSchema = undefined;
        }
        if (isDeepStrictEqual(requestSchema, { type: "object" }))
          requestSchema = undefined;
      }
      const response = socketIOResponseExample(
        m.response,
        resolveSocketIOModelId,
      );
      if (clipboard && !response && m.response !== undefined)
        fail(label + "响应示例");
      messages.push({
        name,
        format,
        body,
        ...(requestSchema ? { requestSchema } : {}),
        ...(response &&
        (response.body || response.format !== "Text" || response.schema)
          ? { response }
          : {}),
      });
      if (clipboard) continue;
      const step = snapshotSocketIOStep({
        id: resource("native-message-step", node.target_id + ":" + m.param_id),
        type: "socketio",
        socketio: {
          definition,
          timeoutMs: 5000,
          commands: [
            {
              type: "emit",
              event: node.msg_data || "message",
              args: socketIOMessageArguments(format, body),
              ...(node.ack === 1 ? { ackTimeoutMs: 3000 } : {}),
            },
          ],
        },
      });
      plan(node.target_id + ":" + m.param_id, node.name + " / " + name, step);
    }
    if (
      listenerRows.length ||
      messages.some((message) => message.requestSchema || message.response) ||
      (clipboard && (messages.length || node.msg_data || node.ack === 1))
    )
      editor = {
        messages,
        activeMessage: Math.max(
          0,
          node.message.findIndex((m) => m.param_id === node.active_id),
        ),
        event: node.msg_data,
        expectAck: node.ack === 1,
        ...(listenerRows.length ? { listenerRows } : {}),
      };
    return { socketio: definitions, grpc: [], plans, editor };
  }
  keys(node.request ?? {}, ["description"], "gRPC资源请求");
  if (clipboard) no(node.request?.description, "剪贴板 gRPC 描述");
  if (
    !Array.isArray(node.protos) ||
    !node.protos.length ||
    node.protos.length > 20
  )
    fail("gRPC Proto列表");
  if (clipboard && node.protos.length !== 1) fail("剪贴板 gRPC Proto 列表");
  const protoIds = new Set(),
    methodIds = new Set();
  for (const proto of node.protos) {
    keys(
      proto,
      [
        "include_dirs",
        "include_files",
        "proto_content",
        "proto_id",
        "proto_is_cloud",
        "proto_name",
        "proto_path",
        "services",
        "url",
      ],
      "gRPC Proto",
    );
    if (typeof proto.proto_id !== "string" || protoIds.has(proto.proto_id))
      fail("gRPC Proto ID");
    protoIds.add(proto.proto_id);
    no(proto.include_dirs, "gRPC文件系统依赖目录");
    no(proto.include_files, "gRPC外部依赖文件");
    no(proto.proto_path, "gRPC文件系统路径");
    if (proto.proto_is_cloud !== -1) fail("gRPC云端Proto");
    no(proto.url, "gRPC共享端点");
    const content = text(proto.proto_content, "gRPC内联Proto"),
      schema = inspectGrpcSchema({ proto: content });
    if (!Array.isArray(proto.services) || proto.services.length > 100)
      fail("gRPC服务列表");
    if (clipboard && proto.services.length !== 1) fail("剪贴板 gRPC 服务列表");
    const serviceIds = new Set();
    for (const service of proto.services) {
      keys(service, ["service_id", "service_name", "methods"], "gRPC服务");
      if (
        typeof service.service_id !== "string" ||
        serviceIds.has(service.service_id)
      )
        fail("gRPC服务ID");
      serviceIds.add(service.service_id);
      const known = schema.services.find(
        (s) => s.name === service.service_name,
      );
      if (
        !known ||
        !Array.isArray(service.methods) ||
        service.methods.length > 100
      )
        fail("gRPC服务");
      if (clipboard && service.methods.length !== 1)
        fail("剪贴板 gRPC 方法列表");
      const names = new Set();
      for (const method of service.methods) {
        keys(
          method,
          [
            "grpc_method_id",
            "name",
            "reconnect_num",
            "request",
            "request_stream",
            "response",
            "response_stream",
            "ssl",
            "tls",
            "url",
          ],
          "gRPC方法",
        );
        if (
          typeof method.grpc_method_id !== "string" ||
          methodIds.has(method.grpc_method_id) ||
          names.has(method.name)
        )
          fail("gRPC方法ID");
        methodIds.add(method.grpc_method_id);
        names.add(method.name);
        const actual = known.methods.find((m) => m.name === method.name);
        if (
          !actual ||
          ![-1, 1].includes(method.request_stream) ||
          ![-1, 1].includes(method.response_stream) ||
          actual.requestStream !== (method.request_stream === 1) ||
          actual.responseStream !== (method.response_stream === 1)
        )
          fail("gRPC流类型与Proto不匹配");
        const secure = method.tls === 1 && method.ssl === 1;
        if (
          (!secure && (method.ssl !== -1 || method.tls !== -1)) ||
          method.reconnect_num !== 0
        )
          fail("gRPC TLS/重连配置；TLS须开启证书验证");
        if (secure)
          notes.push(
            service.service_name +
              "/" +
              method.name +
              "：按TLS声明强制证书验证；全局CA/客户端证书不导入，必要时显式传入运行时PEM",
          );
        keys(method.request ?? {}, ["message", "metadata"], "gRPC方法请求");
        keys(method.request.metadata ?? {}, ["parameter"], "gRPC Metadata");
        const { requiredMetadata, metadataRows } = readNativeGrpcMetadata(
          method.request.metadata.parameter,
          { clipboard },
        );
        const messages = method.request.message;
        if (!Array.isArray(messages) || messages.length > 100)
          fail("gRPC消息列表");
        if (clipboard && !defaultGrpcClipboardResponses(method.response))
          fail("剪贴板 gRPC 响应示例");
        const messageIds = new Set(),
          parsed = [];
        for (const message of messages) {
          keys(
            message,
            ["name", "param_id", "raw", "raw_parameter"],
            "gRPC消息",
          );
          if (
            typeof message.param_id !== "string" ||
            messageIds.has(message.param_id)
          )
            fail("gRPC消息ID");
          messageIds.add(message.param_id);
          no(message.raw_parameter, "gRPC参数生成规则");
          parsed.push(
            parseNativeGrpcMessage(text(message.raw, "gRPC消息"), fail),
          );
        }
        const endpoint = text(method.url, "gRPC端点", 8192);
        if (!endpoint) {
          if (parsed.some((v) => v !== null)) fail("有消息但无gRPC端点");
          continue;
        }
        if (endpoint.includes("{{") || endpoint.includes("://"))
          fail("gRPC端点模板/前缀");
        const definition = normalizeGrpcDefinition({
          ...(requiredMetadata === undefined ? {} : { requiredMetadata }),
          id: resource("grpc", node.target_id + ":" + method.grpc_method_id),
          name: node.name + " / " + service.service_name + "/" + method.name,
          target: (secure ? "grpcs://" : "grpc://") + endpoint,
          proto: content,
          ...(clipboard ? { protoName: proto.proto_name } : {}),
          service: service.service_name,
          method: method.name,
          timeoutMs: 5000,
        });
        definitions.push(definition);
        if (clipboard) {
          if (messages.length || metadataRows.length)
            editor = {
              grpcMessages: [
                {
                  service: definition.service,
                  method: definition.method,
                  messages: messages.map(({ name, raw }) => ({
                    name: text(name, "gRPC消息名称", 200),
                    body: raw,
                  })),
                  ...(metadataRows.length ? { metadataRows } : {}),
                },
              ],
            };
          continue;
        }
        if (actual.requestStream) {
          notes.push(
            service.service_name +
              "/" +
              method.name +
              "：原版当前不支持客户端/双向流调用；定义与消息仅保留，不生成发送计划，不猜测消息顺序。",
          );
          continue;
        }
        if (parsed.every((v) => v === null)) continue;
        if (parsed.some((v) => v === null)) fail("gRPC空消息混排");
        // Native message tabs are saved alternatives for unary calls, not a stream.

        for (let i = 0; i < parsed.length; i++) {
          const suffix =
            node.target_id +
            ":" +
            method.grpc_method_id +
            ":" +
            messages[i].param_id;
          const step = snapshotGrpcStep({
            id: resource("native-message-step", suffix),
            type: "grpc",
            grpc: { definition, messages: [parsed[i]] },
          });
          plan(
            suffix,
            definition.name +
              " / " +
              text(messages[i].name, "gRPC消息名称", 200),
            step,
          );
        }
      }
    }
  }
  if (definitions.length > 100 || plans.length > 1000) fail("gRPC导入数量");
  return { socketio: [], grpc: definitions, plans, notes, editor };
}
