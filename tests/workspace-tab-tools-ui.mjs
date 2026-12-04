import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { normalizeRequest } from "../src/core.mjs";
import { createApp } from "../src/server.mjs";

const { chromium } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT_PACKAGE || "playwright",
);
const root = await mkdtemp(join(tmpdir(), "workbench-tab-tools-"));
let browser, app;
try {
  app = await createApp({ root, port: 0 });
  const project = await app.store.create("Tab workflow fixture");
  project.requests.push(
    normalizeRequest({
      id: "existing",
      name: "Existing request",
      url: "http://127.0.0.1:1/fixture",
    }),
  );
  await app.store.save(project);
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  page.setDefaultTimeout(7500);
  const errors = [];
  const external = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === app.url && !/\/(execute|run|load)$/.test(url.pathname))
      return route.continue();
    external.push(request.url());
    return route.abort();
  });
  await page.goto(app.launchUrl);
  const tabList = page.locator("#workspace-tab-list-trigger");
  const actions = page.locator("#workspace-tab-actions-trigger");
  const openActions = async () => {
    await actions.press("ArrowDown");
    return page.getByRole("menu", { name: "标签操作" });
  };
  async function newRequest(name) {
    await page.locator("#tab-add").click();
    await page.locator("#new-request").click();
    await page.locator("#request-name").fill(name);
  }
  const tabs = page.locator(".tab-scroll .tab");
  await newRequest("Scratch request");
  assert.equal(await tabs.count(), 2);
  assert.equal(await tabs.locator("[data-close-tab]").count(), 2);
  await tabList.press("ArrowDown");
  const options = page.getByRole("menu", { name: "已打开的标签" });
  await options
    .getByRole("menuitem", { name: /Existing request/ })
    .press("Enter");
  assert.equal(
    await page.locator("#request-name").inputValue(),
    "Existing request",
  );
  let menu = await openActions();
  page.once("dialog", (dialog) => dialog.dismiss());
  await menu
    .getByRole("menuitem", { name: "关闭其他标签", exact: true })
    .click();
  assert.equal(await tabs.count(), 2);
  menu = await openActions();
  await menu
    .getByRole("menuitem", { name: "强制关闭其他所有标签", exact: true })
    .click();
  assert.equal(await tabs.count(), 1);
  assert.equal((await app.store.get(project.id)).requests.length, 1);
  await newRequest("Save through tab menu");
  await page.locator("#url").fill("http://127.0.0.1:1/saved");
  menu = await openActions();
  const save = page.waitForResponse(
    (response) =>
      response.request().method() === "PUT" &&
      response.url().endsWith(project.id) &&
      response.ok(),
  );
  await menu
    .getByRole("menuitem", { name: "保存所有标签", exact: true })
    .click();
  await save;
  await page.getByText("已保存打开的标签", { exact: true }).waitFor();
  menu = await openActions();
  await menu
    .getByRole("menuitem", { name: "关闭所有标签", exact: true })
    .click();
  assert.equal(await tabs.count(), 0);
  assert.equal((await app.store.get(project.id)).requests.length, 2);
  assert.equal(
    await page
      .locator("#tab-add")
      .evaluate((node) => node === document.activeElement),
    true,
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log(
    "WORKSPACE_TAB_TOOLS_UI_PASS selection, keyboard, cancel, force-discard, save and close",
  );
} finally {
  await browser?.close();
  await app?.close();
  await rm(root, { recursive: true, force: true });
}
