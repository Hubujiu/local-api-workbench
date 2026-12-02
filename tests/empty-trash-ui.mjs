import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../src/server.mjs";
import { normalizeRequest } from "../src/core.mjs";

const { chromium } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT_PACKAGE || "playwright",
);
const root = await mkdtemp(join(tmpdir(), "workbench-empty-trash-"));
let app, browser;
try {
  app = await createApp({ root, port: 0 });
  const project = await app.store.create("默认项目");
  project.requests.push(
    normalizeRequest({
      id: "verification",
      name: "Verification",
      url: "http://127.0.0.1:1/verification",
    }),
  );
  await app.store.save(project);
  const baseline = await app.store.get(project.id);
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    headless: true,
  });
  const origin = new URL(app.launchUrl).origin;
  const blocked = [],
    errors = [],
    reads = [],
    metrics = {};
  async function start(id, allowPurge = false) {
    const page = await browser.newPage({
      viewport: { width: 1363, height: 1023 },
      deviceScaleFactor: 1,
      locale: "zh-CN",
    });
    page.setDefaultTimeout(7500);
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript((id) => {
      localStorage.setItem("theme", "light");
      sessionStorage.setItem("project", id);
    }, id);
    await page.route("**/*", async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (
        allowPurge &&
        req.method() === "POST" &&
        url.origin === origin &&
        url.pathname === "/api/projects/" + id + "/api-resource-purge"
      )
        return route.continue();
      if (url.origin !== origin || req.method() !== "GET") {
        blocked.push([req.method(), url.pathname]);
        return route.abort();
      }
      if (url.pathname.startsWith("/api/projects")) reads.push(url.pathname);
      return route.continue();
    });
    await page.goto(app.launchUrl);
    return page;
  }
  const page = await start(project.id);
  const trash = page.locator('.rail [data-page="trash"]');
  const history = page.locator('.rail [data-page="history"]');
  const historyReload = page.locator("#history-project-reload");
  const dialog = page.locator("#empty-trash-dialog");
  const close = dialog.getByRole("button", { name: "关闭", exact: true });
  const prefix = process.env.EMPTY_TRASH_CAPTURE_PREFIX;
  const capture = async (state) => {
    metrics[state] = await dialog.boundingBox();
    if (!prefix) return;
    await page.mouse.move(800, 86);
    await page.screenshot({
      path: `${prefix}-${state}.png`,
      ...(state === "desktop"
        ? { clip: { x: 0, y: 0, width: 1363, height: 980 } }
        : {}),
      caret: "hide",
      animations: "disabled",
    });
  };
  await history.click();
  await historyReload.waitFor();
  const originalReads = [...reads];
  await trash.click();
  await dialog.getByText("暂无可在此恢复的接口或归档项目").waitFor();
  assert.equal(await history.getAttribute("aria-current"), "page");
  assert.equal(await dialog.getByRole("button").count(), 1);
  await capture("desktop");
  console.log("Trash geometry", JSON.stringify(metrics.desktop));
  assert.deepEqual(metrics.desktop, {
    x: 281.5,
    y: 282,
    width: 800,
    height: 459,
  });
  await close.click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await historyReload.isVisible(), true);
  assert.equal(
    await trash.evaluate((node) => node === document.activeElement),
    true,
  );
  assert.deepEqual(reads, originalReads);
  await trash.press("Enter");
  await close.waitFor();
  await page.setViewportSize({ width: 430, height: 740 });
  await capture("narrow");
  assert.equal(metrics.narrow.width, 406);
  assert.equal(
    await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth),
    true,
  );
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 1363, height: 1023 });
  await page.locator('.rail [data-page="apis"]').click();
  await page.locator("#request-name").fill("Unsaved synthetic draft");
  await trash.press("Enter");
  assert.equal(
    await close.evaluate((node) => node === document.activeElement),
    true,
  );
  await page.keyboard.press("Control+s");
  await page.keyboard.press("Control+Enter");
  assert.equal(await dialog.isVisible(), true);
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.equal(
    await page.locator("#request-name").inputValue(),
    "Unsaved synthetic draft",
  );
  assert.match(await page.locator("#saved-state").innerText(), /未保存/);
  assert.deepEqual(reads, originalReads);
  assert.deepEqual(await app.store.get(project.id), baseline);

  // Pre-seed independent legitimate records; the browser never restores or deletes them.
  const second = await app.store.create("Synthetic legacy rows");
  const archived = await app.store.create("Archived synthetic project");
  second.requests.push({
    ...normalizeRequest({
      id: "soft-deleted",
      name: "Soft-deleted synthetic request",
    }),
    deletedAt: "2026-11-21T04:00:00.000Z",
  });
  archived.archived = true;
  await app.store.save(second);
  await app.store.save(archived);
  const prior = await Promise.all(
    [second, archived].map(({ id }) => app.store.get(id)),
  );
  const other = await start(second.id);
  await other.locator('.rail [data-page="trash"]').click();
  const existing = other.locator("#empty-trash-dialog");
  assert.equal(await existing.isVisible(), true);
  await existing.getByRole("heading", { name: "回收站" }).waitFor();
  assert.equal(
    await existing.locator('[data-restore="soft-deleted"]').innerText(),
    "恢复",
  );
  assert.equal(await existing.locator("[data-restore-project]").count(), 1);
  await existing
    .getByText("Soft-deleted synthetic request", { exact: true })
    .waitFor();
  await existing
    .getByText("Archived synthetic project", { exact: true })
    .waitFor();
  const search = existing.getByRole("searchbox", { name: "搜索回收站" });
  const selectAll = existing.getByRole("checkbox", { name: "全选本页" });
  const selected = existing.locator("#trash-selection-count");
  await search.fill("soft-deleted");
  assert.equal(
    await existing.getByText("Archived synthetic project").count(),
    0,
  );
  await selectAll.check();
  assert.equal(await selected.innerText(), "已选 1 项");
  await search.fill("archived");
  assert.equal(await selectAll.isChecked(), false);
  await selectAll.check();
  const bulk = existing.getByRole("button", { name: "恢复所选" });
  await bulk.click();
  const cancel = existing.getByRole("button", { name: "取消", exact: true });
  assert.equal(
    await cancel.evaluate((node) => node === document.activeElement),
    true,
  );
  await existing.getByText("将逐项恢复选中的 2 项资源。").waitFor();
  await other.keyboard.press("Escape");
  assert.equal(
    await bulk.evaluate((node) => node === document.activeElement),
    true,
  );
  assert.equal(await search.inputValue(), "archived");
  assert.equal(await selected.innerText(), "已选 2 项");
  await search.clear();
  assert.equal(await selectAll.isChecked(), true);
  assert(await existing.getByRole("button", { name: "彻底删除" }).isEnabled());
  assert(
    await existing.getByRole("button", { name: "清空回收站" }).isEnabled(),
  );
  if (prefix)
    await other.screenshot({
      path: prefix + "-legacy-populated.png",
      clip: { x: 0, y: 0, width: 1363, height: 980 },
      animations: "disabled",
    });
  await other.keyboard.press("Escape");
  await existing.waitFor({ state: "hidden" });

  assert.deepEqual(
    await Promise.all([second, archived].map(({ id }) => app.store.get(id))),
    prior,
  );
  const disposable = await app.store.create("Purge selection test");
  disposable.requests = [
    normalizeRequest({ id: "active", name: "Preserved active request" }),
    ...Array.from({ length: 12 }, (_, i) => ({
      ...normalizeRequest({
        id: "trash-" + i,
        name: "Disposable " + String(i).padStart(2, "0"),
      }),
      deletedAt: "2026-12-01T00:00:00.000Z",
    })),
  ];
  await app.store.save(disposable);
  const purgePage = await start(disposable.id, true);
  await purgePage.setViewportSize({ width: 430, height: 740 });
  const editor = purgePage.locator("#request-name");
  await editor.fill("Preserved unsaved draft");
  await purgePage.locator('.rail [data-page="trash"]').click();
  const bin = purgePage.locator("#empty-trash-dialog");
  const permanent = bin.getByRole("button", { name: "彻底删除", exact: true });
  const clear = bin.getByRole("button", { name: "清空回收站" });
  assert.equal(await permanent.isDisabled(), true);
  assert.equal(await clear.isEnabled(), true);
  await bin.getByRole("checkbox", { name: "选择 Disposable 00" }).check();
  await bin.getByRole("button", { name: "下一页" }).click();
  await bin.getByRole("checkbox", { name: "选择 Disposable 11" }).check();
  await bin.getByRole("searchbox").fill("Disposable 07");
  const beforePurge = await app.store.get(disposable.id);
  await permanent.click();
  const ok = bin.getByRole("button", { name: "确定", exact: true });
  await bin.getByRole("heading", { name: "是否确定删除？" }).waitFor();
  assert.equal(await ok.evaluate((n) => n === document.activeElement), true);
  await bin
    .getByText("将彻底删除当前项目选中的 2 项资源。此操作不可撤销。")
    .waitFor();
  if (prefix)
    await purgePage.screenshot({ path: prefix + "-selected-confirm.png" });
  await purgePage.keyboard.press("Escape");
  assert.equal(
    await permanent.evaluate((n) => n === document.activeElement),
    true,
  );
  assert.deepEqual(await app.store.get(disposable.id), beforePurge);
  await permanent.click();
  await ok.click();
  await bin.getByText("已选 0 项").waitFor();
  await bin.getByText("已彻底删除 2 项").waitFor();
  const selectedResult = await app.store.get(disposable.id);
  assert.deepEqual(
    selectedResult.requests.filter((r) => r.deletedAt).map((r) => r.id),
    Array.from({ length: 10 }, (_, i) => "trash-" + (i + 1)),
  );
  await clear.click();
  await bin.getByRole("heading", { name: "确定清空吗？" }).waitFor();
  await bin
    .getByText("将彻底删除当前项目回收站内全部 10 项资源。此操作不可撤销。")
    .waitFor();
  await bin.getByRole("button", { name: "取消", exact: true }).click();
  assert.equal(await clear.evaluate((n) => n === document.activeElement), true);
  assert.deepEqual(await app.store.get(disposable.id), selectedResult);
  await clear.click();
  if (prefix)
    await purgePage.screenshot({ path: prefix + "-clear-confirm.png" });
  await ok.click();
  await clear.waitFor({ state: "visible" });
  await purgePage.waitForFunction(
    () => document.querySelector("#trash-clear")?.disabled,
  );
  await bin.getByText("当前项目回收站已清空").waitFor();
  await bin.getByRole("searchbox").clear();
  await bin.getByText("Archived synthetic project", { exact: true }).waitFor();
  assert.equal(await clear.isDisabled(), true);
  assert.equal(await permanent.isDisabled(), true);
  await bin.getByRole("button", { name: "关闭", exact: true }).click();
  assert.equal(await editor.inputValue(), "Preserved unsaved draft");
  const afterPurge = await app.store.get(disposable.id);
  assert.deepEqual(
    afterPurge.requests.map((r) => [r.id, r.name]),
    [["active", "Preserved active request"]],
  );
  assert.deepEqual(await app.store.get(archived.id), prior[1]);
  assert.deepEqual(await app.store.get(second.id), prior[0]);
  assert.deepEqual(blocked, []);
  assert.deepEqual(errors, []);
  if (prefix)
    await writeFile(
      prefix + ".json",
      JSON.stringify({ metrics, errors, blocked }, null, 2) + "\n",
    );
  console.log(
    "EMPTY_TRASH_UI_PASS history-overlay/keyboard/430/draft/no-project-read-or-write/legacy-restore-controls/paged-selection/scoped-purge-and-clear",
  );
} finally {
  await browser?.close();
  await app?.close();
  await rm(root, { recursive: true, force: true });
}
