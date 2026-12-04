import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { normalizeRequest } from "../src/core.mjs";
import { createApp } from "../src/server.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PACKAGE || "playwright");
const root = await mkdtemp(join(tmpdir(), "workbench-share-ui-"));
let browser, app;
try {
  app = await createApp({ root, port: 0 });
  const owner = await app.store.create("Project with shares");
  const savedName = "Saved order API";
  owner.requests.push(
    normalizeRequest({
      id: "saved",
      name: savedName,
      folder: "Orders",
      url: "http://127.0.0.1:1/orders",
    }),
    normalizeRequest({
      id: "unshared",
      name: "Unshared API",
      url: "http://127.0.0.1:1/private",
    }),
    {
      ...normalizeRequest({ id: "deleted", name: "Deleted API" }),
      deletedAt: "2026-01-01T01:00:00.000Z",
    },
  );
  owner.documents.push({
    id: "guide",
    title: "User guide",
    content: "# Read me\n\n## 访问密码",
  });
  await app.store.save(owner);
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    headless: true,
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "zh-CN",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7500);
  const errors = [],
    connections = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === app.url) return route.continue();
    connections.push(url.origin);
    return route.abort();
  });
  await page.goto(app.launchUrl);
  const unsaved = "Unsaved order draft";
  await page.locator("#request-name").fill(unsaved);
  await page.locator('.rail [data-page="docs"]').click();
  await page.getByRole("button", { name: "新建分享", exact: true }).click();
  const editor = page.locator("#document-share-editor");
  const picker = page.locator("#document-share-picker");
  await editor.getByRole("button", { name: "选择接口" }).click();
  await picker
    .getByRole("checkbox", { name: "User guide", exact: true })
    .check();
  await page.keyboard.press("Escape");
  await picker.waitFor({ state: "hidden" });
  assert.match(await editor.getByRole("status").textContent(), /已选择 0 项/);
  await editor.getByRole("button", { name: "选择接口" }).click();
  await picker.getByRole("searchbox").fill("Orders");
  await picker.getByRole("checkbox", { name: "选择目录 Orders" }).check();
  assert.match(await picker.getByRole("status").textContent(), /已选择 1 项/);
  await picker.getByRole("searchbox").clear();
  await picker
    .getByRole("checkbox", { name: "User guide", exact: true })
    .check();
  await picker.getByRole("button", { name: "确定" }).click();
  const link = editor.getByRole("link", { name: "打开链接" });
  await link.waitFor();
  const address = await link.getAttribute("href");
  const [reader] = await Promise.all([
    context.waitForEvent("page"),
    link.click(),
  ]);
  await reader.getByRole("heading", { name: savedName, exact: true }).waitFor();
  assert.equal(
    await reader.getByRole("heading", { name: "User guide" }).count(),
    1,
  );
  assert.equal(await reader.getByText("Unshared API").count(), 0);
  assert.equal(await reader.getByText(unsaved).count(), 0);
  await reader.close();
  const access = editor.getByLabel("访问限制", { exact: true });
  const updateAccess = async (value) => {
    const [saved] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url() === app.url + "/api/projects/" + owner.id &&
          response.request().method() === "PUT",
      ),
      access.selectOption(value),
    ]);
    assert.ok(saved.ok());
  };
  await updateAccess("password");
  const password = editor.getByLabel("访问密码", { exact: true });
  assert.match(await password.inputValue(), /^[A-Z2-7]{6}$/);
  assert.equal(await password.getAttribute("type"), "password");
  await editor.getByRole("button", { name: "显示或隐藏密码" }).click();
  assert.equal(await password.getAttribute("type"), "text");
  const saveWith = async (action) => {
    const receipt = page.waitForResponse(
      (response) =>
        response.url() === app.url + "/api/projects/" + owner.id &&
        response.request().method() === "PUT",
    );
    await action();
    assert.ok((await receipt).ok());
    await link.waitFor();
  };
  await saveWith(async () => {
    await password.fill("verification-password");
    await password.press("Enter");
  });
  const guest = await browser.newContext({
    viewport: { width: 390, height: 720 },
    locale: "zh-CN",
  });
  const visitor = await guest.newPage();
  await visitor.goto(address);
  const challenge = visitor.getByLabel("访问密码");
  assert.equal(
    await challenge.evaluate((e) => e === document.activeElement),
    true,
  );
  assert.equal(await visitor.getByText(savedName).count(), 0);
  assert.equal(
    await visitor.getByRole("button", { name: "立即查看" }).isDisabled(),
    true,
  );
  await challenge.fill("incorrect");
  await visitor.getByRole("button", { name: "立即查看" }).click();
  await visitor.getByRole("alert").filter({ hasText: "密码错误" }).waitFor();
  assert.equal(await challenge.inputValue(), "incorrect");
  await challenge.fill("verification-password");
  await challenge.press("Enter");
  await visitor.getByRole("heading", { name: savedName }).waitFor();
  await visitor.reload();
  await visitor.getByRole("heading", { name: savedName }).waitFor();
  assert.equal(await visitor.getByText("Unshared API").count(), 0);
  const englishGuest = await browser.newContext({ locale: "en-GB" });
  const englishReader = await englishGuest.newPage();
  const response = await englishReader.goto(address);
  assert.equal(response.headers()["content-language"], "en");
  const englishChallenge = englishReader.getByLabel("Access password");
  const reveal = englishReader.getByRole("button", { name: "View document" });
  assert.equal(await englishReader.locator("html").getAttribute("lang"), "en");
  assert(
    await englishChallenge.evaluate(
      (input) => document.activeElement === input,
    ),
  );
  assert(await reveal.isDisabled());
  assert.equal(await englishReader.getByText(savedName).count(), 0);
  await englishChallenge.fill("wrong-password");
  await reveal.click();
  await englishReader
    .getByRole("alert")
    .filter({ hasText: "Incorrect password" })
    .waitFor();
  await englishReader.waitForFunction(() => {
    const input = document.querySelector("#password");
    return (
      document.activeElement === input &&
      input.selectionEnd === input.value.length
    );
  });
  await englishChallenge.fill("verification-password");
  await englishChallenge.press("Enter");
  await englishReader.getByRole("heading", { name: savedName }).waitFor();
  await englishReader
    .getByRole("heading", { name: "Response definitions" })
    .waitFor();
  await englishReader.getByRole("heading", { name: "访问密码" }).waitFor();
  assert.equal(await englishReader.getByText("Unshared API").count(), 0);
  await englishGuest.close();
  await editor.getByRole("button", { name: "关闭", exact: true }).click();
  await page
    .getByRole("button", { name: "编辑 自定义分享", exact: true })
    .click();
  await page.waitForFunction(
    () =>
      document.querySelector("#share-password-preview")?.value ===
      "verification-password",
  );
  const projectOnDisk = await app.store.get(owner.id);
  assert.ok(!JSON.stringify(projectOnDisk).includes("verification-password"));
  await saveWith(() =>
    editor.getByRole("button", { name: "随机密码" }).click(),
  );
  assert.match(await password.inputValue(), /^[A-Z2-7]{6}$/);
  await visitor.reload();
  await challenge.waitFor();
  await challenge.fill("verification-password");
  await challenge.press("Enter");
  await visitor.getByRole("alert").filter({ hasText: "密码错误" }).waitFor();
  await challenge.fill(await password.inputValue());
  await challenge.press("Enter");
  await visitor.getByRole("heading", { name: savedName }).waitFor();
  await saveWith(() => editor.getByLabel("有效期").selectOption("closed"));
  await visitor.reload();
  await visitor.getByRole("heading", { name: "文档不可用" }).waitFor();
  await saveWith(() => editor.getByLabel("有效期").selectOption("7"));
  await visitor.reload();
  await challenge.waitFor();
  await guest.close();
  await updateAccess("public");
  await link.waitFor();
  assert.equal(await password.isHidden(), true);
  const name = editor.getByRole("textbox", { name: "分享名称" });
  await name.fill("Shared API and guide");
  await name.press("Enter");
  await link.waitFor();
  await editor.getByRole("button", { name: "关闭", exact: true }).click();
  const share = page.getByRole("button", {
    name: "Shared API and guide",
    exact: true,
  });
  await share.waitFor();
  await page.getByRole("tab", { name: "HTTP", exact: true }).click();
  assert.equal(await share.count(), 0);
  await page.getByRole("tab", { name: "自定义", exact: true }).click();
  await page
    .getByRole("checkbox", { name: "选择 Shared API and guide", exact: true })
    .check();
  await page.getByRole("button", { name: "批量删除", exact: true }).click();
  const confirmation = page.getByRole("dialog", { name: "删除文档分享" });
  await confirmation.getByRole("button", { name: "删除", exact: true }).click();
  await confirmation.waitFor({ state: "hidden" });
  assert.equal((await fetch(address)).status, 404);
  assert.equal((await app.store.get(owner.id)).requests[0].name, savedName);

  await page.locator('.rail [data-page="settings"]').click();
  await page.getByRole("button", { name: "编辑项目描述" }).click();
  await page
    .getByRole("textbox", { name: "项目描述", exact: true })
    .fill("Project description saved independently.");
  await page.getByRole("button", { name: "确定", exact: true }).click();
  await page.getByText("Project description saved independently.").waitFor();
  await page.locator('.rail [data-page="trash"]').click();
  const bin = page.getByRole("dialog", { name: "回收站" });
  await bin.getByRole("button", { name: "恢复 Deleted API" }).click();
  await bin.getByRole("button", { name: "确认恢复", exact: true }).click();
  await bin.getByText("暂无可在此恢复的接口或归档项目").waitFor();
  await page.keyboard.press("Escape");
  await page.locator('.rail [data-page="apis"]').click();
  assert.equal(await page.locator("#request-name").inputValue(), unsaved);
  const persisted = await app.store.get(owner.id);
  assert.equal(persisted.requests[0].name, savedName);
  assert.equal(
    persisted.requests.find(({ id }) => id === "deleted").deletedAt,
    undefined,
  );
  assert.equal(
    persisted.description,
    "Project description saved independently.",
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(connections, []);
  console.log(
    "DOCUMENT_SHARE_UI_PASS nested selection, local reader, type filter, revocation, metadata and draft isolation",
  );
} finally {
  await browser?.close();
  await app?.close();
  await rm(root, { recursive: true, force: true });
}
