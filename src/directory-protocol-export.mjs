import { isDeepStrictEqual } from "node:util";
import { apipostExportId, exportApipost } from "./apipost-export.mjs";
import { parseNativeGrpcMessage } from "./apipost-extended-protocols.mjs";
import { readNativeGrpcMetadata } from "./apipost-grpc-metadata.mjs";
import { apipostGrpcSource } from "./apipost-grpc-source.mjs";
import { grpcSource, inspectGrpcSchema } from "./grpc-schema.mjs";
import { socketIOListenerRows } from "../public/socketio-listeners.js";
import { validateExtendedProtocolEditor } from "./protocol-message-editors.mjs";

function unsupported(condition) {
  if (condition) throw Error("选中的协议设置超出本版本的 Apipost 导出范围");
}
const nativeId = (item, suffix) => apipostExportId("p", item.id + "/" + suffix);
const rows = (items = []) => ({
  parameter: items.map(([key, value]) => ({ key, value, is_checked: 1 })),
});
const nativeConfig = {
  certificate_verification: 1,
  reconnect_num: 5,
  reconnect_time: 5000,
  shake_hands_timeout: 0,
};

function grpcNode(definition, editor) {
  const input = grpcSource(definition);
  unsupported(!input.proto || input.schema);
  const source = apipostGrpcSource(input);
  const schema = inspectGrpcSchema(source);
  const service = schema.services.find(
    (item) => item.name === definition.service,
  );
  const method = service?.methods.find(
    (item) => item.name === definition.method,
  );
  unsupported(!method || definition.timeoutMs !== 5000);
  validateExtendedProtocolEditor("grpc", editor);
  const group = editor?.grpcMessages.find(
    (item) =>
      item.service === definition.service && item.method === definition.method,
  );
  unsupported(editor?.grpcMessages.some((item) => item !== group));
  const metadataRows =
    group?.metadataRows ??
    (definition.requiredMetadata || []).map((key) => ({
      key,
      description: "",
      enabled: true,
    }));
  const metadata = metadataRows.map(({ key, description, enabled }, index) => ({
    key,
    description,
    value: "",
    param_id: nativeId(definition, "metadata-" + index),
    field_type: "string",
    not_null: 1,
    is_checked: enabled ? 1 : -1,
    schema: { type: "string" },
  }));
  const required = readNativeGrpcMetadata(metadata, {
    clipboard: true,
  }).requiredMetadata;
  unsupported(
    !isDeepStrictEqual(required || [], definition.requiredMetadata || []),
  );
  const message = (group?.messages ?? []).map(({ name, body }, index) => {
    parseNativeGrpcMessage(body, (reason) => {
      throw Error(reason);
    });
    return {
      name,
      param_id: nativeId(definition, "message-" + index),
      raw: body,
      raw_parameter: [],
    };
  });
  const endpoint = new URL(definition.target);
  const secure = endpoint.protocol === "grpcs:" ? 1 : -1;
  const m = {
    grpc_method_id: nativeId(definition, "method"),
    name: method.name,
    url: endpoint.host,
    request_stream: method.requestStream ? 1 : -1,
    response_stream: method.responseStream ? 1 : -1,
    ssl: secure,
    tls: secure,
    reconnect_num: 0,
    request: { metadata: { parameter: metadata }, message },
  };
  return {
    target_type: "grpc",
    request: { description: "" },
    protos: [
      {
        proto_id: nativeId(definition, "proto"),
        proto_content: source.proto,
        proto_name: source.protoName || "main.proto",
        proto_path: "",
        proto_is_cloud: -1,
        include_dirs: [],
        include_files: [],
        url: "",
        services: [
          {
            service_id: nativeId(definition, "service"),
            service_name: service.name,
            methods: [m],
          },
        ],
      },
    ],
  };
}

function socketIONode(item, editor) {
  unsupported(
    (item.transport && item.transport !== "auto") || item.events === null,
  );
  validateExtendedProtocolEditor("socketio", editor);
  const listeners = socketIOListenerRows(item.events, editor?.listenerRows);
  unsupported(
    listeners.length > 100 ||
      listeners.some((row) => Buffer.byteLength(row.description) > 8192) ||
      editor?.messages.some(
        (row) =>
          row.format === "参数数组" ||
          row.body.includes("{{") ||
          row.response?.body.includes("{{"),
      ),
  );
  const body = (mode, raw, schema = { type: "object" }) => ({
    mode,
    raw,
    raw_parameter: [],
    raw_schema: schema,
  });
  const message = (editor?.messages ?? []).map((row, index) => ({
    name: row.name,
    param_id: nativeId(item, "message-" + index),
    request: body(row.format.toLowerCase(), row.body, row.requestSchema),
    response: body(
      row.response?.format.toLowerCase() ?? "text",
      row.response?.body ?? "",
      row.response?.schema,
    ),
  }));
  const event = {
    parameter: listeners.map((row, index) => ({
      key: row.name,
      description: row.description,
      value: row.enabled ? "1" : "-1",
      param_id: nativeId(item, "listener-" + index),
      field_type: "string",
      not_null: 1,
      is_checked: 1,
      schema: { type: "string" },
    })),
  };
  return {
    target_type: "socketio",
    url: item.url,
    method: "",
    msg_data: editor?.event ?? "",
    ack: editor?.expectAck ? 1 : -1,
    ...(message.length
      ? { active_id: message[editor.activeMessage].param_id }
      : {}),
    config: {
      ...nativeConfig,
      shake_hands_path: item.path,
      socket_version: "v" + (item.version || 4),
    },
    message,
    request: { header: rows(), query: rows(), cookie: rows(), event },
  };
}

function exportProtocol(kind, item, project, base) {
  unsupported(
    item.handshake || item.templateMode || (item.duration && kind !== "tcp"),
  );
  if (kind === "grpc")
    return [
      {
        ...base,
        ...grpcNode(item, project.settings.wireTabEditors?.[item.id]),
      },
    ];
  if (kind === "socketio")
    return [
      {
        ...base,
        ...socketIONode(item, project.settings.wireTabEditors?.[item.id]),
      },
    ];
  if (kind === "tcp") {
    unsupported(
      (item.completion && !["first-data", "end"].includes(item.completion)) ||
        (item.receiveEncoding && item.receiveEncoding !== "utf8") ||
        (item.message !== undefined && typeof item.message !== "string"),
    );
    const metadata = project.settings.tcpWorkspaces?.[item.id];
    const parentId = metadata?.parentId;
    const parent = parentId
      ? project.protocols.find((p) => p.id === parentId)
      : null;
    unsupported(parentId && !parent);
    const source = parent || item;
    const socketId = parent ? nativeId(parent, "target") : base.target_id;
    const client = {
      ...base,
      target_id: socketId,
      name: source.name,
      description:
        project.settings.tcpWorkspaces?.[source.id]?.description || "",
      target_type: "socket",
      method: "TCP",
      url:
        (source.url.includes(":") ? "[" + source.url + "]" : source.url) +
        ":" +
        source.port,
      request: {
        timeout: (source.duration || 10000) / 1000,
        end_func: { name: "none", option: "" },
      },
    };
    if (!parent && item.message === undefined) return [client];
    return [
      client,
      {
        ...base,
        target_id: parent ? base.target_id : nativeId(item, "method"),
        parent_id: socketId,
        target_type: "socket_method",
        method: "TCP",
        request: {
          body: { mode: "text", raw: item.message || "", parameter: [] },
          configs: { charset: "utf8", func: { request: [], response: [] } },
          post_tasks: [],
        },
      },
    ];
  }
  const url = new URL(item.url);
  const request = {
    query: rows([...url.searchParams]),
    header: rows(),
    cookie: rows(),
  };
  if (kind === "sse") {
    unsupported(
      item.bodyType &&
        !["none", "text", "json", "xml", "raw"].includes(item.bodyType),
    );
    return [
      {
        ...base,
        target_type: "sse",
        url: item.url,
        method: item.method || "GET",
        protocol: "",
        request: {
          ...request,
          auth: { type: "noauth" },
          restful: rows(),
          body: {
            mode:
              item.body === undefined
                ? "none"
                : item.bodyType === "raw"
                  ? "text"
                  : item.bodyType || "text",
            raw: item.body ?? "",
            parameter: [],
          },
          pre_tasks: [],
          post_tasks: [],
        },
      },
    ];
  }
  unsupported(kind !== "websocket");
  const content = item.message;
  unsupported(
    content !== undefined &&
      typeof content !== "string" &&
      (!content || !["base64", "hex"].includes(content.encoding)),
  );
  const mode =
    typeof content === "object"
      ? content.encoding === "hex"
        ? "Hex"
        : "Base64"
      : "Text";
  const defaults =
    content !== undefined || item.sendEmptyMessage
      ? [
          {
            name: "消息",
            format: mode,
            body: typeof content === "object" ? content.data : content || "",
          },
        ]
      : [];
  const editorMessages = project.settings.wireTabEditors?.[item.id]?.messages;
  const message = (editorMessages || defaults).map((message, index) => {
    unsupported(
      !message ||
        typeof message.body !== "string" ||
        !["Text", "JSON", "XML", "Hex", "Base64"].includes(message.format),
    );
    return {
      param_id: nativeId(item, "message/" + index),
      name: message.name || "消息",
      request: {
        mode:
          message.format === "Hex"
            ? "hexadecimal"
            : message.format === "Base64"
              ? "base64"
              : "text",
        raw: message.body,
      },
      response: { mode: "text", raw: "" },
    };
  });
  return [
    {
      ...base,
      target_type: "websocket2",
      url: item.url,
      method: "",
      request,
      config: { ...nativeConfig, information_size: 5 },
      message,
    },
  ];
}

// The directory exports only the rows requested. Native source archives with
// linked methods/messages continue through the existing whole-graph exporter.
export function exportDirectoryProtocols(project, options) {
  const {
    socketioDefinitions = [],
    grpcDefinitions = [],
    wireTabEditors = {},
    tcpWorkspaces,
    ...settings
  } = project.settings;
  const definitions = [
    ...project.protocols.map((item) => [item.type, item]),
    ...socketioDefinitions.map((item) => ["socketio", item]),
    ...grpcDefinitions.map((item) => ["grpc", item]),
  ];
  const file = exportApipost({ ...project, protocols: [], settings }, options);
  const emitted = new Set();
  for (const [kind, item] of definitions) {
    unsupported(
      /^apipost-[a-f0-9]{20}-(?:protocol|grpc|socketio)-/.test(item.id),
    );
    unsupported(
      kind !== "socketio" &&
        kind !== "grpc" &&
        Object.keys(wireTabEditors[item.id] || {}).some(
          (key) => kind !== "websocket" || key !== "messages",
        ),
    );
    const base = {
      project_id: file.project_id,
      target_id: nativeId(item, "target"),
      parent_id: item.folder ? apipostExportId("f", item.folder) : "0",
      name: item.name,
      sort: file.apis.length + 1,
      version: 0,
      status: 1,
      ...(item.statusId
        ? { mark_id: apipostExportId("m", item.statusId) }
        : {}),
      ...(item.tags?.length ? { tags: item.tags } : {}),
    };
    for (const node of exportProtocol(kind, item, project, base)) {
      if (emitted.has(node.target_id)) continue;
      emitted.add(node.target_id);
      file.apis.push(node);
    }
  }
  return file;
}
