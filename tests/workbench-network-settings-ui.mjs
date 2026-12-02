import assert from "node:assert/strict";
import http from "node:http";
import https from "node:https";
import { once } from "node:events";
import { createRequire } from "node:module";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { createApp } from "../src/server.mjs";
import { normalizeRequest } from "../src/core.mjs";

const { chromium } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT_PACKAGE || "playwright",
);
const root = await mkdtemp(path.join(tmpdir(), "workbench-network-ui-"));
const peers = [],
  hits = [];
let browser, app;
async function serve(peer) {
  peers.push(peer);
  peer.listen(0, "127.0.0.1");
  await once(peer, "listening");
  return peer.address().port;
}
try {
  const plain = await serve(
    http.createServer((req, res) => {
      hits.push("direct");
      res.end("direct");
    }),
  );
  const proxy = await serve(
    http.createServer((req, res) => {
      hits.push(req.headers["proxy-authorization"] ? "auth-proxy" : "proxy");
      res.end("proxy");
    }),
  );
  const cert = await readFile(
    new URL("./fixtures/localhost.crt", import.meta.url),
  );
  const key = await readFile(
    new URL("./fixtures/localhost.key", import.meta.url),
  );
  const secure = await serve(
    https.createServer(
      { cert, key, ca: cert, requestCert: true, rejectUnauthorized: true },
      (req, res) => {
        hits.push("mtls");
        res.end("mtls");
      },
    ),
  );
  app = await createApp({ root, port: 0 });
  const owner = await app.store.create("Network settings UI");
  owner.requests = [
    ["plain", "http://127.0.0.1:" + plain],
    ["secure", "https://127.0.0.1:" + secure],
  ].map(([id, url]) => normalizeRequest({ id, url, name: id, method: "GET" }));
  await app.store.save(owner);
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    headless: true,
  });
  const page = await browser.newPage({
    viewport: { width: 1260, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(9000);
  await page.goto(app.launchUrl);
  const open = () => page.locator("#appearance-settings").click();
  const d = page.getByRole("dialog", { name: "应用设置", exact: true });
  const close = () => d.locator("#appearance-close").click();
  const tab = (name) => d.getByRole("tab", { name, exact: true }).click();
  const field = (id) => d.locator("#global-" + id);
  async function saveChange(action) {
    const response = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/workbench/network") &&
        r.request().method() === "POST",
    );
    await action();
    const result = await response;
    assert.equal(result.status(), 200, await result.text());
  }
  async function screenshot(name) {
    if (process.env.NETWORK_UI_CAPTURE)
      await page.screenshot({
        path: path.join(
          process.env.NETWORK_UI_CAPTURE,
          "workbench-" + name + ".png",
        ),
        animations: "disabled",
      });
  }
  async function send(id) {
    await page.locator('#tree [data-request="' + id + '"]').click();
    const response = page.waitForResponse((r) => r.url().endsWith("/execute"));
    await page.locator("#send").click();
    return (await response).json();
  }
  await open();
  await tab("代理");
  await d.getByRole("radio", { name: "自定义" }).check();
  await field("proxy-host").fill("127.0.0.1");
  await field("proxy-port").fill(String(proxy));
  await saveChange(() => field("proxy-port").press("Tab"));
  await saveChange(() => field("proxy-auth").check());
  await field("proxy-user").fill("fixture");
  await saveChange(() => field("proxy-user").press("Tab"));
  await field("proxy-password").fill("isolated-password");
  await saveChange(() => field("proxy-password").press("Tab"));
  await screenshot("proxy-ready");
  await close();
  assert.equal((await send("plain")).body, "proxy");
  assert.equal(hits.at(-1), "auth-proxy");
  await open();
  await tab("代理");
  assert.equal(await field("proxy-password").inputValue(), "");
  await saveChange(() => d.getByRole("radio", { name: "不使用代理" }).check());
  await close();
  assert.equal((await send("plain")).body, "direct");
  assert.equal(hits.at(-1), "direct");
  await open();
  await tab("证书");
  await saveChange(() => field("ca-toggle").check());
  const upload = (element, name, buffer) =>
    element.setInputFiles({
      name,
      mimeType: "application/octet-stream",
      buffer,
    });
  await saveChange(() => upload(field("ca-file"), "ca.pem", cert));
  const add = d.getByRole("button", { name: "添加证书", exact: true });
  await add.click();
  await field("client-host").fill("unused.test");
  await d.getByRole("button", { name: "返回", exact: true }).click();
  assert.equal(await add.evaluate((e) => e === document.activeElement), true);
  await add.click();
  assert.equal(await field("client-host").inputValue(), "");
  await field("client-host").fill("127.0.0.1");
  await field("client-port").fill(String(secure));
  await upload(field("client-certificate"), "client.pem", cert);
  await upload(field("client-key"), "client.key", key);
  await screenshot("client-form");
  await saveChange(() => d.locator("[data-save-client]").click());
  await d.getByRole("button", { name: "编辑", exact: true }).click();
  assert.equal(await field("client-host").isDisabled(), true);
  assert.equal(await field("client-port").isDisabled(), true);
  if (process.env.NETWORK_UI_PFX) {
    await upload(
      field("client-chain"),
      "certificate.p12",
      await readFile(process.env.NETWORK_UI_PFX),
    );
    await field("key-passphrase").fill("isolated-fixture");
    await saveChange(() => d.locator("[data-save-client]").click());
  } else await d.getByRole("button", { name: "返回", exact: true }).click();
  await screenshot("client-saved");
  await close();
  assert.equal((await send("secure")).body, "mtls");
  assert.equal(hits.at(-1), "mtls");
  await open();
  await tab("证书");
  await saveChange(() =>
    d.getByRole("button", { name: "删除", exact: true }).click(),
  );
  await close();
  assert.equal((await send("secure")).outcome, "failed");
  await open();
  await tab("证书");
  await saveChange(() => d.locator("#network-settings-reset").click());
  assert.equal(await field("ca-toggle").isChecked(), false);
  assert.equal(await d.locator("#network-settings-reset").isDisabled(), true);
  await tab("代理");
  await d.getByRole("radio", { name: "自定义" }).check();
  assert.equal(await field("proxy-host").inputValue(), "");
  await close();
  assert.deepEqual(hits, ["auth-proxy", "direct", "mtls"]);
  assert.deepEqual(errors, []);
  console.log(
    "WORKBENCH_NETWORK_SETTINGS_UI_PASS proxy/auth/off/CA/client/edit/cancel/delete/mTLS",
  );
} finally {
  await browser?.close();
  await app?.close();
  for (const peer of peers) {
    peer.closeAllConnections();
    await new Promise((resolve) => peer.close(resolve));
  }
  await rm(root, { recursive: true, force: true });
}
