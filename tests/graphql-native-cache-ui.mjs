import { chromiumExecutable } from "./helpers/chromium-executable.mjs";
import assert from "node:assert/strict";
import { EventEmitter, once } from "node:events";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, _electron as electron } from "playwright";
import { desktopLayout } from "../desktop/build-layout.mjs";
import { Store } from "../src/runtime.mjs";
import { createApp } from "../src/server.mjs";

const root = await mkdtemp(join(tmpdir(), "workbench-graphql-native-ui-"));
const desktop = process.argv.includes("--desktop");
const scalar = (name) => ({ kind: "SCALAR", name });
const widget = {
  kind: "OBJECT",
  name: "Widget",
  fields: [{ name: "count", type: scalar("Int"), args: [] }],
};
const query = {
  kind: "OBJECT",
  name: "Query",
  fields: [
    {
      name: "widget",
      type: { kind: "OBJECT", name: widget.name },
      args: [
        {
          name: "id",
          type: { kind: "NON_NULL", name: null, ofType: scalar("ID") },
        },
      ],
    },
  ],
};
const fixture = {
  target_id: "graphql-fixture",
  target_type: "graphql",
  project_id: "native-graphql",
  parent_id: "0",
  name: "GraphQL fixture",
  request: {
    body: {
      query_schema: {
        queries: query,
        objects: { Widget: widget },
        scalars: { Int: scalar("Int"), ID: scalar("ID") },
        directives: {},
        enums: {},
        inputObjects: {},
        interfaces: {},
        mutations: {},
        subscriptions: {},
        unions: {},
      },
      query_list: [
        {
          param_id: "first",
          name: "Widget acceptance",
          query:
            "query WidgetAcceptance($id: ID!) { widget(id: $id) { count } }",
          variables: '{"id":"fixture"}',
          response: {
            mode: "json",
            raw: '{ "data": { "widget": { "count": 5 } } }',
            raw_parameter: [],
            raw_schema: { type: "object" },
          },
        },
        {
          param_id: "second",
          name: "Readiness acceptance",
          query: "query Readiness { readiness }",
          variables: "",
        },
      ],
    },
  },
};
const observed = [];
const peerEvents = new EventEmitter();
let hold = false;
const peer = createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const { query: operation } = JSON.parse(Buffer.concat(chunks).toString());
  const introspection = operation.includes("__schema");
  observed.push({ method: req.method, introspection });
  peerEvents.emit("request");
  if (hold) {
    res.on("close", () => peerEvents.emit("canceled"));
    return;
  }
  res.setHeader("content-type", "application/json");
  if (introspection) {
    const fields = [
      ...query.fields,
      { name: "readiness", type: scalar("String"), args: [] },
    ];
    res.end(
      JSON.stringify({
        data: {
          __schema: {
            queryType: { name: query.name },
            mutationType: null,
            subscriptionType: null,
            types: [
              { ...query, fields },
              widget,
              scalar("Int"),
              scalar("ID"),
              scalar("String"),
            ],
            directives: [],
          },
        },
      }),
    );
  } else res.end('{"data":{"widget":{"count":7}}}');
});
peer.listen(0, "127.0.0.1");
await once(peer, "listening");

let app, browser, host, child, exited;
try {
  const source = process.env.GRAPHQL_NATIVE_CACHE_CLIPBOARD
    ? JSON.parse(
        await readFile(process.env.GRAPHQL_NATIVE_CACHE_CLIPBOARD, "utf8"),
      )
    : fixture;
  source.url = `http://127.0.0.1:${peer.address().port}/graphql`;
  const [first, second] = source.request.body.query_list;
  let page;
  if (desktop) {
    host = await electron.launch({
      executablePath: desktopLayout().executable,
      env: { ...process.env, LOCAL_API_DESKTOP_DATA: root },
    });
    child = host.process();
    exited = once(child, "exit");
    page = await host.firstWindow();
    await host.evaluate(
      ({ clipboard }, text) => clipboard.writeText(text),
      JSON.stringify(source),
    );
  } else {
    app = await createApp({ root, port: 0 });
    browser = await chromium.launch({
      executablePath: chromiumExecutable,
      headless: true,
    });
    page = await browser.newPage({
      viewport: { width: 1363, height: 1000 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    await page.goto(app.launchUrl);
    await page.evaluate(
      (text) => navigator.clipboard.writeText(text),
      JSON.stringify(source),
    );
  }
  page.setDefaultTimeout(10000);
  await page.locator("#add-request").click();
  await page.locator("#new-folder").click();
  const name = "GraphQL isolated import";
  const folder = page.getByRole("region", { name: "目录 工作区", exact: true });
  await folder.getByRole("textbox", { name: "名称", exact: true }).fill(name);
  await folder.getByRole("button", { name: "保存", exact: true }).click();
  await page
    .locator(`[data-tree-folder="${name}"] > summary`)
    .getByText(name, { exact: true })
    .click({ button: "right" });
  await page
    .locator("#api-folder-row-menu")
    .getByRole("menuitem", { name: "粘贴接口/文本", exact: true })
    .click();
  const entry = page
    .locator("#tree [data-request]")
    .filter({ hasText: source.name });
  const open = async () => {
    await entry.click();
    if (await page.locator("#graphql-design-debug").isVisible())
      await page.locator("#graphql-design-debug").click();
    await page.locator("#graphql-query").waitFor();
  };
  await open();
  const directory = page.locator(".graphql-schema-directory");
  const fields = directory.locator("#graphql-schema-types");
  await fields.getByText("widget", { exact: true }).click();
  await fields.getByText("count", { exact: true }).waitFor();
  await directory
    .getByRole("searchbox", { name: "搜索字段", exact: true })
    .fill("count");
  assert.equal(await fields.getByText("readiness", { exact: true }).count(), 0);
  await fields.getByText("count", { exact: true }).waitFor();
  assert.deepEqual(observed, []);

  const refreshed = directory.locator("#graphql-schema-refresh");
  hold = true;
  const wire = once(peerEvents, "request", {
    signal: AbortSignal.timeout(8000),
  });
  await refreshed.click();
  await wire;
  const canceled = once(peerEvents, "canceled", {
    signal: AbortSignal.timeout(8000),
  });
  await directory.locator("#graphql-schema-cancel").click();
  await canceled;
  await directory.getByText("已取消获取 Schema。", { exact: true }).waitFor();
  await fields.getByText("count", { exact: true }).waitFor();
  hold = false;
  await refreshed.click();
  await directory
    .getByText("已更新 GraphQL Schema。", { exact: true })
    .waitFor();
  assert.equal(
    await refreshed.evaluate((el) => el === document.activeElement),
    true,
  );
  await fields.getByText("readiness", { exact: true }).waitFor();
  const queryEditor = page.locator("#graphql-query");
  const readiness = fields.getByRole("checkbox", {
    name: "选择字段 readiness",
    exact: true,
  });
  await readiness.check();
  assert.match(
    await queryEditor.inputValue(),
    /query Query\(\$id: ID!\)\s*\{\s*readiness\s*\}/,
  );
  await readiness.uncheck();
  assert.equal(
    (await queryEditor.inputValue()).trim(),
    "query Query($id: ID!)",
  );
  await readiness.check();
  await fields
    .getByRole("checkbox", { name: "选择字段 widget", exact: true })
    .check();
  const chosen = await queryEditor.inputValue();
  assert.match(chosen, /widget\s*\{\s*count/);
  const parameters = fields.getByRole("button", {
    name: "字段参数 widget",
    exact: true,
  });
  const filters = page.getByRole("dialog", {
    name: "GraphQL 字段参数",
    exact: true,
  });
  const id = filters.locator("[data-graphql-schema-argument='0']");
  await parameters.click();
  assert.equal(await id.evaluate((el) => el === document.activeElement), true);
  await id.fill("$id");
  await page.keyboard.press("Escape");
  await filters.waitFor({ state: "hidden" });
  assert.equal(await queryEditor.inputValue(), chosen);
  assert.equal(
    await parameters.evaluate((el) => el === document.activeElement),
    true,
  );
  await parameters.click();
  await id.fill("$id");
  await filters.getByRole("button", { name: "确定", exact: true }).click();
  await filters.waitFor({ state: "hidden" });
  assert.match(await queryEditor.inputValue(), /widget\(id: \$id\)/);
  await readiness.uncheck();
  assert.doesNotMatch(await queryEditor.inputValue(), /readiness/);
  await page.locator("#graphql-apply").click();
  assert.deepEqual(
    JSON.parse(await page.locator("#graphql-variables").inputValue()),
    JSON.parse(first.variables),
  );
  if (process.env.GRAPHQL_SCHEMA_CACHE_SCREENSHOT)
    await page.screenshot({
      path: process.env.GRAPHQL_SCHEMA_CACHE_SCREENSHOT,
    });

  const store = app?.store ?? new Store(join(root, "projects"));
  const [stored] = await store.list();
  assert.equal((await store.get(stored.id)).history.length, 0);
  const dialog = page.getByRole("dialog", {
    name: "GraphQL 响应示例",
    exact: true,
  });
  const body = dialog.locator("#graphql-example-body");
  const openExample = async (row) => {
    await page.locator(`[data-graphql-query-menu="${row.param_id}"]`).click();
    await page
      .getByRole("menuitem", { name: "编辑响应示例", exact: true })
      .click();
    await dialog.locator("#graphql-example-show-body").click();
  };
  await openExample(first);
  assert.equal(await body.inputValue(), first.response.raw);
  await body.fill('{"discarded":true}');
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await page.locator("#send").click();
  await page
    .locator("#http-response-text")
    .getByText('"count"', { exact: true })
    .waitFor();
  await page.locator(".http-response-to-example > summary").click();
  await page.locator(`[data-capture-example="${second.param_id}"]`).click();
  await dialog.locator("#graphql-example-show-body").click();
  assert.equal(JSON.parse(await body.inputValue()).data.widget.count, 7);
  await dialog.getByRole("button", { name: "确定", exact: true }).click();
  await dialog.waitFor({ state: "hidden" });
  const saving = page.waitForResponse(
    (r) =>
      r.request().method() === "PUT" &&
      r.url().includes("/api/projects/") &&
      r.ok(),
  );
  await page.keyboard.press("Control+s");
  await saving;
  await page.reload();
  await open();
  await fields.getByText("readiness", { exact: true }).waitFor();
  await openExample(first);
  assert.equal(await body.inputValue(), first.response.raw);
  await page.keyboard.press("Escape");
  await openExample(second);
  assert.equal(JSON.parse(await body.inputValue()).data.widget.count, 7);
  await page.keyboard.press("Escape");
  await page
    .locator(`[data-tree-folder="${name}"] > summary`)
    .getByText(name, { exact: true })
    .click();
  await page.getByRole("button", { name: "接口列表", exact: true }).click();
  const list = page.getByRole("region", { name: "目录接口列表" });
  const selected = list.getByLabel("选择 " + source.name, { exact: true });
  const exportButton = list.getByRole("button", {
    name: "导出选中接口",
    exact: true,
  });
  const exportDialog = page.getByRole("dialog", { name: "导出", exact: true });
  const copyDialog = page.getByRole("dialog", {
    name: "复制 GraphQL 接口",
    exact: true,
  });
  const readClipboard = () =>
    host
      ? host.evaluate(({ clipboard }) => clipboard.readText())
      : page.evaluate(() => navigator.clipboard.readText());
  const reviewCopy = async () => {
    await exportButton.click();
    await exportDialog
      .getByRole("radio", { name: "Apipost 剪贴板", exact: true })
      .check();
    await exportDialog
      .getByRole("button", { name: "确定复制", exact: true })
      .click();
    await copyDialog.waitFor();
  };
  await selected.check();
  const oldClipboard = await readClipboard();
  await reviewCopy();
  await page.keyboard.press("Escape");
  await copyDialog.waitFor({ state: "hidden" });
  assert.equal(await readClipboard(), oldClipboard);
  assert.equal(await selected.isChecked(), true);
  assert.equal(
    await exportButton.evaluate((el) => el === document.activeElement),
    true,
  );
  await reviewCopy();
  await copyDialog
    .getByRole("button", { name: "确定复制", exact: true })
    .click();
  await copyDialog.waitFor({ state: "hidden" });
  const copied = await readClipboard();
  const { query_list, query_schema } = JSON.parse(copied).request.body;
  assert.deepEqual(
    query_list.map(({ name }) => name),
    [first.name, second.name],
  );
  assert.match(query_list[0].query, /widget\(id: \$id\)/);
  assert.deepEqual(
    JSON.parse(query_list[0].variables),
    JSON.parse(first.variables),
  );
  assert.equal(query_list[0].response.raw, first.response.raw);
  assert.equal(JSON.parse(query_list[1].response.raw).data.widget.count, 7);
  assert.equal(
    query_schema.queries.fields.some(({ name }) => name === "readiness"),
    true,
  );
  if (process.env.GRAPHQL_CACHE_CLIPBOARD_COPY_FILE)
    await writeFile(process.env.GRAPHQL_CACHE_CLIPBOARD_COPY_FILE, copied, {
      mode: 0o600,
    });
  assert.deepEqual(
    observed,
    [true, true, false].map((introspection) => ({
      method: "POST",
      introspection,
    })),
  );
  assert.equal((await store.get(stored.id)).history.length, 1);
  if (host) {
    await host.evaluate(({ app }) => setTimeout(() => app.quit(), 30));
    assert.deepEqual(await exited, [0, null]);
  }
} finally {
  await browser?.close();
  if (child && child.exitCode === null && child.signalCode === null) {
    child.kill("SIGKILL");
    await exited;
  }
  await app?.close();
  peer.closeAllConnections();
  await new Promise((resolve) => peer.close(resolve));
  await rm(root, { recursive: true, force: true });
}
console.log(
  desktop
    ? "DESKTOP_GRAPHQL_NATIVE_CACHE_UI_PASS"
    : "GRAPHQL_NATIVE_CACHE_UI_PASS",
);
