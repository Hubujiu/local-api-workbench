import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import * as grpc from "@grpc/grpc-js";
import { Server as SocketIOServer } from "socket.io";
import { WebSocketServer } from "ws";
import { createApp } from "../src/server.mjs";
import { nativeCLI } from "./native-sdk.mjs";

const run = promisify(execFile);
const ui = fileURLToPath(new URL("./native-ui/", import.meta.url));

test(
  "native protocol controls exchange bytes with local peers and save terminal receipts",
  { timeout: 90000 },
  async (t) => {
    const root = await mkdtemp(
      path.join(os.tmpdir(), "local-api-native-live-"),
    );
    await mkdir(path.join(ui, ".nsh"), { recursive: true });
    const fixture = await mkdtemp(path.join(ui, ".nsh/live-"));
    const service = await createApp({ root, port: 0 });
    const hits = {
      websocket: [],
      tcp: [],
      socketio: [],
      grpc: 0,
      sse: [],
      graphql: [],
    };
    const graphql = http.createServer(async (req, res) => {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const { query } = JSON.parse(Buffer.concat(chunks).toString());
      hits.graphql.push(query);
      res.setHeader("content-type", "application/json");
      res.end(
        JSON.stringify({
          data: query.includes("__schema")
            ? {
                __schema: {
                  queryType: { name: "Query" },
                  types: [
                    {
                      kind: "OBJECT",
                      name: "Query",
                      fields: [
                        {
                          name: "hello",
                          args: [],
                          type: { kind: "SCALAR", name: "String" },
                        },
                      ],
                    },
                    { kind: "SCALAR", name: "String" },
                  ],
                  directives: [],
                },
              }
            : { hello: "本地响应" },
        }),
      );
    });
    const tcp = net.createServer((socket) =>
      socket.on("data", (data) => {
        hits.tcp.push(data);
        socket.write(data);
      }),
    );
    const events = http.createServer(async (req, res) => {
      const bytes = [];
      for await (const part of req) bytes.push(part);
      hits.sse.push([
        req.method,
        Buffer.concat(bytes).toString(),
        req.headers["x-local-demo"],
      ]);
      res.writeHead(200, { "content-type": "text/event-stream" });
      res.write("data: local-event\n\n");
    });
    const websocket = new WebSocketServer({ host: "127.0.0.1", port: 0 });
    websocket.on("connection", (socket) =>
      socket.on("message", (data) => {
        hits.websocket.push(data.toString());
        socket.send(data.toString());
      }),
    );
    const ioServer = http.createServer(),
      io = new SocketIOServer(ioServer);
    io.on("connection", (socket) =>
      socket.on("message", (value) => {
        hits.socketio.push(value);
        socket.emit("message", value);
      }),
    );
    const rpc = new grpc.Server();
    rpc.addService(
      {
        say: {
          path: "/demo.Echo/Say",
          requestStream: false,
          responseStream: false,
          requestDeserialize: (bytes) => bytes,
          responseSerialize: (bytes) => bytes,
        },
      },
      {
        say(call, reply) {
          hits.grpc++;
          reply(null, call.request);
        },
      },
    );
    t.after(async () => {
      await service.close();
      for (const client of websocket.clients) client.terminate();
      rpc.forceShutdown();
      await Promise.all([
        new Promise((r) => websocket.close(r)),
        new Promise((r) => io.close(r)),
        ...[events, tcp, graphql].map(
          (server) => new Promise((r) => server.close(r)),
        ),
      ]);
      await Promise.all([
        rm(root, { recursive: true, force: true }),
        rm(fixture, { recursive: true, force: true }),
      ]);
    });
    const listen = async (server) => {
      server.listen(0, "127.0.0.1");
      await once(server, "listening");
      return server.address().port;
    };
    const [tcpPort, ssePort, ioPort, rpcPort, graphqlPort] = await Promise.all([
      listen(tcp),
      listen(events),
      listen(ioServer),
      new Promise((res, rej) =>
        rpc.bindAsync(
          "127.0.0.1:0",
          grpc.ServerCredentials.createInsecure(),
          (err, port) => (err ? rej(err) : res(port)),
        ),
      ),
      listen(graphql),
    ]);
    const databaseFile = path.join(root, "native-session.sqlite");
    const database = new DatabaseSync(databaseFile);
    database.exec(
      "CREATE TABLE native_entry(value TEXT); INSERT INTO native_entry VALUES ('临时会话验证')",
    );
    database.close();
    const peers = {
      ws: "ws://127.0.0.1:" + websocket.address().port,
      tcp: tcpPort,
      sse: "http://127.0.0.1:" + ssePort,
      socketio: "http://127.0.0.1:" + ioPort,
      grpc: "grpc://127.0.0.1:" + rpcPort,
      graphql: "http://127.0.0.1:" + graphqlPort + "/graphql",
      databaseFile,
    };
    const seed = await service.store.create("协议工作台");
    seed.environments[0].variables.greeting = "本地环境";
    seed.protocols = [
      {
        id: "saved-native-sse",
        name: "带环境的事件流",
        type: "sse",
        url: peers.sse,
        method: "POST",
        body: "收到 {{greeting}}",
        bodyType: "text",
        templateMode: "variables",
        handshake: { requiredHeaders: ["x-local-demo"] },
      },
    ];
    await service.store.save(seed);
    await cp(path.join(ui, "nsh.json"), path.join(fixture, "nsh.json"));
    await writeFile(
      path.join(fixture, "App.tsx"),
      'import {mount} from "nsh"; import {Workbench} from "../../Workbench"; mount(()=> <Workbench session={globalThis.process?.env?.LOCAL_API_NATIVE_SESSION}/>);',
    );
    const scenario = [
      'import {open,test} from "nsh/test";',
      'import {exerciseLocalTransports} from "../../tests/live-transports";',
      'test("local peers",async()=>exerciseLocalTransports(await open("./App.tsx",{width:1188,height:848,platform:"linux",network:"live"}),' +
        JSON.stringify(peers) +
        "));",
    ].join("\n");
    await writeFile(path.join(fixture, "protocols.test.tsx"), scenario);
    try {
      await run(await nativeCLI(), ["test", "protocols.test.tsx"], {
        cwd: fixture,
        env: { ...process.env, LOCAL_API_NATIVE_SESSION: service.launchUrl },
        timeout: 65000,
        maxBuffer: 512 * 1024,
      });
    } catch (error) {
      assert.fail((error.stdout || "") + "\n" + (error.stderr || ""));
    }
    assert.deepEqual(hits.websocket, ["native-ws"]);
    assert.equal(Buffer.concat(hits.tcp).toString(), "native-tcp");
    assert.deepEqual(hits.socketio, ["native-io"]);
    assert.deepEqual(hits.sse, [
      ["GET", "", undefined],
      ["POST", "收到 本地环境", "fixture"],
    ]);
    assert.equal(hits.grpc, 1);
    assert.equal(hits.graphql.length, 2);
    assert.match(hits.graphql[0], /__schema/);
    assert.match(hits.graphql[1], /^query Query \{\s+hello\s+\}$/);
    const [first] = await service.store.list(),
      project = await service.store.get(first.id);
    assert.equal(project.protocolRuns.length, 6);
    assert(
      !JSON.stringify(project).includes(databaseFile),
      "Session connection leaked into the project",
    );
  },
);
