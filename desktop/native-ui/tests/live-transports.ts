import { expect, type App } from "nsh/test";

type Peers = {
  ws: string;
  tcp: number;
  sse: string;
  socketio: string;
  grpc: string;
  graphql: string;
  databaseFile: string;
};
export async function exerciseLocalTransports(app: App, peers: Peers) {
  async function start(name: string, address: string) {
    await app.waitFor("id:add-request");
    await app.press("id:add-request");
    await app.press("id:api-create-menu >> label:" + name);
    await app.type("id:protocol-url", address);
  }
  async function exchange(value?: string) {
    const sse = app.shows("id:sse-workspace");
    const websocket = app.shows("id:websocket-workspace");
    await app.press("id:protocol-connect");
    await app.waitFor(sse ? "text:接收中" : websocket ? "text:已连接" : "text:open", { timeout: 7000 });
    if (value !== undefined) {
      await app.type("label:消息", value);
      await app.press("id:protocol-send");
    }
    await app.press("id:protocol-connect");
    await app.waitFor(sse || websocket ? "text:已结束" : "text:closed", { timeout: 7000 });
  }
  await start("WebSocket", peers.ws);
  await exchange("native-ws");
  await start("TCP客户端", "127.0.0.1");
  await app.type("label:端口", String(peers.tcp));
  await exchange("native-tcp");
  await start("Event Stream Request", peers.sse);
  await app.press("id:sse-method");
  await app.press("id:sse-method-GET");
  await exchange();
  await start("Socket.IO", peers.socketio);
  await app.clear("label:定义名称");
  await app.type("label:定义名称", "原生事件调试");
  await app.press("id:socketio-save");
  await app.waitUntil(() => app.enabled("id:socketio-save"));
  await app.press("id:protocol-connect");
  await app.waitFor("text:open", { timeout: 7000 });
  await app.type("label:消息", "native-io");
  await app.waitUntil(() => app.enabled("id:protocol-send"));
  await app.press("id:protocol-send");
  await app.waitUntil(() => app.enabled("id:protocol-send"), { timeout: 7000 });
  await app.press("text:事件");
  await app.type("label:事件名 1", "review-reply");
  await app.type("label:事件描述 1", "需回复");
  await app.press("label:监听事件 1");
  await app.waitFor("text:当前连接监听 1 个事件", { timeout: 7000 });
  await app.press("text:发送消息");
  await app.clear("label:消息");
  await app.type("label:消息", "native-ack");
  await app.type("label:事件", "review");
  await app.press("label:等待对端 Ack");
  await app.press("id:socketio-save");
  await app.waitUntil(() => app.enabled("id:protocol-send"), { timeout: 7000 });
  await app.press("id:protocol-send");
  await app.waitFor("text:/对端已确认/", { timeout: 7000 });
  await app.press("text:会话记录与入站确认");
  await app.waitUntil(() => app.enabled("label:收到的事件"), { timeout: 7000 });
  expect(app.shows("text:/未订阅消息/")).toBe(false);
  await app.press("label:收到的事件");
  await app.press("text:/^review-reply · /");
  await app.clear("label:回应 JSON 参数数组");
  await app.paste("label:回应 JSON 参数数组", { text: '["本机回应",2]' });
  await app.press("id:socketio-ack");
  await app.waitFor("text:/本地已提交确认/", { timeout: 7000 });
  expect(app.enabled("id:socketio-ack")).toBe(false);
  await app.press("id:protocol-connect");
  await app.waitFor("text:closed", { timeout: 7000 });
  await app.press("id:protocol-tools-menu");
  await app.press("id:protocol-tool-socketio");
  await app.press("id:manager-session-list");
  await app.waitFor("id:manager-session-select");
  await app.press("id:manager-session-select");
  await app.press("text:原生事件调试 · 已结束");
  await app.press("id:manager-session-check");
  await app.waitFor("id:manager-session-receipt");
  const socketReceipt = JSON.parse(app.value("id:manager-session-receipt")!);
  expect(socketReceipt.state).toBe("closed");
  expect(socketReceipt.definition.name).toBe("原生事件调试");
  await app.press("id:manager-refresh-runs");
  await app.waitUntil(() => app.enabled("id:manager-refresh-runs"));
  await app.press("id:manager-session-open");
  await app.waitFor("id:socketio-refresh");
  await start("gRPC", peers.grpc);
  await app.paste("label:Proto 定义", {
    text: 'syntax="proto3"; package demo; service Echo {rpc Say(Note) returns(Note);} message Note {string text=1;}',
  });
  await app.press("text:解析 Proto");
  await app.waitFor("text:demo.Echo");
  await app.waitFor("text:Say");
  await app.press("text:生成请求示例");
  await app.waitUntil(
    () => app.value("label:消息")?.includes('"text"') === true,
  );
  await app.clear("label:消息");
  await app.type("label:消息", '{"text":"native-grpc"}');
  await app.press("id:protocol-connect");
  await app.waitFor("text:0", { timeout: 7000 });
  expect(app.shows("text:调用")).toBe(true);
  await exerciseGrpcStreams(app);
  await app.press("id:page-recent");
  await app.press("id:recent-sent-tab");
  await app.waitFor("id:recent-protocol-toggle");
  await app.press("id:recent-protocol-toggle");
  await app.type("label:原始记录关键词", "双向二");
  await app.waitUntil(() => app.count("text:查看完整记录") === 1);
  await app.press("text:查看完整记录");
  await app.waitFor("id:recent-preview-close");
  expect(app.shows("text:/双向一/")).toBe(true);
  await app.keyboard.press("escape");
  await app.press("id:page-apis");
  await app.press("text:带环境的事件流");
  await app.press("id:sse-panel-headers");
  await app.type("id:sse-headers", "x-local-demo: fixture");
  await exchange();
  await app.press("id:add-request");
  await app.press("text:GraphQL");
  await app.type("id:url", peers.graphql);
  await app.press("text:获取 Schema");
  await app.waitFor("text:hello · String");
  await app.press("text:hello · String");
  await app.press("text:应用所选字段");
  expect(app.value("label:GraphQL query")).toContain("hello");
  await app.press("id:send");
  await app.waitFor("text:200");
  await app.press("id:page-dictionary");
  await app.press("text:数据库管理");
  await app.waitFor("text:暂无已授权连接");
  await app.press("text:配置连接");
  await app.type("id:db-filename", peers.databaseFile);
  await app.clear("id:db-sql");
  await app.type("id:db-sql", "SELECT value FROM native_entry");
  await app.press("id:db-query");
  await app.waitFor("text:/临时会话验证/", { timeout: 7000 });
  await app.press("text:授权为本项目会话连接");
  app.onDialog(() => "确认授权");
  await app.press("text:确认授权");
  await app.waitFor("text:已授权本项目会话连接，重启后失效");
  await app.press("text:管理会话连接");
  await app.waitFor("text:调试数据库");
  app.onDialog(() => "撤销");
  await app.press("label:撤销 调试数据库");
  await app.waitFor("text:暂无已授权连接");
}

async function exerciseGrpcStreams(app: App) {
  const control = (name: string) => "id:grpc-stream-" + name;
  const available = (name: string) =>
    app.waitUntil(() => app.enabled(control(name)), { timeout: 7000 });
  async function open(method: string) {
    await app.press("text:本地 " + method);
    if (!app.shows(control("start"))) await app.press("id:grpc-mode-stream");
    await available("start");
  }
  async function fill(text: string) {
    await app.clear(control("message"));
    await app.paste(control("message"), { text: JSON.stringify({ text }) });
  }
  async function send(text: string) {
    await available("send");
    await fill(text);
    await app.press(control("send"));
    for (let i = 0; i < 20; i++) {
      await available("refresh");
      if (app.enabled(control("send"))) return;
      await app.press(control("refresh"));
    }
    await available("send");
  }
  async function refreshUntil(text: string) {
    for (let i = 0; i < 20 && !app.shows("text:" + text); i++) {
      await available("refresh");
      await app.press(control("refresh"));
      await available("refresh");
    }
    await app.waitFor("text:" + text, { timeout: 3000 });
  }
  await open("Chat");
  expect(app.enabled(control("send"))).toBe(false);
  await app.press("text:连接设置");
  await app.clear(control("metadata"));
  await app.paste(control("metadata"), {
    text: '[{"key":"x-fixture","value":"ephemeral"}]',
  });
  await app.press(control("start"));
  await send("双向一");
  await refreshUntil("响应 1");
  await app.press("text:恢复会话");
  const knownSession = app.value(control("id"));
  expect(typeof knownSession).toBe("string");
  await app.press("id:protocol-tools-menu");
  await app.press("id:protocol-tool-grpc");
  await app.press("id:manager-session-select");
  await app.press("id:manager-session-select-" + knownSession);
  await app.press("id:manager-session-check");
  await app.waitFor("id:manager-session-receipt");
  const grpcReceipt = JSON.parse(app.value("id:manager-session-receipt")!);
  expect(grpcReceipt.lifecycle).toBe("active");
  expect(grpcReceipt.method).toBe("Chat");
  await app.press("id:manager-session-open");
  await app.waitFor(control("id"));
  expect(app.value(control("id"))).toBe(grpcReceipt.id);
  await app.press("id:grpc-mode-call");
  await app.press("id:grpc-mode-stream");
  await app.press("text:连接设置");
  expect(app.value(control("metadata"))).toBe("[]");
  await app.press("text:连接设置");
  await send("双向二");
  await available("half-close");
  await app.press(control("half-close"));
  await refreshUntil("终态已保存");
  expect(app.enabled(control("send"))).toBe(false);
  expect(app.shows("text:响应 2")).toBe(true);
  await available("start");
  await app.press(control("start"));
  await send("待取消");
  await available("cancel");
  await app.press(control("cancel"));
  await refreshUntil("终态已保存");
  await open("Collect");
  await app.press(control("start"));
  await send("collect-first");
  await send("collect-last");
  await available("half-close");
  await app.press(control("half-close"));
  await refreshUntil("终态已保存");
  expect(app.shows("text:响应 1")).toBe(true);
  await open("Watch");
  await fill("服务端初始请求");
  await app.press(control("start"));
  await refreshUntil("终态已保存");
  expect(app.shows("text:响应 1")).toBe(true);
  expect(app.shows(control("send"))).toBe(false);
}
