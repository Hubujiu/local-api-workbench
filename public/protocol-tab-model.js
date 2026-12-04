export const wireTabTitles = {
  sse: "未命名事件流",
  websocket: "未命名WS连接",
  tcp: "未命名TCP客户端",
  "tcp-method": "未命名TCP方法",
  socketio: "未命名Socket.IO会话",
  grpc: "新建gRPC",
  folder: "未命名目录",
};

export const wireTabBadges = {
  sse: "SSE",
  websocket: "WS",
  tcp: "TCP",
  "tcp-method": "TCP",
  socketio: "IO",
  grpc: "gRPC",
  folder: "目录",
};

export function formatProtocolEventTime(value) {
  const time = new Date(value);
  return Number.isNaN(time.valueOf())
    ? ""
    : time.toLocaleTimeString("zh-CN", { hour12: false });
}

export const wireEventName = (event) =>
  event.sse?.event ||
  { sent: "发送", received: "接收", error: "错误" }[event.direction] ||
  event.direction;

export function wireEventData(event) {
  if (!event.sse) return event.data;
  return event.data
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.replace(/^data: ?/, ""))
    .join("\n");
}

export function wireMessage(draft) {
  if (draft.format === "Hex" || draft.format === "Base64")
    return { encoding: draft.format.toLowerCase(), data: draft.body };
  if (["fixed", "delimited", "iso8583"].includes(draft.format)) {
    const parsed = JSON.parse(draft.body);
    if (draft.format === "fixed") return { format: "fixed", fields: parsed };
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      throw Error("报文配置必须是 JSON 对象");
    return { ...parsed, format: draft.format };
  }
  if (draft.format === "JSON") JSON.parse(draft.body);
  return draft.body;
}
