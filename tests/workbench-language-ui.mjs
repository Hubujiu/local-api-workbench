import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createServer } from "node:http";
import { once } from "node:events";
import { join } from "node:path";
import { createRequire } from "node:module";
import { createApp } from "../src/server.mjs";
import { normalizeRequest } from "../src/core.mjs";

const { chromium } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT_PACKAGE || "playwright",
);
const root = await mkdtemp(join(tmpdir(), "workbench-language-ui-"));
const slowEndpoint = createServer();
let app, browser;
try {
  slowEndpoint.listen(0, "127.0.0.1");
  await once(slowEndpoint, "listening");
  app = await createApp({ root, port: 0 });
  const project = await app.store.create("保存");
  const request = normalizeRequest({
    name: "配置",
    folder: "文档",
    method: "POST",
    url: `http://127.0.0.1:${slowEndpoint.address().port}/参数`,
    bodyType: "json",
    body: '{"保存":"接口"}',
  });
  project.requests.push(request);
  await app.store.save(project);
  const original = await app.store.get(project.id);
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    headless: true,
  });
  const context = await browser.newContext({
    viewport: { width: 1364, height: 940 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(app.launchUrl);
  const open = page.locator("#appearance-settings");
  const select = page.locator("#appearance-language");
  const modal = page.locator("#appearance-dialog");
  await open.click();
  assert.equal(await select.inputValue(), "zh-CN");
  await select.focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("Escape");
  assert.equal(await select.inputValue(), "zh-CN");
  assert.equal(await page.locator("html").getAttribute("lang"), "zh-CN");
  if (!(await modal.isVisible())) await open.click();
  await select.selectOption("en");
  await modal.waitFor({ state: "hidden" });
  assert.equal(
    await open.evaluate((node) => node === document.activeElement),
    true,
  );
  assert.equal(await page.title(), "Local API · API Workbench");
  await page
    .getByRole("heading", { name: "Manage and test APIs locally" })
    .waitFor();
  assert.equal(
    await page.locator("#project-reload").getAttribute("title"),
    "Refresh data",
  );
  const nav = page.locator("#workspace-nav");
  for (const name of [
    "History",
    "APIs",
    "Docs",
    "Dictionary",
    "Config",
    "Git",
    "Trash",
  ])
    await nav.getByRole("button", { name, exact: true }).waitFor();
  assert.equal(
    await page.locator("#project-search-trigger span").innerText(),
    "保存",
  );
  await page.locator("#tree").getByText("配置", { exact: true }).click();
  const requestName = page.locator("#request-name");
  const body = page.locator("#body-code");
  assert.equal(await requestName.inputValue(), "配置");
  assert.equal(await body.inputValue(), '{"保存":"接口"}');
  const helper = page.getByRole("button", { name: "Parameter helper" });
  assert.equal(
    await helper.locator(".helper-caption").textContent(),
    "Parameter helper",
  );
  await requestName.fill("未保存中文草稿");
  assert.match(await page.locator("#saved-state").innerText(), /Unsaved/);
  await open.click();
  await modal.getByRole("tab", { name: "Response", exact: true }).click();
  const example = modal.getByLabel("Save responses as examples", {
    exact: true,
  });
  await example.selectOption("success");
  assert.equal(
    await example.locator("option:checked").innerText(),
    "Save successful responses as examples",
  );
  await example.selectOption("off");
  await modal.getByRole("tab", { name: "Appearance", exact: true }).click();
  await select.selectOption("zh-CN");
  await modal.waitFor({ state: "hidden" });
  assert.equal(await requestName.inputValue(), "未保存中文草稿");
  assert.equal((await app.store.get(project.id)).requests[0].name, "配置");
  await open.click();
  await select.selectOption("en");
  await modal.waitFor({ state: "hidden" });
  assert.equal(await requestName.inputValue(), "未保存中文草稿");
  await page.locator("#theme").click();
  await page.setViewportSize({ width: 430, height: 760 });
  assert.equal(
    await nav
      .getByRole("button", { name: "Dictionary" })
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
    true,
  );
  await open.click();
  assert.equal(await select.isVisible(), true);
  await page.keyboard.press("Escape");
  assert.equal(await modal.isVisible(), false);
  await page.setViewportSize({ width: 1364, height: 940 });
  const pages = [
    ["history", "Recently saved"],
    ["docs", "New share"],
    ["dictionary", "Data dictionary"],
    ["settings", "General settings"],
    ["trash", "No deleted APIs or archived projects"],
  ];
  for (const [id, caption] of pages) {
    await nav.locator('[data-page="' + id + '"]').click();
    await page.getByText(caption, { exact: true }).first().waitFor();
    if (id === "history")
      assert.equal(
        await page
          .locator("#history-project-reload")
          .getAttribute("aria-label"),
        "Reload project history",
      );
  }
  await page.keyboard.press("Escape");
  const other = await page.context().newPage();
  await other.goto(app.launchUrl);
  await other
    .getByRole("button", { name: "Application settings", exact: true })
    .click();
  assert.equal(await other.locator("#appearance-language").inputValue(), "en");
  assert.equal(await other.locator("html").getAttribute("lang"), "en");
  assert.deepEqual(await app.store.get(project.id), original);
  const neighbor = await app.store.create("Independent project");
  const neighborBefore = await app.store.get(neighbor.id);
  await nav.locator('[data-page="apis"]').click();
  await page.locator("#save").click();
  await page
    .getByRole("status")
    .getByText("Saved locally", { exact: true })
    .waitFor();
  assert.equal(
    (await app.store.get(project.id)).requests[0].name,
    "未保存中文草稿",
  );
  const receipt = page.waitForResponse((res) => res.url().endsWith("/execute"));
  const incoming = once(slowEndpoint, "request", {
    signal: AbortSignal.timeout(10000),
  });
  await page.getByRole("button", { name: "Send", exact: true }).click();
  const cancel = page.getByRole("button", { name: "Cancel", exact: true });
  await cancel.waitFor();
  const [, pendingResponse] = await incoming;
  const closed = once(pendingResponse, "close", {
    signal: AbortSignal.timeout(10000),
  });
  await cancel.click();
  const result = await (await receipt).json();
  assert.match(result.error, /abort|cancel|取消/i);
  await cancel.waitFor({ state: "hidden" });
  await closed;
  await page
    .locator(".notice.failed")
    .filter({ hasText: result.error })
    .first()
    .waitFor();

  assert.deepEqual(await app.store.get(neighbor.id), neighborBefore);
  assert.deepEqual(errors, []);
  console.log(
    "WORKBENCH_LANGUAGE_UI_PASS keyboard / focus / persistence / scoped drafts / project isolation / routes / dark narrow layout / scoped save / live cancel",
  );
} finally {
  await browser?.close();
  await app?.close();
  slowEndpoint.closeAllConnections();
  slowEndpoint.close();
  await rm(root, { recursive: true, force: true });
}
