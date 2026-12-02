import { expect, type App } from "nsh/test";

type Peers = {
  ws: string;
  tcp: number;
  sse: string;
  socketio: string;
  grpc: string;
  graphql: string;
};
export async function exerciseLocalTransports(app: App, peers: Peers) {
  async function start(name: string, address: string) {
    await app.waitFor("id:add-request");
    await app.press("id:add-request");
    await app.press("text:" + name);
    await app.type("id:protocol-url", address);
  }
  async function exchange(value?: string) {
    await app.press("id:protocol-connect");
    await app.waitFor("text:open", { timeout: 7000 });
    if (value !== undefined) {
      await app.type("label:消息", value);
      await app.press("id:protocol-send");
    }
    await app.press("id:protocol-connect");
    await app.waitFor("text:closed", { timeout: 7000 });
  }
  await start("WebSocket", peers.ws);
  await exchange("native-ws");
  await start("TCP客户端", "127.0.0.1");
  await app.type("label:端口", String(peers.tcp));
  await exchange("native-tcp");
  await start("Event Stream Request", peers.sse);
  await exchange();
  await start("Socket.IO", peers.socketio);
  await exchange('["native-io"]');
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
  await app.press("text:带环境的事件流");
  await app.press("text:连接设置");
  await app.type(
    "label:临时 Headers（JSON 对象）",
    '{"x-local-demo":"fixture"}',
  );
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
}
