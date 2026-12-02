import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { importIntoProject, normalizeRequest } from "../src/core.mjs";
import { createApp } from "../src/server.mjs";
import { nativeInheritanceFixture } from "./fixtures/native-inheritance.mjs";

const { chromium } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT_PACKAGE || "playwright",
);
const root = await mkdtemp(join(tmpdir(), "workbench-clipboard-"));
const evidence = process.env.DIRECTORY_UX_EVIDENCE;
let app, browser;
try {
  app = await createApp({ root, port: 0 });
  const fixture = await app.store.create("Directory UX verification");
  fixture.folders.push("Source", "Source/Nested", "Source/Empty", "Target");
  fixture.settings.folderDescriptions = {
    Source: "Saved source description",
    "Source/Nested": "Saved nested description",
  };
  fixture.settings.folderParameters = {
    "Source/Nested": {
      headers: [{ key: "X-Fixture", value: "nested", enabled: true }],
    },
  };
  const makeRequest = (id, name, folder) =>
    normalizeRequest({
      id,
      name,
      folder,
      method: "GET",
      url: "http://127.0.0.1:1/" + id,
    });
  fixture.requests.push(
    makeRequest("alpha", "Alpha", "Source/Nested"),
    makeRequest("outside", "Outside", "Target"),
    ...Array.from({ length: 13 }, (_, i) => {
      const number = String(i + 1).padStart(2, "0");
      return makeRequest("row-" + number, "Row " + number, "Source");
    }),
  );
  fixture.requests.push({
    ...makeRequest("deleted", "Recycled", "Source/Nested"),
    deletedAt: "2026-11-25T00:00:00.000Z",
  });
  fixture.documents.push({
    id: "source-note",
    title: "Fixture Note",
    content: "# Example",
    folder: "Source/Nested",
  });
  fixture.protocols.push({
    id: "source-sse",
    type: "sse",
    name: "Feed",
    url: "http://127.0.0.1:1/feed",
    folder: "Source",
  });
  fixture.settings.wireTabEditors = {
    "source-sse": { before: "// Fixture pre-request script" },
  };
  await app.store.save(fixture);
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  const errors = [];
  let pasteRequests = 0;
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      request.url().endsWith("/directory-clipboard")
    )
      pasteRequests++;
  });
  await page.goto(app.launchUrl);
  const folder = (path) =>
    page.locator(`[data-tree-folder="${path}"] > summary`);
  const menu = page.locator("#api-folder-row-menu");
  const toast = (content) =>
    page.locator("#toast").getByText(content, { exact: true }).waitFor();
  const setClipboard = (text) =>
    page.evaluate((value) => navigator.clipboard.writeText(value), text);
  const activate = async (path, command) => {
    await folder(path).click({ button: "right" });
    await menu.getByRole("menuitem", { name: command, exact: true }).click();
  };

  await folder("Source").getByText("Source", { exact: true }).click();
  const description = page.getByRole("textbox", { name: "目录 Markdown 正文" });
  await description.fill("Unsaved description");
  await setClipboard("clipboard cancel fixture");
  await folder("Target")
    .getByRole("button", { name: "Target 的目录操作" })
    .press("ArrowDown");
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden" });
  assert.equal(
    await page.evaluate(() => document.activeElement.dataset.folderMenu),
    "Target",
  );
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    "clipboard cancel fixture",
  );
  assert.equal(pasteRequests, 0);

  await activate("Target", "粘贴接口/文本");
  await toast("剪贴板中暂无目录信息");
  assert.equal(pasteRequests, 0);
  await activate("Source", "复制");
  await toast("复制成功");
  const copied = await page.evaluate(async () =>
    JSON.parse(await navigator.clipboard.readText()),
  );
  assert.deepEqual(copied.folders, ["Source", "Source/Nested", "Source/Empty"]);
  assert.equal(
    copied.folderSettings.folderDescriptions.Source,
    "Saved source description",
  );
  assert.ok(
    copied.requests.every(({ id }) => !["outside", "deleted"].includes(id)),
  );
  assert.deepEqual(
    copied.documents.map(({ id }) => id),
    ["source-note"],
  );
  assert.deepEqual(
    copied.protocols.map(({ id }) => id),
    ["source-sse"],
  );

  await page.evaluate(() => {
    navigator.clipboard.readText = async () => {
      throw new DOMException("Denied", "NotAllowedError");
    };
  });
  await activate("Target", "粘贴接口/文本");
  const pastePrompt = page.getByRole("dialog", {
    name: "粘贴接口/文本",
    exact: true,
  });
  const pasteContent = pastePrompt.getByRole("textbox", { name: "剪贴板内容" });
  assert.equal(
    await pasteContent.evaluate((field) => document.activeElement === field),
    true,
  );
  await pastePrompt.getByRole("button", { name: "粘贴", exact: true }).click();
  await pastePrompt
    .getByRole("alert")
    .getByText("剪贴板中暂无目录信息")
    .waitFor();
  await pasteContent.fill(JSON.stringify(copied));
  await page.keyboard.press("Escape");
  await pastePrompt.waitFor({ state: "hidden" });
  assert.equal(pasteRequests, 0);
  await activate("Target", "粘贴接口/文本");
  await pasteContent.fill(JSON.stringify(copied));
  await pastePrompt.getByRole("button", { name: "粘贴", exact: true }).click();
  await toast("粘贴成功");
  await page.evaluate(() => {
    delete navigator.clipboard.readText;
  });
  await activate("Target", "粘贴接口/文本");
  const duplicates = page.locator(
    '[data-tree-folder="Target"] [data-tree-folder]',
  );
  await folder("Target/Source (2)").waitFor({ state: "attached" });
  await toast("粘贴成功");
  assert.deepEqual(
    await duplicates
      .locator(":scope > summary [aria-label='Source 的目录操作']")
      .count(),
    2,
  );
  assert.equal(await description.inputValue(), "Unsaved description");
  assert.equal(
    await page.evaluate(() => document.activeElement.dataset.folderMenu),
    "Target",
  );
  const saved = await app.store.get(fixture.id);
  assert.ok(saved.folders.includes("Target/Source (2)/Empty"));
  assert.deepEqual(saved.settings.folderDisplayNames, {
    "Target/Source (2)": "Source",
  });
  assert.equal(
    saved.settings.folderDescriptions.Source,
    "Saved source description",
  );
  assert.equal(
    saved.settings.folderDescriptions["Target/Source (2)"],
    "Saved source description",
  );
  assert.deepEqual(
    saved.settings.folderParameters["Target/Source/Nested"],
    saved.settings.folderParameters["Target/Source (2)/Nested"],
  );
  assert.equal(saved.requests.filter(({ name }) => name === "Alpha").length, 3);
  assert.equal(
    new Set(saved.requests.map(({ id }) => id)).size,
    saved.requests.length,
  );
  assert.equal(
    saved.documents.filter(({ content }) => content === "# Example").length,
    3,
  );
  const copiedSSE = saved.protocols.find(
    ({ folder }) => folder === "Target/Source",
  );
  assert.deepEqual(
    saved.settings.wireTabEditors[copiedSSE.id],
    fixture.settings.wireTabEditors["source-sse"],
  );

  const list = page.getByRole("region", { name: "目录接口列表" });
  const query = list.getByRole("searchbox", { name: "搜索接口名称或 URL" });
  const row = (name) =>
    list.getByRole("checkbox", { name: "选择 " + name, exact: true });
  const refresh = list.getByRole("button", {
    name: "刷新接口列表",
    exact: true,
  });
  const batch = list.getByRole("group", { name: "批量操作" });
  await page.getByRole("button", { name: "接口列表", exact: true }).click();
  await query.fill("Row");
  await list.locator('[data-directory-sort="name"]').click();
  const sortedHeading = list.locator('th:has([data-directory-sort="name"])');
  assert.equal(await sortedHeading.getAttribute("aria-sort"), "ascending");
  await list.locator(".directory-list-menu > summary").first().click();
  await list.getByRole("button", { name: "添加条件" }).click();
  await list.getByRole("combobox", { name: "筛选字段" }).selectOption("method");
  await list.locator("[data-directory-filter-picker] > summary").click();
  await list.getByRole("checkbox", { name: "HTTP", exact: true }).check();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await row("Row 01").check();
  await list.getByRole("button", { name: "第 2 页" }).click();
  await row("Row 11").check();

  saved.requests.find(({ id }) => id === "row-11").deletedAt =
    "2026-11-27T00:00:00.000Z";
  saved.requests.push(makeRequest("row-extra", "Row 14", "Source/Nested"));
  await app.store.save(saved);
  await refresh.click();
  await row("Row 14").waitFor();
  assert.equal(await query.inputValue(), "Row");
  assert.equal(await list.getByLabel("每页条数").inputValue(), "10");
  assert.equal(
    await list
      .getByRole("button", { name: "第 2 页" })
      .getAttribute("aria-current"),
    "page",
  );
  assert.equal(await sortedHeading.getAttribute("aria-sort"), "ascending");
  assert.equal(
    await batch.locator("[data-directory-selected]").textContent(),
    "已选 1",
  );
  assert.equal(
    await refresh.evaluate((button) => document.activeElement === button),
    true,
  );
  await page.route(
    app.url + "/api/projects/" + fixture.id,
    (route) => route.fulfill({ status: 500, json: { error: "隔离读取失败" } }),
    { times: 1 },
  );
  await refresh.click();
  await toast("隔离读取失败");
  assert.equal(
    await batch.locator("[data-directory-selected]").textContent(),
    "已选 1",
  );
  assert.equal(
    await refresh.evaluate((button) => document.activeElement === button),
    true,
  );

  await row("Row 14").check();
  if (evidence) {
    await mkdir(evidence, { recursive: true });
    await page.screenshot({ path: join(evidence, "workbench-list.png") });
  }
  const dialog = page.locator("#dialog");
  const tagSearch = dialog.getByRole("searchbox", {
    name: "标签",
    exact: true,
  });
  await batch.getByRole("button", { name: "增加标签", exact: true }).click();
  await tagSearch.fill("review-ready");
  await tagSearch.press("Enter");
  await dialog.getByRole("button", { name: "取消", exact: true }).click();
  assert.equal(
    await batch.locator("[data-directory-selected]").textContent(),
    "已选 2",
  );
  assert.equal(
    (await app.store.get(fixture.id)).requests.some(
      (request) => request.tags?.length,
    ),
    false,
  );
  await batch.getByRole("button", { name: "增加标签", exact: true }).click();
  await tagSearch.fill("review-ready");
  await tagSearch.press("Enter");
  await dialog.getByRole("button", { name: "确定", exact: true }).click();
  await toast("已增加标签");
  assert.deepEqual(
    (await app.store.get(fixture.id)).requests
      .filter((request) => request.tags?.includes("review-ready"))
      .map(({ id }) => id),
    ["row-01", "row-extra"],
  );
  assert.equal(await batch.isHidden(), true);
  await row("Row 14").check();
  await batch.getByRole("button", { name: "移除标签", exact: true }).click();
  await tagSearch.click();
  await dialog
    .getByRole("checkbox", { name: "review-ready", exact: true })
    .check();
  await dialog.getByRole("button", { name: "确定", exact: true }).click();
  await toast("已删除标签");
  assert.deepEqual(
    (await app.store.get(fixture.id)).requests
      .filter((request) => request.tags?.includes("review-ready"))
      .map(({ id }) => id),
    ["row-01"],
  );
  await page.getByRole("button", { name: "目录设置", exact: true }).click();
  assert.equal(await description.inputValue(), "Unsaved description");
  await page.getByRole("button", { name: "接口列表", exact: true }).click();
  await list.getByLabel("每页条数").selectOption("20");
  await refresh.click();
  await list
    .locator("[data-directory-refresh-status]")
    .getByText("接口列表已刷新")
    .waitFor({ state: "attached" });
  assert.equal(await list.getByLabel("每页条数").inputValue(), "20");
  await page.getByRole("button", { name: "目录设置", exact: true }).click();

  if (process.env.APIPOST_CLIPBOARD_FIXTURE) {
    const text = await readFile(process.env.APIPOST_CLIPBOARD_FIXTURE, "utf8");
    await setClipboard(text);
    await activate("Target", "粘贴接口/文本");
    await folder("Target/Source (3)").waitFor({ state: "attached" });
    await toast("粘贴成功");
    const afterNativePaste = await app.store.get(fixture.id);
    assert.equal(
      afterNativePaste.settings.folderDescriptions["Target/Source (3)"],
      "Source description",
    );
    const nativeDocument = JSON.parse(text).find(
      ({ target_type }) => target_type === "doc",
    );
    if (nativeDocument)
      assert.ok(
        afterNativePaste.documents.some(
          ({ folder, title, content }) =>
            folder === "Target/Source (3)" &&
            title === nativeDocument.name &&
            content === nativeDocument.description,
        ),
      );
  }
  await page.getByRole("button", { name: "接口列表", exact: true }).click();
  await page.locator("#theme").click();
  await page.setViewportSize({ width: 460, height: 900 });
  assert.ok(
    await list
      .locator(".directory-table-wrap")
      .evaluate((node) => node.scrollWidth > node.clientWidth),
  );
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    460,
  );
  await list.locator(".directory-list-menu > summary").first().click();
  const narrowFilters = await list
    .locator(".directory-list-filters")
    .boundingBox();
  assert.ok(narrowFilters && narrowFilters.x + narrowFilters.width <= 460);
  await page.keyboard.press("Escape");
  if (evidence) {
    await page.locator("#toast").waitFor({ state: "hidden" });
    await page.screenshot({
      path: join(evidence, "workbench-list-narrow-dark.png"),
    });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  const typed = [
    {
      target_id: "typed-root",
      parent_id: "0",
      target_type: "folder",
      name: "Typed",
      request: {
        header: {
          parameter: [
            {
              key: "X-Typed",
              value: "12",
              is_checked: 1,
              field_type: "integer",
              schema: { type: "integer" },
              description: "Folder description",
              not_null: 1,
            },
          ],
        },
      },
    },
  ];
  await setClipboard(JSON.stringify(typed));
  await activate("Target", "粘贴接口/文本");
  await toast("粘贴成功");
  await folder("Target/Typed").getByText("Typed", { exact: true }).click();
  await page.getByRole("button", { name: "目录参数", exact: true }).click();
  const type = page.getByLabel("Header 参数类型 1", { exact: true });
  const rowNote = page.getByLabel("Header 参数说明 1", { exact: true });
  assert.equal(await type.inputValue(), "integer");
  assert.equal(await rowNote.inputValue(), "Folder description");
  await type.selectOption("number");
  await rowNote.fill("Updated folder description");
  const persisted = page.waitForResponse(
    (r) =>
      r.request().method() === "PUT" &&
      r.url().endsWith("/projects/" + fixture.id),
  );
  await page
    .getByRole("region", { name: "目录 工作区" })
    .getByRole("button", { name: "保存", exact: true })
    .click();
  assert.equal((await persisted).status(), 200);
  const storedRow = (await app.store.get(fixture.id)).settings.folderParameters[
    "Target/Typed"
  ].headers[0];
  assert.equal(storedRow.schema.type, "number");
  assert.equal(storedRow.description, "Updated folder description");
  assert.equal(storedRow.required, true);
  await page.setViewportSize({ width: 460, height: 900 });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    460,
  );
  // A retained graph records a successful restore in folderLifecycle; the
  // generic deletion batch remains immutable and has no restoredAt field.
  const graphProject = await app.store.create("Retained folder UI");
  importIntoProject(graphProject, nativeInheritanceFixture(), {
    inheritanceMode: "preserve",
  });
  graphProject.settings.folderDescriptions = { Group: "Original description" };
  await app.store.save(graphProject);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  await page.locator("#project-select").selectOption(graphProject.id);
  await activate("Group", "编辑");
  const edit = page.getByRole("dialog", { name: "编辑目录" });
  await edit.getByLabel("目录名称").fill("Renamed");
  await edit.getByRole("button", { name: "保存", exact: true }).click();
  await folder("Renamed").waitFor();
  await activate("Renamed", "删除");
  const remove = page.getByRole("dialog", { name: "删除目录" });
  await remove.getByRole("button", { name: "取消", exact: true }).click();
  assert.ok(await folder("Renamed").isVisible());
  await activate("Renamed", "删除");
  await remove.getByRole("button", { name: "确定", exact: true }).click();
  await folder("Renamed").waitFor({ state: "detached" });
  await page.getByText("回收站", { exact: true }).first().click();
  const trash = page.getByRole("dialog", { name: "回收站" });
  await trash
    .getByRole("button", { name: "恢复 Renamed", exact: true })
    .click();
  await trash.getByRole("button", { name: "确认恢复", exact: true }).click();
  await trash
    .getByRole("button", { name: "恢复 Renamed", exact: true })
    .waitFor({ state: "detached" });
  await trash.getByRole("button", { name: "关闭", exact: true }).click();
  await folder("Renamed").waitFor();
  assert.equal(
    (await app.store.get(graphProject.id)).settings.folderDescriptions.Renamed,
    "Original description",
  );
  const namesProject = await app.store.create("Same-name directory UI");
  namesProject.folders.push("Orders", "Inbox", "Inbox/Orders");
  namesProject.requests.push(
    makeRequest("moving", "Moving request", "Orders"),
    makeRequest("existing", "Existing request", "Inbox/Orders"),
  );
  await app.store.save(namesProject);
  await page.reload();
  await page.locator("#project-select").selectOption(namesProject.id);
  await folder("Orders").waitFor();
  await page.locator("#add-request").click();
  await page.locator("#new-folder").click();
  const folderEditor = page.getByRole("region", {
    name: "目录 工作区",
    exact: true,
  });
  await folderEditor
    .getByRole("textbox", { name: "名称", exact: true })
    .fill("Orders");
  await folderEditor.getByRole("button", { name: "保存", exact: true }).click();
  await folder("Orders (2)").getByText("Orders", { exact: true }).waitFor();

  const move = page.getByRole("dialog", { name: "移动", exact: true });
  await activate("Orders", "移动至");
  await move.getByLabel("目标目录", { exact: true }).selectOption("Inbox");
  await move.getByRole("button", { name: "取消", exact: true }).click();
  assert.ok(await folder("Orders").isVisible());
  await activate("Orders", "移动至");
  await move.getByLabel("目标目录", { exact: true }).selectOption("Inbox");
  await move.getByRole("button", { name: "确定", exact: true }).click();
  const moved = folder("Inbox/Orders (2)");
  await moved.getByText("Orders", { exact: true }).waitFor();
  assert.equal(await folder("Orders").count(), 0);
  await activate("Inbox/Orders (2)", "删除");
  await remove.getByRole("button", { name: "确定", exact: true }).click();
  await moved.waitFor({ state: "detached" });
  assert.ok(await folder("Inbox/Orders").isVisible());
  await page.getByText("回收站", { exact: true }).first().click();
  await trash
    .getByRole("button", { name: "恢复 Inbox/Orders", exact: true })
    .click();
  await trash.getByRole("button", { name: "确认恢复", exact: true }).click();
  await trash
    .getByRole("button", { name: "恢复 Inbox/Orders", exact: true })
    .waitFor({ state: "detached" });
  await trash.getByRole("button", { name: "关闭", exact: true }).click();
  await moved.getByText("Orders", { exact: true }).waitFor();
  const afterRestore = await app.store.get(namesProject.id);
  assert.deepEqual(afterRestore.settings.folderDisplayNames, {
    "Orders (2)": "Orders",
    "Inbox/Orders (2)": "Orders",
  });
  assert.equal(
    afterRestore.requests.find(({ id }) => id === "moving").folder,
    "Inbox/Orders (2)",
  );
  assert.equal(
    afterRestore.requests.find(({ id }) => id === "existing").folder,
    "Inbox/Orders",
  );
  assert.deepEqual(errors, []);
  console.log("DIRECTORY_CLIPBOARD_UI_PASS");
} finally {
  await browser?.close();
  await app?.close();
  await rm(root, { recursive: true, force: true });
}
