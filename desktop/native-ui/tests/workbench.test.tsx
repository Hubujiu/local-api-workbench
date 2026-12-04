import { expect, open, test } from "nsh/test";
import { parseDocument } from "../DocumentPreview";
import {
  directoryClipboardFixture,
  directoryListFixture,
} from "../../../tests/directory-list-fixture.js";
import { workspaceTreeFixture } from "../../../tests/workspace-tree-fixture.js";
const origin = "http://127.0.0.1:4318";
const request = {
  id: "first",
  name: "创建用户",
  method: "POST",
  url: origin + "/mock/user",
  bodyType: "json",
  body: '{\n  "id": 1,\n  "text": "&quot; <tag> & 数据"\n}',
  folder: "示例接口",
  headers: [],
  query: [],
  cookies: [],
  form: [],
  examples: [],
  assertions: [],
  extractors: [],
};
function fixtureProject(overrides = {}) {
  return {
    id: "demo",
    revision: 1,
    name: "默认项目",
    requests: [request],
    settings: {},
    environments: [{ id: "dev", name: "默认环境", variables: {} }],
    folders: [],
    documents: [],
    plans: [],
    cases: [],
    protocols: [],
    history: [],
    dictionary: [],
    runs: [],
    ...overrides,
  };
}
function server(overrides = {}) {
  let project: any = fixtureProject(overrides);
  return {
    ["GET " + origin + "/api/session"]: {
      body: {
        token: "a".repeat(64),
        instanceId: "local-fixture",
        version: "0.1.1",
      },
    },
    ["GET " + origin + "/api/projects"]: {
      body: [{ id: "demo", name: "默认项目" }],
    },
    ["GET " + origin + "/api/projects/demo"]: () => ({ body: project }),
    ["GET " + origin + "/api/projects/demo/location"]: {
      body: {
        directory: "/local/默认项目",
        path: "/local/默认项目/project.json",
      },
    },
    ["PUT " + origin + "/api/projects/demo"]: (req: any) => {
      const revision = project.revision + 1;
      project = {
        ...JSON.parse(req.body),
        revision,
        configRevision: revision,
        _diskFingerprint: String(revision),
        updatedAt: new Date().toISOString(),
      };
      return { body: project };
    },
    ["POST " + origin + "/api/projects/demo/cases"]: (req: any) => {
      const form = JSON.parse(req.body);
      const item = {
        ...form,
        createdAt: form.createdAt || "2026-01-01",
        request: { ...form.request, serviceSnapshot: true },
        functions: form.functions || [],
      };
      const revision = project.revision + 1;
      project = {
        ...project,
        cases: [...project.cases.filter((v: any) => v.id !== item.id), item],
        revision,
        configRevision: revision,
        _diskFingerprint: String(revision),
      };
      return { body: { item, project } };
    },
    ["GET " + origin + "/api/mcp/config"]: {
      body: { enabled: false, activities: [] },
    },
    ["POST " + origin + "/api/projects/demo/curl"]: {
      body: { curl: "curl --request POST http://127.0.0.1/mock/user" },
    },
    ["POST " + origin + "/api/projects/demo/protocol-sessions"]: {
      body: { id: "native-wire", state: "open", events: [] },
    },
    ["GET " + origin + "/api/projects/demo/protocol-sessions/native-wire"]: {
      body: { id: "native-wire", state: "open", events: [] },
    },
    ["POST " +
    origin +
    "/api/projects/demo/protocol-sessions/native-wire/send"]: {
      body: {
        id: "native-wire",
        state: "open",
        events: [{ direction: "out", data: "收到 🌱" }],
      },
    },
    ["POST " +
    origin +
    "/api/projects/demo/protocol-sessions/native-wire/stop"]: {
      body: { id: "native-wire", state: "closed" },
    },
    ["POST " + origin + "/api/projects/demo/grpc-draft-run"]: {
      body: {
        id: "fixture-grpc",
        status: { code: 0 },
        messages: [{ ok: true }],
      },
    },
    ["POST " + origin + "/api/projects/demo/execute"]: () => ({
      body: {
        status: 200,
        duration: 12,
        size: 11,
        body: '{"ok":true}',
        headers: [],
        assertions: [],
      },
    }),
  };
}
const launch = (width = 1188, height = 848) =>
  open("./workbench-fixture.tsx", {
    width,
    height,
    platform: "linux",
    network: server(),
  });
test("HTTP sends the untouched draft including quotes, entities and Unicode after changing tabs", async () => {
  const app = await launch();
  await app.waitFor("id:url");
  expect(app.layout("id:send")?.y).toBe(138);
  expect(app.layout("id:body-code")?.y).toBe(315);
  const row = (number: number) =>
    app.layout(`id:body-code >> text:/^${number}$/`)!.y;
  expect(row(3) - row(2)).toBe(16);
  expect(app.shows("id:format-json")).toBe(true);
  await app.press("id:param-headers");
  await app.press("id:param-body");
  await app.waitFor("id:body-code");
  await app.press("id:send");
  await app.waitFor("text:200");
  const submitted = app.requests().find((r) => r.url.endsWith("/execute"));
  expect(JSON.parse(submitted!.body!).request.body).toBe(request.body);
  expect(app.texts()).toContain("创建用户");
});

test("the native GraphQL editor retains invalid input on its own tab and only submits the corrected envelope", async () => {
  const app = await launch();
  await app.waitFor("id:add-request");
  await app.press("id:add-request");
  await app.press("text:GraphQL");
  await app.waitFor("label:GraphQL query");
  await app.type("id:url", origin + "/graphql");
  await app.type("label:GraphQL query", "query Hello { hello }");
  await app.press("text:Variables");
  await app.type("label:GraphQL variablesSource", "[");
  await app.press("id:send");
  expect(app.requests().filter((r) => r.url.endsWith("/execute")).length).toBe(
    0,
  );
  await app.press("id:http-tab-first");
  expect(app.shows("id:body-code")).toBe(true);
  await app.press(
    "id:workspace-tab-strip >> label:GraphQL 未命名 GraphQL 查询",
  );
  await app.waitFor("label:GraphQL variablesSource");
  expect(app.value("label:GraphQL variablesSource")).toBe("[");
  await app.clear("label:GraphQL variablesSource");
  await app.type("label:GraphQL variablesSource", '{"id":42}');
  await app.press("id:send");
  await app.waitFor("text:200");
  const sent = app.requests().find((r) => r.url.endsWith("/execute"))!;
  const data = JSON.parse(sent.body!).request;
  expect(data.method).toBe("POST");
  expect(JSON.parse(data.body)).toEqual({
    query: "query Hello { hello }",
    variables: { id: 42 },
  });
});

test("a picked binary body preserves every byte through the native picker, save and send", async () => {
  const app = await launch();
  await app.waitFor("id:send");
  app.onDialog(() => "更改");
  app.onPick(() => [
    { name: "payload.bin", data: new Uint8Array([0, 1, 127, 128, 255]) },
  ]);
  await app.press("label:binary");
  await app.waitFor("label:上传文件");
  await app.press("label:上传文件");
  expect(app.picks()[0].maxSize).toBe(6 * 1024 * 1024);
  await app.press("id:save");
  await app.waitFor("text:已保存到本地");
  await app.press("id:send");
  await app.waitFor("text:200");
  const sent = JSON.parse(
    app.requests().find((r) => r.url.endsWith("/execute"))!.body!,
  ).request;
  expect([sent.bodyType, sent.body]).toEqual(["binary", "AAF/gP8="]);
});

test("GraphQL named queries preserve exact bodies and clear the previous query response", async () => {
  const app = await launch();
  await app.waitFor("id:add-request");
  await app.press("id:add-request");
  await app.press("text:GraphQL");
  await app.type("id:url", origin + "/graphql");
  await app.type("label:GraphQL query", "query First { first }");
  await app.press("id:send");
  await app.waitFor("text:200");
  await app.press("text:＋ 新建查询");
  await app.waitFor("text:自定义查询 2");
  expect(app.shows("text:200")).toBe(false);
  await app.type("label:GraphQL query", "query Second { second }");
  await app.press("label:查询操作 自定义查询 2");
  await app.press("text:重命名");
  await app.clear("label:查询名称");
  await app.type("label:查询名称", "本地查询");
  await app.press("text:应用");
  await app.press("text:自定义查询");
  expect(app.value("label:GraphQL query")).toBe("query First { first }");
  await app.press("text:本地查询");
  expect(app.value("label:GraphQL query")).toBe("query Second { second }");
  await app.keyboard.press("mod+s");
  await app.waitFor("text:已保存到本地");
  const saved = JSON.parse(
    app.requests().find((r) => r.method === "PUT")!.body!,
  ).requests.find((r: any) => r.graphqlEditorVersion === 1);
  expect(saved.graphqlNamedQueries.items.length).toBe(2);
  expect(app.requests().filter((r) => r.url.endsWith("/execute")).length).toBe(
    1,
  );
});

test("a locally picked GraphQL type directory survives tab switches without contacting a server", async () => {
  const app = await launch();
  await app.waitFor("id:add-request");
  await app.press("id:add-request");
  await app.press("text:GraphQL");
  const json = JSON.stringify({
    data: {
      __schema: {
        queryType: { name: "LocalQuery" },
        types: [
          { kind: "OBJECT", name: "LocalQuery" },
          { kind: "SCALAR", name: "String" },
        ],
      },
    },
  });
  app.onPick(() => [
    { name: "schema.json", data: new TextEncoder().encode(json) },
  ]);
  await app.press("text:打开本地 Schema JSON");
  await app.waitFor("text:LocalQuery · OBJECT");
  await app.press("id:http-tab-first");
  await app.press(
    "id:workspace-tab-strip >> label:GraphQL 未命名 GraphQL 查询",
  );
  await app.waitFor("text:LocalQuery · OBJECT");
  await app.press("text:清除");
  await app.waitFor("text:暂无数据");
  expect(
    app
      .requests()
      .filter(
        (r) => r.url.endsWith("/graphql-schema") || r.url.endsWith("/execute"),
      ).length,
  ).toBe(0);
});

test("native SSE composes edited request fields, persists the definition once and keeps connection credentials temporary", async () => {
  const app = await launch(1363, 1023);
  await app.waitFor("id:add-request");
  await app.press("id:add-request");
  await app.press("text:Event Stream Request");
  await app.waitFor("id:sse-workspace");
  await app.type("id:protocol-url", origin + "/orders/{id}?existing=yes");
  await app.press("id:sse-method");
  await app.press("id:sse-method-PUT");
  await app.press("id:sse-body-type");
  await app.press("id:sse-body-type-json");
  await app.type("id:sse-body", '{"note":"雪"}');
  await app.press("id:sse-panel-body");
  await app.keyboard.press("ArrowLeft");
  await app.type("id:sse-path", "id=east wing");
  await app.press("id:sse-panel-query");
  await app.type("id:sse-query", "page=2");
  await app.press("id:sse-panel-headers");
  await app.type("id:sse-headers", "X-Fixture: one");
  await app.press("id:sse-panel-cookies");
  await app.type("id:sse-cookies", "fixture=temporary cookie");
  await app.press("id:sse-panel-auth");
  await app.press("id:sse-auth-type");
  await app.press("id:sse-auth-type-bearer");
  await app.type("id:sse-auth-value", "temporary-token");
  await app.press("id:sse-panel-before");
  await app.type("id:sse-before", 'console.log("local preflight");');
  await app.press("id:sse-panel-after");
  await app.type("id:sse-after", 'console.log("local review");');
  await app.keyboard.press("mod+enter");
  await app.waitFor("text:关闭连接");
  expect(app.enabled("id:protocol-url")).toBe(false);
  const posts = () => app.requests().filter((r) => r.method === "POST" && r.url.includes("protocol-sessions"));
  const address = origin + "/orders/east%20wing?existing=yes&page=2";
  const scripts = { version: 1, before: 'console.log("local preflight");', after: 'console.log("local review");' };
  expect(JSON.parse(posts()[0].body!)).toEqual({
    type: "sse",
    url: address,
    method: "PUT",
    bodyType: "json",
    body: '{"note":"雪"}',
    headers: { authorization: "Bearer temporary-token", cookie: "fixture=temporary%20cookie", "x-fixture": "one" },
    protocolScripts: scripts,
  });
  await app.press("id:protocol-connect");
  await app.waitFor("text:已结束");
  expect(app.requests().some((r) => r.method === "PUT")).toBe(false);
  await app.press("id:sse-save");
  await app.waitFor("text:项目设置已保存");
  const saves = app.requests().filter((r) => r.method === "PUT");
  expect(saves.length).toBe(1);
  const saved = JSON.parse(saves[0].body!);
  const definition = saved.protocols[0];
  expect([definition.url, definition.method, definition.bodyType, definition.body]).toEqual([
    address, "PUT", "json", '{"note":"雪"}',
  ]);
  expect(saved.settings.wireTabEditors[definition.id]).toEqual({ before: scripts.before, after: scripts.after });
  expect(saves[0].body!.includes("temporary")).toBe(false);
  expect(saves[0].body!.includes("X-Fixture")).toBe(false);
  await app.press("id:protocol-connect");
  await app.waitUntil(() => posts().length === 3);
  const reopened = JSON.parse(posts()[2].body!);
  expect(reopened.definitionId).toBe(definition.id);
  expect(reopened.url).toBe(undefined);
  expect(reopened.protocolScripts).toEqual(scripts);
});

test("native SSE preserves a stored form body while changing methods and recovers compact toolbar focus", async () => {
  const original = "name=first&name=second%0Aline";
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 430,
    height: 760,
    network: server({ protocols: [{
      id: "form-stream",
      type: "sse",
      name: "表单流",
      url: origin + "/events",
      method: "POST",
      bodyType: "urlencoded",
      body: original,
    }] }),
  });
  await app.waitFor("id:tree-sse-form-stream");
  await app.press("id:tree-sse-form-stream");
  await app.waitFor("id:sse-body");
  expect(app.value("id:sse-body")).toBe("name=first\nname=second\nline");
  const save = app.layout("id:sse-save")!;
  const send = app.layout("id:protocol-connect")!;
  expect(save.x + save.width < 430 && !save.clipped).toBe(true);
  expect(send.x + send.width < 430 && !send.clipped).toBe(true);
  await app.press("id:sse-method");
  await app.press("id:sse-method-GET");
  expect(app.shows("id:sse-body")).toBe(false);
  await app.press("id:sse-method");
  await app.press("id:sse-method-POST");
  expect(app.value("id:sse-body")).toBe("name=first\nname=second\nline");
  await app.press("id:sse-save");
  await app.waitFor("text:项目设置已保存");
  const writes = app.requests().filter((entry) => entry.method === "PUT");
  expect(JSON.parse(writes[0].body!).protocols[0].body).toBe(original);
  expect(app.requests().every((entry) => entry.method !== "POST")).toBe(true);
});

test("native SSE keeps the chosen event while responses arrive and captures an example only on request", async () => {
  const event = (id: string, message: string) => ({
    id,
    direction: "received",
    data: `event: ${id}\ndata: {"message":"${message}"}\n\n`,
    sse: { id, event: id },
    at: "2026-12-01T12:23:01.000Z",
  });
  const initial = event("first", "初始事件"),
    incoming = event("later", "后续事件");
  const snapshot = {
    id: "native-wire",
    type: "sse",
    projectId: "demo",
    state: "open",
    status: 200,
    scriptLogs: ["记录事件"],
    responseHeaders: [["content-type", "text/event-stream"], ["set-cookie", "fixture=one"]],
  };
  let events = [initial], offline = false;
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: {
      ...server(),
      ["POST " + origin + "/api/projects/demo/protocol-sessions"]: () => ({ body: { ...snapshot, events } }),
      ["GET " + origin + "/api/projects/demo/protocol-sessions/native-wire"]: () =>
        offline
          ? { status: 503, body: { error: "会话读回暂时不可用" } }
          : { body: { ...snapshot, events } },
    },
  });
  await app.waitFor("id:add-request");
  await app.press("id:add-request");
  await app.press("text:Event Stream Request");
  await app.type("id:protocol-url", origin + "/receipt");
  await app.press("id:protocol-connect");
  await app.waitFor("id:sse-event-first");
  await app.press("id:sse-event-first");
  offline = true;
  await app.waitFor("text:待核对");
  expect(app.value("id:sse-event-code")).toContain("初始事件");
  events = [initial, incoming];
  offline = false;
  await app.waitFor("id:sse-event-later");
  expect(app.shows("text:会话读回暂时不可用")).toBe(false);
  expect(String(app.accessibility("id:sse-event-first")?.pressed)).toBe("true");
  expect(app.value("id:sse-event-code")).toContain("初始事件");
  expect(app.value("id:sse-event-code")).not.toContain("后续事件");
  await app.press("id:sse-aggregate-view");
  expect(app.value("id:sse-event-code")).toBe('{"message":"初始事件"}{"message":"后续事件"}');
  await app.press("id:sse-response-headers");
  await app.waitFor("text:text/event-stream");
  await app.press("id:sse-response-cookies");
  await app.waitFor("text:fixture=one");
  expect(app.shows("text:text/event-stream")).toBe(false);
  await app.press("id:sse-response-actual");
  expect(JSON.parse(app.value("id:sse-actual")!).url).toBe(origin + "/receipt");
  await app.press("id:sse-response-console");
  expect(app.value("id:sse-console")).toBe("记录事件");
  await app.press("id:sse-response-examples");
  await app.press("id:sse-example-capture");
  expect(app.value("id:sse-example-content-0")).toBe(initial.data + "\n\n" + incoming.data);
  expect(app.requests().some((entry) => entry.method === "PUT")).toBe(false);
  await app.press("id:sse-save");
  await app.waitFor("text:项目设置已保存");
  const saves = app.requests().filter((entry) => entry.method === "PUT");
  expect(saves.length).toBe(1);
  const saved = JSON.parse(saves[0].body!);
  expect(saved.settings.wireTabEditors[saved.protocols[0].id].examples).toEqual([
    initial.data + "\n\n" + incoming.data,
  ]);
  await app.press("id:sse-response-result");
  await app.setViewport(430, 760);
  await app.waitUntil(() => {
    const feed = app.layout("id:sse-event-list"),
      details = app.layout("id:sse-event-code");
    return !!feed && !!details && details.y > feed.y && details.x + details.width < 430;
  });
});

test("WebSocket connects, sends UTF-8 once and stops the chosen native session", async () => {
  const app = await launch();
  await app.waitFor("id:add-request");
  await app.press("id:add-request");
  await app.press("text:WebSocket");
  await app.type("id:protocol-url", "ws://127.0.0.1:8081/echo");
  await app.press("id:protocol-connect");
  await app.waitFor("text:断开连接");
  await app.type("label:消息", "收到 🌱");
  await app.press("id:protocol-send");
  await app.press("id:protocol-connect");
  await app.waitFor("text:已结束");
  const posts = app
    .requests()
    .filter((r) => r.method === "POST" && r.url.includes("protocol-sessions"));
  expect(
    posts.map((r) => [r.url.split("/").at(-1), JSON.parse(r.body!)]),
  ).toEqual([
    [
      "protocol-sessions",
      { type: "websocket", url: "ws://127.0.0.1:8081/echo" },
    ],
    ["send", { message: "收到 🌱" }],
    ["stop", {}],
  ]);
});

test("native WebSocket keeps separate messages and sends only the chosen binary frame with connection options", async () => {
  const app = await launch(1363, 1023);
  await app.waitFor("id:add-request");
  await app.press("id:add-request");
  await app.press("text:WebSocket");
  await app.type("id:protocol-url", "ws://127.0.0.1:8081/echo?fixture=1");
  await app.type("id:ws-message-text", "备选文本");
  await app.press("id:ws-message-add");
  await app.press("id:ws-message-format");
  await app.press("id:ws-message-format-Hex");
  await app.type("id:ws-message-text", "00ff");
  await app.press("id:ws-panel-headers");
  await app.type("id:ws-headers", "X-Fixture: temporary");
  await app.press("id:ws-panel-query");
  await app.type("id:ws-query", "topic=orders");
  await app.press("id:ws-panel-cookies");
  await app.type("id:ws-cookies", "fixture=runtime cookie");
  await app.press("id:ws-panel-settings");
  await app.type("id:ws-subprotocols", "fixture.v1, trace.v2");
  await app.press("id:protocol-connect");
  await app.waitFor("text:已连接");
  await app.press("id:ws-panel-message");
  expect(app.value("id:ws-message-text")).toBe("00ff");
  await app.press("id:protocol-send");
  await app.press("id:ws-message-0");
  expect(app.value("id:ws-message-text")).toBe("备选文本");
  await app.press("id:ws-response-actual");
  expect(app.texts().some((entry) => entry.includes("fixture.v1"))).toBe(true);
  await app.press("id:protocol-connect");
  await app.waitFor("text:已结束");
  const calls = app.requests().filter((entry) => entry.method === "POST");
  const url = "ws://127.0.0.1:8081/echo?fixture=1&topic=orders";
  expect(calls.map((entry) => JSON.parse(entry.body!))).toEqual([
    { type: "websocket", url, headers: { "x-fixture": "temporary", cookie: "fixture=runtime%20cookie" }, protocols: ["fixture.v1", "trace.v2"] },
    { message: { encoding: "hex", data: "00ff" } },
    {},
  ]);
  expect(app.requests().some((entry) => entry.method === "PUT")).toBe(false);
  await app.press("id:ws-save");
  await app.waitFor("text:项目设置已保存");
  const writes = app.requests().filter((entry) => entry.method === "PUT");
  expect(writes.length).toBe(1);
  const saved = JSON.parse(writes[0].body!);
  const definition = saved.protocols[0];
  expect(definition.url).toBe(url);
  expect(definition.message).toBe("备选文本");
  expect(saved.settings.wireTabEditors[definition.id]).toEqual({
    subprotocols: "fixture.v1, trace.v2",
    messages: [
      { name: "消息", format: "Text", body: "备选文本" },
      { name: "消息 2", format: "Hex", body: "00ff" },
    ],
  });
  expect(writes[0].body!.includes("temporary")).toBe(false);
  expect(writes[0].body!.includes("runtime cookie")).toBe(false);
  await app.press("label:关闭 未命名WS连接");
  await app.press("id:tree-websocket-" + definition.id);
  await app.press("id:ws-message-1");
  expect(app.value("id:ws-message-text")).toBe("00ff");
  expect(app.shows("id:ws-message-format >> text:Hex")).toBe(true);
});

test("the native protocol tools menu remains reachable on the compact workspace toolbar", async () => {
  const app = await launch(430, 760);
  await app.waitFor("id:protocol-tools-menu");
  await app.waitUntil(() => {
    const menu = app.layout("id:protocol-tools-menu");
    return !!menu && !menu.clipped && menu.x + menu.width < 430;
  });
  await app.press("id:protocol-tools-menu");
  await app.press("id:protocol-tool-grpc");
  await app.waitFor("id:protocol-catalog-create");
  const back = app.layout("id:protocol-tools-back")!;
  expect(!back.clipped && back.x + back.width < 430).toBe(true);
  await app.press("id:protocol-tools-back");
  await app.waitFor("id:protocol-tools-menu");
  expect(app.requests().every(({ method }) => method === "GET")).toBe(true);
});

test("the compact HTTP address and action rows retain full controls across resize", async () => {
  const app = await launch(1188, 848);
  await app.waitFor("id:url");
  const savedURL = app.value("id:url");
  const address = () => app.layout("id:url")!;
  const method = () => app.layout("id:method")!;
  const send = () => app.layout("id:send")!;
  const save = () => app.layout("id:save")!;
  await app.setViewport(430, 740);
  await app.waitUntil(() => address()?.height >= 32 && !!send() && send().y > address().y + address().height);
  expect(method().height >= 32 && !method().clipped).toBe(true);
  expect(!address().clipped && address().x + address().width < 430).toBe(true);
  expect(!send().clipped && !save().clipped && save().x + save().width < 430).toBe(true);
  await app.press("id:method");
  await app.keyboard.press("escape");
  expect(app.value("id:url")).toBe(savedURL);
  await app.setViewport(1188, 848);
  await app.waitUntil(() => Math.abs(send().y - address().y) <= 4);
  expect(address().height).toBe(36);
  expect(app.requests().every(({ method }) => method === "GET")).toBe(true);
});

test("native TCP keeps its client and method linked through one scoped save", async () => {
  const app = await launch(1363, 1023);
  await app.waitFor("id:add-request");
  await app.press("id:add-request");
  await app.press("text:TCP客户端");
  await app.clear("label:定义名称");
  await app.type("label:定义名称", "本地 TCP 客户端");
  await app.type("id:protocol-url", "127.0.0.1");
  await app.type("label:端口", "9001");
  await app.press("id:tcp-folder");
  await app.press("id:tcp-folder-示例接口");
  await app.clear("id:tcp-timeout");
  await app.type("id:tcp-timeout", "8.5");
  await app.press("id:tcp-completion");
  await app.press("id:tcp-completion-delimiter");
  await app.type("id:tcp-delimiter", "0D0A");
  await app.type("id:tcp-description", "# 本地 TCP 接入说明");
  await app.press("id:wire-new-method");
  await app.waitFor("id:tcp-parent");
  expect(app.value("id:protocol-url")).toBe("127.0.0.1");
  expect(app.value("label:端口")).toBe("9001");
  await app.press("id:tcp-panel-settings");
  expect(app.value("id:tcp-timeout")).toBe("8.5");
  expect(app.value("id:tcp-delimiter")).toBe("0D0A");
  expect(app.shows("id:tcp-description")).toBe(false);
  await app.clear("label:定义名称");
  await app.type("label:定义名称", "消息查询");
  await app.clear("id:tcp-timeout");
  await app.type("id:tcp-timeout", "2");
  expect(app.requests().every((entry) => entry.method === "GET")).toBe(true);
  await app.press("id:protocol-save");
  await app.waitFor("text:项目设置已保存");
  const calls = app.requests().filter((entry) => entry.method !== "GET");
  expect(calls.length).toBe(1);
  const saved = JSON.parse(calls[0].body!);
  const [parent, method] = saved.protocols;
  expect([parent.name, method.name, parent.duration, method.duration]).toEqual([
    "本地 TCP 客户端", "消息查询", 8500, 2000,
  ]);
  expect([parent.folder, method.folder, parent.delimiterHex, method.delimiterHex]).toEqual([
    "示例接口", "示例接口", "0d0a", "0d0a",
  ]);
  expect(saved.settings.tcpWorkspaces).toEqual({
    [parent.id]: { description: "# 本地 TCP 接入说明" },
    [method.id]: { parentId: parent.id },
  });
  await app.press("id:tcp-parent");
  expect(app.value("id:tcp-description")).toBe("# 本地 TCP 接入说明");
  await app.press("id:tcp-method-" + method.id);
  expect(app.value("id:tcp-timeout")).toBe("2");
  await app.setViewport(430, 760);
  const save = app.layout("id:protocol-save")!;
  expect(save.x + save.width < 430 && !save.clipped).toBe(true);
});

test("native TCP preserves a standalone legacy method without inventing a client", async () => {
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1188,
    height: 848,
    network: server({ protocols: [{
      id: "legacy-tcp", type: "tcp", name: "旧方法", url: "127.0.0.1", port: 9001,
      completion: "end", duration: 1750, message: "preserved legacy message",
    }] }),
  });
  await app.waitFor("id:tree-tcp-legacy-tcp");
  await app.press("id:tree-tcp-legacy-tcp");
  await app.waitFor("id:protocol-save");
  expect(app.shows("id:wire-new-method")).toBe(false);
  await app.press("id:tcp-panel-settings");
  expect(app.value("id:tcp-timeout")).toBe("1.75");
  await app.press("id:protocol-save");
  await app.waitFor("text:项目设置已保存");
  const writes = app.requests().filter((entry) => entry.method === "PUT");
  expect(writes.length).toBe(1);
  const saved = JSON.parse(writes[0].body!);
  expect(saved.protocols.length).toBe(1);
  expect(saved.protocols[0].message).toBe("preserved legacy message");
  expect(saved.settings.tcpWorkspaces["legacy-tcp"]).toBe(undefined);
});

test("native TCP sends one framed method and persists only the selected response example and editor", async () => {
  const definition = { id: "tcp-method", type: "tcp", name: "报文查询", url: "127.0.0.1", port: 9001, duration: 2500, completion: "delimiter", delimiterHex: "0d0a" };
  const body = '{"fields":["HELLO","WORLD"],"delimiter":"|","trailing":true}';
  const script = 'console.log("framed-method");';
  const out = '{"ok":true}\r\n';
  const dispatch = origin + "/api/projects/demo/protocol";
  const untouched = { after: "keep this other editor" };
  const incoming = server({ protocols: [definition], settings: { wireTabEditors: { other: untouched } } });
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux", width: 1363, height: 1023,
    network: {
      ...incoming,
      ["POST " + dispatch]: (req: any) => ({ body: {
        body: out, size: 13, runId: JSON.parse(req.body).runId,
        recordSaved: true, recordId: "tcp-receipt",
        framing: { matched: true, trailingSize: 4 }, scriptLogs: [{ level: "log", message: "framed-method" }],
      } }),
    },
  });
  await app.waitFor("id:tree-tcp-tcp-method");
  await app.press("id:tree-tcp-tcp-method");
  await app.press("id:tcp-message-format");
  await app.press("id:tcp-message-format-delimited");
  await app.type("id:tcp-message-body", body);
  await app.press("id:tcp-panel-after");
  await app.type("id:tcp-after", script);
  await app.press("id:tcp-send");
  await app.waitFor("text:已结束");
  expect(app.value("id:tcp-result-body")).toContain('"ok": true');
  expect(app.texts().some((entry) => entry.includes("4 B 尾随数据"))).toBe(true);
  await app.press("id:tcp-response-console");
  expect(app.value("id:tcp-console")).toContain("framed-method");
  await app.press("id:tcp-response-actual");
  const actual = JSON.parse(app.value("id:tcp-actual")!);
  expect(actual.message).toEqual({ format: "delimited", ...JSON.parse(body) });
  await app.press("id:tcp-response-examples");
  await app.press("id:tcp-example-save");
  expect(app.value("id:tcp-example-content-0")).toContain('{"ok":true}');
  const operations = app.requests().filter((entry) => entry.method !== "GET");
  expect(operations.map(({ method, url }) => [method, url])).toEqual([["POST", dispatch]]);
  const sent = JSON.parse(operations[0].body!);
  expect(sent).toEqual({ ...actual, name: definition.name, runId: sent.runId, protocolScripts: { version: 1, before: "", after: script } });
  expect(typeof sent.runId).toBe("string");
  await app.press("id:protocol-save");
  await app.waitFor("text:项目设置已保存");
  const writes = app.requests().filter((entry) => entry.method === "PUT");
  expect(writes.length).toBe(1);
  const owner = JSON.parse(writes[0].body!);
  expect(owner.protocols).toEqual([{ ...definition, folder: "", message: actual.message }]);
  expect(owner.settings.wireTabEditors).toEqual({ other: untouched, "tcp-method": { after: script, examples: [out] } });
  await app.press("label:关闭 报文查询");
  await app.press("id:tree-tcp-tcp-method");
  expect(app.shows("id:tcp-message-format >> text:分隔符报文")).toBe(true);
  expect(JSON.parse(app.value("id:tcp-message-body")!)).toEqual(JSON.parse(body));
});

test("gRPC calls the selected unary method without saving a draft or sending HTTP", async () => {
  const app = await launch();
  await app.waitFor("id:add-request");
  await app.press("id:add-request");
  await app.press("text:gRPC");
  await app.type("id:protocol-url", "grpc://127.0.0.1:50051");
  await app.type(
    "label:Proto 定义",
    'syntax="proto3"; package demo; service Echo { rpc Say(Note) returns(Note); } message Note { string text=1; }',
  );
  await app.type("label:服务", "demo.Echo");
  await app.type("label:方法", "Say");
  await app.type("label:消息", '{"text":"原生"}');
  await app.keyboard.press("mod+enter");
  await app.waitFor("text:0");
  const posts = app.requests().filter((r) => r.method === "POST");
  expect(posts.length).toBe(1);
  expect(posts[0].url.endsWith("/grpc-draft-run")).toBe(true);
  const data = JSON.parse(posts[0].body!);
  expect([data.draft.target, data.service, data.method, data.messages]).toEqual(
    ["grpc://127.0.0.1:50051", "demo.Echo", "Say", [{ text: "原生" }]],
  );
});

test("opening a saved session uses its stored handshake and selected environment", async () => {
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: server({
      protocols: [
        {
          id: "saved-stream",
          name: "项目事件流",
          type: "sse",
          url: "http://127.0.0.1/events",
          templateMode: "variables",
          handshake: { requiredHeaders: ["x-demo"] },
          method: "POST",
          body: "{{value}}",
          bodyType: "text",
        },
      ],
    }),
  });
  await app.waitFor("text:项目事件流");
  await app.press("text:项目事件流");
  await app.press("id:sse-panel-headers");
  await app.type("id:sse-headers", "x-demo: test");
  await app.press("id:protocol-connect");
  await app.waitFor("text:接收中");
  const call = app
    .requests()
    .find((r) => r.method === "POST" && r.url.endsWith("/protocol-sessions"))!;
  expect(JSON.parse(call.body!)).toEqual({
    definitionId: "saved-stream",
    environmentId: "dev",
    headers: { "x-demo": "test" },
  });
});

test("design mode opens a native document preview and never sends a request", async () => {
  const app = await launch();
  await app.waitFor("text:设计");
  await app.press("text:设计");
  await app.waitFor("id:request-preview");
  await app.keyboard.press("mod+enter");
  await app.press("id:request-preview");
  await app.waitFor("text:接口预览");
  await app.keyboard.press("Escape");
  await app.press("text:调试");
  expect(app.shows("id:send")).toBe(true);
  expect(app.requests().filter((r) => r.url.endsWith("/execute")).length).toBe(
    0,
  );
});

test("cURL preview copies the server representation without executing it, and send is scoped to the request workspace", async () => {
  const app = await launch();
  await app.waitFor("id:curl-preview");
  await app.press("id:curl-preview");
  await app.waitFor("text:复制 cURL");
  await app.press("text:复制 cURL");
  expect(app.clipboard()).toBe(
    "curl --request POST http://127.0.0.1/mock/user",
  );
  await app.press("id:page-settings");
  await app.keyboard.press("mod+enter");
  expect(app.requests().filter((r) => r.url.endsWith("/execute")).length).toBe(
    0,
  );
});

test("choosing a native HTTP method changes the outgoing request", async () => {
  const app = await launch();
  await app.waitFor("id:method");
  await app.press("id:method");
  await app.press("text:PATCH");
  await app.press("id:send");
  await app.waitFor("text:200");
  const submitted = app.requests().find((r) => r.url.endsWith("/execute"));
  expect(JSON.parse(submitted!.body!).request.method).toBe("PATCH");
});

test("the project switcher opens within the viewport, filters and returns focus on Escape", async () => {
  const app = await launch();
  await app.waitFor("id:project-search-trigger");
  await app.press("id:project-search-trigger");
  await app.waitFor("id:project-name-search");
  const panel = app.layout("id:project-search-popup")!;
  expect(panel.x).toBeGreaterThan(370);
  expect(panel.x + panel.width).toBeLessThan(825);
  expect(panel.y).toBe(44);
  await app.type("id:project-name-search", "missing");
  await app.keyboard.press("Escape");
  await app.waitFor("id:project-search-popup", { state: "gone" });
  expect(app.shows("id:url")).toBe(true);
});

test("hover reveals folder actions and the API creation menu is anchored to the plus button", async () => {
  const app = await launch();
  await app.waitFor("id:add-request");
  const addInFolder = "label:在 示例接口 中新建";
  expect(app.viewStyle(addInFolder)?.effectiveOpacity).toBe(0);
  await app.hover("text:示例接口");
  expect(app.viewStyle(addInFolder)?.effectiveOpacity).toBe(1);
  await app.hover("id:add-request");
  expect(app.viewStyle(addInFolder)?.effectiveOpacity).toBe(0);
  await app.press("id:add-request");
  await app.waitFor("id:new-request");
  await app.waitUntil(() => app.layout("id:api-create-menu")?.x === 61);
  const panel = app.layout("id:api-create-menu")!;
  expect([panel.x, panel.y, panel.width]).toEqual([61, 100, 446]);
  expect(app.shows("text:Socket.IO")).toBe(true);
  await app.keyboard.press("Escape");
  await app.waitFor("id:api-create-menu", { state: "gone" });
  await app.press("id:sidebar-new");
  await app.waitUntil(() => app.layout("id:api-create-menu")?.x === 310);
  expect(app.layout("id:api-create-menu")!.y).toBeLessThan(100);
  await app.keyboard.press("Escape");
  await app.press("id:add-request");
  await app.press("id:new-request");
  await app.waitFor("id:url");
  expect(app.shows("id:api-create-menu")).toBe(false);
});

test("folder labels open native tabs while the independent disclosure control only toggles descendants", async () => {
  const app = await launch();
  await app.waitFor("id:send");
  await app.press("label:折叠或展开目录 示例接口");
  expect(app.shows("id:directory-heading")).toBe(false);
  await app.press("label:示例接口");
  await app.waitFor("id:directory-heading");
  await app.press("id:directory-settings-tab");
  await app.type("label:目录 Markdown 正文", "## 原生目录说明");
  await app.press("id:directory-description-preview");
  await app.waitFor("text:/原生目录说明/");
  await app.keyboard.press("mod+s");
  await app.waitFor("text:已保存到本地");
  const saved = JSON.parse(
    app
      .requests()
      .filter((r) => r.method === "PUT")
      .at(-1)!.body!,
  );
  expect(saved.settings.folderDescriptions["示例接口"]).toBe("## 原生目录说明");
  await app.press("id:directory-list-tab");
  await app.press("id:directory-request-first");
  await app.waitFor("id:send");
  await app.press("id:folder-tab-示例接口");
  await app.press("label:关闭 示例接口");
  await app.waitFor("id:send");
  expect(app.shows("id:folder-tab-示例接口")).toBe(false);
});

test("switching themes and opening settings at compact width keeps the workspace navigable", async () => {
  const app = await launch(920, 680);
  await app.waitFor("id:theme");
  await app.press("id:theme");
  await app.press("id:page-settings");
  await app.waitFor("id:project-basic-heading");
  expect(app.layout("id:project-basic-heading")!.hidden).toBe(false);
  await app.press("id:page-apis");
  await app.waitFor("id:url");
  expect(app.layout("id:send")!.clipped).toBe(false);
});

test("footer preferences change only new HTTP requests and Escape restores the draft and keyboard focus", async () => {
  const app = await launch();
  await app.waitFor("id:appearance-settings");
  await app.press("id:appearance-settings");
  await app.waitFor("id:appearance-content");
  const frame = app.layout("id:appearance-frame")!;
  expect([frame.x, frame.y]).toEqual([155, 125]);
  await app.press("label:增大字体");
  await app.waitFor("text:110%");
  await app.press("id:settings-tab-send");
  await app.clear("id:settings-timeout");
  await app.type("id:settings-timeout", "10");
  await app.press("text:应用");
  await app.waitFor("text:请输入 100 至 60000 毫秒的整数");
  await app.clear("id:settings-timeout");
  await app.type("id:settings-timeout", "3456");
  await app.press("text:应用");
  await app.press("label:请求自动重定向（同源）");
  await app.press("id:settings-tab-after");
  await app.press("label:发送后切换到实时响应");
  await app.keyboard.press("Escape");
  await app.waitFor("id:body-code");
  await app.keyboard.press("Enter");
  await app.waitFor("id:appearance-content");
  await app.keyboard.press("Escape");
  await app.waitFor("id:appearance-dialog", { state: "gone" });
  await app.press("id:add-request");
  await app.press("text:HTTP");
  await app.type("id:url", origin + "/new");
  await app.press("id:response-响应头");
  await app.press("id:send");
  await app.waitFor("text:200");
  const called = JSON.parse(
    app.requests().find((r) => r.url.endsWith("/execute"))!.body!,
  ).request;
  expect([called.method, called.timeout, called.redirect.maxHops]).toEqual([
    "POST",
    3456,
    3,
  ]);
  await app.press("id:save");
  await app.waitFor("text:已保存到本地");
  const saved = JSON.parse(
    app
      .requests()
      .filter((r) => r.method === "PUT")
      .at(-1)!.body!,
  );
  expect(saved.requests.find((r: any) => r.id === request.id).body).toBe(
    request.body,
  );
  expect(saved.requests.find((r: any) => r.id === request.id).timeout).toBe(
    undefined,
  );
});

test("appearance language keeps entered request names and content intact", async () => {
  const app = await open("./workbench-fixture.tsx", {
    width: 570,
    height: 650,
    platform: "linux",
    network: server({ requests: [{ ...request, name: "设置" }] }),
  });
  await app.waitFor("id:appearance-settings");
  await app.press("id:appearance-settings");
  await app.press("label:语言");
  await app.press("text:English / EN");
  await app.waitFor(
    "text:Some advanced screens and messages are available in Chinese.",
  );
  await app.press("id:appearance-close");
  expect(app.shows("text:Settings")).toBe(true);
  expect(app.shows("text:设置")).toBe(true);
});

test("a manual response can fill the selected native example slot without changing the HTTP body", async () => {
  const app = await launch();
  await app.waitFor("id:appearance-settings");
  await app.press("id:appearance-settings");
  await app.press("id:settings-tab-after");
  await app.press("label:将响应保存为示例");
  await app.press("text:自动保存到成功示例");
  await app.press("id:appearance-close");
  await app.press("id:send");
  await app.waitFor("text:200");
  await app.press("id:save");
  await app.waitFor("text:已保存到本地");
  const saved = JSON.parse(
    app
      .requests()
      .filter((r) => r.method === "PUT")
      .at(-1)!.body!,
  );
  expect(saved.requests[0].body).toBe(request.body);
  expect(saved.requests[0].examples[0].body).toBe('{"ok":true}');
  expect(saved.requests[0].examples[0].name).toBe("成功");
});

test("native proxy changes are scoped to the confirmed settings revision and never put the password in a project", async () => {
  const path = origin + "/api/workbench/network";
  const original = {
    revision: 3,
    proxy: {
      mode: "off",
      host: "",
      port: "",
      http: true,
      https: false,
      auth: false,
      user: "",
      hasPassword: false,
    },
    ca: { enabled: false, name: "" },
    clients: [],
  };
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: {
      ...server(),
      ["GET " + path]: { body: original },
      ["POST " + path]: (request: any) => {
        const input = JSON.parse(request.body);
        return {
          body: {
            ...original,
            revision: 4,
            proxy: {
              ...original.proxy,
              mode: input.mode,
              host: input.host,
              port: input.port,
              user: input.user,
              auth: input.auth,
              hasPassword: Boolean(input.password),
            },
          },
        };
      },
    },
  });
  await app.waitFor("id:appearance-settings");
  await app.press("id:appearance-settings");
  await app.press("id:settings-tab-proxy");
  await app.waitFor("label:代理模式");
  await app.press("label:代理模式");
  await app.press("text:自定义");
  await app.type("label:代理服务器", "127.0.0.1");
  await app.type("label:端口", "8080");
  await app.press("label:身份验证");
  await app.type("label:用户名", "fixture");
  await app.type("label:密码", "temporary-example");
  await app.press("text:保存代理设置");
  await app.waitFor("text:已保存");
  const change = JSON.parse(
    app.requests().find((r) => r.method === "POST" && r.url === path)!.body!,
  );
  expect([
    change.action,
    change.mode,
    change.host,
    change.revision,
    change.password,
  ]).toEqual(["proxy", "custom", "127.0.0.1", 3, "temporary-example"]);
  expect(app.value("label:密码")).toBe("");
  expect(app.requests().filter((r) => r.method === "PUT")).toHaveLength(0);
});

test("Windows has separate system and environment proxy settings", async () => {
  const path = origin + "/api/workbench/network";
  const settings = {
    revision: 0,
    proxy: { mode: "off", host: "", port: "", http: true, https: false },
    ca: { enabled: false, name: "" },
    clients: [],
  };
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "windows",
    network: {
      ...server(),
      ["GET " + path]: { body: settings },
      ["POST " + path]: (request: any) => {
        const input = JSON.parse(request.body);
        settings.revision++;
        settings.proxy.mode = input.mode;
        return { body: settings };
      },
    },
  });
  await app.waitFor("id:appearance-settings");
  await app.press("id:appearance-settings");
  await app.press("id:settings-tab-proxy");
  await app.waitFor("label:代理模式");
  for (const label of ["使用系统代理", "使用环境变量代理"]) {
    await app.press("label:代理模式");
    await app.press("text:" + label);
    await app.waitFor("text:已保存");
  }
  const writes = app
    .requests()
    .filter((request) => request.method === "POST" && request.url === path)
    .map((request) => JSON.parse(request.body!));
  expect(writes).toEqual([
    { action: "proxy", mode: "system", revision: 0 },
    { action: "proxy", mode: "environment", revision: 1 },
  ]);
});

test("the wide body editor expands from its corner, closes on Escape and retains send and save shortcuts", async () => {
  const app = await launch();
  await app.waitFor("id:expand-body");
  const button = app.layout("id:expand-body")!;
  expect([button.x, button.y, button.width, button.height]).toEqual([
    1093, 315, 26, 24,
  ]);
  await app.press("id:theme");
  await app.press("id:expand-body");
  expect(app.layout("id:body-code")!.height).toBeGreaterThan(450);
  await app.keyboard.press("Escape");
  expect(app.layout("id:body-code")!.height).toBe(168);
  await app.keyboard.press("mod+s");
  await app.waitFor("text:已保存到本地");
  await app.keyboard.press("mod+enter");
  await app.waitFor("text:200");
  expect(app.requests().filter((r) => r.url.endsWith("/execute")).length).toBe(
    1,
  );
});

test("a response can be copied into the native body editor and sent from the preserved draft", async () => {
  const app = await launch();
  await app.waitFor("id:send");
  await app.press("id:send");
  await app.waitFor("text:200");
  await app.press("label:复制响应正文");
  const body = app.clipboard();
  expect(JSON.parse(body!)).toEqual({ ok: true });
  await app.press("id:expand-body");
  await app.keyboard.press("mod+a");
  await app.keyboard.press("mod+v");
  await app.press("id:expand-body");
  await app.press("id:param-headers");
  await app.press("id:param-body");
  await app.press("id:send");
  await app.waitUntil(
    () => app.requests().filter((r) => r.url.endsWith("/execute")).length === 2,
  );
  const sent = app
    .requests()
    .filter((r) => r.url.endsWith("/execute"))
    .at(-1);
  expect(JSON.parse(sent!.body!).request.body).toBe(body);
});

test("Markdown documents created from the sidebar can be edited, previewed and saved without HTML rendering", async () => {
  const app = await launch();
  await app.waitFor("id:add-request");
  await app.press("id:add-request");
  await app.press("text:Markdown");
  await app.waitFor("label:Markdown 正文");
  await app.type("label:Markdown 正文", "# 原生文档\n\n工作区说明");
  await app.press("text:预览");
  await app.waitFor("id:document-preview");
  expect(app.shows("text:原生文档")).toBe(true);
  await app.press("id:workspace-document-save");
  await app.waitFor("text:已保存到本地");
  const put = app.requests().find((r) => r.method === "PUT")!;
  expect(JSON.parse(put.body!).documents[0].content).toBe(
    "# 原生文档\n\n工作区说明",
  );
});

test("before and after actions keep their own scripts, preserve waits and send only on request", async () => {
  const app = await launch();
  await app.waitFor("id:param-before");
  await app.press("id:param-before");
  await app.press("text:＋ 添加操作项");
  await app.press("text:等待");
  await app.waitFor("id:wait-ms-0");
  expect(app.value("id:wait-ms-0")).toBe("1000");
  await app.press("text:＋ 添加操作项");
  await app.press("text:自定义脚本");
  await app.type("label:前置脚本", "// 本地预处理");
  await app.press("id:param-after");
  await app.press("text:＋ 添加操作项");
  await app.press("text:自定义脚本");
  await app.type("id:expanded-script-code", "// 响应备注");
  await app.press("label:应用到接口");
  await app.waitFor("id:share-window", { state: "gone" });
  await app.press("id:param-before");
  expect(app.value("label:前置脚本")).toBe("// 本地预处理");
  expect(app.requests().some((r) => r.url.endsWith("/execute"))).toBe(false);
  await app.press("id:send");
  await app.waitFor("text:200");
  const data = JSON.parse(
    app.requests().find((r) => r.url.endsWith("/execute"))!.body!,
  ).request;
  expect([
    data.beforeScript,
    data.afterScript,
    data.before[0].milliseconds,
  ]).toEqual(["// 本地预处理", "// 响应备注", 1000]);
});

test("a native dictionary model can be saved and applied to a request in QuickJS", async () => {
  const app = await launch();
  await app.waitFor("id:page-dictionary");
  await app.press("id:page-dictionary");
  await app.press("label:数据模型");
  await app.press("label:＋ 新建数据模型");
  await app.type("label:模型名称", "本地数据");
  await app.press("label:保存模型");
  await app.waitFor("text:本地数据");
  await app.press("text:应用到当前接口");
  await app.keyboard.press("mod+s");
  await app.waitFor("text:已保存到本地");
  const saved = JSON.parse(
    app.requests().find((r) => r.method === "PUT")!.body!,
  );
  expect(saved.dictionary[0].name).toBe("本地数据");
  expect(saved.requests[0].schema).toEqual(saved.dictionary[0].schema);
});

test("native database input remains local until a user confirms a write or a temporary grant", async () => {
  const lane = origin + "/api/projects/demo";
  const app = await open("./workbench-fixture.tsx", {
    width: 780,
    height: 848,
    platform: "linux",
    network: {
      ...server(),
      ["GET " + origin + "/api/database-capabilities"]: {
        body: { sqlserverReadOnlyPreview: true },
      },
      ["GET " + lane + "/database-connections"]: { body: [] },
      ["POST " + lane + "/database"]: { body: { changed: 1 } },
      ["POST " + lane + "/database-connections"]: { body: { id: "ephemeral" } },
    },
  });
  await app.waitFor("id:page-dictionary");
  await app.press("id:page-dictionary");
  await app.press("text:数据库管理");
  await app.press("text:配置连接");
  await app.type("id:db-filename", "/tmp/local-fixture.db");
  await app.clear("id:db-sql");
  await app.type("id:db-sql", "UPDATE example SET n = ?");
  await app.clear("label:绑定参数 JSON");
  await app.type("label:绑定参数 JSON", "[42]");
  await app.press("label:仅本次允许 SQLite 写入（单条 DML）");
  app.onDialog(() => "取消");
  await app.press("id:db-query");
  expect(app.requests().filter((r) => r.method === "POST")).toHaveLength(0);
  expect(app.shows("text:执行只读查询")).toBe(true);
  await app.press("label:仅本次允许 SQLite 写入（单条 DML）");
  app.onDialog(() => "确认写入");
  await app.press("id:db-query");
  await app.waitFor("id:db-result");
  expect(
    JSON.parse(
      app
        .requests()
        .find((r) => r.url.endsWith("/database") && r.method === "POST")!.body!,
    ),
  ).toEqual({
    type: "sqlite",
    filename: "/tmp/local-fixture.db",
    allowWrite: true,
    sql: "UPDATE example SET n = ?",
    parameters: [42],
  });
  await app.press("text:授权为本项目会话连接");
  app.onDialog(() => "取消");
  await app.press("text:确认授权");
  expect(
    app
      .requests()
      .filter(
        (r) => r.url.endsWith("/database-connections") && r.method === "POST",
      ),
  ).toHaveLength(0);
  await app.press("text:管理会话连接");
  await app.press("text:配置连接");
  expect(app.value("id:db-filename")).toBe("");
  expect(app.requests().some((r) => r.method === "PUT")).toBe(false);
});

test("cloning, cancelling removal and restoring a saved request preserves independent data", async () => {
  const app = await launch();
  await app.waitFor("id:duplicate");
  await app.press("id:duplicate");
  await app.press("label:创建用户 副本");
  app.onDialog(() => "取消");
  await app.press("id:delete");
  expect(app.shows("label:创建用户 副本")).toBe(true);
  app.onDialog(() => "确定");
  await app.press("id:delete");
  await app.press("id:page-trash");
  await app.waitFor("text:创建用户 副本");
  app.onDialog(() => "确认恢复");
  await app.press("text:恢复");
  await app.waitFor("text:已恢复接口");
  await app.keyboard.press("Escape");
  await app.keyboard.press("mod+s");
  await app.waitFor("text:已保存到本地");
  const saved = JSON.parse(
    app
      .requests()
      .filter((r) => r.method === "PUT")
      .at(-1)!.body!,
  ).requests;
  expect(saved.length).toBe(2);
  expect(saved[0].id === saved[1].id).toBe(false);
  expect(
    saved.map((entry: any) => [entry.body, Boolean(entry.deletedAt)]),
  ).toEqual([
    [request.body, false],
    [request.body, false],
  ]);
});

test("restoring a stored request from the centered recycle bin leaves an unrelated URL draft on screen", async () => {
  const removed = {
    ...request,
    id: "removed",
    name: "已回收接口",
    deletedAt: "2026-01-01T10:00:00Z",
  };
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1188,
    height: 848,
    network: server({
      configRevision: 1,
      _diskFingerprint: "base",
      requests: [request, removed],
    }),
  });
  await app.waitFor("id:url");
  await app.clear("id:url");
  await app.type("id:url", "http://127.0.0.1/unsaved");
  await app.press("id:page-trash");
  await app.waitFor("text:已回收接口");
  const dialog = app.layout("id:native-panel")!;
  expect([dialog.x, dialog.width, dialog.height]).toEqual([194, 800, 459]);
  app.onDialog(() => "确认恢复");
  await app.press("text:恢复");
  await app.waitFor("text:已恢复接口");
  const snapshot = JSON.parse(
    app.requests().find((r) => r.method === "PUT")!.body!,
  );
  expect(snapshot.requests[0].url).toBe(request.url);
  expect(Boolean(snapshot.requests[1].deletedAt)).toBe(false);
  await app.keyboard.press("Escape");
  expect(app.value("id:url")).toBe("http://127.0.0.1/unsaved");
});

test("minimum window still exposes send, the active request and scrollable creation actions", async () => {
  const app = await launch(400, 460);
  await app.waitFor("id:send");
  const send = app.layout("id:send")!;
  expect(send.x + send.width).toBeLessThan(400);
  expect(send.width).toBeGreaterThan(30);
  await app.press("label:新建接口标签页");
  await app.waitFor("id:api-create-menu");
  const menu = app.layout("id:api-create-menu")!;
  expect(menu.x).toBeGreaterThan(0);
  expect(menu.x + menu.width).toBeLessThan(400);
  expect(menu.y + menu.height).toBeLessThan(461);
  await app.scroll("id:api-create-menu >> label:HTTP", 300);
  await app.press("label:其他文件导入");
  await app.waitFor("text:选择本地文件");
});

test("a long project title leaves room for every compact window action", async () => {
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 400,
    height: 460,
    network: server({ name: "本地回归项目名称".repeat(12) }),
  });
  await app.waitFor("id:url");
  const ids = [
    "new-project",
    "project-search-trigger",
    "save-project",
    "theme",
  ];
  let right = 0;
  for (const id of ids) {
    const box = app.layout("id:" + id)!;
    expect(box.x).toBeGreaterThanOrEqual(right);
    expect(box.width).toBeGreaterThan(18);
    right = box.x + box.width;
  }
  expect(right).toBeLessThanOrEqual(400);
  const settings = app.layout("id:appearance-settings")!;
  expect(settings.x + settings.width).toBeLessThanOrEqual(400);
  await app.press("id:appearance-settings");
  await app.waitFor("text:外观");
});

test("lost gRPC creation response restores on a fresh native window using a read-only receipt", async () => {
  const def = {
    id: "chat",
    name: "恢复流",
    service: "fixture.Echo",
    method: "Chat",
    proto: "local",
    target: "grpc://localhost:3012",
  };
  const intentId = "11111111-1111-4111-8111-111111111111";
  const instanceId = "22222222-2222-4222-8222-222222222222";
  const session = {
    id: "stream-recovered",
    type: "grpc",
    definitionId: def.id,
    lifecycle: "active",
    requestState: "writable",
    streaming: { request: true, response: true },
    messages: [],
    requestMessages: [],
    recordSaved: false,
    receiptState: null,
  };
  const base = origin + "/api/projects/demo/grpc-";
  const network = {
    ...server({ settings: { grpcDefinitions: [def] } }),
    ["POST " + base + "schema"]: {
      body: {
        sha256: "1".repeat(64),
        services: [
          {
            name: def.service,
            methods: [
              { name: def.method, requestStream: true, responseStream: true },
            ],
          },
        ],
      },
    },
    ["POST " + base + "creation-intents"]: {
      body: { intentId, instanceId, definitionId: def.id, phase: "reserved" },
    },
    ["POST " + base + "sessions"]: {
      status: 503,
      body: { error: "创建回执丢失" },
    },
    ["GET " + base + "creation-intents/" + instanceId + "/" + intentId]: {
      body: {
        intentId,
        instanceId,
        definitionId: def.id,
        phase: "created",
        retry_safe: false,
        sessionId: session.id,
        session,
      },
    },
  };
  async function show(storage = {}, instance = "local-fixture") {
    const app = await open("./workbench-fixture.tsx", {
      width: 1188,
      height: 848,
      platform: "linux",
      reducedMotion: true,
      storage,
      network: {
        ...network,
        ["GET " + origin + "/api/session"]: {
          body: { version: "0.1.1", instanceId: instance },
        },
      },
    });
    await app.waitFor("text:恢复流");
    await app.press("text:恢复流");
    await app.press("id:grpc-mode-stream");
    await app.waitFor("text:双向流");
    return app;
  }
  const first = await show();
  await first.press("text:连接设置");
  await first.clear("id:grpc-stream-metadata");
  await first.type(
    "id:grpc-stream-metadata",
    '[{"key":"x-test","value":"private-metadata"}]',
  );
  await first.clear("id:grpc-stream-message");
  await first.type("id:grpc-stream-message", '{"text":"private-message"}');
  await first.press("id:grpc-stream-start");
  await first.waitFor("text:创建回执丢失");
  expect(first.enabled("id:grpc-stream-start")).toBe(false);
  const saved = first.storage();
  expect(JSON.stringify(saved)).toContain(intentId);
  expect(JSON.stringify(saved).includes("private-")).toBe(false);
  const second = await show(saved);
  expect(second.enabled("id:grpc-stream-start")).toBe(false);
  await second.press("id:grpc-stream-refresh");
  await second.waitFor("text:已连接");
  expect(
    second
      .requests()
      .filter((r) => r.url.startsWith(base) && !r.url.endsWith("schema"))
      .map((r) => r.method),
  ).toEqual(["GET"]);
  const restart = await show(saved, "another-service");
  expect(restart.enabled("id:grpc-stream-start")).toBe(true);
  expect(restart.enabled("id:grpc-stream-refresh")).toBe(false);
  expect(
    restart
      .requests()
      .some(
        (r) =>
          r.url.includes("creation-intents") || r.url.endsWith("grpc-sessions"),
      ),
  ).toBe(false);
});

test("recent versions preview the stored definition and bulk removal stays in the draft until Save", async () => {
  const when = "2026-01-10T08:15:00.000Z";
  const receipt = {
    projectId: "demo",
    configRevision: 1,
    tracked: 1,
    untracked: 0,
    rows: [
      {
        requestId: request.id,
        method: request.method,
        name: request.name,
        version: 1,
        currentCreatedAt: when,
      },
    ],
  };
  const base = origin + "/api/projects/demo";
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    reducedMotion: true,
    network: {
      ...server({ configRevision: 1, _diskFingerprint: "initial" }),
      ["GET " + base + "/recent-saved-definitions"]: { body: receipt },
      ["GET " +
      base +
      "/definition-history/version?requestId=first&historyId=current"]: {
        body: {
          projectId: "demo",
          configRevision: 1,
          requestId: "first",
          version: 1,
          createdAt: when,
          definition: { ...request, description: "磁盘上的说明" },
        },
      },
    },
  });
  await app.waitFor("id:url");
  await app.press("id:page-recent");
  await app.waitFor("text:起始版本（首次记录）");
  const tabs = app.layout("id:recent-tabs")!;
  expect([tabs.x, tabs.y, tabs.height]).toEqual([66, 60, 32]);
  await app.press("label:预览 创建用户");
  await app.waitFor("text:磁盘上的说明");
  const preview = app.layout("id:recent-preview-frame")!;
  expect([preview.x, preview.width, preview.height]).toEqual([389, 799, 848]);
  await app.keyboard.press("escape");
  await app.press("label:选择 创建用户");
  app.onDialog(() => "取消");
  await app.press("text:批量删除");
  expect(app.shows("text:已选 1 项")).toBe(true);
  app.onDialog(() => "移到回收站");
  await app.press("text:批量删除");
  await app.waitFor("text:已移到回收站，请保存项目");
  expect(app.requests().filter((r) => r.method !== "GET").length).toBe(0);
  await app.press("id:save-project");
  await app.waitFor("text:已保存到本地");
  expect(
    !!JSON.parse(app.requests().find((r) => r.method === "PUT")!.body!)
      .requests[0].deletedAt,
  ).toBe(true);
});

test("a changed saved-version receipt leaves unrelated drafts untouched and never opens stale content", async () => {
  const time = "2026-01-10T08:15:00.000Z",
    base = origin + "/api/projects/demo";
  const app = await open("./workbench-fixture.tsx", {
    width: 840,
    height: 670,
    platform: "linux",
    network: {
      ...server({ configRevision: 1 }),
      ["GET " + base + "/recent-saved-definitions"]: {
        body: {
          projectId: "demo",
          configRevision: 1,
          tracked: 1,
          untracked: 0,
          rows: [
            {
              requestId: "first",
              method: "POST",
              name: request.name,
              version: 1,
              currentCreatedAt: time,
            },
          ],
        },
      },
      ["GET " +
      base +
      "/definition-history/version?requestId=first&historyId=current"]: {
        body: {
          projectId: "demo",
          configRevision: 2,
          requestId: "first",
          version: 2,
          createdAt: time,
          definition: { ...request, description: "changed" },
        },
      },
    },
  });
  await app.waitFor("id:url");
  await app.clear("id:url");
  await app.type("id:url", "http://127.0.0.1/draft");
  await app.press("id:page-recent");
  await app.waitFor("text:起始版本（首次记录）");
  expect(app.shows("label:选择 创建用户")).toBe(false);
  await app.press("label:预览 创建用户");
  await app.waitFor("text:已保存版本已变化，请重新读取。");
  expect(app.shows("text:changed")).toBe(false);
  await app.keyboard.press("escape");
  await app.press("id:page-apis");
  expect(app.value("id:url")).toBe("http://127.0.0.1/draft");
  expect(app.requests().some((r) => r.method === "PUT")).toBe(false);
});

test("project settings retain the blue baseline dimensions and isolate metadata, cancellation and the Git action from an unsaved request", async () => {
  const app = await launch();
  await app.waitFor("id:url");
  await app.clear("id:url");
  await app.type("id:url", "http://127.0.0.1/unsaved");
  app.onDialog(() => "复制路径");
  await app.press("id:page-git");
  await app.waitUntil(() => app.clipboard() === "/local/默认项目");
  expect(app.value("id:url")).toBe("http://127.0.0.1/unsaved");
  await app.press("id:page-settings");
  await app.waitFor("id:project-identity");
  const sidebar = app.layout("id:project-settings-sidebar")!,
    identity = app.layout("id:project-identity")!;
  expect([
    sidebar.x,
    sidebar.y,
    sidebar.width,
    identity.x,
    identity.y,
    identity.height,
  ]).toEqual([50, 44, 280, 354, 124, 48]);
  await app.press("id:project-edit-name");
  await app.waitFor("id:project-metadata-input");
  await app.clear("id:project-metadata-input");
  await app.press("id:project-form-submit");
  await app.waitFor("id:project-form-error");
  await app.type("id:project-metadata-input", "蓝灰色项目");
  await app.keyboard.press("mod+s");
  await app.waitUntil(() => !app.shows("id:project-form"));
  await app.waitFor("text:蓝灰色项目");
  const writes = app
    .requests()
    .filter((r) => r.method === "PUT" && r.url.endsWith("/projects/demo"));
  expect(writes.length).toBe(1);
  expect(JSON.parse(writes[0].body!).requests[0].url).toBe(request.url);
  await app.press("id:project-edit-description");
  await app.waitFor("id:project-metadata-input");
  await app.type("id:project-metadata-input", "不应落盘");
  await app.keyboard.press("Escape");
  await app.waitUntil(() => !app.shows("id:project-form"));
  await app.press("id:page-apis");
  expect(app.value("id:url")).toBe("http://127.0.0.1/unsaved");
  await app.keyboard.press("mod+s");
  await app.waitUntil(
    () =>
      app
        .requests()
        .filter((r) => r.method === "PUT" && r.url.endsWith("/projects/demo"))
        .length === 2,
  );
  const saved = JSON.parse(
    app
      .requests()
      .filter((r) => r.method === "PUT")
      .at(-1)!.body!,
  );
  expect(saved.name).toBe("蓝灰色项目");
  expect(saved.description || "").toBe("");
  expect(saved.requests[0].url).toBe("http://127.0.0.1/unsaved");
});

test("project resource navigation collapses and a function can be saved only for the tested native input and code", async () => {
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: {
      ...server({ configRevision: 1, _diskFingerprint: "project-base" }),
      ["POST " + origin + "/api/projects/demo/function-preview"]: {
        body: { value: "示例", logs: [] },
      },
    },
  });
  await app.waitFor("id:url");
  await app.press("id:page-settings");
  await app.press("id:settings-nav-resources");
  expect(app.shows("id:settings-nav-functions")).toBe(false);
  await app.press("id:settings-nav-resources");
  await app.press("id:settings-nav-functions");
  await app.press("id:new-functions");
  await app.type("id:resource-input-name", "identity");
  await app.press("id:project-form-submit");
  await app.waitFor("id:project-form-error");
  await app.press("text:测试函数");
  await app.waitFor('text:"示例"');
  await app.clear("id:resource-input-body");
  await app.type("id:resource-input-body", "return text + '!';");
  await app.press("id:project-form-submit");
  expect(app.requests().filter((r) => r.method === "PUT").length).toBe(0);
  await app.press("text:测试函数");
  await app.waitFor('text:"示例"');
  await app.press("id:project-form-submit");
  await app.waitUntil(() => !app.shows("id:project-form"));
  const record = JSON.parse(
    app.requests().find((r) => r.method === "PUT")!.body!,
  ).settings.functions[0];
  expect(record).toEqual({
    name: "identity",
    kind: "transform",
    body: "return text + '!';",
  });
  await app.press("id:settings-nav-parameterDescriptions");
  await app.press("id:new-parameterDescriptions");
  await app.type("id:resource-input-key", "city");
  await app.type("id:resource-input-description", "城市名称");
  await app.press("id:project-form-submit");
  await app.waitFor("text:城市名称");
  await app.press("id:settings-nav-mock");
  await app.press("label:启用本项目本地 Mock");
  await app.press("text:保存配置");
  const saved = JSON.parse(
    app
      .requests()
      .filter((r) => r.method === "PUT")
      .at(-1)!.body!,
  );
  expect(saved.settings.mockEnabled).toBe(false);
  expect(saved.settings.parameterDescriptions[0]).toEqual({
    key: "city",
    description: "城市名称",
  });
});

test("archiving can be cancelled, then confirmed once, and the replacement project keeps the archived project recoverable", async () => {
  const fixtures = server({
      configRevision: 1,
      _diskFingerprint: "archive-base",
    }),
    getProject = fixtures["GET " + origin + "/api/projects/demo"] as () => any;
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: {
      ...fixtures,
      ["GET " + origin + "/api/projects"]: () => ({
        body: [
          {
            id: "demo",
            name: "默认项目",
            archived: !!getProject().body.archived,
          },
          { id: "next", name: "另一个项目" },
        ],
      }),
      ["GET " + origin + "/api/projects/next"]: () => ({
        body: {
          ...getProject().body,
          id: "next",
          name: "另一个项目",
          archived: false,
          requests: [{ ...request, id: "next-api" }],
        },
      }),
    },
  });
  await app.waitFor("id:url");
  await app.press("id:page-settings");
  await app.press("id:project-more");
  await app.waitFor("id:project-archive");
  app.onDialog(() => "取消");
  await app.press("id:project-archive");
  expect(app.requests().filter((r) => r.method === "PUT").length).toBe(0);
  await app.press("id:project-more");
  await app.waitFor("id:project-archive");
  app.onDialog(() => "归档项目");
  await app.press("id:project-archive");
  await app.waitFor("id:url");
  await app.waitFor("text:另一个项目");
  expect(app.requests().filter((r) => r.method === "PUT").length).toBe(1);
  expect(
    JSON.parse(app.requests().find((r) => r.method === "PUT")!.body!).archived,
  ).toBe(true);
  await app.press("id:page-trash");
  await app.waitFor("text:默认项目");
});

test("a lost Socket.IO create receipt survives a native window restart without storing credentials or opening another connection", async () => {
  const definition = {
    id: "event-owner",
    name: "事件恢复",
    url: "http://127.0.0.1:3210/",
    path: "/socket.io/",
    events: [],
    version: 4,
    transport: "websocket",
  };
  const intentId = "33333333-3333-4333-8333-333333333333",
    instanceId = "44444444-4444-4444-8444-444444444444";
  const session = {
    id: "session-recovered",
    type: "socketio",
    state: "open",
    definition,
    events: [],
    listeningEvents: [],
    ownerSequence: 0,
    ownerSends: [],
  };
  const base = origin + "/api/projects/demo/socketio-";
  const network = {
    ...server({ settings: { socketioDefinitions: [definition] } }),
    ["POST " + base + "creation-intents"]: {
      body: {
        phase: "reserved",
        intentId,
        instanceId,
        definitionId: definition.id,
      },
    },
    ["POST " + base + "sessions"]: {
      status: 503,
      body: { error: "连接回执丢失" },
    },
    ["GET " + base + "creation-intents/" + instanceId + "/" + intentId]: {
      body: {
        phase: "created",
        intentId,
        instanceId,
        definitionId: definition.id,
        sessionId: session.id,
        session,
      },
    },
    ["GET " + base + "sessions/" + session.id]: { body: session },
  };
  async function show(storage = {}, instance = "local-fixture") {
    const app = await open("./workbench-fixture.tsx", {
      width: 1188,
      height: 848,
      platform: "linux",
      storage,
      reducedMotion: true,
      network: {
        ...network,
        ["GET " + origin + "/api/session"]: {
          body: { version: "0.1.1", instanceId: instance },
        },
      },
    });
    await app.waitFor("text:事件恢复");
    await app.press("text:事件恢复");
    await app.waitUntil(() => app.enabled("id:socketio-save"));
    return app;
  }
  const first = await show();
  await first.press("text:请求头");
  await first.clear("label:请求头（JSON 对象）");
  await first.paste("label:请求头（JSON 对象）", {
    text: '{"x-fixture":"private-header"}',
  });
  await first.press("text:发送消息");
  await first.type("label:消息", "private-payload");
  await first.press("id:protocol-connect");
  await first.waitFor("text:核对连接");
  const storage = first.storage(),
    raw = Object.entries(storage).find(([key]) =>
      key.startsWith("native.socketio.session."),
    )![1];
  expect(raw).toContain(intentId);
  expect(raw.includes("private-")).toBe(false);
  const restored = await show(storage);
  await restored.press("id:protocol-connect");
  await restored.waitFor("text:open");
  expect(
    restored
      .requests()
      .filter((r) => r.method === "POST" && r.url.startsWith(base)).length,
  ).toBe(0);
  expect(
    restored
      .requests()
      .filter((r) => r.method === "GET" && r.url.includes(intentId)).length,
  ).toBe(1);
  const restarted = await show(storage, "another-service");
  await restarted.waitFor("text:/本地服务已重启/");
  expect(restarted.shows("text:连接")).toBe(true);
  expect(restarted.requests().some((r) => r.url.startsWith(base))).toBe(false);
});

test("the selected protocol tab stays in view when the window narrows and the sidebar separator restores its keyboard width", async () => {
  const app = await launch();
  await app.waitFor("id:resize-sidebar");
  await app.press("id:resize-sidebar");
  await app.keyboard.press("right");
  await app.waitUntil(
    () =>
      JSON.parse(app.storage()["native.preferences"] || "{}")[
        "api-sidebar-width"
      ] === "275",
  );
  await app.keyboard.press("home");
  await app.waitUntil(
    () =>
      JSON.parse(app.storage()["native.preferences"] || "{}")[
        "api-sidebar-width"
      ] === "124",
  );
  await app.press("id:add-request");
  await app.press("text:Socket.IO");
  await app.waitFor("id:socketio-body");
  await app.setViewport(420, 490);
  const selected = () => app.layout("label:未命名Socket.IO会话"),
    strip = () => app.layout("id:workspace-tab-strip");
  await app.waitUntil(() => {
    const a = selected(),
      b = strip();
    return !!a && !!b && a.x >= b.x - 1 && a.x < b.x + b.width - 14;
  });
  await app.press("text:事件");
  await app.type("label:事件名 1", "sample-event");
  expect(app.value("label:事件名 1")).toBe("sample-event");
});

test("a lost native plan receipt survives restart, reading history and cancellation without replay", async () => {
  const plan = {
    id: "plan-private",
    name: "一次执行",
    environmentId: "dev",
    statusPolicy: "strict200",
    steps: [
      {
        id: "step-one",
        name: "快照",
        request: { ...request, body: "private-payload" },
      },
    ],
  };
  const endpoint = origin + "/api/projects/demo/run";
  const net = {
    ...server({
      plans: [plan],
      _diskFingerprint: "initial",
      configRevision: 1,
    }),
    ["POST " + endpoint]: { status: 503, body: { error: "执行回执丢失" } },
    ["POST " + origin + "/api/cancel"]: { body: { ok: true } },
  };
  async function show(storage = {}) {
    const app = await open("./workbench-fixture.tsx", {
      width: 1188,
      height: 848,
      platform: "linux",
      network: net,
      storage,
      reducedMotion: true,
    });
    await app.waitFor("id:top-plans");
    await app.press("id:top-plans");
    await app.waitFor("label:选择计划 一次执行");
    await app.press("label:选择计划 一次执行");
    return app;
  }
  const first = await show();
  await first.press("id:plan-run");
  await first.waitFor("text:上一次执行的回执仍待核对");
  const payload = JSON.parse(
    first.requests().find((r) => r.url === endpoint)!.body!,
  );
  const store = first.storage(),
    key = "native.plan.run.demo",
    raw = store[key];
  expect(JSON.parse(raw).id).toBe(payload.runId);
  expect(raw.includes("private-payload")).toBe(false);
  const next = await show(store);
  await next.waitFor("label:核对执行记录");
  expect(next.enabled("id:plan-run")).toBe(false);
  await next.press("label:停止待核对的执行");
  await next.waitFor("text:已请求停止");
  expect(next.enabled("label:停止待核对的执行")).toBe(false);
  const stops = next.requests().filter((r) => r.url.endsWith("/cancel"));
  expect(stops.length).toBe(1);
  expect(JSON.parse(stops[0].body!).id).toBe(payload.runId);
  next.onDialog(() => "返回");
  await next.press("label:核对执行记录");
  await next.waitFor("text:暂无执行记录");
  expect(next.storage()[key]).toBe(raw);
  next.onDialog(() => "已核对");
  await next.press("label:核对执行记录");
  await next.waitUntil(() => !next.storage()[key]);
  expect(next.requests().filter((r) => r.url === endpoint).length).toBe(0);
});

test("an execution whose evidence could not be saved keeps its receipt unconfirmed", async () => {
  const plan = { id: "p", name: "存储验证", steps: [] };
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: {
      ...server({ plans: [plan], _diskFingerprint: "a", configRevision: 1 }),
      ["POST " + origin + "/api/projects/demo/run"]: {
        body: {
          id: "evidence-a",
          planId: "p",
          planName: plan.name,
          results: [],
          status: "passed",
          recordSaved: false,
          recordId: null,
          persistenceError: "记录保存尚未确认",
        },
      },
    },
  });
  await app.waitFor("id:top-plans");
  await app.press("id:top-plans");
  await app.press("label:选择计划 存储验证");
  await app.press("id:plan-run");
  await app.waitFor("text:记录保存尚未确认");
  expect(JSON.parse(app.storage()["native.plan.run.demo"]).plan).toBe("p");
  await app.press("id:plan-tab-plans");
  expect(app.enabled("id:plan-run")).toBe(false);
  expect(app.requests().filter((r) => r.url.endsWith("/run")).length).toBe(1);
});

test("saving a captured dictionary definition keeps its HTTP draft local and it can be reused on another parameter", async () => {
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1188,
    height: 848,
    network: server({ configRevision: 1, _diskFingerprint: "1" }),
  });
  await app.waitFor("id:param-headers");
  await app.press("id:param-headers");
  await app.type("id:debug-headers-key-0", "x-review");
  await app.type("label:参数值", "draft-data");
  await app.press("label:定义参数 x-review");
  await app.type("label:参数说明", "用于本地验证");
  await app.press("id:share-window >> label:保存");
  await app.press("id:page-dictionary");
  await app.waitFor("text:临时数据");
  await app.press("label:保存临时数据");
  await app.waitFor("label:编辑 x-review");
  const write = app.requests().find((r) => r.method === "PUT")!;
  const payload = JSON.parse(write.body!);
  expect(payload.requests[0].headers).toEqual([]);
  expect(payload.parameterDictionary[0].example).toBe("draft-data");
  await app.press("id:page-apis");
  await app.press("id:param-query");
  await app.press("label:从字典添加");
  await app.press("id:share-window >> label:应用");
  await app.waitFor("label:定义参数 x-review");
  expect(app.value("label:参数值")).toBe("draft-data");
  await app.press("id:param-headers");
  expect(app.value("id:debug-headers-key-0")).toBe("x-review");
});

test("a visual model draft survives leaving the dictionary and refuses to apply an unfinished field", async () => {
  const app = await launch();
  await app.waitFor("id:page-dictionary");
  await app.press("id:page-dictionary");
  await app.press("label:数据模型");
  await app.press("label:＋ 新建数据模型");
  await app.type("label:模型名称", "model draft");
  await app.press("label:添加根字段");
  await app.type("label:新字段名称", "field");
  await app.press("label:保存模型");
  await app.waitFor("text:请先确认或取消正在添加的字段");
  await app.press("id:page-apis");
  await app.press("id:page-dictionary");
  await app.press("label:数据模型");
  expect(app.value("label:新字段名称")).toBe("field");
  await app.press("label:确认");
  await app.press("label:保存模型");
  await app.waitFor("label:编辑模型 model draft");
  expect(app.requests().some((r) => r.method === "PUT")).toBe(false);
});

test("native request schema edits preserve constraints, cancel atomically and require explicit project save", async () => {
  const app = await launch();
  await app.waitFor("id:url");
  await app.press("label:设计");
  await app.waitFor("id:request-schema-json");
  const initial = {
    type: "object",
    properties: { id: { type: "string", format: "uuid" } },
    additionalProperties: false,
  };
  await app.clear("id:request-schema-json");
  await app.type("id:request-schema-json", JSON.stringify(initial));
  await app.press("id:visual-schema");
  await app.press("label:加字段 根结构");
  await app.type("id:schema-field-name", "discarded");
  await app.keyboard.press("escape");
  expect(JSON.parse(app.value("id:request-schema-json")!)).toEqual(initial);
  await app.press("id:visual-schema");
  await app.press("label:加字段 根结构");
  await app.type("id:schema-field-name", "invoice");
  await app.press("label:应用字段");
  await app.waitFor("label:编辑 invoice");
  await app.press("label:编辑 invoice");
  await app.type("label:字段说明", "发票编号");
  await app.press("label:必填");
  await app.press("label:范围、格式与枚举");
  await app.type("label:最短长度", "3");
  await app.press("id:share-window >> label:确定");
  const schema = {
    ...initial,
    properties: {
      ...initial.properties,
      invoice: { type: "string", description: "发票编号", minLength: 3 },
    },
    required: ["invoice"],
  };
  expect(JSON.parse(app.value("id:request-schema-json")!)).toEqual(schema);
  expect(app.requests().some((v) => v.method === "PUT")).toBe(false);
  await app.keyboard.press("mod+s");
  await app.waitFor("text:已保存到本地");
  const project = JSON.parse(
    app.requests().find((v) => v.method === "PUT")!.body!,
  );
  expect(project.requests[0].schema).toEqual(schema);
});

test("invalid native request schema survives tab navigation and blocks saving or sending until withdrawn", async () => {
  const app = await launch();
  await app.waitFor("id:url");
  await app.press("label:设计");
  const initial = JSON.parse(app.value("id:request-schema-json")!);
  await app.clear("id:request-schema-json");
  await app.type("id:request-schema-json", "{incomplete");
  await app.keyboard.press("mod+s");
  await app.waitFor("text:请先修正或撤回请求 JSON Schema");
  await app.press("label:调试");
  await app.press("id:send");
  expect(
    app
      .requests()
      .some((v) => v.url.endsWith("/execute") || v.method === "PUT"),
  ).toBe(false);
  await app.press("label:设计");
  expect(app.value("id:request-schema-json")).toBe("{incomplete");
  await app.press("label:撤回 Schema 编辑");
  expect(JSON.parse(app.value("id:request-schema-json")!)).toEqual(initial);
});

test("native design parameters keep name entry focused and discard only untouched URL-generated path rows", async () => {
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: server({ requests: [{ ...request, path: [] }] }),
  });
  await app.waitFor("id:url");
  await app.press("label:设计");
  await app.press("id:design-tab-query");
  await app.press("label:待命名 Query 参数必填");
  await app.press("id:design-tab-headers");
  await app.keyboard.press("mod+s");
  await app.waitFor("text:/待命名 Query 参数选项未保存/");
  expect(app.requests().some((x) => x.method === "PUT")).toBe(false);
  await app.press("id:design-tab-query");
  await app.type("id:design-query-key-0", "invoice");
  await app.type("id:design-query-key-0", "Number");
  await app.type("id:design-query-value-0", "0");
  await app.press("label:空值 Query 参数添加等号");
  await app.clear("id:url");
  await app.type("id:url", "/orders/{orderId}/items/{itemId}");
  await app.press("id:design-tab-path");
  await app.waitFor("id:design-path-value-1");
  await app.type("id:design-path-value-0", "42");
  await app.clear("id:url");
  await app.type("id:url", "/orders");
  await app.keyboard.press("mod+s");
  await app.waitFor("text:已保存到本地");
  const saved = JSON.parse(
    app.requests().find((x) => x.method === "PUT")!.body!,
  ).requests[0];
  expect(saved.query).toEqual([
    { key: "invoiceNumber", value: "0", enabled: true, required: true },
  ]);
  expect(saved.queryAddEqual).toBe(false);
  expect(saved.path).toEqual([
    {
      key: "orderId",
      value: "42",
      enabled: true,
      required: true,
      schema: { type: "string" },
    },
  ]);
});

test("response settings migrate bound examples and retain independent media, invalid raw buffers and headers until explicit save", async () => {
  const source = {
    status: "200",
    mediaType: "application/json",
    name: "sample",
  };
  const response = {
    status: "200",
    description: "OK",
    content: {
      "application/json": { schema: { type: "object", properties: {} } },
      "text/plain": { schema: { type: "string" } },
    },
    extensions: { source: "original" },
  };
  const api = {
    ...request,
    openapiExampleBindingsVersion: 1,
    openapiExampleSources: [source],
    responses: [response],
    examples: [
      {
        name: "example",
        status: 200,
        headers: { "content-type": "application/json" },
        body: "{}",
        openapiExampleSource: source,
      },
    ],
  };
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: server({ requests: [api] }),
  });
  await app.waitFor("id:url");
  await app.press("label:设计");
  await app.press("id:design-response-view-settings");
  await app.clear("id:response-settings-status");
  await app.type("id:response-settings-status", "201");
  await app.press("id:design-response-view-headers");
  expect(app.shows("id:response-settings-status")).toBe(true);
  await app.keyboard.press("mod+s");
  expect(app.requests().some((x) => x.method === "PUT")).toBe(false);
  await app.press("id:apply-response-settings");
  await app.press("id:design-response-view-headers");
  await app.type("id:response-header-name", "X-Order");
  await app.type("id:response-header-example", "order-1");
  await app.press("id:apply-response-header");
  const staged = JSON.parse(app.value("id:response-definitions")!);
  expect(staged[0].status).toBe("201");
  expect(staged[0].headers["X-Order"].example).toBe("order-1");
  await app.clear("id:response-definitions");
  await app.type("id:response-definitions", "[{");
  await app.press("label:调试");
  await app.press("id:send");
  expect(app.requests().some((x) => x.url.endsWith("/execute"))).toBe(false);
  await app.press("label:设计");
  expect(app.value("id:response-definitions")).toBe("[{");
  await app.press("label:撤回响应 JSON");
  await app.keyboard.press("mod+s");
  await app.waitFor("text:已保存到本地");
  const saved = JSON.parse(
    app.requests().find((x) => x.method === "PUT")!.body!,
  ).requests[0];
  expect(saved.responses[0]).toEqual({
    ...response,
    status: "201",
    headers: { "X-Order": { schema: { type: "string" }, example: "order-1" } },
  });
  expect(saved.examples[0].openapiExampleSource.status).toBe("201");
  expect(saved.examples[0].status).toBe(201);
  expect(saved.openapiExampleSources[0].status).toBe("201");
});

test("native response examples validate JSON and route edits only to the active status and media", async () => {
  const responses = ["200", "409"].map((status) => ({
    status,
    description: "s" + status,
    content: { "application/json": { schema: { type: "object" } } },
  }));
  const app = await open("./workbench-fixture.tsx", {
    width: 520,
    height: 580,
    platform: "linux",
    network: server({
      requests: [
        {
          ...request,
          responses,
          examples: [{ name: "conflict", status: 409, body: "{}" }],
        },
      ],
    }),
  });
  await app.waitFor("id:url");
  await app.press("label:设计");
  await app.press("label:示例");
  await app.type("id:design-example-body", "[");
  await app.press("id:apply-response-example");
  await app.waitFor("text:JSON 响应示例正文无效");
  await app.press("id:design-response-1");
  expect(app.value("id:design-example-body")).toBe("[");
  await app.clear("id:design-example-body");
  await app.type("id:design-example-body", '{"ok":true}');
  await app.press("id:apply-response-example");
  await app.press("id:design-response-1");
  expect(app.value("id:design-example-body")).toBe("{}");
  await app.keyboard.press("mod+s");
  await app.waitFor("text:已保存到本地");
  const saved = JSON.parse(
    app.requests().find((x) => x.method === "PUT")!.body!,
  ).requests[0];
  expect(saved.examples.map((v: any) => [v.status, v.body])).toEqual([
    [409, "{}"],
    [200, '{"ok":true}'],
  ]);
});

test("design request options keep invalid typed attributes local and preserve historical TLS and multipart fields", async () => {
  const api = {
    ...request,
    timeout: 15000,
    bodyType: "form-data",
    form: [
      {
        key: "upload",
        type: "file",
        requiresFile: true,
        value: "",
        filename: "project.json",
        description: "existing",
      },
    ],
    tls: { ca: "ROOT", extra: "preserved" },
    attributes: { archived: "retained" },
  };
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: server({
      requests: [api],
      settings: {
        attributes: [
          { key: "contact", type: "email", label: "联系人邮箱", enabled: true },
          { key: "count", type: "number", label: "数量", enabled: true },
        ],
      },
    }),
  });
  await app.waitFor("id:url");
  await app.press("label:设计");
  await app.type("label:联系人邮箱", "bad@");
  await app.keyboard.press("mod+s");
  expect(app.requests().some((x) => x.method === "PUT")).toBe(false);
  await app.type("label:联系人邮箱", "example.test");
  await app.type("label:数量", "0");
  await app.clear("label:超时（ms）");
  await app.type("label:超时（ms）", "2500");
  await app.type("label:客户端证书（PEM）", "CERT");
  await app.press("id:design-tab-body");
  await app.press("label:urlencoded");
  await app.waitFor("text:/URLencoded 不支持文件/");
  expect(app.shows("id:design-form-key-0")).toBe(true);
  await app.press("id:design-tab-headers");
  await app.press("label:公共参数（Header）");
  await app.waitFor("id:project-settings-sidebar");
  await app.keyboard.press("mod+s");
  await app.waitFor("text:已保存到本地");
  const saved = JSON.parse(
    app.requests().find((x) => x.method === "PUT")!.body!,
  ).requests[0];
  expect(saved.timeout).toBe(2500);
  expect(saved.attributes).toEqual({
    archived: "retained",
    contact: "bad@example.test",
    count: 0,
  });
  expect(saved.tls).toEqual({ ca: "ROOT", extra: "preserved", cert: "CERT" });
  expect(saved.form).toEqual(api.form);
  expect(saved.bodyType).toBe("form-data");
});

test("native Mock edits and validates complete examples, saves the original request before targeting one and never auto-sends", async () => {
  const api = {
    ...request,
    method: "PATCH",
    url: "https://example.test/order",
    query: [
      { key: "example", value: "old", enabled: true },
      { key: "keep", value: "yes", enabled: true },
    ],
    examples: [
      {
        name: "original",
        status: 201,
        body: "ready",
        headers: { "X-Order": "1" },
        imported: "retained",
      },
    ],
  };
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: server({ requests: [api] }),
  });
  await app.waitFor("id:url");
  await app.press("label:Mock");
  expect(app.value("id:mock-url")).toBe(origin + "/mock/demo/first");
  await app.press("id:mock-edit-0");
  await app.clear("label:示例名称");
  await app.type("label:示例名称", "可用");
  await app.clear("label:示例状态码");
  await app.type("label:示例状态码", "700");
  await app.keyboard.press("mod+s");
  await app.waitFor("text:响应状态须为100至599的整数");
  await app.clear("label:示例状态码");
  await app.type("label:示例状态码", "202");
  await app.clear("label:示例延迟");
  await app.type("label:示例延迟", "15");
  await app.keyboard.press("mod+s");
  expect(app.requests().some((x) => x.method === "PUT")).toBe(false);
  await app.press("id:mock-use-0");
  await app.waitFor("id:send");
  expect(app.value("id:url")).toBe(origin + "/mock/demo/first?example=0");
  const writes = () =>
    app
      .requests()
      .filter((x) => x.method === "PUT")
      .map((x) => JSON.parse(x.body!).requests[0]);
  expect(writes()[0].url).toBe(api.url);
  expect(writes()[0].examples[0]).toEqual({
    ...api.examples[0],
    name: "可用",
    status: 202,
    delayMs: 15,
  });
  await app.keyboard.press("mod+s");
  await app.waitFor("text:已保存到本地");
  const target = writes().at(-1);
  expect(target.query).toEqual([
    { ...api.query[0], enabled: false },
    api.query[1],
  ]);
  expect(target.method).toBe("PATCH");
  expect(app.requests().some((x) => x.url.endsWith("/execute"))).toBe(false);
});

test("native Mock rule edits stay in the dialog until accepted and its settings link opens the field catalogue", async () => {
  const app = await open("./workbench-fixture.tsx", {
    width: 430,
    height: 650,
    platform: "linux",
    network: server(),
  });
  await app.waitFor("id:url");
  await app.press("label:Mock");
  await app.press("id:mock-rules");
  const sample = JSON.parse(app.value("id:mock-rules-json")!);
  expect(sample[0].enabled).toBe(false);
  await app.clear("id:mock-rules-json");
  await app.type("id:mock-rules-json", '[{"conditions":[null]}]');
  await app.keyboard.press("mod+s");
  await app.waitFor("text:Mock匹配操作无效");
  expect(app.requests().some((x) => x.method === "PUT")).toBe(false);
  await app.keyboard.press("escape");
  await app.press("id:mock-rules");
  expect(JSON.parse(app.value("id:mock-rules-json")!)).toEqual(sample);
  await app.keyboard.press("mod+s");
  await app.waitFor("text:已保存到本地");
  const saved = JSON.parse(
    app.requests().find((x) => x.method === "PUT")!.body!,
  );
  expect(saved.requests[0].mockRules).toEqual(sample);
  await app.press("label:配置智能字段 Mock");
  await app.waitFor("label:新建字段规则");
  expect(app.requests().some((x) => x.url.endsWith("/execute"))).toBe(false);
});

test("native load settings keep CSV in the request session, validate limits and dispatch only the explicitly confirmed duration run", async () => {
  const network = {
    ...server(),
    ["POST " + origin + "/api/projects/demo/load"]: {
      body: {
        count: 1,
        passed: 1,
        stopReason: "count-limit",
        elapsed: 15,
        timingSamples: 1,
        p50: 3,
        p95: 3,
        results: [{ index: 0, status: 200 }],
      },
    },
  };
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network,
  });
  await app.waitFor("id:url");
  await app.press("label:一键压测");
  await app.clear("id:load-count");
  await app.type("id:load-count", "101");
  await app.press("id:load-start");
  await app.waitFor("text:压测次数须为1至100整数，并发须为1至10整数");
  await app.clear("id:load-count");
  await app.type("id:load-count", "1");
  await app.clear("id:load-concurrency");
  await app.type("id:load-concurrency", "2");
  await app.press("id:load-mode");
  await app.press("text:按持续时长");
  await app.clear("id:load-duration");
  await app.type("id:load-duration", "2");
  const csv = "id,name\n1,退款";
  app.onPick(() => [
    { name: "orders.csv", data: new TextEncoder().encode(csv) },
  ]);
  await app.press("id:load-file");
  expect(app.value("id:load-csv")).toBe(csv);
  app.onPick(() => [
    { name: "bad.csv", data: new TextEncoder().encode("id,id\n1,2") },
  ]);
  await app.press("id:load-file");
  await app.waitFor("text:压测CSV变量名为空、重复或无效");
  expect(app.value("id:load-csv")).toBe(csv);
  await app.press("label:Mock");
  await app.press("label:一键压测");
  expect(app.value("id:load-csv")).toBe(csv);
  expect(app.value("id:load-count")).toBe("1");
  await app.press("id:load-start");
  expect(app.requests().some((x) => x.url.endsWith("/load"))).toBe(false);
  app.onDialog(() => "开始压测");
  await app.press("id:load-start");
  await app.waitFor("id:load-records");
  const sends = app
    .requests()
    .filter((x) => x.url.endsWith("/load"))
    .map((x) => JSON.parse(x.body!));
  expect(sends.length).toBe(1);
  expect(sends[0]).toMatchObject({
    mode: "duration",
    durationSeconds: 2,
    concurrency: 2,
    count: 1,
    environmentId: "dev",
    dataCSV: csv,
    request: { id: "first" },
  });
  expect(
    app
      .requests()
      .some((x) => x.method === "PUT" || x.url.endsWith("/execute")),
  ).toBe(false);
  await app.press("label:调试");
  await app.press("label:一键压测");
  await app.waitFor("id:load-records");
  expect(app.requests().filter((x) => x.url.endsWith("/load")).length).toBe(1);
});

test("native case drawer creates and edits a frozen snapshot, moves it into a folder and cancellation leaves it intact", async () => {
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: server(),
  });
  await app.waitFor("id:url");
  await app.press("label:接口用例");
  expect(app.shows("id:url")).toBe(false);
  await app.press("id:new-case-tile");
  await app.waitFor("id:case-snapshot");
  await app.clear("id:case-name");
  await app.type("id:case-name", "原生订单");
  await app.clear("id:case-snapshot");
  await app.type("id:case-snapshot", "{");
  await app.keyboard.press("mod+s");
  expect(app.requests().some((x) => x.url.endsWith("/cases"))).toBe(false);
  await app.clear("id:case-snapshot");
  await app.type(
    "id:case-snapshot",
    JSON.stringify({ ...request, url: origin + "/frozen" }),
  );
  await app.keyboard.press("mod+s");
  await app.waitFor("text:用例已保存");
  const save = JSON.parse(
    app.requests().find((x) => x.url.endsWith("/cases"))!.body!,
  );
  await app.press("label:添加分组");
  await app.type("id:case-name", "Orders");
  await app.keyboard.press("mod+s");
  await app.waitFor("text:Orders");
  await app.press("label:选择用例 原生订单");
  await app.press("label:移动所选");
  await app.press("id:case-folder");
  await app.keyboard.press("End");
  await app.keyboard.press("Enter");
  expect(app.shows("id:case-folder >> text:Orders")).toBe(true);
  await app.keyboard.press("mod+s");
  await app.waitFor("id:share-window", { state: "gone" });
  const writes = () =>
    app
      .requests()
      .filter((x) => x.method === "PUT")
      .map((x) => JSON.parse(x.body!));
  expect(writes().at(-1).cases[0].folderId).toBe(
    writes().at(-1).caseFolders[0].id,
  );
  await app.press("id:edit-case-" + save.id);
  expect(JSON.parse(app.value("id:case-snapshot")!).url).toBe(
    origin + "/frozen",
  );
  await app.clear("id:case-name");
  await app.type("id:case-name", "草稿");
  await app.keyboard.press("escape");
  await app.press("id:delete-case-" + save.id);
  expect(app.shows("text:原生订单")).toBe(true);
  expect(app.requests().some((x) => x.url.endsWith("/execute"))).toBe(false);
  await app.press("label:调试");
  expect(app.value("id:url")).toBe(request.url);
});

test("native batch runs frozen cases in display order using their own functions, retains failed evidence and stops on a call error", async () => {
  const row = (id: string, sort: number, folderId = "") => ({
    id,
    sort,
    folderId,
    sourceRequestId: "first",
    name: id,
    request: { ...request, url: origin + "/" + id },
    functions: [{ name: "f" + id }],
  });
  const rows = [row("never", 2, "f"), row("two", 2), row("one", 1)];
  let runs = 0;
  const network = {
    ...server({
      cases: rows,
      caseFolders: [{ id: "f", name: "Nested", sourceRequestId: "first" }],
    }),
    ["POST " + origin + "/api/projects/demo/execute"]: () =>
      ++runs === 1
        ? {
            body: {
              status: 409,
              outcome: "failed",
              failed: true,
              body: "frozen evidence",
            },
          }
        : { status: 500, body: { error: "fixture unavailable" } },
  };
  const app = await open("./workbench-fixture.tsx", {
    width: 520,
    height: 650,
    platform: "linux",
    network,
  });
  await app.waitFor("id:url");
  await app.press("label:接口用例");
  await app.press("id:run-all-cases");
  await app.waitFor("text:/已停止（调用错误）/");
  const sends = () =>
    app
      .requests()
      .filter((x) => x.url.endsWith("/execute"))
      .map((x) => JSON.parse(x.body!));
  expect(
    sends().map((v) => [
      v.request.name,
      v.request.url,
      v.functions[0].name,
      v.environmentId,
      v.request.serviceSnapshot,
    ]),
  ).toEqual([
    ["one", origin + "/one", "fone", "dev", true],
    ["two", origin + "/two", "ftwo", "dev", true],
  ]);
  expect(app.shows("text:/本批次未运行/")).toBe(true);
  await app.press("id:case-result-one");
  await app.waitFor("text:/frozen evidence/");
  await app.press("label:一键压测");
  await app.press("label:接口用例");
  expect(app.shows("text:/frozen evidence/")).toBe(true);
  expect(sends().length).toBe(2);
});

test("request mode tabs move keyboard focus, reveal the chosen mode at minimum width and leave the request idle", async () => {
  const app = await open("./workbench-fixture.tsx", {
    width: 430,
    height: 590,
    platform: "linux",
    network: server(),
  });
  await app.waitFor("id:url");
  await app.press("label:接口用例");
  await app.keyboard.press("ArrowRight");
  await app.waitFor("id:load-start");
  await app.keyboard.press("End");
  await app.waitFor("id:mock-rules");
  await app.keyboard.press("Home");
  await app.waitFor("id:design-tab-headers");
  expect(
    app
      .requests()
      .some(
        (x) =>
          x.method === "PUT" ||
          x.url.endsWith("/load") ||
          x.url.endsWith("/execute"),
      ),
  ).toBe(false);
});

test("native debug checks keep typed JSON and pending capture groups with their surviving rule", async () => {
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: server({
      requests: [
        {
          ...request,
          assertions: [
            { target: "status", op: "eq", value: 200, comment: "legacy" },
          ],
          extract: [{ name: "first" }, { name: "second" }, { name: "third" }],
        },
      ],
    }),
  });
  await app.waitFor("id:param-assertions");
  await app.press("id:param-assertions");
  await app.clear("id:assert-value-0");
  await app.type("id:assert-value-0", '{"ok":true}');
  await app.press("label:JSON 高级编辑");
  await app.clear("id:debug-rules-json");
  await app.type("id:debug-rules-json", "[]");
  await app.keyboard.press("escape");
  await app.waitFor("id:share-window", { state: "gone" });
  await app.press("id:param-extract");
  await app.clear("id:extract-group-2");
  await app.type("id:extract-group-2", "122");
  await app.clear("id:extract-group-1");
  await app.type("id:extract-group-1", "-5");
  await app.press("id:extract-remove-0");
  expect(app.value("id:extract-group-0")).toBe("-5");
  expect(app.value("id:extract-group-1")).toBe("122");
  await app.press("id:param-headers");
  await app.keyboard.press("mod+s");
  await app.press("id:send");
  expect(
    app
      .requests()
      .filter((v) => v.method === "PUT" || v.url.endsWith("/execute")).length,
  ).toBe(0);
  await app.press("id:param-extract");
  await app.clear("id:extract-group-0");
  await app.type("id:extract-group-0", "2");
  await app.clear("id:extract-group-1");
  await app.type("id:extract-group-1", "3");
  await app.keyboard.press("mod+s");
  await app.waitUntil(() => app.requests().some((v) => v.method === "PUT"));
  const stored = JSON.parse(
    app.requests().find((v) => v.method === "PUT")!.body!,
  ).requests[0];
  expect(stored.extract).toEqual([
    { name: "second", group: 2 },
    { name: "third", group: 3 },
  ]);
  expect(stored.assertions).toEqual([
    { target: "status", op: "eq", value: { ok: true }, comment: "legacy" },
  ]);
});

test("native debug projected query edits and toggles preserve exact URL spelling across save and explicit send", async () => {
  const url = origin + "/echo?tag=A%2Bb&flag&tag=B#frag";
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: server({
      requests: [
        {
          ...request,
          url,
          query: [{ key: "table", value: "", enabled: true }],
        },
      ],
    }),
  });
  await app.waitFor("id:param-query");
  await app.press("id:param-query");
  await app.waitFor("id:literal-value-0");
  await app.clear("id:literal-value-0");
  await app.type("id:literal-value-0", "%");
  await app.press("id:send");
  expect(app.requests().filter((v) => v.url.endsWith("/execute")).length).toBe(
    0,
  );
  await app.clear("id:literal-value-0");
  await app.type("id:literal-value-0", "A%2Fb");
  await app.press("label:启用 URL 查询项 1：tag");
  await app.press("label:保留 URL 查询空值的等号");
  expect(app.value("id:url")).toBe(origin + "/echo?flag=&tag=B#frag");
  await app.press("label:空值 Query 参数添加等号");
  await app.keyboard.press("mod+s");
  await app.waitUntil(() => app.requests().some((v) => v.method === "PUT"));
  const payload = JSON.parse(
    app.requests().find((v) => v.method === "PUT")!.body!,
  );
  expect(payload.literalQueryEditor.entries[0].rows).toEqual([
    { token: "tag=A%2Fb", enabled: false },
    { token: "flag=", enabled: true },
    { token: "tag=B", enabled: true },
  ]);
  expect(payload.requests[0].query).toEqual([
    { key: "table", value: "", enabled: true },
  ]);
  expect(payload.requests[0].queryAddEqual).toBe(false);
  await app.press("id:send");
  await app.waitUntil(() =>
    app.requests().some((v) => v.url.endsWith("/execute")),
  );
  expect(
    JSON.parse(app.requests().find((v) => v.url.endsWith("/execute"))!.body!)
      .request.url,
  ).toBe(payload.requests[0].url);
  await app.clear("id:url");
  await app.type("id:url", origin + "/changed");
  await app.keyboard.press("mod+s");
  await app.waitUntil(
    () => app.requests().filter((v) => v.method === "PUT").length === 2,
  );
  expect(
    JSON.parse(app.requests().filter((v) => v.method === "PUT")[1].body!)
      .literalQueryEditor.entries,
  ).toEqual([]);
});

test("native debug Cookie library keeps failed edits and masks receipts while parameter toggles stay independent", async () => {
  const service = origin + "/api/projects/demo/cookies";
  const calls: any[] = [];
  let state = { enabled: false, revision: 3, cookies: [] as any[] },
    reject = true;
  const net = {
    ...server(),
    ["GET " + service + "?environmentId=dev"]: () => ({ body: state }),
    ["POST " + service]: (r: any) => {
      const op = JSON.parse(r.body);
      calls.push(op);
      if (
        op.expectedRevision !== state.revision ||
        (reject && op.operation === "set")
      ) {
        reject = false;
        return { status: 409, body: { error: "版本已变化，请重试" } };
      }
      state = {
        enabled: op.enabled ?? state.enabled,
        revision: state.revision + 1,
        cookies:
          op.operation === "set"
            ? [
                {
                  key: "review",
                  value: "private-example",
                  domain: "example.test",
                  path: "/",
                  hostOnly: true,
                },
              ]
            : op.operation === "clear"
              ? []
              : state.cookies,
      };
      return { body: state };
    },
  };
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: net,
  });
  await app.waitFor("id:param-cookies");
  await app.press("id:param-cookies");
  await app.press("label:启用新 Cookie 参数");
  await app.type("id:debug-cookies-key-0", "draft");
  await app.type("id:debug-cookies-value-0", "manual");
  await app.press("id:cookie-manager");
  await app.waitFor("id:cookie-toggle");
  await app.press("id:cookie-toggle");
  await app.waitFor("text:状态：已开启 · 0/500");
  await app.type("id:cookie-url", "https://example.test/");
  await app.type("id:cookie-line", "review=private-example; Path=/");
  await app.press("id:cookie-set");
  await app.waitFor("text:版本已变化，请重试");
  expect(app.value("id:cookie-line")).toBe("review=private-example; Path=/");
  await app.press("id:cookie-set");
  await app.waitFor("text:状态：已开启 · 1/500");
  expect(app.value("id:cookie-line")).toBe("");
  expect(app.texts().includes("private-example")).toBe(false);
  await app.press("label:编辑 Cookie review");
  expect(app.value("id:cookie-url")).toBe("https://example.test/");
  app.onDialog(() => "取消");
  await app.press("id:cookie-clear");
  expect(calls.length).toBe(3);
  expect(calls.map((o) => [o.environmentId, o.expectedRevision])).toEqual([
    ["dev", 3],
    ["dev", 4],
    ["dev", 4],
  ]);
  await app.keyboard.press("escape");
  await app.waitFor("id:share-window", { state: "gone" });
  await app.keyboard.press("mod+s");
  await app.waitUntil(() => app.requests().some((v) => v.method === "PUT"));
  const saved = JSON.parse(
    app.requests().find((v) => v.method === "PUT")!.body!,
  );
  expect(saved.requests[0].cookies).toEqual([
    { key: "draft", value: "manual", enabled: false },
  ]);
  expect(JSON.stringify(saved).includes("private-example")).toBe(false);
  expect(app.requests().filter((v) => v.url.endsWith("/execute")).length).toBe(
    0,
  );
});

test("native request auth preserves inactive method drafts but transmits and saves only the selected method", async () => {
  const app = await launch();
  await app.waitFor("id:param-auth");
  await app.press("id:param-auth");
  await app.press("id:request-auth");
  await app.press("text:Basic auth");
  await app.type("id:auth-field-username", "reader");
  await app.type("id:auth-field-password", "example-only");
  await app.press("id:request-auth");
  await app.press("text:Bearer Token");
  await app.type("id:auth-field-token", "demo-token");
  await app.keyboard.press("mod+s");
  await app.waitUntil(() => app.requests().some((v) => v.method === "PUT"));
  const saved = JSON.parse(
    app.requests().find((v) => v.method === "PUT")!.body!,
  );
  expect(saved.requests[0].auth).toEqual({
    type: "bearer",
    token: "demo-token",
  });
  expect(JSON.stringify(saved).includes("example-only")).toBe(false);
  await app.press("id:param-query");
  await app.press("id:param-auth");
  await app.press("id:request-auth");
  await app.press("text:Basic auth");
  expect(app.value("id:auth-field-username")).toBe("reader");
  expect(app.value("id:auth-field-password")).toBe("example-only");
  await app.press("id:request-auth");
  await app.press("text:无需认证");
  await app.press("id:send");
  await app.waitUntil(() =>
    app.requests().some((v) => v.url.endsWith("/execute")),
  );
  const sent = JSON.parse(
    app.requests().find((v) => v.url.endsWith("/execute"))!.body!,
  ).request;
  expect(sent.auth).toEqual({ type: "none" });
  expect(sent.inheritAuth).toBe(false);
});

test("native OAuth applies a requested grant to the current method and can cancel the pending PIN flow", async () => {
  const url = origin + "/api";
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1188,
    height: 848,
    network: {
      ...server({
        requests: [
          {
            ...request,
            auth: {
              type: "oauth2",
              clientId: "review",
              grantType: "client_credentials",
            },
          },
        ],
      }),
      ["POST " + url + "/oauth/token"]: {
        body: { accessToken: "new-example", refreshToken: "refresh-example" },
      },
      ["POST " + url + "/oauth1/start"]: {
        body: { id: "test-flow", authorizationUrl: origin + "/authorize" },
      },
      ["POST " + url + "/oauth1/cancel"]: { body: { ok: true } },
      ["POST " + url + "/oauth1/complete"]: {
        body: { accessToken: "pin-access", tokenSecret: "pin-secret" },
      },
      ["POST " + url + "/oauth/start"]: {
        body: {
          id: "pkce-flow",
          authorizationUrl: origin + "/authorize?state=ephemeral",
          redirectUri: origin + "/callback",
        },
      },
      ["GET " + url + "/oauth/status/pkce-flow"]: {
        body: { status: "completed", result: { accessToken: "pkce-access" } },
      },
    },
  });
  await app.waitFor("id:param-auth");
  await app.press("id:param-auth");
  await app.press("id:auth-grant");
  await app.waitUntil(() => app.value("id:auth-field-token") === "new-example");
  expect(app.value("id:auth-field-refreshToken")).toBe("refresh-example");
  expect(
    app
      .requests()
      .some((v) => v.method === "PUT" || v.url.endsWith("/execute")),
  ).toBe(false);
  await app.press("id:request-auth");
  await app.press("text:OAuth 1.0");
  app.onDialog(() => "继续");
  await app.press("id:auth-grant");
  await app.waitFor("label:Verifier / PIN");
  await app.press("label:打开服务授权页面");
  expect(app.openedUrls()).toEqual([origin + "/authorize"]);
  await app.keyboard.press("escape");
  await app.waitUntil(() =>
    app.requests().some((v) => v.url.endsWith("/oauth1/cancel")),
  );
  expect(app.requests().some((v) => v.url.endsWith("/oauth1/complete"))).toBe(
    false,
  );
  await app.press("id:auth-grant");
  await app.waitFor("label:Verifier / PIN");
  await app.type("label:Verifier / PIN", "345321");
  await app.press("label:交换访问令牌");
  await app.waitUntil(
    () => app.value("id:auth-field-accessToken") === "pin-access",
  );
  expect(app.value("id:auth-field-tokenSecret")).toBe("pin-secret");
  expect(
    JSON.parse(
      app.requests().find((v) => v.url.endsWith("/oauth1/complete"))!.body!,
    ),
  ).toEqual({ id: "test-flow", verifier: "345321" });
  await app.press("id:request-auth");
  await app.press("text:OAuth 2.0");
  await app.press("label:授权方式");
  await app.press("text:authorization_code");
  await app.press("id:auth-grant");
  await app.waitFor("label:回调地址");
  expect(app.value("label:回调地址")).toBe(origin + "/callback");
  await app.press("label:检查授权结果");
  await app.waitUntil(() => app.value("id:auth-field-token") === "pkce-access");
  expect(
    app
      .requests()
      .some((v) => v.method === "PUT" || v.url.endsWith("/execute")),
  ).toBe(false);
});

test("a delayed native OAuth grant cannot write into a changed authentication method", async () => {
  const app = await open("./workbench-fixture.tsx", {
    clock: {},
    width: 1188,
    height: 848,
    platform: "linux",
    network: {
      ...server({
        requests: [
          { ...request, auth: { type: "oauth2", clientId: "before" } },
        ],
      }),
      ["POST " + origin + "/api/oauth/token"]: {
        delay: 1300,
        body: { accessToken: "expired-grant" },
      },
    },
  });
  await app.waitFor("id:param-auth");
  await app.press("id:param-auth");
  await app.press("id:auth-grant");
  await app.clear("id:auth-field-clientId");
  await app.type("id:auth-field-clientId", "after");
  await app.wait(1500);
  await app.keyboard.press("mod+s");
  await app.waitUntil(() => app.requests().some((v) => v.method === "PUT"));
  const auth = JSON.parse(app.requests().find((v) => v.method === "PUT")!.body!)
    .requests[0].auth;
  expect(auth).toEqual({ type: "oauth2", clientId: "after" });
});

test("native response examples keep invalid JSON, restore an unsaved preset and require a matching save receipt", async () => {
  const stored = {
    name: "原响应",
    status: 200,
    body: '{"code":1}',
    headers: { "content-type": "application/json" },
    delayMs: 9,
  };
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: server({ requests: [{ ...request, examples: [stored] }] }),
  });
  await app.waitFor("id:response-响应示例");
  await app.press("id:response-响应示例");
  await app.waitFor("id:debug-example-body");
  await app.clear("id:debug-example-body");
  await app.type("id:debug-example-body", "{");
  await app.keyboard.press("mod+s");
  await app.press("id:send");
  expect(
    app
      .requests()
      .some((v) => v.method === "PUT" || v.url.endsWith("/execute")),
  ).toBe(false);
  await app.press("id:response-实时响应");
  await app.press("id:response-响应示例");
  expect(app.value("id:debug-example-body")).toBe("{");
  expect(app.shows("text:● 有未保存修改")).toBe(true);
  await app.press("label:撤回正文修改");
  expect(app.shows("text:✓ 已保存")).toBe(true);
  expect(app.value("id:debug-example-body")).toBe(stored.body);
  expect(app.layout("id:debug-example-body")!.height).toBe(160);
  await app.drag("id:example-resize", { x: 0, y: 48 });
  expect(app.layout("id:debug-example-body")!.height).toBe(208);
  await app.press("id:example-choice-failure");
  await app.type("id:debug-example-body", "Missing");
  await app.waitFor("id:example-choice-1");
  await app.clear("id:debug-example-body");
  await app.waitFor("id:example-choice-failure");
  expect(app.shows("id:example-choice-1")).toBe(false);
  await app.type("id:debug-example-body", "Not found");
  await app.keyboard.press("mod+s");
  await app.waitUntil(() => app.requests().some((v) => v.method === "PUT"));
  const rows = JSON.parse(app.requests().find((v) => v.method === "PUT")!.body!)
    .requests[0].examples;
  expect(rows).toEqual([
    stored,
    {
      name: "失败",
      status: 404,
      body: "Not found",
      headers: { "content-type": "text/plain" },
    },
  ]);
  await app.clear("id:debug-example-body");
  expect(app.shows("id:example-choice-1")).toBe(true);
  await app.press("id:example-edit");
  await app.waitFor("id:example-name");
  await app.clear("id:example-name");
  await app.type("id:example-name", "保存的失败");
  await app.keyboard.press("mod+s");
  await app.waitFor("label:保存的失败");
  expect(app.requests().filter((v) => v.method === "PUT").length).toBe(1);
  await app.press("id:example-add");
  await app.waitFor("id:example-name");
  await app.type("id:example-name", "忽略");
  await app.keyboard.press("escape");
  expect(app.shows("id:example-choice-2")).toBe(false);
});

test("native response evidence distinguishes an unsent request, network evidence and a post-script view", async () => {
  const absentExample = {
    ...request,
    headers: [{ key: "Draft-Only", value: "hidden", enabled: true }],
  };
  const sent = {
    status: 201,
    body: "wire",
    request: { method: "POST", url: "http://127.0.0.1/received" },
    headers: { "set-cookie": ["a=1", "b=2"], "x-joined": "x,y" },
    logs: ["one log"],
    subrequests: [{ method: "GET", status: 204 }],
    scriptResponse: { status: 207, body: "projected" },
    assertions: [{ passed: true, skipped: true }],
    extracted: { id: "7" },
    size: 4,
    duration: 2,
  };
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1188,
    height: 848,
    network: {
      ...server({ requests: [absentExample] }),
      ["POST " + origin + "/api/projects/demo/execute"]: { body: sent },
    },
  });
  await app.waitFor("id:response-实际请求");
  await app.press("id:response-实际请求");
  await app.waitFor("text:未定义请求头");
  expect(app.shows("text:Draft-Only")).toBe(false);
  await app.press("id:unsent-header");
  await app.keyboard.press("End");
  await app.waitFor("text:未定义请求体");
  await app.press("id:response-Cookie");
  await app.waitFor("text:HttpOnly");
  await app.press("id:response-实际请求");
  await app.waitFor("text:未定义请求体");
  await app.press("id:send");
  await app.waitFor("text:201");
  await app.press("id:response-实际请求");
  await app.waitFor("text:" + JSON.stringify(sent.request, null, 2));
  await app.press("id:response-响应头");
  await app.waitFor("text:x,y");
  expect(app.texts()).toContain("b=2");
  await app.press("id:response-脚本视图");
  await app.waitFor("text:projected");
  expect(app.texts().join(" ")).toContain("207");
  await app.press("id:response-脚本子请求");
  await app.waitFor("text:" + JSON.stringify(sent.subrequests, null, 2));
  await app.press("id:response-控制台");
  await app.waitFor("text:" + JSON.stringify(sent.logs, null, 2));
  await app.press("id:response-断言结果");
  await app.waitFor("text:" + JSON.stringify(sent.assertions, null, 2));
});

test("native response body keeps original bytes, offers inert formatted previews and captures only after confirmation", async () => {
  const wire = '{"big":9007199254740993,"big":17,"label":"甲"}';
  const viz =
    '<table><thead><tr><th>核对字段</th></tr></thead><tbody><tr><td>窗口记录</td></tr></tbody></table><script>unshown-code</script><img src="http://127.0.0.1:4318/unused-image"><a href="http://127.0.0.1:4318/unused-link">unshown-link</a>';
  const sent = {
    status: 202,
    body: wire,
    headers: { "content-type": "application/json" },
    duration: 4,
    size: new TextEncoder().encode(wire).length,
    textPreviewBytes: true,
    visualization: viz,
    assertions: [{ passed: true, name: "返回成功" }],
  };
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: {
      ...server(),
      ["POST " + origin + "/api/projects/demo/execute"]: { body: sent },
      ["POST " + origin + "/api/http-response/decode"]: {
        body: { text: "decoded at display time" },
      },
    },
  });
  await app.waitFor("id:send");
  await app.press("id:send");
  await app.waitFor("id:response-code");
  await app.press("id:response-view-raw");
  await app.press("label:复制响应正文");
  expect(app.clipboard()).toBe(wire);
  await app.press("id:response-view-pretty");
  await app.press("label:复制响应正文");
  expect(app.clipboard()!.includes("9007199254740993")).toBe(true);
  await app.press("id:response-inspection");
  await app.waitFor("text:返回成功");
  await app.press("label:响应字符编码");
  await app.press("text:GBK");
  await app.waitUntil(() =>
    app.requests().some((v) => v.url.endsWith("/http-response/decode")),
  );
  await app.press("label:复制响应正文");
  expect(app.clipboard()).toBe(wire);
  await app.press("id:response-view-visualize");
  await app.waitFor("text:窗口记录");
  expect(app.texts()).toContain("核对字段");
  expect(app.texts().join(" ").includes("unshown-code")).toBe(false);
  expect(app.texts().join(" ").includes("unshown-link")).toBe(false);
  expect(app.openedUrls()).toEqual([]);
  expect(app.requests().some((v) => v.url.includes("unused-"))).toBe(false);
  await app.press("id:response-可视化");
  await app.waitFor("text:窗口记录");
  await app.press("id:response-实时响应");
  await app.press("id:response-capture");
  await app.press("id:capture-choice-new");
  await app.waitFor("id:capture-section-body");
  await app.press("id:capture-body-example");
  expect(app.value("label:响应内容")).toBe(wire);
  await app.press("id:capture-section-settings");
  await app.clear("label:示例名称");
  await app.type("label:示例名称", "采集");
  await app.keyboard.press("mod+s");
  await app.waitFor("label:采集");
  expect(app.requests().some((v) => v.method === "PUT")).toBe(false);
  await app.keyboard.press("mod+s");
  await app.waitUntil(() => app.requests().some((v) => v.method === "PUT"));
  const stored = JSON.parse(
    app.requests().find((v) => v.method === "PUT")!.body!,
  ).requests[0].examples;
  expect(stored[0].body).toBe(wire);
  expect(stored[0].name).toBe("采集");
  expect(stored[0].status).toBe(202);
});

test("native HTML response previews show merged table cells and scroll wide tables", async () => {
  const html =
    "<p>报表说明</p><table><caption>季度报表</caption><thead>" +
    '<tr><th rowspan="2">地区</th><th colspan="3">指标</th></tr>' +
    "<tr><th>销量</th><th>收入</th><th>占比</th></tr></thead><tbody>" +
    '<tr><td rowspan="0">东区</td><td>18</td><td colspan="2">已核对</td></tr>' +
    "<tr><td>12<script>unshown-script</script></td><td>72</td>" +
    '<td>80%<img src="http://127.0.0.1:4318/unused-image"></td></tr></tbody>' +
    '<tfoot><tr><td colspan="4">合计</td></tr></tfoot></table><p>报表结束</p>';
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "windows",
    network: {
      ...server(),
      ["POST " + origin + "/api/projects/demo/execute"]: {
        body: {
          status: 200,
          body: html,
          visualization: html,
          headers: { "content-type": "text/html" },
        },
      },
    },
  });
  await app.waitFor("id:send");
  await app.press("id:send");
  await app.waitFor("id:response-code");
  await app.press("id:response-view-preview");
  await app.waitFor("text:季度报表");
  await app.waitFor("id:response-table-cell-4-0");
  const cell = (row: number, column: number) =>
    app.layout(`id:response-table-cell-${row}-${column}`)!;
  const heading = cell(0, 1);
  const secondRow = cell(1, 1);
  const vertical = cell(0, 0);
  const footer = cell(4, 0);
  expect(Math.abs(heading.x - secondRow.x) < 2).toBe(true);
  expect(heading.width > secondRow.width * 2.8).toBe(true);
  expect(
    Math.abs(vertical.y + vertical.height - secondRow.y - secondRow.height) < 2,
  ).toBe(true);
  expect(Math.abs(cell(2, 0).y + cell(2, 0).height - footer.y) < 2).toBe(true);
  expect(Math.abs(cell(3, 1).x - secondRow.x) < 2).toBe(true);
  expect(app.texts()).toContain("报表说明");
  expect(app.texts()).toContain("报表结束");
  expect(app.texts()).not.toContain("unshown-script");
  expect(
    app.requests().some((request) => request.url.includes("unused-image")),
  ).toBe(false);

  await app.setViewport(430, 740);
  await app.waitUntil(
    () =>
      app.layout("id:response-table-grid")!.width >
      app.layout("id:response-table-scroll")!.width,
  );
  await app.press("id:response-可视化");
  await app.waitFor("id:response-table-cell-4-0");
  expect(cell(0, 1).width > cell(1, 1).width * 2.8).toBe(true);
});

test("native response layout follows window width and restores the saved split preference", async () => {
  const app = await launch();
  await app.waitFor("id:response-layout");
  await app.press("id:response-layout");
  await app.press("label:左右分屏");
  await app.waitUntil(
    () =>
      JSON.parse(app.storage()["native.preferences"] || "{}")[
        "response-layout"
      ] === "split",
  );
  const upper = () => app.layout("id:param-body")!,
    lower = () => app.layout("id:response-实时响应")!;
  await app.waitUntil(
    () => Math.abs(upper().y - lower().y) < 15 && lower().x > upper().x,
  );
  await app.setViewport(430, 740);
  await app.waitUntil(() => lower().y > upper().y + 60);
  await app.press("id:response-layout");
  await app.keyboard.press("Escape");
  expect(
    JSON.parse(app.storage()["native.preferences"]!)["response-layout"],
  ).toBe("split");
  await app.setViewport(1188, 848);
  await app.waitUntil(() => Math.abs(upper().y - lower().y) < 15);
});
test("an older native response decoding receipt cannot replace a later encoding choice", async () => {
  const result = {
    status: 200,
    headers: { "content-type": "text/plain" },
    body: "original",
    size: 8,
    duration: 2,
    textPreviewBytes: true,
  };
  const app = await open("./workbench-fixture.tsx", {
    clock: {},
    width: 1188,
    height: 848,
    platform: "linux",
    network: {
      ...server(),
      ["POST " + origin + "/api/projects/demo/execute"]: { body: result },
      ["POST " + origin + "/api/http-response/decode"]: {
        delay: 1100,
        body: { text: "obsolete" },
      },
    },
  });
  await app.waitFor("id:send");
  await app.press("id:send");
  await app.waitFor("label:响应字符编码");
  await app.press("label:响应字符编码");
  await app.press("text:GBK");
  await app.press("label:响应字符编码");
  await app.press("text:UTF-8");
  await app.wait(1300);
  await app.press("label:复制响应正文");
  expect(app.clipboard()).toBe("original");
  expect(app.shows("label:响应字符编码 >> text:UTF-8")).toBe(true);
});
test("a captured GraphQL response updates its named query with the original body and validated schema", async () => {
  const app = await launch();
  await app.waitFor("id:add-request");
  await app.press("id:add-request");
  await app.press("text:GraphQL");
  await app.type("id:url", origin + "/graphql");
  await app.type("label:GraphQL query", "{ hello }");
  await app.press("id:send");
  await app.waitFor("id:response-capture");
  await app.press("id:response-capture");
  await app.press("id:capture-choice-default");
  await app.waitFor("label:JSON 数据结构");
  await app.clear("label:JSON 数据结构");
  await app.type("label:JSON 数据结构", '{"type":"object"}');
  await app.press("id:capture-body-example");
  expect(app.value("label:响应内容")).toBe('{"ok":true}');
  await app.keyboard.press("mod+s");
  await app.waitFor("id:share-window", { state: "gone" });
  await app.keyboard.press("mod+s");
  await app.waitUntil(() => app.requests().some((x) => x.method === "PUT"));
  const saved = JSON.parse(
    app.requests().find((x) => x.method === "PUT")!.body!,
  ).requests.find((x: any) => x.graphqlEditorVersion === 1);
  expect(saved.graphqlNamedQueries.items[0].response).toEqual({
    format: "JSON",
    body: '{"ok":true}',
    schema: { type: "object" },
  });
  expect(saved.examples).toEqual([]);
});

test("native response binary download hands the original octets to the desktop save picker", async () => {
  const app = await open("./binary-response-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: {
      ...server(),
      ["POST " + origin + "/api/projects/demo/execute"]: {
        body: {
          status: 206,
          headers: { "content-type": "application/octet-stream" },
          body: "display only",
          rawBodyBase64: "AP+A",
          codecError: "fixture codec",
          size: 3,
          duration: 2,
        },
      },
    },
  });
  await app.waitFor("id:send");
  await app.press("id:send");
  await app.waitFor("label:下载原始二进制响应");
  expect(app.storage()["picked-response"]).toBe(undefined);
  await app.press("label:下载原始二进制响应");
  await app.waitUntil(() => !!app.storage()["picked-response"]);
  expect(JSON.parse(app.storage()["picked-response"]!)).toEqual({
    name: "response.bin",
    bytes: [0, 255, 128],
  });
});

test("native multipart composer keeps exact names, bytes and selection until an explicit conversion or send", async () => {
  const app = await launch();
  await app.waitFor("id:send");
  await app.press("label:form-data");
  await app.waitFor("id:debug-form-key-0");
  await app.compose("id:debug-form-key-0", "biao");
  expect(app.shows("id:debug-form-key-1")).toBe(false);
  await app.compose("id:debug-form-key-0", "");
  await app.type("id:debug-form-key-0", "标题 +");
  await app.type("id:debug-form-value-0", "甲 & 乙");
  await app.type("id:debug-form-key-1", "upload");
  await app.press("id:debug-form-type-1");
  await app.press("text:file");
  await app.waitFor("id:debug-form-file-1");
  app.onPick(() => [
    { name: "像素.bin", data: new Uint8Array([0, 255, 128, 13, 10]) },
  ]);
  await app.press("id:debug-form-file-1");
  await app.waitFor("text:像素.bin");
  expect(app.picks()[0].maxSize).toBe(6 * 1024 * 1024);
  expect(app.shows("text:AP+ADQo=")).toBe(false);
  await app.press("label:编辑动态值 upload");
  await app.waitFor("text:文件参数不能配置动态文本值");
  await app.press("label:urlencoded");
  await app.waitFor(
    "text:URLencoded 不支持文件或 multipart 分项内容类型，请先处理对应表单字段。",
  );
  await app.press("id:debug-form-type-1");
  app.onDialog(() => "取消");
  await app.keyboard.press("home");
  await app.keyboard.press("enter");
  expect(app.shows("text:像素.bin")).toBe(true);
  expect(
    app
      .requests()
      .some((x) => x.url.endsWith("/execute") || x.method === "PUT"),
  ).toBe(false);
  await app.keyboard.press("mod+s");
  await app.press("id:send");
  await app.waitFor("text:200");
  const saved = JSON.parse(
    app.requests().find((x) => x.method === "PUT")!.body!,
  ).requests[0];
  const sent = JSON.parse(
    app.requests().find((x) => x.url.endsWith("/execute"))!.body!,
  ).request;
  expect(saved.form).toEqual(sent.form);
  expect(sent.form).toEqual([
    { key: "标题 +", value: "甲 & 乙", enabled: true, type: "text" },
    {
      key: "upload",
      value: "AP+ADQo=",
      enabled: true,
      type: "file",
      filename: "像素.bin",
      requiresFile: false,
    },
  ]);
  app.onDialog(() => "更改");
  await app.press("id:debug-form-type-1");
  await app.keyboard.press("home");
  await app.keyboard.press("enter");
  await app.press("label:urlencoded");
  await app.waitFor("label:URLencoded 参数");
  expect(app.value("id:debug-form-value-1")).toBe("");
  await app.type("id:debug-form-value-1", "复用");
  await app.press("label:启用全部表单参数");
  await app.keyboard.press("mod+s");
  await app.waitUntil(
    () => app.requests().filter((x) => x.method === "PUT").length === 2,
  );
  const converted = JSON.parse(
    app.requests().filter((x) => x.method === "PUT")[1].body!,
  ).requests[0];
  expect(converted.bodyType).toBe("urlencoded");
  expect(converted.form).toEqual([
    { key: "标题 +", value: "甲 & 乙", enabled: false, type: "text" },
    { key: "upload", value: "复用", enabled: false, type: "text" },
  ]);
});
test("legacy URLencoded file rows keep their bytes private while native form edits preserve metadata and mixed selection", async () => {
  const legacy = {
    key: "legacy",
    type: "text",
    filename: "archive.bin",
    value: "REVBREJFRUY=",
    enabled: false,
  };
  const text = {
    key: "name",
    value: "19",
    enabled: true,
    description: "保留",
    required: true,
    schema: { type: "string" },
    schemaDefined: false,
  };
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: server({
      requests: [{ ...request, bodyType: "urlencoded", form: [legacy, text] }],
    }),
  });
  await app.waitFor("id:debug-form-type-0");
  expect(app.shows("id:debug-form-value-0")).toBe(false);
  expect(app.texts().includes(legacy.value)).toBe(false);
  expect(app.shows("id:debug-form-file-0")).toBe(false);
  await app.press("label:启用全部表单参数");
  await app.clear("id:debug-form-key-1");
  await app.type("id:debug-form-key-1", "renamed");
  await app.type("id:debug-form-key-2", "   ");
  await app.press("label:添加表单参数");
  expect(app.shows("id:debug-form-key-3")).toBe(false);
  await app.keyboard.press("mod+s");
  await app.waitUntil(() => app.requests().some((x) => x.method === "PUT"));
  const saved = JSON.parse(
    app.requests().find((x) => x.method === "PUT")!.body!,
  ).requests[0];
  expect(saved.form).toEqual([
    { ...legacy, enabled: true },
    {
      key: "renamed",
      value: "19",
      enabled: true,
      description: "保留",
      required: true,
      schema: { type: "string" },
    },
  ]);
});

test("native body family keyboard controls keep the raw subtype and follow the responsive split panel", async () => {
  const app = await launch();
  await app.waitFor("label:Raw 格式");
  await app.press("label:Raw 格式");
  await app.press("text:Text");
  await app.press("label:raw");
  expect(app.shows("label:Raw 格式 >> text:Text")).toBe(true);
  await app.keyboard.press("home");
  await app.waitFor("text:当前请求未包含 Body");
  await app.keyboard.press("right");
  await app.waitFor("id:debug-form-key-0");
  await app.type("id:debug-form-key-0", "via-keyboard");
  await app.press("id:response-layout");
  await app.press("label:左右分屏");
  await app.waitFor("id:split-body-family");
  expect(app.shows("label:请求正文类型 >> text:form-data")).toBe(true);
  await app.press("id:split-body-family");
  await app.press("text:urlencoded");
  await app.waitFor("label:URLencoded 参数");
  expect(app.value("id:debug-form-key-0")).toBe("via-keyboard");
  await app.setViewport(430, 740);
  await app.waitFor("label:urlencoded");
  expect(app.shows("id:split-body-family")).toBe(false);
  await app.setViewport(1188, 848);
  await app.waitFor("id:split-body-family");
  expect(app.shows("id:split-body-family >> text:urlencoded")).toBe(true);
  expect(
    app
      .requests()
      .some((x) => x.method === "PUT" || x.url.endsWith("/execute")),
  ).toBe(false);
});

test("native wait validation follows its row across reorder, tabs and removal and blocks premature save or send", async () => {
  const app = await launch();
  await app.waitFor("id:param-before");
  await app.press("id:param-before");
  for (let i = 0; i < 2; i++) {
    await app.press("id:add-request-operation");
    await app.press("label:等待");
  }
  await app.clear("id:wait-ms-0");
  await app.type("id:wait-ms-0", "invalid");
  await app.press("label:下移操作 1");
  expect(app.value("id:wait-ms-1")).toBe("invalid");
  await app.press("id:param-after");
  await app.keyboard.press("mod+s");
  await app.press("id:send");
  expect(
    app
      .requests()
      .some((x) => x.method === "PUT" || x.url.endsWith("/execute")),
  ).toBe(false);
  await app.press("id:param-before");
  expect(app.value("id:wait-ms-1")).toBe("invalid");
  app.onDialog(() => "取消");
  await app.press("label:删除等待 >> nth=1");
  expect(app.value("id:wait-ms-1")).toBe("invalid");
  await app.clear("id:wait-ms-1");
  await app.type("id:wait-ms-1", "9500");
  await app.waitFor("text:启用的前置等待累计不能超过 10000 毫秒");
  await app.press("label:启用等待 >> nth=0");
  await app.clear("id:wait-ms-1");
  await app.type("id:wait-ms-1", "9500");
  await app.keyboard.press("mod+s");
  await app.waitUntil(() => app.requests().some((x) => x.method === "PUT"));
  const saved = JSON.parse(
    app.requests().find((x) => x.method === "PUT")!.body!,
  ).requests[0];
  expect(saved.before.map((v: any) => [v.enabled, v.milliseconds])).toEqual([
    [false, 1000],
    [true, 9500],
  ]);
});

test("native script snippets insert after the selected line with Unicode and CRLF, and expanded editors apply only to the open stage", async () => {
  const source = "// 🌱已有行\r\n// 保留第二行";
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: server({ requests: [{ ...request, beforeScript: source }] }),
  });
  await app.waitFor("id:param-before");
  await app.press("id:param-before");
  await app.type("id:script-code", "");
  await app.keyboard.press("mod+home");
  await app.press("id:script-snippet-local-set");
  const inserted = 'pm.variables.set("exampleKey", "exampleValue");';
  expect(app.value("id:script-code")).toBe(
    "// 🌱已有行\r\n" + inserted + "\r\n// 保留第二行",
  );
  await app.keyboard.press("mod+z");
  expect(app.value("id:script-code")).toBe(source);
  await app.keyboard.press("mod+shift+z");
  expect(app.value("id:script-code")).toBe(
    "// 🌱已有行\r\n" + inserted + "\r\n// 保留第二行",
  );
  await app.keyboard.press("mod+z");
  expect(app.value("id:script-code")).toBe(source);
  await app.press("id:script-snippet-local-set");
  expect(app.value("id:script-code")).toBe(
    "// 🌱已有行\r\n" + inserted + "\r\n// 保留第二行",
  );
  await app.press("id:script-snippets");
  expect(app.shows("id:script-snippet-local-get")).toBe(false);
  await app.press("label:展开脚本编辑器");
  await app.type("id:expanded-script-code", " discard");
  await app.keyboard.press("escape");
  await app.waitFor("id:share-window", { state: "gone" });
  expect(app.value("id:script-code")).toBe(
    "// 🌱已有行\r\n" + inserted + "\r\n// 保留第二行",
  );
  await app.press("id:param-after");
  await app.press("id:add-request-operation");
  await app.press("label:自定义脚本");
  await app.type("id:expanded-script-code", "// result");
  await app.keyboard.press("mod+s");
  await app.waitFor("id:share-window", { state: "gone" });
  expect(
    app
      .requests()
      .some((x) => x.method === "PUT" || x.url.endsWith("/execute")),
  ).toBe(false);
  await app.press("label:脚本与高级设置");
  await app.waitFor("id:script-snippet-status-ok");
  expect(app.value("id:script-code")).toBe("// result");
  await app.press("id:param-before");
  expect(app.shows("id:script-snippet-local-get")).toBe(false);
  await app.keyboard.press("mod+s");
  await app.waitUntil(() => app.requests().some((x) => x.method === "PUT"));
  const saved = JSON.parse(
    app.requests().find((x) => x.method === "PUT")!.body!,
  ).requests[0];
  expect(saved.afterScript).toBe("// result");
  expect(saved.beforeScript.includes(inserted)).toBe(true);
});

test("native database operation forms require explicit rebind and keep data editing independent from query execution", async () => {
  const original = {
    type: "database",
    connectionId: "expired",
    sql: "SELECT ?",
    parameters: ["old"],
    name: "value",
    path: "$.rows[0].value",
    enabled: false,
  };
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: {
      ...server({ requests: [{ ...request, before: [original] }] }),
      ["GET " + origin + "/api/projects/demo/database-connections"]: {
        body: [{ id: "current", name: "会话只读", type: "sqlite" }],
      },
    },
  });
  await app.waitFor("id:param-before");
  await app.press("id:param-before");
  await app.press("label:编辑 / 重新绑定");
  await app.waitFor("id:operation-db-connection");
  await app.press("label:保存查询");
  await app.waitFor("text:请明确选择一个已授权的会话连接");
  await app.press("id:operation-db-connection");
  await app.press("text:会话只读 · sqlite");
  await app.clear("id:operation-db-parameters");
  await app.type("id:operation-db-parameters", "[9e99]");
  await app.press("label:保存查询");
  await app.waitFor(
    "text:数据库参数数字须有限且整数须安全；精确数字请使用字符串",
  );
  await app.clear("id:operation-db-parameters");
  await app.type("id:operation-db-parameters", '["001",true]');
  await app.press("label:保存查询");
  await app.waitFor("id:share-window", { state: "gone" });
  await app.keyboard.press("mod+s");
  await app.waitUntil(() => app.requests().some((x) => x.method === "PUT"));
  const saved = JSON.parse(
    app.requests().find((x) => x.method === "PUT")!.body!,
  ).requests[0];
  expect(saved.before).toEqual([
    { ...original, connectionId: "current", parameters: ["001", true] },
  ]);
  expect(app.requests().filter((x) => x.method === "POST")).toEqual([]);
});
test("a native session-connection list resolving after a tab change cannot open a stale HTTP operation editor", async () => {
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    clock: {},
    network: {
      ...server(),
      ["GET " + origin + "/api/projects/demo/database-connections"]: {
        delay: 1100,
        body: [{ id: "current", name: "只读", type: "sqlite" }],
      },
    },
  });
  await app.waitFor("id:param-before");
  await app.press("id:param-before");
  await app.press("id:add-request-operation");
  await app.press("label:数据库");
  await app.press("id:param-after");
  await app.wait(1500);
  expect(app.shows("id:operation-db-connection")).toBe(false);
  expect(
    app.requests().some((x) => x.method === "PUT" || x.method === "POST"),
  ).toBe(false);
});

test("saved Markdown shares the API tab strip, opens in preview and applies metadata only to its project draft", async () => {
  const initial = {
    id: "guide",
    title: "项目说明",
    content: "# 本地文档\r\n\r\n😀 notes",
    folder: "",
    statusId: "old",
    attributes: { owner: "本机", disabled: "保留", custom: "原样" },
  };
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: server({
      documents: [initial],
      settings: {
        statuses: [{ id: "ready", name: "已完成" }],
        attributes: [
          { key: "owner", type: "string", label: "负责人" },
          { key: "disabled", type: "string", label: "已停用", enabled: false },
        ],
      },
    }),
  });
  await app.waitFor("id:sidebar-document-guide");
  await app.press("id:sidebar-document-guide");
  await app.waitFor("id:document-preview");
  expect(app.shows("id:send")).toBe(false);
  expect(app.shows("id:workspace-document-text")).toBe(false);
  expect(app.shows("id:workspace-document-share")).toBe(true);
  await app.press("id:workspace-document-settings");
  await app.waitFor("id:document-settings-title");
  await app.clear("id:document-settings-title");
  await app.type("id:document-settings-title", "放弃");
  await app.keyboard.press("Escape");
  await app.waitFor("id:project-form", { state: "gone" });
  expect(app.shows("label:关闭 项目说明")).toBe(true);
  await app.press("id:workspace-document-settings");
  await app.waitFor("id:document-settings-title");
  await app.clear("id:document-settings-title");
  await app.type("id:document-settings-title", "修改标题");
  await app.clear("label:负责人");
  await app.type("label:负责人", "组二");
  await app.keyboard.press("mod+s");
  await app.waitFor("id:project-form", { state: "gone" });
  expect(app.requests().filter((r) => r.method === "PUT")).toEqual([]);
  await app.press("id:workspace-document-toggle");
  await app.waitFor("id:workspace-document-text");
  const tool = app.layout("id:document-tool-image")!,
    source = app.layout("id:workspace-document-source")!,
    preview = app.layout("id:workspace-document-preview")!;
  expect([tool.x, tool.y, tool.width, tool.height]).toEqual([545, 185, 36, 32]);
  expect(source.y).toBe(preview.y);
  await app.press("id:http-tab-first");
  await app.waitFor("id:send");
  await app.press("id:document-tab-guide");
  await app.waitFor("id:workspace-document-text");
  await app.setViewport(430, 740);
  const small = app.layout("id:workspace-document-source")!,
    lower = app.layout("id:workspace-document-preview")!;
  expect(lower.y >= small.y + small.height - 1).toBe(true);
  expect(app.layout("id:workspace-document-toolbar")!.height).toBe(96);
  expect(app.layout("id:workspace-tab-strip")!.width >= 120).toBe(true);
  expect(app.shows("id:sidebar-document-guide")).toBe(true);
  await app.keyboard.press("mod+s");
  await app.waitUntil(() => app.requests().some((r) => r.method === "PUT"));
  const data = JSON.parse(app.requests().find((r) => r.method === "PUT")!.body!)
    .documents[0];
  expect(data).toMatchObject({
    ...initial,
    title: "修改标题",
    attributes: { owner: "组二", disabled: "保留", custom: "原样" },
  });
  expect(app.requests().some((r) => r.url.endsWith("/execute"))).toBe(false);
  await app.press("label:关闭 修改标题");
  await app.waitFor("id:send");
});

test("new Markdown stays off the sidebar until saved and a cancelled close preserves its editor and project", async () => {
  const app = await launch();
  await app.waitFor("id:add-request");
  await app.press("id:add-request");
  await app.press("text:Markdown");
  await app.waitFor("id:workspace-document-text");
  expect(app.shows("id:workspace-document-share")).toBe(false);
  await app.type("id:workspace-document-text", "未保存的正文");
  await app.onDialog(() => "取消");
  await app.press("label:关闭 未命名Markdown文档");
  await app.waitFor("id:workspace-document-text");
  expect(app.value("id:workspace-document-text")).toBe("未保存的正文");
  await app.onDialog(() => "放弃并关闭");
  await app.press("label:关闭 未命名Markdown文档");
  await app.waitFor("id:send");
  expect(app.shows("label:关闭 未命名Markdown文档")).toBe(false);
  await app.keyboard.press("mod+s");
  await app.waitUntil(() => app.requests().some((r) => r.method === "PUT"));
  expect(
    JSON.parse(app.requests().find((r) => r.method === "PUT")!.body!).documents,
  ).toEqual([]);
});

test("Markdown inserts a format at a Unicode caret, undoes it and refuses non-image bytes", async () => {
  const body = "标题😀",
    saved = { id: "format", title: "格式", content: body };
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: server({ documents: [saved] }),
  });
  await app.waitFor("id:sidebar-document-format");
  await app.press("id:sidebar-document-format");
  await app.press("id:workspace-document-toggle");
  await app.waitFor("id:workspace-document-text");
  await app.clear("id:workspace-document-text");
  await app.type("id:workspace-document-text", body);
  await app.press("id:document-tool-bold");
  await app.waitUntil(
    () => app.value("id:workspace-document-text") === body + "**文字**",
  );
  await app.keyboard.press("mod+z");
  await app.waitUntil(() => app.value("id:workspace-document-text") === body);
  await app.keyboard.press("mod+shift+z");
  await app.waitUntil(
    () => app.value("id:workspace-document-text") === body + "**文字**",
  );
  app.onPick(() => [
    { name: "bad.png", type: "image/png", data: new Uint8Array([1, 2, 3]) },
  ]);
  await app.press("id:document-tool-image");
  await app.waitUntil(() => app.picks().length === 1);
  expect(app.picks()[0].maxSize).toBe(131072);
  await app.waitFor("text:/PNG文件头无效|仅支持PNG.JPEG图片/");
  expect(app.value("id:workspace-document-text")).toBe(body + "**文字**");
  expect(app.requests().some((r) => r.method === "PUT")).toBe(false);
});

test("Markdown preview admits offline raster images and explicit links within the document budget", () => {
  const png =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aJwAAAABJRU5ErkJggg==";
  const content =
    "# Guide\n\n![本地图](" +
    png +
    ")\n\n![外部图](https://example.invalid/no-fetch) [站点](https://example.invalid/guide) [邮件](mailto:team@example.invalid) [路径](file:///tmp/example)\n\n<span>原样</span>";
  const parsed = JSON.stringify(parseDocument(content));
  expect(parsed.includes(png)).toBe(true);
  expect(parsed.includes("https://example.invalid/no-fetch")).toBe(false);
  expect(parsed.includes("外部图")).toBe(true);
  expect(parsed.includes('"url":"https://example.invalid/guide"')).toBe(true);
  expect(parsed.includes('"url":"mailto:team@example.invalid"')).toBe(true);
  expect(parsed.includes('"url":"file:')).toBe(false);
  expect(parsed.includes("<span>原样</span>")).toBe(true);
  expect(
    JSON.stringify(parseDocument("a".repeat(262145))).includes(
      "文档超过256KiB预览限制",
    ),
  ).toBe(true);
});

test("raw helper filters the applicable dictionary and adds one JSON field without sending or saving", async () => {
  const original = { ...request, body: '{"keep":"原样"}' };
  const dictionary = [
    {
      id: "dept",
      key: "department",
      type: "string",
      description: "分组标记",
      example: "R&D",
    },
    { id: "cnt", key: "count", type: "integer", note: "次数", default: 0 },
  ];
  const app = await open("./workbench-fixture.tsx", {
    width: 1363,
    height: 1023,
    platform: "linux",
    network: server({ requests: [original], parameterDictionary: dictionary }),
  });
  await app.waitFor("id:raw-helper-toggle");
  await app.press("id:raw-helper-toggle");
  await app.waitFor("id:raw-helper-panel");
  const box = app.layout("id:raw-helper-panel")!;
  expect([box.x, box.y, box.width]).toEqual([1051, 315, 296]);
  await app.type("label:搜索参数、备注或描述", "次数");
  expect(app.shows("id:raw-entry-dept")).toBe(false);
  await app.press("id:raw-entry-cnt");
  expect(
    app.requests().filter((r) => r.method === "PUT" || r.method === "POST"),
  ).toEqual([]);
  await app.keyboard.press("mod+s");
  await app.waitUntil(() => app.requests().some((r) => r.method === "PUT"));
  const r = JSON.parse(app.requests().find((r) => r.method === "PUT")!.body!)
    .requests[0];
  expect(JSON.parse(r.body)).toEqual({ keep: "原样", count: 0 });
  await app.press("id:raw-entry-cnt");
  expect(app.requests().filter((r) => r.method === "PUT").length).toBe(1);
  await app.press("id:raw-tab-dynamic");
  await app.waitFor("id:raw-action-fixed");
  await app.setViewport(880, 680);
  await app.waitFor("text:插入环境变量");
  expect(app.shows("id:raw-action-fixed")).toBe(false);
  await app.setViewport(1363, 1023);
  await app.waitFor("id:raw-action-fixed");
});

test("raw helper applies fixed and mock body tokens only on confirmation and keeps declared owners and existing specs", async () => {
  const app = await open("./workbench-fixture.tsx", {
    width: 1363,
    height: 1023,
    platform: "linux",
    network: server({
      requests: [
        {
          ...request,
          body: "",
          bodyDynamic: {
            old: {
              source: "fixed",
              value: "旧",
              functions: [],
              format: "json",
            },
          },
        },
      ],
    }),
  });
  await app.waitFor("id:raw-helper-toggle");
  await app.press("id:raw-helper-toggle");
  await app.press("id:raw-tab-dynamic");
  await app.press("id:raw-action-fixed");
  await app.waitFor("id:raw-preset-search");
  const box = app.layout("id:raw-preset-frame")!;
  // The content frame lies inside the dialog's one-point border on each side.
  expect([
    Math.round(box.x - 1),
    Math.round(box.y - 1),
    box.width + 2,
    box.height + 2,
  ]).toEqual([696, 210, 360, 536]);
  await app.type("id:raw-preset-search", '临时 "原文"');
  await app.submit("id:raw-preset-search");
  expect(app.shows("id:raw-helper-preset")).toBe(true);
  expect(app.value("label:固定值预览")).toBe(JSON.stringify('临时 "原文"'));
  await app.keyboard.press("escape");
  await app.waitFor("id:raw-helper-preset", { state: "gone" });
  expect(
    app.requests().filter((r) => r.method === "PUT" || r.method === "POST"),
  ).toEqual([]);
  await app.press("id:raw-action-fixed");
  await app.type("id:raw-preset-search", " 测试😀 ");
  const token = app.value("label:表达式")!;
  await app.press("id:raw-preset-confirm");
  await app.waitFor("id:raw-helper-preset", { state: "gone" });
  await app.press("id:raw-action-mock");
  await app.type("id:raw-preset-search", "日期");
  await app.press("label:日期（年-月-日）");
  const mock = app.value("label:表达式")!;
  await app.press("id:raw-preset-confirm");
  await app.waitFor("id:raw-helper-preset", { state: "gone" });
  await app.keyboard.press("mod+s");
  await app.waitUntil(() => app.requests().some((r) => r.method === "PUT"));
  const saved = JSON.parse(
    app.requests().find((r) => r.method === "PUT")!.body!,
  ).requests[0];
  expect(saved.body).toBe(token + mock);
  expect(saved.bodyDynamic[token!.slice(9, -2)]).toMatchObject({
    source: "fixed",
    value: " 测试😀 ",
    functions: [],
    format: "json",
  });
  expect(saved.bodyDynamic[mock!.slice(9, -2)]).toMatchObject({
    source: "mock",
    type: "string",
    value: "@date()",
    format: "json",
  });
  expect(saved.bodyDynamic.old.value).toBe("旧");
  expect(app.requests().some((r) => r.url.endsWith("/execute"))).toBe(false);
});

test("raw helper lists variable names with active scope and protects a pending insert after a layout change", async () => {
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: server({
      requests: [{ ...request, body: "", postmanCollectionId: "own" }],
      globalVariables: { same: "hidden-global", global: "hidden-global" },
      environments: [
        { id: "dev", name: "本地", variables: { same: "hidden-env" } },
        { id: "other", name: "备用", variables: { otherEnv: "hidden-other" } },
      ],
      postmanCollections: {
        version: 1,
        items: [
          {
            id: "own",
            variables: { member: "hidden-collection", same: "hidden-shadowed" },
          },
          { id: "another", variables: { outsider: "hidden-other" } },
        ],
      },
    }),
  });
  await app.waitFor("id:raw-helper-toggle");
  await app.press("id:raw-helper-toggle");
  await app.press("id:raw-tab-dynamic");
  await app.press("id:raw-action-variable");
  await app.waitFor("id:raw-helper-preset");
  expect(app.shows("text:集合变量")).toBe(true);
  expect(app.shows("text:环境变量")).toBe(true);
  expect(app.shows("label:outsider")).toBe(false);
  expect(app.shows("label:otherEnv")).toBe(false);
  expect(app.shows("text:hidden-env")).toBe(false);
  await app.type("id:raw-preset-search", "memb");
  await app.press("label:member");
  await app.setViewport(720, 600);
  await app.press("id:raw-preset-confirm");
  await app.waitFor("text:/正文、环境或项目草稿已变化/");
  await app.keyboard.press("escape");
  await app.setViewport(1188, 848);
  await app.waitFor("id:raw-action-variable");
  await app.press("id:raw-action-variable");
  await app.press("label:same");
  await app.press("id:raw-preset-confirm");
  await app.waitFor("id:raw-helper-preset", { state: "gone" });
  await app.keyboard.press("mod+s");
  await app.waitUntil(() => app.requests().some((r) => r.method === "PUT"));
  const data = JSON.parse(
    app.requests().find((r) => r.method === "PUT")!.body!,
  );
  expect(data.requests[0].body).toBe("{{same}}");
  expect(data.requests[0].bodyDynamic).toBe(undefined);
});

test("raw helper previews a stored rule in its owner scope and removes only that rule on explicit confirmation", async () => {
  const old = "{{@value:old}}",
    keep = "{{@value:keep}}";
  const functions = [{ name: "trim", code: "return String(value).trim()" }];
  const spec = {
    source: "fixed",
    value: "before",
    functions: [],
    format: "json",
    vendor: { id: 41 },
  };
  const path = origin + "/api/projects/demo/dynamic-preview";
  const app = await open("./workbench-fixture.tsx", {
    width: 1363,
    height: 1023,
    platform: "linux",
    network: {
      ...server({
        settings: { functions },
        requests: [
          {
            ...request,
            postmanCollectionId: "own",
            body: "[" + [old, keep, old].join(",") + "]",
            bodyDynamic: { old: spec, keep: { ...spec, value: "keep" } },
          },
        ],
      }),
      ["POST " + path]: { body: { value: "预览结果" } },
    },
  });
  await app.waitFor("id:raw-helper-toggle");
  await app.press("id:raw-helper-toggle");
  await app.press("id:raw-tab-dynamic");
  await app.press("label:编辑 old");
  expect(app.value("label:动态值内容")).toBe('"before"');
  await app.clear("label:动态值内容");
  await app.type("label:动态值内容", "broken");
  await app.press("id:project-form-submit");
  await app.waitFor("text:固定动态值必须是有效JSON");
  await app.clear("label:动态值内容");
  await app.type("label:动态值内容", '"  after "');
  await app.type("label:处理函数", "trim");
  await app.press("label:预览");
  await app.waitFor('text:"预览结果"');
  const preview = app.requests().find((r) => r.url === path);
  expect(JSON.parse(preview!.body!)).toMatchObject({
    environmentId: "dev",
    postmanCollectionId: "own",
    functions,
    spec: { ...spec, value: "  after ", functions: ["trim"] },
  });
  await app.press("id:project-form-submit");
  await app.waitFor("id:project-form", { state: "gone" });
  expect(app.requests().some((r) => r.method === "PUT")).toBe(false);
  await app.keyboard.press("mod+s");
  const writes = () => app.requests().filter((r) => r.method === "PUT");
  await app.waitUntil(() => writes().length === 1);
  const first = JSON.parse(writes()[0].body!).requests[0];
  expect(first.body).toBe("[" + [old, keep, old].join(",") + "]");
  expect(first.bodyDynamic.old).toEqual({
    ...spec,
    value: "  after ",
    functions: ["trim"],
  });
  await app.press("label:编辑 old");
  await app.press("label:移除动态值");
  await app.waitFor("id:project-form", { state: "gone" });
  await app.keyboard.press("mod+s");
  await app.waitUntil(() => writes().length === 2);
  const saved = JSON.parse(writes()[1].body!).requests[0];
  expect(saved.body).toBe("[," + keep + ",]");
  expect(saved.bodyDynamic).toEqual({ keep: { ...spec, value: "keep" } });
  expect(app.requests().some((r) => r.url.endsWith("/execute"))).toBe(false);
});

test("workspace tabs follow opening order across kinds, arrow keys move in that order and closing selects a neighbor", async () => {
  const app = await open("./workbench-fixture.tsx", {
    width: 1550,
    height: 925,
    platform: "linux",
    network: server({
      documents: [
        { id: "guide", title: "Guide", content: "# Guide", folder: "" },
      ],
    }),
  });
  await app.waitFor("id:http-tab-first");
  await app.press("id:sidebar-document-guide");
  await app.press("label:新建接口标签页");
  await app.press("id:new-request");
  await app.press("label:示例接口");
  await app.waitFor("id:folder-tab-示例接口");
  const positions = [
    "id:http-tab-first",
    "id:document-tab-guide",
    "label:未命名接口",
    "id:folder-tab-示例接口",
  ].map((s) => app.layout(s)!.x);
  expect(positions).toEqual([...positions].sort((a, b) => a - b));
  await app.press("id:folder-tab-示例接口");
  await app.keyboard.press("ArrowLeft");
  await app.waitFor("id:send");
  await app.keyboard.press("ArrowLeft");
  await app.waitFor("id:document-preview");
  await app.press("id:close-tab-doc/guide");
  await app.waitFor("id:send");
  expect(app.accessibility("label:未命名接口")?.selected).toBe(true);
  await app.press("id:tab-list");
  await app.waitFor("id:workspace-list-http/first");
  await app.press("id:workspace-list-http/first");
  await app.waitUntil(
    () => app.accessibility("id:http-tab-first")?.selected === true,
  );
  expect(app.requests().some((r) => ["PUT", "POST"].includes(r.method))).toBe(
    false,
  );
});

test("workspace tab actions ask before discarding an unpublished HTTP draft and publish only the acknowledged save", async () => {
  const app = await launch(1363, 1023);
  await app.waitFor("id:http-tab-first");
  async function add() {
    await app.press("label:新建接口标签页");
    await app.press("id:new-request");
    await app.waitFor("label:未命名接口");
  }
  async function action(id: string) {
    await app.press("id:tab-actions");
    await app.waitFor("id:workspace-action-" + id);
    await app.press("id:workspace-action-" + id);
  }
  await add();
  await app.press("id:http-tab-first");
  app.onDialog(() => "取消");
  await action("close-others");
  expect(app.shows("label:未命名接口")).toBe(true);
  await action("force-others");
  await app.waitFor("label:未命名接口", { state: "gone" });
  expect(app.requests().some((r) => r.method === "PUT")).toBe(false);
  await add();
  await app.type("id:url", "http://127.0.0.1:1/demo");
  await action("save");
  await app.waitFor("text:已保存打开的标签");
  const writes = app.requests().filter((r) => r.method === "PUT");
  expect(writes.length).toBe(1);
  expect(JSON.parse(writes[0].body!).requests.map((r: any) => r.url)).toEqual([
    request.url,
    "http://127.0.0.1:1/demo",
  ]);
  await action("close-all");
  await app.waitFor("id:welcome-title");
  await app.keyboard.press("enter");
  await app.waitFor("id:new-request");
  expect(app.requests().filter((r) => r.method === "PUT").length).toBe(1);
  expect(app.requests().some((r) => r.url.endsWith("/execute"))).toBe(false);
});

test("workspace welcome lays out its four real setup steps at desktop and phone widths and opens settings without enabling MCP", async () => {
  const app = await open("./workbench-fixture.tsx", {
    width: 1363,
    height: 1023,
    platform: "linux",
    network: server({ requests: [] }),
  });
  await app.waitFor("id:welcome-card");
  const wide = app.layout("id:welcome-card")!;
  expect([Math.round(wide.x), Math.round(wide.y), wide.width]).toEqual([
    544, 329, 620,
  ]);
  expect(Math.abs(wide.height - 464) < 5).toBe(true);
  await app.setViewport(430, 760);
  const small = app.layout("id:welcome-card")!;
  expect([small.x, small.width]).toEqual([211, 207]);
  await app.press("id:welcome-mcp");
  await app.waitFor("text:本机 MCP 服务");
  expect(
    app
      .requests()
      .some((r) => ["PUT", "POST", "PATCH", "DELETE"].includes(r.method)),
  ).toBe(false);
});

test("manual import exposes three keyboard sources, the original dialog bounds and a read-only opening", async () => {
  const app = await launch(1363, 1023);
  await app.waitFor("id:sidebar-import");
  await app.press("id:sidebar-import");
  await app.waitFor("id:manual-import-dialog");
  const rect = app.layout("id:manual-import-header")!;
  const footer = app.layout("id:manual-import-footer")!;
  expect([
    rect.width,
    rect.height,
    footer.height,
    Math.round(footer.y + footer.height - rect.y),
  ]).toEqual([1020, 50, 66, 764]);
  await app.press("id:import-source-interfaces");
  await app.keyboard.press("ArrowRight");
  await app.waitFor("label:选择备份 JSON");
  await app.type("id:manual-import-text", "待保留的粘贴");
  await app.press("id:import-source-apipost-directory");
  await app.waitFor("label:选择本地项目目录");
  expect(app.shows("id:manual-import-text")).toBe(false);
  await app.press("id:import-source-interfaces");
  expect(app.value("id:manual-import-text")).toBe("待保留的粘贴");
  await app.keyboard.press("mod+Enter");
  await app.keyboard.press("Escape");
  await app.waitUntil(() => !app.shows("id:manual-import-dialog"));
  expect(app.requests().filter((r) => r.method !== "GET")).toEqual([]);
});

test("manual import preserves the pasted source after rejection and opens the confirmed request", async () => {
  const path = origin + "/api/projects/demo/import",
    source = '{\r\n  "name": "本地 😀"\r\n}';
  const imported = {
    ...request,
    id: "imported",
    name: "导入的新接口",
    url: "http://127.0.0.1:1/from-import",
  };
  const network = server();
  const original = fixtureProject();
  let replies = 0;
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    network: {
      ...network,
      ["POST " + path]: () => {
        replies++;
        return replies === 1
          ? {
              status: 400,
              body: { error: "格式尚未通过", import_rejected: true },
            }
          : {
              body: { ...original, requests: [request, imported], revision: 2 },
            };
      },
    },
  });
  await app.waitFor("id:sidebar-import");
  await app.press("id:sidebar-import");
  await app.press("id:manual-import-submit");
  await app.waitFor("text:请选择本地文件或粘贴内容");
  await app.type("id:manual-import-text", "invalid");
  await app.press("id:manual-import-submit");
  await app.waitFor("text:格式尚未通过");
  expect(app.value("id:manual-import-text")).toBe("invalid");
  await app.clear("id:manual-import-text");
  await app.type("id:manual-import-text", source);
  expect(replies).toBe(1);
  await app.press("id:manual-import-submit");
  await app.waitFor("id:http-tab-imported");
  expect(app.value("id:url")).toBe(imported.url);
  expect(
    app
      .requests()
      .filter((r) => r.url === path)
      .map((r) => JSON.parse(r.body!).document),
  ).toEqual(["invalid", source]);
  expect(
    app
      .requests()
      .some((r) => r.url.endsWith("/execute") || r.method === "PUT"),
  ).toBe(false);
});

test("manual import keeps the chosen file across source changes and never previews or imports on selection", async () => {
  const path = origin + "/api/projects/demo/import",
    text = "  file content 😀\n";
  const app = await open("./workbench-fixture.tsx", {
    width: 430,
    height: 760,
    platform: "linux",
    network: {
      ...server(),
      ["POST " + path]: {
        status: 400,
        body: { error: "已收到文件", import_rejected: true },
      },
    },
  });
  await app.waitFor("id:new-project");
  await app.press("id:new-project");
  await app.waitFor("id:project-menu-import");
  await app.keyboard.press("mod+Enter");
  await app.press("id:project-menu-import");
  await app.waitFor("id:manual-import-dialog");
  const box = app.layout("id:manual-import-header")!;
  const footer = app.layout("id:manual-import-footer")!;
  expect([box.x, box.y, box.width, footer.y + footer.height]).toEqual([
    17, 17, 396, 743,
  ]);
  await app.type("id:manual-import-text", "ignored paste");
  app.onPick(() => [
    {
      name: "选择.json",
      type: "application/json",
      data: new TextEncoder().encode(text),
    },
  ]);
  await app.press("id:manual-import-file");
  await app.waitFor("id:manual-preview-openapi");
  await app.waitFor("id:manual-preview-apipost");
  await app.press("id:import-source-restore");
  expect(app.shows("id:manual-preview-apipost")).toBe(false);
  await app.press("id:import-source-interfaces");
  expect(app.value("id:manual-import-text")).toBe("ignored paste");
  expect(app.requests().filter((r) => r.method !== "GET")).toEqual([]);
  await app.press("id:manual-import-submit");
  await app.waitFor("text:已收到文件");
  expect(JSON.parse(app.requests().find((r) => r.url === path)!.body!)).toEqual(
    { document: text },
  );
});

test("manual import blocks an uncertain duplicate until an explicit project reload", async () => {
  const path = origin + "/api/projects/demo/import";
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1188,
    height: 848,
    network: {
      ...server(),
      ["POST " + path]: { status: 503, body: { error: "收据丢失" } },
    },
  });
  await app.waitFor("id:sidebar-import");
  const openAndType = async () => {
    await app.press("id:sidebar-import");
    await app.type("id:manual-import-text", "{}");
    await app.press("id:manual-import-submit");
  };
  await openAndType();
  await app.waitFor("text:/收据丢失.*重新加载/");
  await app.keyboard.press("Escape");
  await openAndType();
  await app.waitFor("text:/请重新加载原项目/");
  expect(app.requests().filter((r) => r.url === path).length).toBe(1);
  await app.keyboard.press("Escape");
  await app.press("label:重新加载项目");
  await app.waitUntil(
    () =>
      app
        .requests()
        .filter(
          (r) => r.method === "GET" && r.url === origin + "/api/projects/demo",
        ).length >= 2,
  );
  await openAndType();
  await app.waitFor("text:/收据丢失/");
  expect(app.requests().filter((r) => r.url === path).length).toBe(2);
});

test("manual import validates backup JSON before posting and adopts only the fresh project identity", async () => {
  const network = server(),
    original = fixtureProject();
  const copy = {
    ...original,
    id: "copy",
    name: "恢复的副本",
    requests: [
      { ...request, id: "restored", url: "http://127.0.0.1:1/restored" },
    ],
  };
  let restored = false;
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1188,
    height: 848,
    network: {
      ...network,
      ["GET " + origin + "/api/projects"]: () => ({
        body: restored ? [original, copy] : [original],
      }),
      ["POST " + origin + "/api/restore"]: () => {
        restored = true;
        return { body: copy };
      },
      ["GET " + origin + "/api/projects/copy"]: { body: copy },
    },
  });
  await app.waitFor("id:sidebar-import");
  await app.press("id:sidebar-import");
  await app.press("id:import-source-restore");
  await app.type("id:manual-import-text", "[");
  await app.press("id:manual-import-submit");
  await app.waitFor("id:manual-import-error");
  expect(restored).toBe(false);
  await app.clear("id:manual-import-text");
  await app.type("id:manual-import-text", JSON.stringify({ name: "备份 😀" }));
  await app.press("id:manual-import-submit");
  await app.waitFor("id:http-tab-restored");
  expect(app.value("id:url")).toBe(copy.requests[0].url);
  expect(
    JSON.parse(app.requests().find((r) => r.url.endsWith("/restore"))!.body!),
  ).toEqual({ document: { name: "备份 😀" } });
  expect(app.shows("id:manual-import-dialog")).toBe(false);
});

test("manual import discards a delayed file preview when the user replaces its source or closes the form", async () => {
  const endpoint = origin + "/api/projects/demo/import-preview";
  const app = await open("./workbench-fixture.tsx", {
    width: 1188,
    height: 848,
    platform: "linux",
    clock: {},
    network: {
      ...server(),
      ["POST " + endpoint]: {
        delay: 1100,
        status: 400,
        body: { error: "旧文件的预览错误" },
      },
    },
  });
  await app.waitFor("id:sidebar-import");
  let filename = "旧文件.json";
  app.onPick(() => [
    {
      name: filename,
      type: "application/json",
      data: new TextEncoder().encode("{}"),
    },
  ]);
  await app.press("id:sidebar-import");
  await app.press("id:manual-import-file");
  await app.waitFor("id:manual-preview-openapi");
  await app.press("id:manual-preview-openapi");
  await app.waitUntil(() => app.requests().some((r) => r.url === endpoint));
  filename = "替换文件.json";
  await app.press("id:manual-import-file");
  await app.waitFor("text:替换文件.json");
  await app.wait(1300);
  expect(app.shows("text:旧文件的预览错误")).toBe(false);
  expect(app.shows("id:import-review-content")).toBe(false);
  await app.press("id:manual-preview-apipost");
  await app.waitUntil(
    () => app.requests().filter((r) => r.url === endpoint).length === 2,
  );
  await app.keyboard.press("Escape");
  await app.wait(1300);
  expect(app.shows("id:manual-import-dialog")).toBe(false);
  expect(app.shows("text:旧文件的预览错误")).toBe(false);
  expect(
    app
      .requests()
      .filter((r) => r.method !== "GET")
      .map((r) => r.url),
  ).toEqual([endpoint, endpoint]);
});

test("settings file import matches the blue source grid and keeps preview separate from an explicit OpenAPI import", async () => {
  const endpoint = origin + "/api/projects/demo/import";
  const file = JSON.stringify({
    openapi: "3.0.3",
    info: { title: "test", version: "1" },
    paths: {},
  });
  const app = await open("./workbench-fixture.tsx", {
    width: 1363,
    height: 1023,
    platform: "linux",
    network: {
      ...server(),
      ["POST " + endpoint]: {
        body: fixtureProject({
          requests: [request, { ...request, id: "imported", name: "独立导入" }],
        }),
      },
    },
  });
  await app.waitFor("id:url");
  await app.press("id:page-settings");
  await app.press("id:settings-nav-import");
  await app.waitFor("id:manual-import-file");
  const bounds = (id: string) => {
    const b = app.layout("id:" + id)!;
    return [b.x, b.y, b.width, b.height].map(Math.round);
  };
  expect(bounds("import-source-grid")).toEqual([355, 143, 983, 114]);
  expect(bounds("import-source-interfaces")).toEqual([355, 143, 192, 52]);
  expect(bounds("import-source-apipost-directory")).toEqual([
    771, 205, 192, 52,
  ]);
  expect(bounds("import-destination")).toEqual([355, 273, 983, 45]);
  expect(bounds("manual-import-file")).toEqual([355, 397, 983, 220]);
  expect(bounds("manual-import-submit")).toEqual([1286, 677, 52, 35]);
  await app.press("id:manual-import-submit");
  await app.waitFor("text:请先选择导入文件");
  expect(app.shows("id:manual-import-text")).toBe(false);
  app.onPick(() => [
    {
      name: "spec.json",
      type: "application/json",
      data: new TextEncoder().encode(file),
    },
  ]);
  await app.press("id:manual-import-file");
  await app.waitFor("id:manual-preview-openapi");
  await app.press("id:import-source-apipost-file");
  await app.waitFor("label:预览 Apipost");
  expect(app.shows("id:manual-preview-openapi")).toBe(false);
  await app.press("id:import-source-interfaces");
  await app.waitFor("id:manual-preview-openapi");
  expect(app.requests().filter((r) => r.method !== "GET")).toEqual([]);
  await app.press("id:manual-import-submit");
  await app.waitFor("text:导入完成");
  expect(app.shows("id:settings-file-import")).toBe(true);
  expect(
    app
      .requests()
      .filter((r) => r.method !== "GET")
      .map((r) => [r.url, JSON.parse(r.body!)]),
  ).toEqual([[endpoint, { document: file }]]);
  await app.press("id:page-apis");
  await app.waitFor("label:独立导入");
});

test("settings file sources keep the system folder independent of the file and open Markdown as a local draft", async () => {
  const app = await open("./workbench-fixture.tsx", {
    width: 430,
    height: 760,
    platform: "linux",
    network: server(),
  });
  await app.waitFor("id:url");
  await app.press("id:page-settings");
  await app.press("id:settings-navigation");
  await app.press("text:导入项目（手动）");
  await app.waitFor("id:settings-file-import");
  const pick = app.layout("id:manual-import-file")!;
  expect(pick.height).toBe(145);
  expect(pick.x).toBe(224);
  await app.press("id:import-source-markdown-file");
  const doc = "## 收藏 😀";
  app.onPick(() => [
    {
      name: "新文档.md",
      type: "text/markdown",
      data: new TextEncoder().encode(doc),
    },
  ]);
  await app.press("id:manual-import-file");
  await app.waitFor("text:新文档.md");
  await app.press("id:import-source-apipost-directory");
  await app.waitFor("text:未选择目录");
  await app.press("id:import-source-markdown-file");
  await app.waitFor("text:新文档.md");
  await app.press("id:manual-import-submit");
  await app.waitFor("id:workspace-document-text");
  expect(app.value("id:workspace-document-text")).toBe(doc);
  expect(app.requests().filter((r) => r.method !== "GET")).toEqual([]);
});

async function openNativeProjectForm(app: Awaited<ReturnType<typeof open>>) {
  await app.waitFor("id:new-project");
  await app.press("id:new-project");
  await app.press("id:project-menu-create");
  await app.waitFor("id:create-project-name");
}

test("native creation matches the blue form, sends name, directory and multiline description once, and verifies adoption", async () => {
  const endpoint = origin + "/api/projects";
  const input = {
    name: "新目录 😀",
    directory: "/local/自选 目录",
    description: "两行 & 空格\n第二行",
  };
  const created = fixtureProject({
    ...input,
    id: "created",
    requests: [],
    configRevision: 1,
    _diskFingerprint: "new-on-disk",
  });
  let posted = false;
  const old = { id: "demo", name: "默认项目" };
  const app = await open("./workbench-fixture.tsx", {
    width: 1363,
    height: 1023,
    platform: "linux",
    network: {
      ...server(),
      ["GET " + endpoint]: () => ({
        body: posted ? [old, { id: created.id, name: created.name }] : [old],
      }),
      ["POST " + endpoint]: () => {
        posted = true;
        return { status: 201, body: created };
      },
      ["GET " + endpoint + "/created"]: { body: created },
    },
  });
  await app.waitFor("id:url");
  await openNativeProjectForm(app);
  const rect = (id: string) => {
    const b = app.layout("id:" + id)!;
    return [b.x, b.y, b.width, b.height].map(Math.round);
  };
  expect(rect("create-project-name")).toEqual([502, 403, 560, 32]);
  expect(rect("create-project-path")).toEqual([502, 486, 440, 32]);
  expect(rect("create-project-pick")).toEqual([950, 486, 112, 32]);
  expect(rect("create-project-description")).toEqual([502, 570, 560, 71]);
  await app.drag("id:create-description-height", { x: 0, y: 48 });
  expect(rect("create-project-description")[3]).toBe(119);
  await app.drag("id:create-description-height", { x: 0, y: -150 });
  expect(rect("create-project-description")[3]).toBe(71);
  await app.type("id:create-project-name", input.name);
  await app.type("id:create-project-path", input.directory);
  await app.type("id:create-project-description", input.description);
  expect(app.requests().filter((r) => r.method !== "GET")).toEqual([]);
  await app.keyboard.press("mod+s");
  await app.waitFor("id:welcome-title");
  await app.waitUntil(() => !app.shows("id:create-project-dialog"));
  expect(app.storage()["native.project"]).toBe(created.id);
  expect(app.storage()["project-create-needs-review"]).toBe(undefined);
  expect(
    app
      .requests()
      .filter((r) => r.method !== "GET")
      .map((r) => [r.url, JSON.parse(r.body!)]),
  ).toEqual([[endpoint, input]]);
});

test("an unconfirmed native creation survives form dismissal and a restarted window until a successful explicit registry review", async () => {
  const url = origin + "/api/projects",
    key = "project-create-needs-review";
  const app = await open("./workbench-fixture.tsx", {
    width: 430,
    height: 760,
    platform: "linux",
    network: {
      ...server(),
      ["POST " + url]: {
        status: 200,
        body: fixtureProject({
          name: "新项目",
          id: "wrong-status",
          requests: [],
          configRevision: 1,
          _diskFingerprint: "valid-looking",
        }),
      },
    },
  });
  await app.waitFor("id:url");
  await openNativeProjectForm(app);
  await app.press("id:create-project-submit");
  await app.waitFor("id:create-project-review");
  expect(app.enabled("id:create-project-submit")).toBe(false);
  expect(app.storage()[key]).toBe("1");
  await app.keyboard.press("Escape");
  await app.waitFor("id:url");
  const restarted = await open("./workbench-fixture.tsx", {
    width: 430,
    height: 760,
    platform: "linux",
    network: server(),
    storage: app.storage(),
  });
  await restarted.waitFor("id:url");
  await openNativeProjectForm(restarted);
  await restarted.waitFor("id:create-project-review");
  await restarted.keyboard.press("mod+s");
  expect(restarted.storage()[key]).toBe("1");
  await restarted.press("id:create-project-review");
  await restarted.waitFor("label:已核对，开始新的创建");
  expect(restarted.enabled("id:create-project-submit")).toBe(false);
  await restarted.press("id:create-project-review");
  await restarted.waitUntil(() =>
    restarted.enabled("id:create-project-submit"),
  );
  expect(restarted.storage()[key]).toBe(undefined);
  expect(restarted.requests().filter((r) => r.method !== "GET")).toEqual([]);
  expect(app.requests().filter((r) => r.method === "POST").length).toBe(1);
});

test("a native creation receipt arriving after Escape cannot open a project in a later form or cause a second POST", async () => {
  const endpoint = origin + "/api/projects",
    old = { id: "demo", name: "默认项目" };
  const created = fixtureProject({
    id: "pending",
    name: "新项目",
    requests: [],
    configRevision: 1,
    _diskFingerprint: "created-on-disk",
  });
  const app = await open("./workbench-fixture.tsx", {
    width: 1100,
    height: 800,
    platform: "linux",
    network: {
      ...server(),
      ["GET " + endpoint]: { body: [old] },
      ["POST " + endpoint]: { status: 201, body: created, delay: 1050 },
    },
  });
  await app.waitFor("id:url");
  await openNativeProjectForm(app);
  await app.press("id:create-project-submit");
  await app.waitUntil(() =>
    app.requests().some((r) => r.method === "POST" && r.url === endpoint),
  );
  expect(app.storage()["project-create-needs-review"]).toBe("1");
  await app.keyboard.press("Escape");
  await openNativeProjectForm(app);
  await app.waitFor("id:create-project-review");
  await app.keyboard.press("mod+s");
  expect(app.storage()["native.project"]).toBe("demo");
  expect(app.requests().filter((r) => r.method === "POST").length).toBe(1);
  expect(app.requests().some((r) => r.url.endsWith("/projects/pending"))).toBe(
    false,
  );
});

test("the native resource tree preserves blue layout, collapsed folders and a located HTTP draft across types and sizes", async () => {
  const fixture = workspaceTreeFixture(origin);
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: server(fixture),
  });
  const doc = "id:sidebar-document-fixture-document",
    root = "id:tree-request-verification",
    child = "id:tree-request-create",
    toggle = "id:tree-toggle-示例接口",
    search = "id:tree-search";
  await app.waitFor(child);
  const coords = (selector: string) => {
    const { x, y, width, height } = app.layout(selector)!;
    return [x, y, width, height];
  };
  expect(coords(doc)).toEqual([62, 130, 280, 30]);
  expect(coords(root)).toEqual([62, 340, 280, 30]);
  expect(coords(child)).toEqual([62, 190, 280, 30]);
  expect(coords("id:tree-badge-http/create")[0]).toBe(114);
  expect(coords("id:tree-title-http/create")[0]).toBe(157);
  expect(coords("id:tree-title-http/verification")[0]).toBe(133);
  expect(coords("id:sidebar-new")[1]).toBe(374);
  expect(app.shows("id:tree-folder-示例接口 >> text:(5)")).toBe(true);
  await app.press(toggle);
  expect(coords(root)[1]).toBe(190);
  expect(app.shows(child)).toBe(false);
  await app.type(search, "/UPDATE");
  await app.waitFor("id:tree-request-update");
  expect(app.shows(child)).toBe(false);
  expect(app.shows(root)).toBe(false);
  await app.clear(search);
  await app.waitFor(root);
  expect(app.shows(child)).toBe(false);
  await app.press(toggle);
  await app.press(child);
  await app.clear("id:request-name");
  await app.type("id:request-name", "本地未保存草稿");
  await app.press(toggle);
  await app.press("id:tree-type");
  await app.keyboard.press("End");
  await app.keyboard.press("Enter");
  await app.waitFor(doc);
  expect(app.shows(root)).toBe(false);
  await app.type(search, "筛选遮住当前接口");
  await app.press("id:locate-request");
  await app.waitFor(child);
  expect(app.value(search)).toBe("");
  expect(app.value("id:request-name")).toBe("本地未保存草稿");
  expect(app.shows("id:tree-request-create >> text:本地未保存草稿")).toBe(true);
  await app.press("id:tree-sse-sse-sample");
  expect(app.value("id:protocol-url")).toBe(origin + "/sse");
  await app.press(doc);
  await app.waitFor("id:workspace-document-preview");
  await app.press("id:http-tab-create");
  expect(app.value("id:request-name")).toBe("本地未保存草稿");
  await app.setViewport(600, 780);
  await app.waitUntil(() => app.layout(child)?.x === 52);
  expect(coords(child)).toEqual([52, 186, 138, 30]);
  expect(
    coords("id:tree-badge-http/create")[0] -
      coords("id:tree-badge-http/verification")[0],
  ).toBe(18);
  await app.press("id:resize-sidebar");
  await app.keyboard.press("ArrowRight");
  expect(coords(child)[2]).toBe(150);
  await app.setViewport(430, 760);
  await app.waitUntil(() => {
    const url = app.layout("id:url"),
      save = app.layout("id:save");
    return (
      !!url &&
      !!save &&
      save.y > url.y &&
      save.x + save.width < 430 &&
      !save.clipped
    );
  });
  expect(app.requests().filter((r) => r.method !== "GET").length).toBe(0);
});

test("the native resource tree searches nested display paths and gRPC targets without listing deletions", async () => {
  const fixture = {
    folders: ["opaque/leaf"],
    requests: [{ ...request, folder: "opaque/leaf" }],
    settings: {
      folderDisplayNames: { opaque: "管理资源", "opaque/leaf": "二级目录" },
      grpcDefinitions: [
        {
          id: "search-rpc",
          name: "本地服务",
          target: "127.0.0.1:4356",
          folder: "opaque/leaf",
        },
        {
          id: "gone-rpc",
          name: "已移除",
          target: "127.0.0.1:4356",
          folder: "opaque",
          deletedAt: "2025-01-01",
        },
      ],
      socketioDefinitions: [
        {
          id: "queue",
          name: "推送",
          url: "ws://127.0.0.1/queue",
          folder: "opaque/leaf",
        },
      ],
    },
  };
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1188,
    height: 848,
    network: server(fixture),
  });
  const first = "id:tree-request-first",
    rpc = "id:tree-grpc-search-rpc",
    io = "id:tree-socketio-queue";
  await app.waitFor(first);
  expect(app.shows("id:tree-folder-opaque >> text:(3)")).toBe(true);
  await app.press("id:tree-toggle-opaque/leaf");
  await app.press("id:tree-toggle-opaque");
  await app.type("id:tree-search", "4356");
  await app.waitFor(rpc);
  expect(app.shows("id:tree-grpc-gone-rpc")).toBe(false);
  expect(app.shows(first)).toBe(false);
  expect(app.shows(io)).toBe(false);
  await app.clear("id:tree-search");
  expect(app.shows(rpc)).toBe(false);
  await app.type("id:tree-search", "管理资源/二级目录");
  await app.waitFor(first);
  expect(app.shows(rpc)).toBe(true);
  expect(app.shows(io)).toBe(true);
  await app.clear("id:tree-search");
  await app.press("id:locate-request");
  await app.waitFor(first);
  expect(app.shows(rpc)).toBe(true);
  expect(app.requests().some((r) => r.method !== "GET")).toBe(false);
});

test("saved entries with the same ID in different protocol collections keep their own native tabs", async () => {
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1188,
    height: 848,
    network: server({
      protocols: [
        { id: "same", type: "sse", name: "事件订阅", url: origin + "/events" },
      ],
      settings: {
        grpcDefinitions: [
          {
            id: "same",
            name: "远程调用",
            target: "127.0.0.1:5300",
            proto: "",
            method: "",
          },
        ],
      },
    }),
  });
  await app.waitFor("id:tree-sse-same");
  await app.press("id:tree-sse-same");
  expect(app.value("id:protocol-url")).toBe(origin + "/events");
  await app.press("id:tree-grpc-same");
  await app.waitFor("id:grpc-mode-stream");
  expect(app.value("id:protocol-url")).toBe("127.0.0.1:5300");
  await app.press("id:wire-tab-sse/same-switch");
  expect(app.value("id:protocol-url")).toBe(origin + "/events");
  expect(app.shows("id:grpc-mode-stream")).toBe(false);
  expect(app.requests().some((r) => r.method !== "GET")).toBe(false);
});

test("every native tree type isolates its collection and request actions stay on the chosen row", async () => {
  const types = ["sse", "websocket", "tcp", "grpc", "socketio"];
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: server({
      requests: [
        request,
        { ...request, id: "other", name: "另一个接口", method: "GET" },
      ],
      documents: [{ id: "guide", title: "说明", content: "内容" }],
      settings: {
        grpcDefinitions: [{ id: "g", name: "本机 RPC", target: "127.0.0.1:1" }],
        socketioDefinitions: [
          { id: "i", name: "推送", url: "http://127.0.0.1:1" },
        ],
      },
      protocols: types.slice(0, 3).map((type) => ({
        id: type,
        name: type,
        type,
        url: origin + "/" + type,
      })),
    }),
  });
  const groups = [
    ["http", "id:tree-request-first"],
    ["sse", "id:tree-sse-sse"],
    ["websocket", "id:tree-websocket-websocket"],
    ["tcp", "id:tree-tcp-tcp"],
    ["grpc", "id:tree-grpc-g"],
    ["socketio", "id:tree-socketio-i"],
    ["document", "id:sidebar-document-guide"],
  ];
  await app.waitFor("id:tree-type");
  for (const [kind, row] of groups) {
    await app.press("id:tree-type");
    await app.press("id:tree-type-" + kind);
    await app.waitFor(row);
    for (const [other, selector] of groups)
      expect(app.shows(selector)).toBe(other === kind);
  }
  await app.press("id:tree-type");
  await app.press("id:tree-type-all");
  await app.press("label:更多操作：另一个接口");
  await app.waitFor("id:tree-action-clone");
  await app.keyboard.press("Escape");
  await app.waitFor("id:tree-action-clone", { state: "gone" });
  expect(app.value("id:request-name")).toBe(request.name);
  await app.keyboard.press("ArrowDown");
  await app.press("id:tree-action-clone");
  await app.waitFor("text:已创建接口副本");
  expect(app.shows("id:workspace-tree >> text:另一个接口 副本")).toBe(true);
  expect(app.requests().some((r) => r.method !== "GET")).toBe(false);
});

test("native folder edits follow the owning folder tab and are staged until Save", async () => {
  const fixture = workspaceTreeFixture(origin);
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: server({
      ...fixture,
      folders: ["示例接口", "归档"],
      servers: [{ id: "local", name: "本机服务", url: origin }],
    }),
  });
  const actions = "label:示例接口 的目录操作";
  await app.waitFor("id:tree-folder-示例接口");
  await app.press("id:tree-folder-示例接口");
  await app.press(actions);
  await app.press("id:tree-folder-action-edit");
  await app.waitFor("id:folder-action-name");
  expect(app.value("id:folder-action-name")).toBe("示例接口");
  expect(app.layout("id:project-form-frame")?.width).toBe(638);
  await app.keyboard.press("Escape");
  await app.waitFor("id:folder-action-name", { state: "gone" });
  await app.keyboard.press("ArrowDown");
  await app.press("id:tree-folder-action-edit");
  await app.clear("id:folder-action-name");
  await app.type("id:folder-action-name", "接口示例");
  await app.press("id:folder-action-service");
  await app.press("text:本机服务");
  await app.press("id:project-form-submit");
  await app.waitFor("id:tree-folder-接口示例");
  expect(app.shows("id:tree-folder-示例接口")).toBe(false);
  expect(app.shows("id:folder-tab-接口示例")).toBe(true);
  expect(app.requests().filter((r) => r.method !== "GET").length).toBe(0);
  await app.press("id:save-project");
  await app.waitFor("text:已保存到本地");
  const write = app.requests().find((r) => r.method === "PUT");
  const saved = JSON.parse(write!.body!);
  expect(saved.settings.folderServices["接口示例"]).toBe("local");
  expect(saved.requests.find((r: any) => r.id === "create").folder).toBe(
    "接口示例",
  );
  expect(saved.documents[0]).toEqual(fixture.documents[0]);
});

test("an uncertain native folder paste cannot post again before reloading its original project", async () => {
  const fixture = workspaceTreeFixture(origin);
  const clipboard =
    '[{"target_id":"1","target_type":"folder","name":"待核对"}]';
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1188,
    height: 848,
    network: {
      ...server({
        ...fixture,
        folders: ["示例接口"],
        configRevision: 1,
        _diskFingerprint: "a".repeat(64),
      }),
      ["POST " + origin + "/api/projects/demo/directory-clipboard"]: () => ({
        status: 500,
        body: {
          error: "回执中断",
          project_id: "demo",
          commit_outcome: "unknown",
        },
      }),
    },
  });
  await app.waitFor("id:tree-folder-示例接口");
  await app.press("label:示例接口 的目录操作");
  await app.press("id:tree-folder-action-paste");
  await app.waitFor("id:folder-action-text");
  await app.paste("id:folder-action-text", { text: clipboard });
  await app.press("id:project-form-submit");
  await app.waitFor("text:/目录操作结果未确认/");
  const posts = () => app.requests().filter((r) => r.method === "POST");
  expect(posts().length).toBe(1);
  expect(JSON.parse(posts()[0].body!)).toEqual({
    folder: "示例接口",
    text: clipboard,
    configRevision: 1,
    fingerprint: "a".repeat(64),
  });
  await app.press("id:project-form-submit");
  await app.waitFor("text:/请重新加载原项目核对/");
  expect(posts().length).toBe(1);
  await app.keyboard.press("Escape");
  await app.press("id:save-project");
  await app.waitFor("text:/请重新加载原项目核对/");
  expect(app.requests().some((r) => r.method === "PUT")).toBe(false);
});

test("native scoped export previews every dependency before handing only selected bytes to the system picker", async () => {
  const fixture = workspaceTreeFixture(origin);
  const selected = [{ kind: "api", id: "verification" }],
    mandatory = [{ kind: "globals", id: "configuration" }];
  const document = { apis: [{ name: "Verification", path: "/verification" }] };
  const preview = {
    projectId: "demo",
    format: "apipost",
    configRevision: 5,
    documentBytes: new TextEncoder().encode(JSON.stringify(document)).length,
    warnings: ["所选定义可能包含认证和变量"],
    options: { modelNameMode: "namespaced", databaseMode: null },
    scope: {
      requested: selected,
      dependencies: mandatory,
      included: [...selected, ...mandatory],
      omitted: ["history", "runs"],
      digest: "a".repeat(64),
    },
  };
  const app = await open("./binary-response-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: {
      ...server({ ...fixture, configRevision: 5 }),
      ["POST " + origin + "/api/projects/demo/export-preview"]: {
        body: preview,
      },
      ["POST " + origin + "/api/projects/demo/export-selection"]: {
        body: { ...preview, document },
      },
    },
  });
  const writes = () => app.requests().filter((r) => r.method !== "GET");
  await app.waitFor("id:sidebar-export");
  await app.press("id:sidebar-export");
  await app.press("id:scoped-export-open");
  await app.waitFor("id:scoped-export-selection");
  expect(app.layout("id:project-form-frame")?.width).toBe(970);
  await app.press("id:project-form-submit");
  await app.waitFor("text:/至少一个资源/");
  expect(writes().length).toBe(0);
  await app.press("id:scoped-export-resource-api/verification");
  await app.press("id:scoped-export-tab-environment");
  await app.press("id:scoped-export-resource-environment/dev");
  await app.press("id:scoped-export-format-apipost");
  await app.keyboard.press("End");
  await app.press("id:project-form-submit");
  await app.waitFor("text:Postman 集合仅支持选择接口或目录");
  expect(writes().length).toBe(0);
  await app.press("id:scoped-export-resource-environment/dev");
  await app.press("id:scoped-export-format-apipost");
  await app.press("id:project-form-submit");
  await app.waitFor("id:scoped-export-confirmation");
  expect(writes().length).toBe(1);
  expect(JSON.parse(writes()[0].body!)).toEqual({
    format: "apipost",
    selection: { mode: "explicit", resources: selected },
  });
  expect(app.shows("text:/必须一起接受的依赖/")).toBe(true);
  expect(app.shows("text:所选定义可能包含认证和变量")).toBe(true);
  await app.press("id:project-form-submit");
  await app.waitFor("text:请先明确接受范围、依赖及敏感信息警告");
  expect(writes().length).toBe(1);
  expect(app.storage()["picked-response"]).toBe(undefined);
  await app.press("id:scoped-export-accept");
  await app.press("id:project-form-submit");
  await app.waitUntil(() => !!app.storage()["picked-response"]);
  expect(writes().length).toBe(2);
  expect(JSON.parse(writes()[1].body!)).toEqual({
    format: "apipost",
    selection: { mode: "explicit", resources: selected },
    scopeDigest: "a".repeat(64),
    configRevision: 5,
    acceptedDependencies: mandatory,
  });
  const saved = JSON.parse(app.storage()["picked-response"]!);
  expect(saved.name).toBe("默认项目.selected.apipost.json");
  expect(
    JSON.parse(new TextDecoder().decode(Uint8Array.from(saved.bytes))),
  ).toEqual(document);
});

test("native scoped export refuses older or dirty data without requesting the save picker", async () => {
  const fixture = workspaceTreeFixture(origin);
  const app = await open("./binary-response-fixture.tsx", {
    platform: "linux",
    width: 1188,
    height: 848,
    network: {
      ...server({ ...fixture, configRevision: 7 }),
      ["POST " + origin + "/api/projects/demo/export-preview"]: {
        body: { projectId: "demo", configRevision: 6 },
      },
    },
  });
  await app.waitFor("id:sidebar-export");
  const submitPreview = async () => {
    await app.press("id:sidebar-export");
    await app.press("id:scoped-export-open");
    await app.press("id:scoped-export-resource-api/verification");
    await app.press("id:project-form-submit");
  };
  await submitPreview();
  await app.waitFor("text:/预览回执不完整或项目版本不匹配/");
  await app.keyboard.press("Escape");
  await app.waitFor("id:scoped-export-selection", { state: "gone" });
  await app.type("id:request-name", "未保存位置");
  await submitPreview();
  await app.waitFor("text:/项目已变化或有未保存修改/");
  expect(app.requests().filter((r) => r.method === "POST").length).toBe(1);
  expect(app.storage()["picked-response"]).toBe(undefined);
});

test("native scoped export cancels a pending preview and drops its late receipt", async () => {
  const fixture = workspaceTreeFixture(origin),
    selected = [{ kind: "api", id: "verification" }];
  const app = await open("./binary-response-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: {
      ...server({ ...fixture, configRevision: 9 }),
      ["POST " + origin + "/api/projects/demo/export-preview"]: {
        delay: 1050,
        body: {
          projectId: "demo",
          configRevision: 9,
          format: "apipost",
          documentBytes: 40,
          warnings: ["测试确认"],
          options: { modelNameMode: "namespaced", databaseMode: null },
          scope: {
            requested: selected,
            included: selected,
            dependencies: [],
            omitted: ["history"],
            digest: "a".repeat(64),
          },
        },
      },
    },
  });
  await app.waitFor("id:sidebar-export");
  await app.press("id:sidebar-export");
  await app.press("id:scoped-export-open");
  await app.press("id:scoped-export-resource-api/verification");
  await app.press("id:project-form-submit");
  await app.waitFor("text:保存中…");
  await app.keyboard.press("Escape");
  await app.waitFor("id:scoped-export-selection", { state: "gone" });
  await app.keyboard.press("Enter");
  await app.waitFor("id:scoped-export-open");
  await app.press("id:scoped-export-open");
  await app.waitFor("id:scoped-export-selection");
  await app.wait(1200);
  expect(app.shows("id:scoped-export-confirmation")).toBe(false);
  expect(app.requests().filter((entry) => entry.method === "POST").length).toBe(
    1,
  );
  expect(app.storage()["picked-response"]).toBe(undefined);
});

test("native directory tables search descendants, combine filters and keep selections after tab switches", async () => {
  const fixture = directoryListFixture(origin);
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: server({
      ...fixture,
      documents: [
        {
          id: "directory-doc",
          title: "目录说明",
          folder: "业务/订单",
          content: "说明",
        },
      ],
    }),
  });
  await app.waitFor("id:tree-folder-业务");
  await app.press("id:tree-folder-业务");
  await app.press("id:directory-list-tab");
  await app.waitFor("id:directory-row-http:read");
  expect(app.shows("id:directory-row-http:write")).toBe(true);
  expect(app.shows("id:directory-row-http:outside")).toBe(false);
  expect(app.shows("id:directory-row-document:directory-doc")).toBe(false);
  await app.type("id:directory-search", "/SUBMIT");
  expect(app.shows("id:directory-row-http:read")).toBe(false);
  expect(app.shows("id:directory-row-http:write")).toBe(true);
  await app.clear("id:directory-search");
  await app.press("id:directory-filters");
  await app.press("id:directory-filter-add");
  await app.press("id:directory-filter-values-1");
  await app.press("id:directory-filter-option-1-SSE");
  expect(app.shows("id:directory-row-http:read")).toBe(false);
  await app.press("id:directory-filter-option-1-HTTP");
  await app.keyboard.press("Escape");
  await app.press("id:directory-filter-add");
  await app.press("id:directory-filter-field-2");
  await app.press("id:directory-filter-field-2-folder");
  await app.press("id:directory-filter-values-2");
  await app.press("id:directory-filter-option-2-业务/订单");
  expect(app.shows("id:directory-row-http:read")).toBe(true);
  expect(app.shows("id:directory-row-http:write")).toBe(false);
  await app.keyboard.press("Escape");
  await app.press("id:directory-filter-clear");
  await app.keyboard.press("Escape");
  await app.press("id:directory-sort-method");
  expect(app.layout("id:directory-row-http:read")!.y).toBeLessThan(
    app.layout("id:directory-row-http:write")!.y,
  );
  await app.press("id:directory-sort-method");
  expect(app.layout("id:directory-row-http:write")!.y).toBeLessThan(
    app.layout("id:directory-row-http:read")!.y,
  );
  await app.press("id:directory-select-page");
  await app.press("id:directory-select-http:write");
  expect(app.shows("text:已选 1")).toBe(true);
  await app.press("id:directory-columns");
  await app.type("id:directory-column-search", "接口路径");
  await app.press("id:directory-column-url");
  await app.keyboard.press("Escape");
  expect(app.shows("id:directory-sort-url")).toBe(false);
  await app.press("id:directory-request-read");
  await app.waitFor("id:url");
  expect(app.value("id:url")).toBe(origin + "/orders");
  await app.press("id:tree-folder-业务");
  await app.waitFor("id:directory-row-http:read");
  expect(app.shows("id:directory-sort-url")).toBe(false);
  expect(app.shows("text:已选 1")).toBe(true);
  expect(app.requests().every((r) => r.method === "GET")).toBe(true);
});

test("native directory pagination clamps when search shrinks the collection", async () => {
  const fixture = directoryListFixture(origin);
  const rows = Array.from({ length: 24 }, (_, index) => ({
    id: "entry-" + index,
    name: "清单-" + index,
    method: "GET",
    url: origin + "/entry/" + index,
    folder: "业务/订单",
  }));
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: server({ ...fixture, requests: rows }),
  });
  await app.waitFor("id:tree-folder-业务");
  await app.press("id:tree-folder-业务");
  await app.press("id:directory-list-tab");
  await app.waitFor("id:directory-row-http:entry-0");
  await app.press("id:directory-page-next");
  await app.waitFor("id:directory-row-http:entry-10");
  expect(app.shows("id:directory-row-http:entry-0")).toBe(false);
  await app.press("id:directory-page-size");
  await app.press("id:directory-page-size-20");
  await app.waitFor("id:directory-row-http:entry-0");
  await app.type("id:directory-search", "清单-23");
  await app.waitFor("id:directory-row-http:entry-23");
  expect(app.enabled("id:directory-page-next")).toBe(false);
  expect(app.shows("id:directory-row-http:entry-20")).toBe(false);
});

test("native directory parameters keep scoped drafts across sections and persist Header, Query and script together", async () => {
  const fixture = directoryListFixture(origin);
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: server({
      ...fixture,
      settings: {
        folderParameters: {
          归档: { headers: [{ key: "thru", value: "stay", enabled: false }] },
        },
      },
    }),
  });
  await app.waitFor("id:tree-folder-业务");
  await app.press("id:tree-folder-业务");
  await app.press("id:directory-parameters-tab");
  await app.type("id:directory-param-key-0", "X-Fixture");
  await app.type("id:directory-param-value-0", "directory");
  await app.waitFor("label:Header 参数名 2");
  await app.press("id:directory-parameter-tab-query");
  await app.type("id:directory-param-key-0", "page");
  await app.type("id:directory-param-value-0", "2");
  await app.press("id:directory-param-type-0");
  await app.press("id:directory-param-type-0-integer");
  await app.press("id:directory-parameter-tab-beforeScript");
  await app.press("id:directory-scripts-enabled");
  await app.type("id:directory-beforeScript", "// owned directory");
  await app.press("id:directory-parameter-tab-auth");
  await app.press("id:directory-auth-enabled");
  await app.press("id:directory-parameter-tab-headers");
  expect(app.value("id:directory-param-value-0")).toBe("directory");
  await app.press("id:http-tab-read");
  await app.press("id:folder-tab-业务");
  expect(app.value("id:directory-param-value-0")).toBe("directory");
  expect(app.requests().some((r) => r.method !== "GET")).toBe(false);
  await app.keyboard.press("mod+s");
  await app.waitFor("text:已保存到本地");
  const saved = JSON.parse(
    app.requests().find((r) => r.method === "PUT")!.body!,
  );
  expect(saved.settings.folderParameters["业务"].headers).toEqual([
    { key: "X-Fixture", value: "directory", enabled: true },
  ]);
  expect(saved.settings.folderParameters["业务"].query).toEqual([
    { key: "page", value: "2", enabled: true, schema: { type: "integer" } },
  ]);
  expect(saved.settings.folderParameters["归档"].headers).toEqual([
    { key: "thru", value: "stay", enabled: false },
  ]);
  expect(saved.settings.folderAuth["业务"]).toEqual({ type: "none" });
  expect(saved.settings.folderScripts["业务"]).toEqual({
    enabled: true,
    beforeScript: "// owned directory",
    afterScript: "",
  });
});

test("native directory parameters use the retained folder identity and never replace the inherited graph with a project PUT", async () => {
  const fixture = directoryListFixture(origin);
  const source = {
    path: "业务",
    sourceId: "40",
    parentId: "0",
    name: "业务",
    layer: { headers: [{ key: "X-Source", value: "before", enabled: true }] },
  };
  const owner = fixtureProject({
    ...fixture,
    configRevision: 2,
    _diskFingerprint: "a".repeat(64),
    settings: { nativeInheritance: { folders: [source] } },
  });
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: {
      ...server(owner),
      ["POST " + origin + "/api/projects/demo/native-inheritance-edit"]: (
        write: any,
      ) => ({
        body: {
          ...owner,
          revision: 3,
          configRevision: 3,
          _diskFingerprint: "b".repeat(64),
          settings: {
            nativeInheritance: {
              folders: [
                { ...source, layer: JSON.parse(write.body).operation.layer },
              ],
            },
          },
        },
      }),
    },
  });
  await app.waitFor("id:tree-folder-业务");
  await app.press("id:tree-folder-业务");
  await app.press("id:directory-parameters-tab");
  expect(app.value("id:directory-param-value-0")).toBe("before");
  await app.clear("id:directory-param-value-0");
  await app.type("id:directory-param-value-0", "after");
  await app.press("id:directory-save");
  await app.waitFor("text:已保存到本地");
  const writes = app.requests().filter((r) => r.method !== "GET");
  expect(writes.map((r) => [r.method, r.url])).toEqual([
    ["POST", origin + "/api/projects/demo/native-inheritance-edit"],
  ]);
  expect(JSON.parse(writes[0].body!)).toEqual({
    configRevision: 2,
    operation: {
      type: "edit-folder",
      sourceId: "40",
      parentId: "0",
      name: "业务",
      layer: { headers: [{ key: "X-Source", value: "after", enabled: true }] },
    },
  });
  expect(app.value("id:directory-param-value-0")).toBe("after");
});

test("a native directory parameter draft cannot overwrite a scope refreshed from another window", async () => {
  const fixture = directoryListFixture(origin);
  const before = fixtureProject({
    ...fixture,
    configRevision: 3,
    settings: {
      folderParameters: {
        业务: { headers: [{ key: "X-Scope", value: "old", enabled: true }] },
      },
    },
  });
  const stored = {
    ...before,
    configRevision: 4,
    settings: {
      folderParameters: {
        业务: {
          headers: [{ key: "X-Scope", value: "external", enabled: true }],
        },
      },
    },
  };
  let changed = false;
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: {
      ...server(before),
      ["GET " + origin + "/api/projects/demo"]: () => ({
        body: changed ? stored : before,
      }),
    },
  });
  await app.waitFor("id:tree-folder-业务");
  await app.press("id:tree-folder-业务");
  await app.press("id:directory-parameters-tab");
  await app.clear("id:directory-param-value-0");
  await app.type("id:directory-param-value-0", "local draft");
  changed = true;
  await app.press("id:directory-list-tab");
  await app.press("id:directory-refresh");
  await app.waitFor("text:已刷新接口列表");
  await app.press("id:directory-parameters-tab");
  await app.press("id:directory-save");
  await app.waitFor("text:目录参数已在其他位置修改，请重新打开项目核对草稿");
  expect(app.value("id:directory-param-value-0")).toBe("local draft");
  expect(app.requests().some((r) => r.method !== "GET")).toBe(false);
});

test("native directory creation opens a focused tab and saves its name, settings and parameters together", async () => {
  const fixture = directoryListFixture(origin);
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: server({
      ...fixture,
      servers: [{ id: "orders", name: "订单服务" }],
    }),
  });
  const name = "订单目录草稿";
  const path = "归档/" + name;
  await app.waitFor("id:http-tab-read");
  await app.press("label:新建接口标签页");
  await app.press("id:new-folder");
  await app.waitFor("id:directory-heading");
  expect(app.value("id:directory-heading")).toBe("未命名目录");
  expect(app.shows("id:directory-share")).toBe(false);
  await app.keyboard.press("BackSpace");
  expect(app.value("id:directory-heading")).not.toBe("未命名目录");
  await app.clear("id:directory-heading");
  await app.type("id:directory-heading", name);
  expect(app.value("id:directory-heading")).toBe(name);
  await app.press("id:directory-settings-parent");
  await app.press("id:directory-settings-parent-归档");
  await app.press("id:directory-settings-service");
  await app.press("id:directory-settings-service-orders");
  await app.type("id:directory-description-text", "目录草稿说明");
  await app.press("id:directory-parameters-tab");
  await app.type("id:directory-param-key-0", "X-Directory");
  await app.type("id:directory-param-value-0", "scope");
  await app.press("id:http-tab-read");
  await app.press("label:" + name);
  expect(app.value("id:directory-param-value-0")).toBe("scope");
  expect(app.shows("id:tree-folder-" + path)).toBe(false);
  expect(app.requests().every((entry) => entry.method === "GET")).toBe(true);
  await app.keyboard.press("mod+s");
  await app.waitFor("id:folder-tab-" + path);
  await app.waitFor("id:directory-share");
  expect(app.value("id:directory-param-key-0")).toBe("X-Directory");
  const writes = app.requests().filter((entry) => entry.method !== "GET");
  expect(writes.length).toBe(1);
  const saved = JSON.parse(writes[0].body!);
  expect(saved.folders).toEqual([...fixture.folders, path]);
  expect(saved.requests.map((row: any) => row.id)).toEqual(fixture.requests.map((row) => row.id));
  expect(saved.settings.folderDescriptions).toEqual({ [path]: "目录草稿说明" });
  expect(saved.settings.folderServices).toEqual({ [path]: "orders" });
  expect(saved.settings.folderParameters[path].headers).toEqual([
    { key: "X-Directory", value: "scope", enabled: true },
  ]);
});

test("native directory drafts can be discarded or saved together without colliding with existing names", async () => {
  const fixture = directoryListFixture(origin);
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: server(fixture),
  });
  const add = async (name: string) => {
    await app.press("label:新建接口标签页");
    await app.press("id:new-folder");
    await app.waitFor("id:directory-heading");
    await app.clear("id:directory-heading");
    await app.type("id:directory-heading", name);
  };
  await app.waitFor("id:http-tab-read");
  await add("待放弃目录");
  await app.press("id:http-tab-read");
  app.onDialog(() => "取消");
  await app.press("label:关闭 待放弃目录");
  expect(app.shows("label:待放弃目录")).toBe(true);
  app.onDialog(() => "放弃并关闭");
  await app.press("label:关闭 待放弃目录");
  await app.waitFor("label:待放弃目录", { state: "gone" });
  expect(app.requests().every((entry) => entry.method === "GET")).toBe(true);
  await add("业务");
  await add("新归档");
  await app.press("id:tab-actions");
  await app.press("id:workspace-action-save");
  await app.waitFor("text:已保存打开的标签");
  const writes = app.requests().filter((entry) => entry.method === "PUT");
  expect(writes.length).toBe(1);
  const saved = JSON.parse(writes[0].body!);
  expect(saved.folders).toEqual([...fixture.folders, "业务 (2)", "新归档"]);
  expect(saved.settings.folderDisplayNames).toEqual({ "业务 (2)": "业务" });
  expect(app.layout("id:folder-tab-业务 (2)")!.x).toBeLessThan(app.layout("id:folder-tab-新归档")!.x);
});

test("native directory settings preserve the blue editor and save the selected folder fields and scope together", async () => {
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: server({
      ...directoryListFixture(origin),
      servers: [{ id: "orders", name: "订单服务", baseUrl: origin }],
      settings: { folderDescriptions: { 归档: "其他目录说明" } },
    }),
  });
  await app.waitFor("id:tree-folder-业务");
  await app.press("id:tree-folder-业务");
  await app.waitFor("id:directory-description-text");
  expect(app.value("id:directory-heading")).toBe("业务");
  const service = app.layout("id:directory-settings-service")!,
    parent = app.layout("id:directory-settings-parent")!,
    source = app.layout("id:directory-description-source-pane")!,
    preview = app.layout("id:directory-description-preview-pane")!;
  expect(service.y).toBe(parent.y);
  expect(Math.abs(service.width - parent.width) <= 1).toBe(true);
  expect(source.y).toBe(preview.y);
  expect(source.height > 600).toBe(true);

  await app.clear("id:directory-heading");
  await app.type("id:directory-heading", "交易配置");
  await app.press("id:directory-settings-service");
  await app.press("id:directory-settings-service-orders");
  await app.press("id:directory-settings-parent");
  expect(app.shows("id:directory-settings-parent-业务/订单")).toBe(false);
  await app.press("id:directory-settings-parent-归档");
  await app.type("id:directory-description-text", "发布说明");
  await app.press("id:directory-markdown-bold");
  expect(app.value("id:directory-description-text")).toBe("发布说明**文字**");
  await app.keyboard.press("mod+z");
  expect(app.value("id:directory-description-text")).toBe("发布说明");
  await app.keyboard.press("mod+shift+z");
  expect(app.value("id:directory-description-text")).toBe("发布说明**文字**");
  await app.press("id:directory-description-preview");
  await app.waitFor("text:发布说明文字");
  await app.press("id:directory-description-both");
  await app.press("id:directory-description-zoom");
  expect(app.layout("id:directory-description")!.y).toBeLessThan(service.y);
  await app.keyboard.press("Escape");
  await app.waitUntil(
    () => app.layout("id:directory-settings-parent")?.y === parent.y,
  );
  await app.press("id:directory-parameters-tab");
  await app.type("id:directory-param-key-0", "X-Directory");
  await app.type("id:directory-param-value-0", "owned");
  await app.press("id:directory-settings-tab");
  expect(app.value("id:directory-description-text")).toBe("发布说明**文字**");
  expect(app.requests().every((r) => r.method === "GET")).toBe(true);

  await app.press("id:directory-save");
  await app.waitFor("id:folder-tab-归档/交易配置");
  const write = app.requests().filter((r) => r.method === "PUT");
  expect(write.length).toBe(1);
  const moved = JSON.parse(write[0].body!);
  const next = "归档/交易配置";
  expect(moved.folders.includes(next + "/订单")).toBe(true);
  expect(moved.folders.includes("业务")).toBe(false);
  expect(moved.settings.folderServices[next]).toBe("orders");
  expect(moved.settings.folderDescriptions).toEqual({
    归档: "其他目录说明",
    [next]: "发布说明**文字**",
  });
  expect(moved.settings.folderParameters[next].headers).toEqual([
    { key: "X-Directory", value: "owned", enabled: true },
  ]);
  expect(moved.requests.find((item: any) => item.id === "read").folder).toBe(
    next + "/订单",
  );
  expect(moved.requests.find((item: any) => item.id === "outside").folder).toBe(
    "",
  );
  await app.setViewport(430, 760);
  const narrow = app.layout("id:directory-settings-parent")!;
  expect(narrow.y).toBeGreaterThan(
    app.layout("id:directory-settings-service")!.y,
  );
  expect(app.layout("id:directory-save")!.x < 414).toBe(true);
});

test("native directory settings leave a rejected move editable until the service confirms it", async () => {
  const owner: any = fixtureProject(directoryListFixture(origin));
  let attempts = 0;
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1188,
    height: 848,
    network: {
      ...server(owner),
      ["PUT " + origin + "/api/projects/demo"]: (write: any) => {
        if (++attempts === 1)
          return { status: 400, body: { error: "目录保存被拒绝" } };
        return {
          body: {
            ...JSON.parse(write.body),
            revision: 2,
            configRevision: 2,
            _diskFingerprint: "b".repeat(64),
          },
        };
      },
    },
  });
  await app.waitFor("id:tree-folder-业务");
  await app.press("id:tree-folder-业务");
  await app.clear("id:directory-heading");
  await app.type("id:directory-heading", "第一次");
  await app.type("id:directory-description-text", "保留这段说明");
  await app.press("id:directory-save");
  await app.waitFor("text:目录保存被拒绝");
  expect(app.shows("id:tree-folder-业务")).toBe(true);
  expect(app.shows("id:tree-folder-第一次")).toBe(false);
  expect(app.value("id:directory-description-text")).toBe("保留这段说明");
  await app.clear("id:directory-heading");
  await app.type("id:directory-heading", "第二次");
  await app.keyboard.press("mod+s");
  await app.waitFor("id:tree-folder-第二次");
  expect(attempts).toBe(2);
  expect(app.value("id:directory-description-text")).toBe("保留这段说明");
});

test("saving native directory settings rebases open child drafts and keeps the original tab order", async () => {
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: server(directoryListFixture(origin)),
  });
  await app.waitFor("id:tree-folder-业务");
  await app.press("id:tree-folder-业务");
  await app.clear("id:directory-heading");
  await app.type("id:directory-heading", "交易");
  await app.press("label:折叠或展开目录 业务");
  await app.press("id:tree-folder-业务/订单");
  await app.type("id:directory-description-text", "子目录草稿");
  await app.press("id:folder-tab-业务");
  await app.press("id:directory-save");
  await app.waitFor("id:folder-tab-交易/订单");
  expect(app.layout("id:folder-tab-交易")!.x).toBeLessThan(
    app.layout("id:folder-tab-交易/订单")!.x,
  );
  await app.press("id:folder-tab-交易/订单");
  expect(app.value("id:directory-description-text")).toBe("子目录草稿");
  await app.clear("id:directory-heading");
  await app.type("id:directory-heading", "子目录新名");
  await app.onDialog(() => "保存并关闭");
  await app.press("label:关闭 子目录新名");
  await app.waitFor("id:tree-folder-交易/子目录新名");
  expect(app.shows("id:folder-tab-交易/子目录新名")).toBe(false);
  const writes = app.requests().filter((r) => r.method === "PUT");
  expect(writes.length).toBe(2);
  expect(JSON.parse(writes[1].body!).settings.folderDescriptions).toEqual({
    "交易/子目录新名": "子目录草稿",
  });
});

test("native directory batch metadata preserves unsaved HTTP edits and updates only typed selected rows", async () => {
  const data = directoryListFixture(origin);
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: server({
      ...data,
      requests: data.requests.map((r) =>
        r.id === "write" ? { ...r, tags: ["原标签"] } : r,
      ),
      protocols: [
        {
          ...data.protocols[0],
          id: "write",
          folder: "业务/订单",
          tags: ["协议标签"],
        },
      ],
    }),
  });
  await app.waitFor("id:url");
  const draftURL = origin + "/unsaved-route";
  await app.clear("id:url");
  await app.type("id:url", draftURL);
  await app.press("id:tree-folder-业务");
  await app.press("id:directory-list-tab");

  async function select(action: string) {
    await app.press("id:directory-select-http:write");
    await app.press("id:directory-select-sse:write");
    await app.press("id:directory-batch-" + action);
    await app.waitFor("id:directory-batch-search");
  }

  await select("status");
  expect(app.enabled("id:project-form-submit")).toBe(false);
  await app.type("id:directory-batch-search", "完成");
  await app.waitFor("id:directory-batch-option-ready");
  expect(app.shows("id:directory-batch-option-deprecated")).toBe(false);
  await app.keyboard.press("Escape");
  expect(app.shows("id:project-form")).toBe(true);
  expect(app.shows("id:directory-batch-options")).toBe(false);
  await app.press("id:directory-batch-search");
  await app.press("id:directory-batch-option-ready");
  expect(app.requests().every((r) => r.method === "GET")).toBe(true);
  await app.press("id:project-form-submit");
  await app.waitFor("text:已修改状态");
  expect(app.shows("id:directory-batch-status")).toBe(false);

  await select("tag-add");
  await app.type("id:directory-batch-search", "新标签");
  await app.press("id:directory-batch-create");
  expect(app.shows("id:directory-batch-remove-新标签")).toBe(true);
  await app.press("id:project-form-submit");
  await app.waitFor("text:已增加标签");

  await select("tag-remove");
  await app.type("id:directory-batch-search", "原");
  await app.press("id:directory-batch-option-原标签");
  await app.press("id:project-form-submit");
  await app.waitFor("text:已删除标签");
  const writes = app
    .requests()
    .filter((r) => r.method === "PUT")
    .map((r) => JSON.parse(r.body!));
  expect(writes.length).toBe(3);
  const last = writes.at(-1)!;
  expect(last.requests.find((r: any) => r.id === "read").url).toBe(
    data.requests[0].url,
  );
  expect(last.requests.find((r: any) => r.id === "read").statusId).toBe(
    undefined,
  );
  expect(last.requests.find((r: any) => r.id === "write").statusId).toBe(
    "ready",
  );
  expect(last.requests.find((r: any) => r.id === "write").tags).toEqual([
    "新标签",
  ]);
  expect(last.protocols[0].statusId).toBe("ready");
  expect(last.protocols[0].tags).toEqual(["协议标签", "新标签"]);
  await app.press("id:http-tab-read");
  expect(app.value("id:url")).toBe(draftURL);
});

test("native directory batch metadata keeps a canceled selection and refuses an unconfirmed repeat write", async () => {
  const owner = fixtureProject(directoryListFixture(origin));
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: {
      ...server(owner),
      ["PUT " + origin + "/api/projects/demo"]: () => ({ body: owner }),
    },
  });
  await app.waitFor("id:tree-folder-业务");
  await app.press("id:tree-folder-业务");
  await app.press("id:directory-list-tab");
  await app.press("id:directory-select-page");
  await app.press("id:directory-batch-status");
  await app.keyboard.press("Escape");
  await app.waitFor("id:project-form", { state: "gone" });
  expect(app.shows("text:已选 2")).toBe(true);
  await app.press("id:directory-batch-tag-add");
  await app.type("id:directory-batch-search", "待确认");
  await app.press("id:directory-batch-create");
  await app.press("id:project-form-submit");
  await app.waitFor("text:/目录操作结果未确认/");
  await app.press("id:project-form-submit");
  await app.waitFor("text:/请重新加载原项目核对保存结果/");
  expect(app.shows("id:directory-batch-remove-待确认")).toBe(true);
  expect(app.requests().filter((r) => r.method === "PUT").length).toBe(1);
});

test("native directory batch moving retains HTTP drafts and sends only the chosen saved rows", async () => {
  const data = directoryListFixture(origin);
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: server(data),
  });
  await app.waitFor("id:url");
  const draft = origin + "/not-saved-with-move";
  await app.clear("id:url");
  await app.type("id:url", draft);
  await app.press("id:tree-folder-业务");
  await app.press("id:directory-list-tab");
  await app.press("id:directory-select-http:read");
  await app.press("id:directory-select-http:write");
  await app.press("id:directory-batch-move");
  await app.press("id:directory-move-destination");
  await app.press("id:directory-move-destination-归档");
  expect(app.requests().every((r) => r.method === "GET")).toBe(true);
  await app.press("id:project-form-submit");
  await app.waitFor("text:已移动接口");
  const writes = app.requests().filter((r) => r.method === "PUT");
  expect(writes.length).toBe(1);
  const saved = JSON.parse(writes[0].body!);
  expect(saved.requests.find((r: any) => r.id === "read").url).toBe(
    data.requests[0].url,
  );
  expect(saved.requests.map((r: any) => r.folder)).toEqual([
    "归档",
    "归档",
    "",
    "归档/推送",
  ]);
  expect(app.shows("id:directory-row-http:read")).toBe(false);
  await app.press("id:http-tab-read");
  expect(app.value("id:url")).toBe(draft);
});

test("native directory batch recycling rejects an ID collision before submitting a mutation", async () => {
  const data = directoryListFixture(origin);
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: server({
      ...data,
      protocols: [{ ...data.protocols[0], id: "write" }],
    }),
  });
  await app.waitFor("id:tree-folder-业务");
  await app.press("id:tree-folder-业务");
  await app.press("id:directory-list-tab");
  await app.press("id:directory-select-http:write");
  await app.press("id:directory-batch-trash");
  await app.press("id:project-form-submit");
  await app.waitFor("text:/所选接口 ID 与其他资源重复/");
  expect(app.requests().every((r) => r.method === "GET")).toBe(true);
  await app.keyboard.press("Escape");
  expect(app.shows("id:directory-row-http:write")).toBe(true);
  expect(app.shows("text:已选 1")).toBe(true);
});

test("native directory batch moving guards an edited protocol before changing the folder", async () => {
  const data = directoryListFixture(origin);
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: server({
      ...data,
      protocols: [{ ...data.protocols[0], folder: "业务/订单" }],
    }),
  });
  await app.waitFor("id:tree-folder-业务");
  await app.press("id:tree-folder-业务");
  await app.press("id:directory-list-tab");
  await app.press("id:directory-sse-request-stream");
  await app.clear("id:protocol-url");
  await app.type("id:protocol-url", origin + "/stream-draft");
  await app.press("id:folder-tab-业务");
  await app.press("id:directory-select-sse:stream");
  await app.press("id:directory-batch-move");
  await app.waitFor("text:请先保存协议草稿并结束相关连接");
  expect(app.enabled("id:project-form-submit")).toBe(false);
  expect(app.requests().every((r) => r.method === "GET")).toBe(true);
});

test("native directory batch moving and recycling follow the retained HTTP binding", async () => {
  const data = directoryListFixture(origin);
  const folders = [
    { sourceId: "20", path: "业务", parentId: "0", name: "业务" },
    { sourceId: "30", path: "业务/订单", parentId: "20", name: "订单" },
    { sourceId: "40", path: "归档", parentId: "0", name: "归档" },
  ];
  let project: any = fixtureProject({
    ...data,
    configRevision: 2,
    _diskFingerprint: "a".repeat(64),
    settings: {
      nativeInheritance: {
        folders,
        bindings: [{ requestId: "read", sourceId: "50", parentId: "30" }],
      },
    },
    requests: data.requests.map((r) =>
      r.id === "read" ? { ...r, nativeInheritance: { sourceId: "50" } } : r,
    ),
  });
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: {
      ...server(project),
      ["GET " + origin + "/api/projects/demo"]: () => ({ body: project }),
      ["POST " + origin + "/api/projects/demo/native-inheritance-edit"]: (
        write: any,
      ) => {
        const { operation } = JSON.parse(write.body);
        const moved = operation.type === "move-request";
        const record = project.requests.find((r: any) => r.id === "read");
        project = {
          ...project,
          revision: project.configRevision + 1,
          configRevision: project.configRevision + 1,
          _diskFingerprint: (moved ? "b" : "c").repeat(64),
          requests: project.requests.map((r: any) =>
            r === record
              ? {
                  ...r,
                  ...(moved
                    ? { folder: "归档" }
                    : { deletedAt: "2026-01-01T00:00:00Z" }),
                }
              : r,
          ),
          settings: {
            nativeInheritance: {
              folders,
              bindings: [{ requestId: "read", sourceId: "50", parentId: "40" }],
            },
          },
        };
        return { body: project };
      },
    },
  });
  await app.waitFor("id:tree-folder-业务");
  await app.press("id:tree-folder-业务");
  await app.press("id:directory-list-tab");
  await app.press("id:directory-select-page");
  await app.press("id:directory-batch-move");
  await app.waitFor("text:请一次移动一个保留原生继承的接口");
  expect(app.enabled("id:project-form-submit")).toBe(false);
  await app.keyboard.press("Escape");
  await app.press("id:directory-select-http:write");
  await app.press("id:directory-batch-move");
  await app.press("id:directory-move-destination");
  await app.press("id:directory-move-destination-归档");
  await app.press("id:project-form-submit");
  await app.waitFor("text:已移动接口");
  await app.press("id:tree-folder-归档");
  await app.press("id:directory-list-tab");
  await app.press("id:directory-select-http:read");
  await app.press("id:directory-batch-trash");
  await app.press("id:project-form-submit");
  await app.waitFor("text:已移到回收站");
  expect(app.shows("id:http-tab-read")).toBe(false);
  const writes = app.requests().filter((r) => r.method !== "GET");
  expect(writes.every((r) => r.url.endsWith("/native-inheritance-edit"))).toBe(
    true,
  );
  expect(writes.map((r) => JSON.parse(r.body!))).toEqual([
    {
      configRevision: 2,
      operation: { type: "move-request", requestId: "read", parentId: "40" },
    },
    {
      configRevision: 3,
      operation: { type: "recycle-requests", requestIds: ["read"] },
    },
  ]);
});

test("native directory export keeps the table selection pinned and only includes HTTP in the chosen Swagger version", async () => {
  const data = directoryListFixture(origin);
  const previewSelection = [{ kind: "api", id: "write" }];
  const document = {
    openapi: "3.1.0",
    info: { title: "目录接口", version: "1" },
    paths: { "/submit": { post: { summary: "保存订单" } } },
  };
  const preview = {
    projectId: "demo",
    format: "openapi31",
    configRevision: 6,
    documentBytes: new TextEncoder().encode(JSON.stringify(document)).length,
    warnings: ["所选定义可能包含认证和变量"],
    options: { modelNameMode: "namespaced", databaseMode: null },
    scope: {
      requested: previewSelection,
      dependencies: [],
      included: previewSelection,
      omitted: ["history", "runs"],
      digest: "d".repeat(64),
    },
  };
  const app = await open("./binary-response-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: {
      ...server({
        ...data,
        configRevision: 6,
        protocols: [{ ...data.protocols[0], folder: "业务/订单" }],
      }),
      ["POST " + origin + "/api/projects/demo/export-preview"]: {
        body: preview,
      },
      ["POST " + origin + "/api/projects/demo/export-selection"]: {
        body: { ...preview, document },
      },
    },
  });
  await app.waitFor("id:tree-folder-业务");
  await app.press("id:tree-folder-业务");
  await app.press("id:directory-list-tab");
  await app.press("id:directory-select-http:write");
  await app.press("id:directory-select-sse:stream");
  await app.press("id:directory-batch-export");
  await app.waitFor("id:scoped-export-selection");
  expect(app.enabled("id:scoped-export-format-postman-collection-v2.1")).toBe(
    false,
  );
  expect(app.shows("id:scoped-export-tab-interface")).toBe(false);
  expect(app.shows("id:scoped-export-format-apipost-clipboard")).toBe(false);
  await app.press("id:scoped-export-format-openapi");
  await app.waitFor("text:/Swagger 将导出 1 个 HTTP 接口/");
  await app.press("id:scoped-export-version");
  expect(app.shows("id:scoped-export-version-swagger2")).toBe(true);
  await app.press("id:scoped-export-version-openapi31");
  expect(app.requests().every((r) => r.method === "GET")).toBe(true);
  await app.press("id:project-form-submit");
  await app.waitFor("id:scoped-export-confirmation");
  expect(app.storage()["picked-response"]).toBe(undefined);
  await app.press("id:scoped-export-accept");
  await app.press("id:project-form-submit");
  await app.waitUntil(() => !!app.storage()["picked-response"]);
  const writes = app
    .requests()
    .filter((r) => r.method !== "GET")
    .map((r) => JSON.parse(r.body!));
  expect(writes).toEqual([
    {
      format: "openapi31",
      selection: { mode: "explicit", resources: previewSelection },
    },
    {
      format: "openapi31",
      selection: { mode: "explicit", resources: previewSelection },
      configRevision: 6,
      scopeDigest: "d".repeat(64),
      acceptedDependencies: [],
    },
  ]);
  const saved = JSON.parse(app.storage()["picked-response"]!);
  expect(saved.name).toBe("默认项目.selected.openapi31.json");
  expect(
    JSON.parse(new TextDecoder().decode(Uint8Array.from(saved.bytes))),
  ).toEqual(document);
  expect(app.shows("text:已选 2")).toBe(true);
  await app.setViewport(430, 760);
  for (const id of [
    "directory-batch-export",
    "directory-batch-move",
    "directory-columns",
  ]) {
    const bounds = app.layout("id:" + id)!;
    expect(bounds.x + bounds.width <= 418).toBe(true);
  }
});

test("native directory GraphQL clipboard asks before copying and rereads the exact saved node", async () => {
  let value = JSON.stringify({
    target_type: "graphql",
    name: "订单 GraphQL",
    request: { body: { query_list: [{ query: "query { orders { id } }" }] } },
  });
  const app = await open("./binary-response-fixture.tsx", {
    platform: "linux",
    width: 430,
    height: 760,
    clipboard: "preserve this text",
    network: {
      ...server(directoryClipboardFixture(origin)),
      ["GET " + origin + "/api/projects/demo/directory-clipboard?graphql=order-query"]:
        () => ({ body: { text: value } }),
    },
  });
  await app.waitFor("id:tree-folder-业务");
  await app.press("id:tree-folder-业务");
  await app.press("id:directory-list-tab");
  await app.press("id:directory-select-http:order-query");
  const review = async () => {
    await app.press("id:directory-batch-export");
    await app.keyboard.press("End");
    await app.waitFor("id:scoped-export-format-apipost-clipboard");
    await app.press("id:project-form-submit");
    await app.waitFor("id:scoped-export-clipboard-review");
    expect(app.clipboard()).toBe("preserve this text");
  };
  await review();
  value = value.replace("orders", "previousOrders");
  await app.press("id:project-form-submit");
  await app.waitFor("text:所选定义已经变化，请重新打开导出确认");
  expect(app.clipboard()).toBe("preserve this text");
  await app.keyboard.press("Escape");
  await app.waitFor("id:project-form", { state: "gone" });
  await review();
  await app.press("id:project-form-submit");
  await app.waitUntil(() => app.clipboard() === value);
  expect(app.requests().every((entry) => entry.method === "GET")).toBe(true);
  expect(app.requests().filter((entry) => entry.url.includes("graphql=order-query")).length).toBe(4);
  expect(app.storage()["picked-response"]).toBe(undefined);
  expect(app.shows("text:已选 1")).toBe(true);
});

for (const [kind, id, name] of [
  ["grpc", "order-rpc", "订单 gRPC"],
  ["socketio", "order-socket", "订单 Socket.IO"],
]) {
  test(`native directory ${kind} clipboard writes one scoped Apipost node after confirmation`, async () => {
    const selected = [{ kind, id }];
    const dependencies = [{ kind: "folder", id: "业务" }];
    const node = { target_type: kind, name, request: { description: "local fixture" } };
    const document = {
      apis: [{ target_type: "folder", name: "业务" }, node],
      models: [],
    };
    const preview = {
      projectId: "demo",
      format: "apipost",
      configRevision: 6,
      documentBytes: new TextEncoder().encode(JSON.stringify(document)).length,
      warnings: ["所选定义可能包含认证和变量"],
      options: { modelNameMode: "namespaced", databaseMode: null },
      scope: {
        requested: selected,
        dependencies,
        included: [...selected, ...dependencies],
        omitted: ["history", "runs"],
        digest: "b".repeat(64),
      },
    };
    const app = await open("./binary-response-fixture.tsx", {
      platform: "linux",
      width: 1363,
      height: 1023,
      clipboard: "previous clipboard text",
      network: {
        ...server({ ...directoryClipboardFixture(origin), configRevision: 6 }),
        ["POST " + origin + "/api/projects/demo/export-preview"]: { body: preview },
        ["POST " + origin + "/api/projects/demo/export-selection"]: {
          body: { ...preview, document },
        },
      },
    });
    await app.waitFor("id:tree-folder-业务");
    await app.press("id:tree-folder-业务");
    await app.press("id:directory-list-tab");
    await app.press("id:directory-select-" + kind + ":" + id);
    await app.press("id:directory-batch-export");
    await app.press("id:scoped-export-format-apipost-clipboard");
    await app.press("id:project-form-submit");
    await app.waitFor("id:scoped-export-clipboard-review");
    expect(app.clipboard()).toBe("previous clipboard text");
    expect(app.shows("id:scoped-export-accept")).toBe(false);
    await app.press("id:project-form-submit");
    await app.waitUntil(() => app.clipboard() === JSON.stringify(node));
    const writes = app.requests().filter((entry) => entry.method !== "GET");
    expect(writes.map((entry) => [entry.method, new URL(entry.url).pathname])).toEqual([
      ["POST", "/api/projects/demo/export-preview"],
      ["POST", "/api/projects/demo/export-selection"],
    ]);
    expect(JSON.parse(writes[1].body!)).toEqual({
      format: "apipost",
      selection: { mode: "explicit", resources: selected },
      configRevision: 6,
      scopeDigest: "b".repeat(64),
      acceptedDependencies: dependencies,
    });
    expect(app.storage()["picked-response"]).toBe(undefined);
  });
}

test("native directory sharing saves exactly the selected typed resources and preserves the HTTP draft", async () => {
  const data = directoryListFixture(origin);
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1363,
    height: 1023,
    network: server({
      ...data,
      protocols: [{ ...data.protocols[0], id: "write", folder: "业务/订单" }],
    }),
  });
  await app.waitFor("id:url");
  const local = origin + "/share-draft-only";
  await app.clear("id:url");
  await app.type("id:url", local);
  await app.press("id:tree-folder-业务");
  await app.press("id:directory-list-tab");
  await app.press("id:directory-select-http:write");
  await app.press("id:directory-select-sse:write");
  await app.press("id:directory-batch-share");
  await app.waitFor("text:已选择 2 项");
  await app.waitFor("id:share-copy");
  const saves = app.requests().filter((request) => request.method === "PUT");
  expect(saves.length).toBe(1);
  const saved = JSON.parse(saves[0].body!);
  const share = saved.settings.documentShares[0];
  expect(share.kind).toBe("custom");
  expect(share.refs).toEqual(["http:write", "sse:write"]);
  expect(saved.requests[0].url).toBe(data.requests[0].url);
  await app.keyboard.press("Escape");
  await app.waitFor("id:share-window", { state: "gone" });
  expect(app.shows("text:已选 2")).toBe(true);
  await app.press("id:http-tab-read");
  expect(app.value("id:url")).toBe(local);
  expect(
    app.requests().filter((request) => request.method === "PUT").length,
  ).toBe(1);
});

test("native directory sharing refuses a refreshed selection before creating a local share", async () => {
  const original = fixtureProject({
    ...directoryListFixture(origin),
    configRevision: 2,
    _diskFingerprint: "a".repeat(64),
  });
  let replaced = false;
  const app = await open("./workbench-fixture.tsx", {
    platform: "linux",
    width: 1188,
    height: 848,
    network: {
      ...server(original),
      ["GET " + origin + "/api/projects/demo"]: () => ({
        body: replaced
          ? { ...original, configRevision: 3, _diskFingerprint: "b".repeat(64) }
          : original,
      }),
    },
  });
  await app.waitFor("id:tree-folder-业务");
  await app.press("id:tree-folder-业务");
  await app.press("id:directory-list-tab");
  await app.press("id:directory-select-page");
  replaced = true;
  await app.press("id:directory-batch-share");
  await app.waitFor("text:项目已变化，请刷新接口列表后重新选择");
  expect(app.shows("id:share-window")).toBe(false);
  expect(app.requests().every((request) => request.method === "GET")).toBe(
    true,
  );
  expect(app.shows("text:已选 2")).toBe(true);
});
