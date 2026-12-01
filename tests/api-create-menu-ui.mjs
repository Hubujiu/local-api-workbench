import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../src/server.mjs";
import { normalizeRequest } from "../src/core.mjs";
import { assertGraphQLBadge } from "./helpers/graphql-badge-ui.mjs";

const { chromium } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT_PACKAGE || "playwright",
);
const evidence = process.env.API_CREATE_EVIDENCE;
const root = await mkdtemp(join(tmpdir(), "workbench-api-create-"));
const app = await createApp({ root, port: 0 });
let browser;
try {
  let project = await app.store.create("默认项目");
  project.requests = [
    normalizeRequest({
      id: "fixture",
      name: "Verification",
      method: "GET",
      url: "http://127.0.0.1:38982/no-send",
    }),
    normalizeRequest({
      id: "other",
      name: "Trash Visual Fixture",
      method: "POST",
    }),
  ];
  project.documents = [
    { id: "notes", title: "本地说明", content: "# 合成 Markdown" },
  ];
  project.folders = ["示例接口"];
  project.protocols = [
    {
      id: "existing",
      name: "Existing WS definition",
      type: "websocket",
      url: "ws://127.0.0.1:38982/never-connect",
    },
  ];
  project = await app.store.save(project);
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    headless: true,
  });
  const page = await browser.newPage({
    viewport: { width: 1363, height: 1023 },
    deviceScaleFactor: 1,
  });
  const origin = new URL(app.launchUrl).origin,
    blocked = [],
    errors = [];
  page.on("pageerror", () => errors.push("pageerror"));
  await page.route("**/*", (route) => {
    const req = route.request(),
      u = new URL(req.url());
    if (u.origin === origin && req.method() === "GET" && u.pathname !== "/mcp")
      return route.continue();
    blocked.push(req.method());
    return route.abort();
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        async readText() {
          return "";
        },
      },
    });
  });
  await page.goto(app.launchUrl);
  await page.waitForFunction(
    (id) =>
      document.querySelector("#project-select option[selected]")?.value === id,
    project.id,
  );
  const trigger = page.locator("#add-request");
  const bottomTrigger = page.locator(".tree-create > summary");
  const panel = page.getByRole("region", {
    name: "新建或导入项目内容",
    exact: true,
  });
  const tile = (name) => panel.getByRole("button", { name, exact: true });
  const focused = (locator) =>
    locator.evaluate((node) => node === document.activeElement);
  const open = async () => {
    await trigger.press("Space");
    await panel.waitFor();
    assert.equal(await trigger.getAttribute("aria-expanded"), "true");
    assert(await focused(tile("HTTP")));
  };
  const close = async () => {
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "hidden" });
    assert.equal(await trigger.getAttribute("aria-expanded"), "false");
    assert(await focused(trigger));
  };
  const capture = async (name) => {
    if (!evidence) return;
    await mkdir(evidence, { recursive: true });
    const desktop = page.viewportSize().width === 1363;
    await page.screenshot({
      path: join(evidence, "api-create-" + name + ".png"),
      ...(desktop ? { clip: { x: 0, y: 0, width: 1363, height: 580 } } : {}),
      caret: "hide",
    });
  };
  const boxes = async () => ({
    panel: await panel.boundingBox(),
    trigger: await trigger.boundingBox(),
    http: await tile("HTTP").boundingBox(),
    sse: await tile("Event Stream Request").boundingBox(),
    folder: await tile("目录").boundingBox(),
  });
  const tabCount = await page.locator(".tab-scroll .tab-switch").count();
  await trigger.click();
  await panel.waitFor();
  assert.equal(await page.locator(".tab-scroll .tab-switch").count(), tabCount);
  await trigger.click();
  await panel.waitFor({ state: "hidden" });
  await bottomTrigger.press("Enter");
  await panel.waitFor();
  assert.equal(await bottomTrigger.getAttribute("aria-expanded"), "true");
  assert.equal(await trigger.getAttribute("aria-expanded"), "false");
  await page.keyboard.press("Escape");
  await panel.waitFor({ state: "hidden" });
  assert(await focused(bottomTrigger));

  await open();
  const desktop = await boxes();
  console.log("API_CREATE_MENU", "desktop", JSON.stringify(desktop));
  await page.mouse.move(950, 560);
  await capture("desktop");
  assert.ok(
    Math.abs(
      desktop.panel.x +
        desktop.panel.width / 2 -
        desktop.trigger.x -
        desktop.trigger.width / 2,
    ) <= 1,
  );
  assert.equal(
    desktop.panel.y - desktop.trigger.y - desktop.trigger.height,
    12,
  );
  assert.equal(Math.round(desktop.panel.width), 446);
  assert.equal(Math.round(desktop.http.height), 40);
  assert.equal(
    Math.round(desktop.sse.x - desktop.http.x - desktop.http.width),
    8,
  );
  assert.equal(Math.round(desktop.folder.width), 420);
  assert.equal(await tile("GraphQL").count(), 1);
  assert.match(await tile("GraphQL").innerText(), /GraphQL/);
  await tile("HTTP").press("Tab");
  assert(await focused(tile("Event Stream Request")));
  await close();
  const addFromTabs = page.locator("#tab-add");
  await addFromTabs.press("Enter");
  await panel.waitFor();
  assert.equal(await addFromTabs.getAttribute("aria-expanded"), "true");
  await page.keyboard.press("Escape");
  assert(await focused(addFromTabs));
  const activate = async (label) => {
    await open();
    await tile(label).press("Enter");
    await panel.waitFor({ state: "hidden" });
  };
  const dialog = page.locator("#dialog");
  const closeDialog = async () => {
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert(await focused(trigger));
  };
  await activate("目录");
  await page.locator(".tab.selected").getByText("未命名目录").waitFor();
  await page.getByRole("button", { name: "目录设置", exact: true }).waitFor();
  assert(await dialog.isHidden());
  await activate("Markdown");
  await page.locator(".tab.selected").getByText("未命名Markdown文档").waitFor();
  await page.locator("#workspace-document-text").waitFor();
  assert(await focused(page.locator("#workspace-document-text")));
  assert(await dialog.isHidden());
  await activate("cURL导入");
  const curlEditor = dialog.getByRole("textbox", { name: "cURL 命令" });
  assert(await focused(curlEditor));
  assert.equal(await dialog.locator("#import-mode").count(), 0);
  await dialog.getByRole("button", { name: "导入", exact: true }).click();
  await page
    .getByRole("alert")
    .getByText("请粘贴有效的 cURL 命令", { exact: true })
    .waitFor();
  await closeDialog();

  await activate("粘贴接口/文本");
  await page
    .getByRole("alert")
    .getByText("剪贴板中暂无任何内容", { exact: true })
    .waitFor();
  assert(await dialog.isHidden());

  await activate("其他文件导入");
  await page
    .getByRole("heading", { name: "导入项目（手动）", exact: true })
    .waitFor();
  assert(
    await page
      .locator('[data-settings-anchor="settings-import"][aria-current="page"]')
      .isVisible(),
  );
  assert(await dialog.isHidden());
  await page.locator('.rail [data-page="apis"]').press("Enter");
  for (const [label, tabName, send] of [
    ["WebSocket", /未命名WS连接/, "连接"],
    ["TCP客户端", /未命名TCP客户端/, null],
    ["Event Stream Request", /未命名事件流/, "发送"],
  ]) {
    await activate(label);
    await page.locator(".tab.selected").getByText(tabName).waitFor();
    const address = page.locator('[data-wire-field="address"]');
    assert.equal(await address.inputValue(), "");
    assert(await focused(address));
    if (send)
      assert.equal(await page.locator("#wire-send").textContent(), send);
    else {
      await page.locator("#wire-new-method").click();
      await page
        .locator(".tab.selected")
        .getByText(/未命名TCP方法/)
        .waitFor();
    }
  }
  await activate("gRPC");
  await dialog.locator("#new-grpc-address").waitFor();
  await dialog.locator("#dialog-save").click();
  await dialog.locator("#new-grpc-proto").waitFor();
  await closeDialog();
  await activate("Socket.IO");
  await page.locator("#socketio-workbench").waitFor();
  await page
    .locator(".tab.selected")
    .getByText(/未命名Socket.IO会话/)
    .waitFor();
  await page.setViewportSize({ width: 430, height: 760 });
  await open();
  const narrow = await boxes();
  console.log("API_CREATE_MENU", "narrow", JSON.stringify(narrow));
  assert(narrow.panel.x >= 12 && narrow.panel.x + narrow.panel.width <= 418);
  assert(narrow.panel.y >= 12 && narrow.panel.y + narrow.panel.height <= 748);
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    430,
  );
  await capture("narrow");
  await close();
  const previousTabs = await page.locator(".tab-scroll .tab-switch").count();
  await activate("HTTP");
  assert.equal(await page.locator("#saved-state").textContent(), "● 未保存");
  assert.equal(
    await page.locator(".tab-scroll .tab-switch").count(),
    previousTabs + 1,
  );
  assert.equal(await page.locator("#method").inputValue(), "POST");
  assert.equal(await page.locator("#url").inputValue(), "");
  await activate("GraphQL");
  const graphql = page.getByRole("region", { name: "GraphQL 请求编辑" });
  await graphql.waitFor();
  assert(await focused(graphql.getByRole("textbox", { name: "Query" })));
  assert.equal(await page.locator("#method").inputValue(), "POST");
  assert.equal(await page.locator("#method").isDisabled(), true);
  assert.equal(await page.locator("#url").inputValue(), "");
  await assertGraphQLBadge(page.locator(".tab.selected .tab-switch"));
  const after = await app.store.get(project.id);
  assert.equal(after.configRevision, project.configRevision);
  assert.deepEqual(after.requests, project.requests);
  assert.deepEqual(after.documents, project.documents);
  assert.deepEqual(blocked, []);
  assert.deepEqual(errors, []);
  console.log(
    "API_CREATE_MENU_UI_PASS desktop/narrow/keyboard/real-actions/cancel/no-writes/no-dispatch",
  );
} finally {
  await browser?.close();
  await app.close();
  await rm(root, { recursive: true, force: true });
}
