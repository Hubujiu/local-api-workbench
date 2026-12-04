import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../src/server.mjs";
const { chromium } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT_PACKAGE || "playwright",
);
const dir = await mkdtemp(join(tmpdir(), "workbench-tray-protocols-"));
let app, browser;
try {
  app = await createApp({ root: dir, port: 0 });
  const p = await app.store.create("Isolated tray drafts");
  p.settings.grpcDefinitions = [
    {
      id: "grpc-close",
      name: "Original gRPC",
      target: "grpc://127.0.0.1:1",
      proto:
        'syntax="proto3"; package sample; message A{} service Echo{rpc Ask(A) returns(A);}',
      service: "sample.Echo",
      method: "Ask",
    },
  ];
  p.settings.socketioDefinitions = [
    {
      id: "io-close",
      name: "Original Socket.IO",
      url: "http://127.0.0.1:1",
      events: [],
    },
  ];
  await app.store.save(p);
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    headless: true,
  });
  const page = await browser.newPage({
    viewport: { width: 1250, height: 890 },
  });
  page.setDefaultTimeout(10000);
  const writes = [],
    external = [],
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Exercise the renderer's live save and validation paths through a stub desktop bridge.
  await page.addInitScript(() => {
    window.desktop = {
      onCloseRequested(fn) {
        window.tryDesktopClose = fn;
        return Promise.resolve();
      },
      completeClose() {
        return Promise.resolve();
      },
    };
  });
  await page.route("**/*", (r) => {
    const url = new URL(r.request().url());
    if (url.origin !== new URL(app.url).origin) {
      external.push(url.origin);
      return r.abort();
    }
    if (r.request().method() !== "GET")
      writes.push([r.request().method(), url.pathname]);
    return r.continue();
  });
  await page.goto(app.launchUrl);
  const g = page.locator('#tree [data-grpc-definition="grpc-close"]'),
    io = page.locator('#tree [data-socketio-definition="io-close"]');
  await g.click();
  await page.waitForFunction(() =>
    document.querySelector('#grpc-method option[value="Ask"]'),
  );
  await page.locator("#grpc-name").fill("Saved gRPC draft");
  await io.click();
  await page.locator("#socketio-name").fill("Saved Socket.IO draft");
  const dialog = page.locator("#desktop-close-dialog"),
    save = dialog.locator('[data-choice="save"]');
  const mark = writes.length;
  await page.evaluate(() => window.tryDesktopClose());
  await save.click();
  await dialog.locator('[data-choice="confirm"]').waitFor();
  const saved = await app.store.get(p.id);
  assert.equal(saved.settings.grpcDefinitions[0].name, "Saved gRPC draft");
  assert.equal(
    saved.settings.socketioDefinitions[0].name,
    "Saved Socket.IO draft",
  );
  assert.deepEqual(writes.slice(mark), [
    ["PUT", "/api/projects/" + p.id],
    ["PUT", "/api/projects/" + p.id],
  ]);
  await dialog.locator('[data-choice="cancel"]').click();
  await g.click();
  await page.locator("#grpc-proto-source >summary").click();
  await page.locator("#grpc-proto").fill("invalid");
  const n = writes.length;
  await page.evaluate(() => window.tryDesktopClose());
  await save.click();
  await dialog
    .getByRole("status")
    .filter({ hasText: "请先解析并选择方法" })
    .waitFor();
  assert(await dialog.isVisible());
  assert.deepEqual(writes.slice(n), []);
  assert.equal(
    (await app.store.get(p.id)).settings.grpcDefinitions[0].proto,
    saved.settings.grpcDefinitions[0].proto,
  );
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  console.log(
    "CLOSE_PROTOCOL_DRAFT_SAVE_PASS saved hidden/visible valid definitions in two PUTs; invalid gRPC retained with zero writes or sends",
  );
} finally {
  await browser?.close();
  await app?.close();
  await rm(dir, { recursive: true, force: true });
}
