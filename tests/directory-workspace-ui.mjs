import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { normalizeRequest } from "../src/core.mjs";
import { createApp } from "../src/server.mjs";

const { chromium } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT_PACKAGE || "playwright",
);
const fixtureRoot = await mkdtemp(join(tmpdir(), "workbench-directory-"));
let app, browser;
try {
  app = await createApp({ root: fixtureRoot, port: 0 });
  const project = await app.store.create("目录验收");
  project.folders.push("业务", "业务/订单", "归档", "归档/推送");
  project.protocols.push({
    id: "stream",
    type: "sse",
    name: "订单推送",
    url: "http://127.0.0.1:1/stream",
    folder: "归档/推送",
  });
  project.requests.push(
    ...[
      ["read", "GET", "查询订单", "/orders", "业务/订单"],
      ["write", "POST", "保存订单", "/submit", "业务"],
      ["outside", "GET", "外部资源", "/elsewhere", ""],
      ["stream-poll", "GET", "推送轮询", "/poll", "归档/推送"],
    ].map(([id, method, name, url, folder]) =>
      normalizeRequest({
        id,
        method,
        name,
        url: "http://127.0.0.1:1" + url,
        folder,
      }),
    ),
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
  const writes = [];
  const actions = [];
  const blocked = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === app.url && request.method() === "GET")
      return route.continue();
    if (
      url.origin === app.url &&
      request.method() === "PUT" &&
      url.pathname === "/api/projects/" + project.id
    ) {
      writes.push(request.postDataJSON());
      return route.continue();
    }
    if (
      url.origin === app.url &&
      request.method() === "POST" &&
      [
        "api-resource-trash",
        "api-resource-restore",
        "export-preview",
        "export-selection",
      ].some(
        (action) => url.pathname === `/api/projects/${project.id}/${action}`,
      )
    ) {
      actions.push([url.pathname.split("/").at(-1), request.postDataJSON()]);
      return route.continue();
    }
    blocked.push([request.method(), url.pathname]);
    return route.abort();
  });
  await page.goto(app.launchUrl);
  const folder = page.locator('[data-tree-folder="业务"]');
  const title = folder.locator(":scope > summary");
  await title.getByText("业务", { exact: true }).click();
  assert.equal(await title.getAttribute("aria-current"), "true");
  assert.equal(await folder.getAttribute("open"), null);
  await page.locator("#locate-request").click();
  assert.notEqual(await folder.getAttribute("open"), null);
  await title.getByRole("button", { name: "在 业务 中新建" }).click();
  await page.locator("#new-folder").click();
  assert.equal(
    await page.locator('[data-wire-field="folder"]').inputValue(),
    "业务",
  );
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator(".tab.selected [data-close-extra-tab]").click();
  await title
    .getByRole("button", { name: "业务 的目录操作" })
    .press("ArrowDown");
  await page
    .locator("#api-folder-row-menu")
    .getByRole("menuitem", { name: "移动至", exact: true })
    .click();
  await page.locator("#folder-move-destination").waitFor();
  assert.equal(
    await page
      .locator('#folder-move-destination option[value="业务/订单"]')
      .count(),
    0,
  );
  await page.getByRole("button", { name: "取消", exact: true }).click();

  const list = page.getByRole("region", { name: "目录接口列表" });
  const picker = page.locator("#dialog");
  const confirm = picker.locator("#dialog-save");
  const cancel = picker.getByRole("button", { name: "取消", exact: true });
  const selectRead = list.getByRole("checkbox", {
    name: "选择 查询订单",
    exact: true,
  });
  const selectWrite = list.getByRole("checkbox", {
    name: "选择 保存订单",
    exact: true,
  });
  const batch = list.getByRole("group", { name: "批量操作" });

  async function exportChecked(format) {
    await batch
      .getByRole("button", { name: "导出选中接口", exact: true })
      .click();
    assert.equal(
      await picker.getByRole("radio", { name: "Postman 2.1" }).isDisabled(),
      true,
    );
    if (format === "Swagger")
      await picker.getByRole("radio", { name: format, exact: true }).check();
    else
      assert.equal(
        await picker
          .getByRole("radio", { name: format, exact: true })
          .isChecked(),
        true,
      );
    const downloadEvent = page.waitForEvent("download").catch(() => null);
    const [preview] = await Promise.all([
      page.waitForResponse((response) =>
        response.url().endsWith("/export-preview"),
      ),
      confirm.click(),
    ]);
    const scope = await preview.json();
    assert.ok(preview.ok(), format + " " + scope.error);
    if (scope.scope.dependencies.length) {
      await page.getByRole("dialog", { name: "确认导出范围与依赖" }).waitFor();
      await picker.locator("#scoped-export-accept").check();
      await confirm.click();
    }
    const download = await downloadEvent;
    assert.ok(download, await picker.textContent());
    const document = JSON.parse(await readFile(await download.path(), "utf8"));
    assert.ok(JSON.stringify(document).includes("查询订单"));
    assert.ok(!JSON.stringify(document).includes("保存订单"));
    assert.ok(!JSON.stringify(document).includes("外部资源"));
    await picker.waitFor({ state: "hidden" });
    return document;
  }

  await page.getByRole("button", { name: "接口列表", exact: true }).click();
  await selectRead.check();
  await exportChecked("Apipost");
  await selectRead.uncheck();
  await page.getByRole("button", { name: "目录设置", exact: true }).click();

  const description = page.getByRole("textbox", { name: "目录 Markdown 正文" });
  await description.fill("业务目录");
  await description.evaluate((field) => field.select());
  await page.getByRole("button", { name: "加粗", exact: true }).click();
  await page
    .locator("#directory-description-preview strong")
    .getByText("业务目录")
    .waitFor();
  await page.getByRole("button", { name: "仅预览", exact: true }).click();
  assert.equal(await description.isVisible(), false);
  await page.getByRole("button", { name: "双栏", exact: true }).click();
  assert.equal(await description.isVisible(), true);

  await page.getByRole("button", { name: "目录参数", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Header 参数名 1" })
    .fill("X-Fixture");
  await page
    .getByRole("textbox", { name: "Header 参数值 1" })
    .fill("directory");
  await page.getByRole("textbox", { name: "Header 参数名 2" }).waitFor();
  await page.getByRole("button", { name: "Query", exact: true }).click();
  await page.getByRole("textbox", { name: "Query 参数名 1" }).fill("page");
  await page.getByRole("textbox", { name: "Query 参数值 1" }).fill("2");
  await page.getByRole("button", { name: "Header", exact: true }).click();
  assert.equal(
    await page.getByRole("textbox", { name: "Header 参数值 1" }).inputValue(),
    "directory",
  );
  assert.equal(writes.length, 0);
  await Promise.all([
    page.waitForResponse(
      (response) => response.request().method() === "PUT" && response.ok(),
    ),
    page.locator("#wire-save").click(),
  ]);
  const persisted = await app.store.get(project.id);
  assert.equal(persisted.settings.folderDescriptions["业务"], "**业务目录**");
  assert.deepEqual(persisted.settings.folderParameters["业务"].headers, [
    { key: "X-Fixture", value: "directory", enabled: true },
  ]);
  assert.deepEqual(persisted.settings.folderParameters["业务"].query, [
    { key: "page", value: "2", enabled: true },
  ]);

  await page.getByRole("button", { name: "接口列表", exact: true }).click();
  const search = list.getByRole("searchbox", { name: "搜索接口名称或 URL" });
  assert.equal(await list.locator("[data-directory-open]").count(), 2);
  await search.fill("/submit");
  assert.equal(await list.locator("[data-directory-open]").count(), 1);
  assert.equal(
    await list.locator("[data-directory-open]").innerText(),
    "保存订单",
  );
  await search.clear();
  await list.getByText("筛选", { exact: true }).click();
  await list.getByRole("button", { name: "添加条件", exact: true }).click();
  await list.getByLabel("筛选字段").selectOption("method");
  await list.getByText("请选择选项", { exact: true }).click();
  await list.getByRole("checkbox", { name: "SSE", exact: true }).check();
  assert.equal(await list.locator("[data-directory-open]").count(), 0);
  await list.getByRole("checkbox", { name: "HTTP", exact: true }).check();
  assert.equal(await list.locator("[data-directory-open]").count(), 2);
  await list
    .getByRole("button", { name: "移除筛选值 HTTP", exact: true })
    .press("Enter");
  assert.equal(await list.locator("[data-directory-open]").count(), 0);
  assert.equal(
    await list.getByRole("checkbox", { name: "HTTP", exact: true }).isChecked(),
    false,
  );
  await list.locator("[data-directory-filter-picker] > summary > svg").click();
  await list.getByRole("button", { name: "清空条件", exact: true }).click();
  await list.getByText("筛选", { exact: true }).click();
  await list.getByRole("checkbox", { name: "选择当前页", exact: true }).check();
  await list.getByRole("button", { name: "分享选中接口", exact: true }).click();
  const share = page.locator("#document-share-editor");
  await share.waitFor({ state: "visible" });
  assert.match(await share.locator("[data-share-count]").innerText(), /2/);
  await share.getByRole("link", { name: "打开链接", exact: true }).waitFor();
  await share.getByRole("button", { name: "关闭", exact: true }).click();
  assert.equal(writes.length, 2);
  assert.deepEqual(
    new Set((await app.store.get(project.id)).settings.documentShares[0].refs),
    new Set(["http:read", "http:write"]),
  );

  await selectWrite.uncheck();
  assert.equal(
    await list
      .getByLabel("选择当前页")
      .evaluate((input) => input.indeterminate),
    true,
  );
  await batch.getByRole("button", { name: "修改状态", exact: true }).click();
  const status = picker.getByRole("searchbox", { name: "状态", exact: true });
  await status.fill("完成");
  assert.equal(
    await picker
      .getByRole("radio", { name: "已废弃", exact: true })
      .isVisible(),
    false,
  );
  await picker.getByRole("radio", { name: "已完成", exact: true }).check();
  await cancel.click();
  assert.equal(await selectRead.isChecked(), true);
  assert.equal(writes.length, 2);
  await batch.getByRole("button", { name: "修改状态", exact: true }).click();
  await status.press("ArrowDown");
  await picker.getByRole("radio", { name: "已完成", exact: true }).check();
  await confirm.click();
  await picker.waitFor({ state: "hidden" });
  const afterStatus = await app.store.get(project.id);
  assert.equal(
    afterStatus.requests.find(({ id }) => id === "read").statusId,
    "ready",
  );
  assert.equal(
    afterStatus.requests.find(({ id }) => id === "write").statusId || "",
    "",
  );
  assert.equal(await selectRead.isChecked(), false);
  await selectRead.check();
  assert.equal(await list.getByText("已完成", { exact: true }).count(), 1);
  assert.equal(
    await list
      .locator("[data-status-color]")
      .evaluate((dot) => getComputedStyle(dot).backgroundColor),
    "rgb(25, 151, 121)",
  );

  for (const label of ["增加标签", "移除标签"]) {
    await batch.getByRole("button", { name: label, exact: true }).click();
    assert.equal(await confirm.isDisabled(), true);
    await picker.getByRole("searchbox", { name: "标签", exact: true }).click();
    await picker.getByText("暂无数据", { exact: true }).waitFor();
    await cancel.click();
  }
  const swagger = await exportChecked("Swagger");
  assert.deepEqual(Object.keys(swagger.paths), ["/orders"]);
  assert.deepEqual(
    actions.map(([name]) => name),
    [
      "export-preview",
      "export-selection",
      "export-preview",
      "export-selection",
    ],
  );

  await selectRead.uncheck();
  await selectWrite.check();
  await batch
    .getByRole("button", { name: "移动选中接口", exact: true })
    .click();
  assert.equal(await picker.getByLabel("目标目录").inputValue(), "");
  await cancel.click();
  assert.equal(await selectWrite.isChecked(), true);
  assert.equal(
    (await app.store.get(project.id)).requests.find(({ id }) => id === "write")
      .folder,
    "业务",
  );
  await batch
    .getByRole("button", { name: "移动选中接口", exact: true })
    .click();
  await confirm.click();
  await picker.waitFor({ state: "hidden" });
  assert.equal(
    (await app.store.get(project.id)).requests.find(({ id }) => id === "write")
      .folder,
    "",
  );
  assert.equal(await batch.isVisible(), false);
  assert.equal(await list.locator("[data-directory-open]").count(), 1);

  await selectRead.check();
  await batch
    .getByRole("button", { name: "删除选中接口", exact: true })
    .click();
  await cancel.click();
  assert.equal(actions.length, 4);
  assert.equal(await selectRead.isChecked(), true);
  await batch
    .getByRole("button", { name: "删除选中接口", exact: true })
    .click();
  await confirm.click();
  await picker.waitFor({ state: "hidden" });
  assert.equal(await list.locator("[data-directory-open]").count(), 0);
  assert.deepEqual(actions.at(-1)[1].targetIds, ["read"]);
  const openTrash = page.getByRole("button", { name: "回收站", exact: true });
  await openTrash.click();
  const trash = page.locator("#empty-trash-dialog");
  await trash
    .getByRole("button", { name: "恢复 查询订单", exact: true })
    .click();
  await trash.getByRole("button", { name: "确认恢复", exact: true }).click();
  await list
    .getByRole("button", { name: "查询订单", exact: true })
    .waitFor({ state: "attached" });
  await trash.getByRole("button", { name: "关闭", exact: true }).click();

  await title.getByText("业务", { exact: true }).click({ button: "right" });
  const menu = page.locator("#api-folder-row-menu");
  await menu.getByRole("menuitem", { name: "移动至", exact: true }).click();
  await picker.getByLabel("目标目录").selectOption("归档");
  await confirm.click();
  await picker.waitFor({ state: "hidden" });
  assert.equal(
    (await app.store.get(project.id)).settings.folderDescriptions["归档/业务"],
    "**业务目录**",
  );
  assert.equal(
    await list.locator("[data-directory-open]").innerText(),
    "查询订单",
  );
  const movedFolder = page.locator('[data-tree-folder="归档/业务"] > summary');
  await movedFolder
    .getByText("业务", { exact: true })
    .click({ button: "right" });
  await menu.getByRole("menuitem", { name: "删除", exact: true }).click();
  await cancel.click();
  assert.equal(await movedFolder.count(), 1);
  await movedFolder
    .getByText("业务", { exact: true })
    .click({ button: "right" });
  await menu.getByRole("menuitem", { name: "删除", exact: true }).click();
  await confirm.click();
  await picker.waitFor({ state: "hidden" });
  assert.equal(await movedFolder.count(), 0);
  const folderBatch = (
    await app.store.get(project.id)
  ).apiResourceTrash.batches.at(-1);
  assert.deepEqual(folderBatch.selectedTargetIds, ["folder:归档/业务"]);
  assert.equal(
    folderBatch.folderSettings.folderDescriptions["归档/业务"],
    "**业务目录**",
  );
  await openTrash.click();
  await trash
    .getByRole("button", { name: "恢复 归档/业务", exact: true })
    .click();
  await trash.getByRole("button", { name: "确认恢复", exact: true }).click();
  await movedFolder.waitFor({ state: "attached" });
  await trash.getByRole("button", { name: "关闭", exact: true }).click();
  assert.equal(
    (await app.store.get(project.id)).settings.folderDescriptions["归档/业务"],
    "**业务目录**",
  );
  await movedFolder.getByText("业务", { exact: true }).click();
  await page.getByRole("button", { name: "接口列表", exact: true }).click();
  await list.getByRole("button", { name: "查询订单", exact: true }).click();
  assert.equal(await page.locator("#request-name").inputValue(), "查询订单");
  await page
    .locator('[data-tree-folder="归档/推送"] > summary')
    .getByText("推送", { exact: true })
    .click();
  await page.getByRole("button", { name: "接口列表", exact: true }).click();
  await list.getByText("筛选", { exact: true }).click();
  await list.getByRole("button", { name: "添加条件", exact: true }).click();
  await list.getByLabel("筛选字段").selectOption("method");
  await list.getByText("请选择选项", { exact: true }).click();
  await list.getByRole("checkbox", { name: "SSE", exact: true }).check();
  assert.equal(
    await list.locator("[data-directory-open]").innerText(),
    "订单推送",
  );
  await list.getByRole("checkbox", { name: "HTTP", exact: true }).check();
  assert.equal(await list.locator("[data-directory-open]").count(), 2);
  await list.locator("[data-directory-filter-picker] > summary > svg").click();
  await list.getByRole("button", { name: "清空条件", exact: true }).click();
  await list.getByText("筛选", { exact: true }).click();
  await list.getByLabel("选择当前页").check();
  await batch
    .getByRole("button", { name: "移动选中接口", exact: true })
    .click();
  await confirm.click();
  await picker.waitFor({ state: "hidden" });
  const afterMixedMove = await app.store.get(project.id);
  assert.equal(
    afterMixedMove.protocols.find(({ id }) => id === "stream").folder,
    "",
  );
  assert.equal(
    afterMixedMove.requests.find(({ id }) => id === "stream-poll").folder,
    "",
  );
  assert.equal(
    afterMixedMove.requests.find(({ id }) => id === "read").folder,
    "归档/业务/订单",
  );
  assert.equal(await list.locator("[data-directory-open]").count(), 0);
  const nav = page.getByRole("navigation", { name: "工作区导航" });
  await nav.getByRole("button", { name: "配置", exact: true }).click();
  await page.getByRole("button", { name: "接口状态", exact: true }).click();
  const statuses = page.locator(".interface-status-page");
  const newStatus = statuses.getByRole("button", { name: "新建", exact: true });
  const name = statuses.getByRole("textbox", { name: "状态名称", exact: true });
  assert.equal(
    await statuses
      .getByRole("button", { name: "删除 开发中", exact: true })
      .isDisabled(),
    true,
  );
  const beforeStates = writes.length;
  await newStatus.click();
  await name.fill("未保存的状态");
  await name.press("Escape");
  assert.equal(await name.isVisible(), false);
  assert.equal(writes.length, beforeStates);
  await newStatus.click();
  assert.equal(await name.inputValue(), "");
  await name.fill("待审阅");
  await statuses.getByLabel("状态颜色").fill("#1d8792");
  await name.press("Enter");
  const defaultStatus = statuses.getByRole("button", {
    name: "将 待审阅 设为默认状态",
    exact: true,
  });
  await defaultStatus.waitFor();
  await defaultStatus.click();
  const protectedStatus = statuses.getByRole("button", {
    name: "删除 待审阅",
    exact: true,
  });
  await page
    .locator(
      '[data-interface-status-remove][disabled][aria-label="删除 待审阅"]',
    )
    .waitFor();
  const defaultId = await protectedStatus.getAttribute(
    "data-interface-status-remove",
  );
  const removeReady = statuses.getByRole("button", {
    name: "删除 已完成",
    exact: true,
  });
  await removeReady.click();
  await cancel.click();
  assert.equal(
    (await app.store.get(project.id)).requests.find(({ id }) => id === "read")
      .statusId,
    "ready",
  );
  await removeReady.click();
  await confirm.click();
  await picker.waitFor({ state: "hidden" });
  const configured = await app.store.get(project.id);
  assert.deepEqual(
    configured.settings.statuses.find(({ isDefault }) => isDefault),
    {
      id: defaultId,
      name: "待审阅",
      color: "#1d8792",
      isDefault: true,
    },
  );
  assert.equal(
    configured.requests.find(({ id }) => id === "read").statusId,
    defaultId,
  );
  await nav.getByRole("button", { name: "APIs", exact: true }).click();
  await movedFolder.getByText("业务", { exact: true }).click();
  await page.getByRole("button", { name: "接口列表", exact: true }).click();
  await selectRead.check();
  await batch.getByRole("button", { name: "修改状态", exact: true }).click();
  await status.click();
  await picker.getByRole("radio", { name: "待审阅", exact: true }).waitFor();
  assert.equal(
    await picker.getByRole("radio", { name: "已完成", exact: true }).count(),
    0,
  );
  await cancel.click();
  await page.locator("#add-request").click();
  await page.locator("#new-request").click();
  assert.equal(await page.locator("#request-status").inputValue(), defaultId);
  assert.deepEqual(errors, []);
  assert.deepEqual(blocked, []);
  console.log("DIRECTORY_WORKSPACE_UI_PASS");
} finally {
  await browser?.close();
  await app?.close();
  await rm(fixtureRoot, { recursive: true, force: true });
}
