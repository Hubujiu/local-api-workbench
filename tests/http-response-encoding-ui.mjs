import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import iconv from "iconv-lite";
import { createApp } from "../src/server.mjs";
import { normalizeRequest } from "../src/core.mjs";
import { responseEncodings } from "../public/http-response-encodings.js";
const { chromium } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT_PACKAGE || "playwright",
);
const home = await mkdtemp(join(tmpdir(), "http-encoding-"));
const hits = [];
const gbk = iconv.encode("GBK 中文成功", "gbk");
const peer = createServer((req, res) => {
  hits.push(req.url);
  if (req.url === "/redirect") {
    res.writeHead(302, { location: "/gbk" });
    res.end();
    return;
  }
  res.writeHead(req.url === "/bad" ? 404 : 200, {
    "content-type":
      req.url === "/binary" ? "application/octet-stream" : "text/plain",
  });
  res.end(
    req.url === "/latin"
      ? Buffer.from("Latin café", "latin1")
      : req.url === "/utf8"
        ? Buffer.from("UTF8 中文成功")
        : req.url === "/bad"
          ? iconv.encode("GBK 中文错误", "gbk")
          : gbk,
  );
});
let app, browser;
try {
  peer.listen(0, "127.0.0.1");
  await once(peer, "listening");
  app = await createApp({ root: home, port: 0 });
  const project = await app.store.create("Response bytes");
  const base = "http://127.0.0.1:" + peer.address().port;
  project.requests = [
    normalizeRequest({
      id: "encoded",
      name: "Encoding fixture",
      url: base + "/gbk",
    }),
  ];
  await app.store.save(project);
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    headless: true,
  });
  const context = await browser.newContext({
    viewport: { width: 1100, height: 810 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  await page.addInitScript(
    (id) => sessionStorage.setItem("project", id),
    project.id,
  );
  await page.goto(app.launchUrl);
  await page.locator('#tree [data-request="encoded"]').click();
  const picker = page.getByRole("combobox", { name: "响应字符编码" });
  const code = page.locator("#http-response-text");
  const verify = async (expected) =>
    page.waitForFunction(
      (expected) =>
        document.querySelector("#http-response-text")?.textContent === expected,
      expected,
    );
  async function send(path) {
    await page.locator("#url").fill(base + path);
    const [response] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().endsWith("/execute") && r.request().method() === "POST",
      ),
      page.locator("#send").click(),
    ]);
    assert.equal(response.status(), 200);
    await picker.waitFor();
    return response.json();
  }
  const first = await send("/gbk");
  assert.equal(first.body, gbk.toString("utf8"));
  assert.equal(first.textPreviewBytes, gbk.toString("base64"));
  await verify(first.body);
  assert.deepEqual(
    await picker.locator("option").allTextContents(),
    responseEncodings,
  );
  for (const encoding of responseEncodings) {
    await picker.selectOption(encoding);
    await verify(
      encoding === "UTF-8" ? first.body : iconv.decode(gbk, encoding),
    );
    assert.equal(await picker.inputValue(), encoding);
  }
  await picker.selectOption("GBK");
  await verify("GBK 中文成功");
  if (process.env.HTTP_ENCODING_CAPTURE)
    await page.screenshot({
      path: join(
        process.env.HTTP_ENCODING_CAPTURE,
        "workbench-encoding-gbk.png",
      ),
    });
  await page.locator("[data-copy-http-body]").click();
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    first.body,
  );
  assert.deepEqual(hits, ["/gbk"]);
  assert.equal((await app.store.get(project.id)).history.length, 1);
  const stored = (await app.store.get(project.id)).history[0];
  assert.equal(stored.response.body, first.body);
  assert.equal(Object.hasOwn(stored.response, "textPreviewBytes"), false);
  const bad = await send("/bad");
  assert.equal(bad.status, 404);
  await verify("GBK 中文错误");
  const latin = await send("/latin");
  await picker.selectOption("ISO-8859-1");
  await verify("Latin café");
  const utf8 = await send("/utf8");
  assert.equal(utf8.textPreviewBytes, true);
  await verify(Buffer.from("UTF8 中文成功").toString("latin1"));
  await picker.selectOption("UTF-8");
  await verify("UTF8 中文成功");
  const binary = await send("/binary");
  await verify(binary.body);
  assert.equal(await picker.isDisabled(), true);
  assert.equal(binary.textPreviewBytes, undefined);
  assert.deepEqual(hits, ["/gbk", "/bad", "/latin", "/utf8", "/binary"]);
  assert.equal(
    latin.textPreviewBytes,
    Buffer.from("Latin café", "latin1").toString("base64"),
  );
  console.log(
    "HTTP_RESPONSE_ENCODINGS_UI_PASS 27 encodings, copy, 404, history, binary, 5 target requests",
  );
} finally {
  await browser?.close();
  await app?.close();
  if (peer.listening) await new Promise((done) => peer.close(done));
  await rm(home, { recursive: true, force: true });
}
