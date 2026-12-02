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
