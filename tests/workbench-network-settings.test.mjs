import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import { once } from "node:events";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createApp } from "../src/server.mjs";
import {
  applyWorkbenchNetwork,
  WorkbenchNetworkSettings,
} from "../src/workbench-network-settings.mjs";

test("upgraded NSH profiles retain environment proxy behavior until system proxy is selected", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "legacy-network-settings-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const originalEnv = process.env;
  process.env = {
    ...originalEnv,
    http_proxy: "http://127.0.0.1:41001",
    no_proxy: "direct.example",
  };
  t.after(() => {
    process.env = originalEnv;
  });

  const desktop = new WorkbenchNetworkSettings(root);
  await desktop.update({ action: "proxy", mode: "system", revision: 0 });
  const legacy = await desktop.read();
  delete legacy.proxyModeVersion;
  await writeFile(desktop.file, JSON.stringify(legacy));

  const nsh = new WorkbenchNetworkSettings(root, {
    legacyEnvironmentProxy: true,
  });
  const target = new URL("http://api.example/");
  const resolve = t.mock.fn(async () => "PROXY 127.0.0.1:41002");
  const route = async (url, request = {}) =>
    (await applyWorkbenchNetwork(request, url, await nsh.read(), resolve))
      .proxy;
  assert.equal((await desktop.summary()).proxy.mode, "system");
  assert.equal((await nsh.summary()).proxy.mode, "environment");
  assert.equal(await route(target), "http://127.0.0.1:41001");
  assert.equal(await route(new URL("http://direct.example/")), "");
  assert.equal(resolve.mock.callCount(), 0);

  await nsh.update({ action: "proxy", mode: "system", revision: 1 });
  assert.equal(await route(target), "http://127.0.0.1:41002");
  assert.equal((await nsh.summary()).proxy.mode, "system");
  assert.equal(
    await route(target, { proxy: "http://127.0.0.1:41003" }),
    "http://127.0.0.1:41003",
  );
  assert.equal(resolve.mock.callCount(), 1);
});

test("workbench proxy and TLS settings apply to manual HTTP transports and stay out of projects, history and public settings", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "network-settings-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  async function peer(server) {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => {
      server.closeAllConnections();
      return new Promise((resolve) => server.close(resolve));
    });
    return server.address().port;
  }
  const hits = [];
  const direct = await peer(
    http.createServer((req, res) => {
      hits.push(["direct", req.headers["proxy-authorization"]]);
      res.end("direct");
    }),
  );
  const proxyServer = http.createServer((req, res) => {
    hits.push(["proxy", req.headers["proxy-authorization"]]);
    res.end("proxy");
  });
  const proxy = await peer(proxyServer);
  const directUrl = "http://127.0.0.1:" + direct + "/route";
  const cert = await readFile(
    new URL("./fixtures/localhost.crt", import.meta.url),
    "utf8",
  );
  const key = await readFile(
    new URL("./fixtures/localhost.key", import.meta.url),
    "utf8",
  );
  const target = await peer(
    https.createServer(
      { cert, key, ca: cert, requestCert: true, rejectUnauthorized: true },
      (req, res) => res.end(String(req.socket.authorized)),
    ),
  );
  const other = await peer(
    https.createServer(
      { cert, key, ca: cert, requestCert: true, rejectUnauthorized: false },
      (req, res) => res.end(String(req.socket.authorized)),
    ),
  );
  proxyServer.on("connect", (req, downstream, head) => {
    if (req.url !== "127.0.0.1:" + target) {
      downstream.destroy();
      return;
    }
    hits.push(["connect", req.headers["proxy-authorization"]]);
    const upstream = net.connect(target, "127.0.0.1", () => {
      downstream.write("HTTP/1.1 200 Connection Established\r\n\r\n");
      if (head.length) upstream.write(head);
      upstream.pipe(downstream);
      downstream.pipe(upstream);
    });
    upstream.on("error", () => downstream.destroy());
    downstream.on("error", () => upstream.destroy());
    downstream.on("close", () => upstream.destroy());
    upstream.on("close", () => downstream.destroy());
  });
  let systemDecision = "PROXY 127.0.0.1:" + proxy;
  const resolveSystemProxy = async () => systemDecision;
  let app = await createApp({ root, port: 0, resolveSystemProxy });
  t.after(() => app.close());
  const p1 = await app.store.create("Network profile one"),
    p2 = await app.store.create("Network profile two");
  const call = async (route, data) => {
    const res = await fetch(app.url + "/api" + route, {
      method: data ? "POST" : "GET",
      headers: {
        "content-type": "application/json",
        "x-local-token": app.token,
      },
      body: data && JSON.stringify(data),
    });
    return { status: res.status, body: await res.json() };
  };
  const settings = "/workbench/network";
  const unauthorized = await fetch(app.url + "/api" + settings);
  assert.equal(unauthorized.status, 403);
  let summary = (await call(settings)).body;
  const write = async (data) => {
    const result = await call(settings, {
      ...data,
      revision: summary.revision,
    });
    assert.equal(result.status, 200, JSON.stringify(result));
    summary = result.body;
    assert.doesNotMatch(
      JSON.stringify(summary),
      /private-fixture-secret|BEGIN (RSA |EC )?PRIVATE KEY|BEGIN CERTIFICATE/,
    );
  };
  const send = async (project, url, extras = {}) =>
    (
      await call("/projects/" + project.id + "/execute", {
        request: {
          name: "Isolated request",
          method: "GET",
          url,
          timeout: 3000,
          ...extras,
        },
      })
    ).body;
  assert.equal((await send(p1, directUrl)).body, "direct");
  const custom = {
    action: "proxy",
    mode: "custom",
    host: "127.0.0.1",
    port: String(proxy),
    http: true,
    https: false,
    auth: true,
    user: "fixture%20用户",
    password: "private-fixture-secret%/雪@",
  };
  await write(custom);
  const stale = await call(settings, {
    action: "proxy",
    mode: "off",
    revision: 0,
  });
  assert.equal(stale.status, 400);
  assert.equal((await send(p2, directUrl)).body, "proxy");
  assert.deepEqual(hits.at(-1), [
    "proxy",
    "Basic " +
      Buffer.from("fixture%20用户:private-fixture-secret%/雪@").toString(
        "base64",
      ),
  ]);
  await write({ action: "proxy", mode: "off" });
  assert.equal((await send(p1, directUrl)).body, "direct");
  assert.deepEqual(hits.at(-1), ["direct", undefined]);
  await write({ action: "proxy", mode: "system" });
  assert.equal((await send(p1, directUrl)).body, "proxy");
  assert.deepEqual(hits.at(-1), ["proxy", undefined]);
  systemDecision = "DIRECT";
  assert.equal((await send(p1, directUrl)).body, "direct");
  assert.deepEqual(hits.at(-1), ["direct", undefined]);
  await write({ action: "proxy", mode: "off" });
  const address = (port) => "https://127.0.0.1:" + port + "/private";
  assert.equal((await send(p1, address(target))).outcome, "failed");
  await write({
    action: "ca",
    enabled: true,
    pem: cert,
    name: "isolated-ca.pem",
  });
  await write({
    action: "client",
    host: "127.0.0.1",
    port: String(target),
    cert,
    key,
    certName: "test.crt",
    keyName: "test.key",
  });
  assert.equal((await send(p1, address(target))).body, "true");
  assert.equal((await send(p1, address(other))).body, "false");
  await write({ ...custom, http: false, https: true });
  assert.equal((await send(p1, directUrl)).body, "direct");
  assert.equal((await send(p1, address(target))).body, "true");
  assert.deepEqual(hits.at(-1), [
    "connect",
    "Basic " +
      Buffer.from("fixture%20用户:private-fixture-secret%/雪@").toString(
        "base64",
      ),
  ]);
  await write({ action: "proxy", mode: "off" });
  assert.equal(
    (
      await call(settings, {
        ...custom,
        revision: summary.revision,
        host: "http://bad/user:secret@host",
      })
    ).status,
    400,
  );
  const credentialPath = path.join(root, ".workbench-network", "settings.json");
  if (process.platform !== "win32")
    assert.equal((await stat(credentialPath)).mode & 0o777, 0o600);
  await app.close();
  app = await createApp({ root, port: 0, resolveSystemProxy });
  assert.deepEqual((await call(settings)).body, summary);
  assert.equal((await send(p2, address(target))).body, "true");
  await write({ action: "deleteClient", id: summary.clients[0].id });
  assert.equal((await send(p2, address(target))).outcome, "failed");
  await write({ action: "ca", enabled: false });
  assert.equal((await send(p2, address(other))).outcome, "failed");
  for (const project of [p1, p2])
    assert.doesNotMatch(
      JSON.stringify(await app.store.get(project.id)),
      /private-fixture-secret|BEGIN (RSA |EC )?PRIVATE KEY|BEGIN CERTIFICATE/,
    );
});
