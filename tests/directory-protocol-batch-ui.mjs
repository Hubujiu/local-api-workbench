import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { createApp } from "../src/server.mjs";
import { normalizeRequest } from "../src/core.mjs";

const { chromium } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT_PACKAGE || "playwright",
);
const root = await mkdtemp(join(tmpdir(), "directory-protocol-batch-"));
let app, browser;
try {
  app = await createApp({ root, port: 0 });
  const p = await app.store.create("协议目录验收");
  p.folders.push("测试目录", "目标");
  const folder = p.folders.at(-2);
  p.requests.push(
    normalizeRequest({
      id: "outside",
      name: "未选接口",
      folder,
      url: "http://localhost/other",
    }),
    normalizeRequest({
      id: "gql",
      name: "GraphQL",
      folder,
      url: "http://localhost/graphql",
      method: "POST",
      graphqlEditorVersion: 1,
    }),
  );
  p.protocols.push(
    {
      id: "sse",
      type: "sse",
      name: "SSE",
      folder,
      url: "http://localhost/events",
    },
    {
      id: "ws",
      type: "websocket",
      name: "WS",
      folder,
      url: "ws://localhost/echo",
    },
    {
      id: "tcp",
      type: "tcp",
      name: "TCP",
      folder,
      url: "127.0.0.1",
      port: 1234,
    },
  );
  p.settings.socketioDefinitions = [
    {
      id: "io",
      name: "Socket.IO",
      folder,
      url: "http://localhost",
      events: [],
    },
  ];
  p.settings.grpcDefinitions = [
    {
      id: "grpc",
      name: "gRPC",
      folder,
      target: "grpc://localhost:1234",
      protoName: "bundle.proto",
      proto:
        'syntax="proto3"; package sample; import "parts/data.proto"; service Echo{rpc Ask(A) returns(A);}',
      files: {
        "parts/data.proto":
          'syntax="proto3"; package sample; message A{uint64 value=1;}',
      },
      service: "sample.Echo",
      method: "Ask",
    },
  ];
  await app.store.save(p);
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  const page = await browser.newPage({
    permissions: ["clipboard-read", "clipboard-write"],
    viewport: { width: 1250, height: 850 },
  });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(app.launchUrl);
  const rootFolder = () =>
    page
      .locator('[data-tree-folder="测试目录"] > summary')
      .getByText("测试目录", { exact: true });
  await rootFolder().click();
  await page.getByRole("button", { name: "接口列表", exact: true }).click();
  const list = page.getByRole("region", { name: "目录接口列表" });
  const dialog = page.locator("#dialog");
  const confirm = dialog.locator("#dialog-save");
  const cancel = dialog.getByRole("button", { name: "取消", exact: true });
  const names = ["GraphQL", "SSE", "WS", "TCP", "Socket.IO", "gRPC"];
  const check = async () => {
    for (const n of names)
      await list.getByLabel("选择 " + n, { exact: true }).check();
  };
  const click = (label) =>
    list.getByRole("button", { name: label, exact: true }).click();
  const read = () => app.store.get(p.id);
  const resources = (p) => [
    ...p.requests.filter((r) => r.id === "gql"),
    ...p.protocols,
    ...p.settings.socketioDefinitions,
    ...p.settings.grpcDefinitions,
  ];
  const grpcSelection = list.getByLabel("选择 gRPC", { exact: true });
  const copyDialog = page.getByRole("dialog", {
    name: "复制 gRPC 接口",
    exact: true,
  });
  const reviewGrpcCopy = async () => {
    await click("导出选中接口");
    await dialog.getByRole("radio", { name: "Apipost 剪贴板" }).check();
    await confirm.click();
    await copyDialog.getByText(/同包、同语法的本地依赖/).waitFor();
  };
  const readClipboard = () =>
    page.evaluate(() => navigator.clipboard.readText());
  await page.evaluate(() =>
    navigator.clipboard.writeText("Scoped clipboard fixture"),
  );
  await grpcSelection.check();
  await reviewGrpcCopy();
  await page.keyboard.press("Escape");
  await copyDialog.waitFor({ state: "hidden" });
  assert.equal(await readClipboard(), "Scoped clipboard fixture");
  assert(await grpcSelection.isChecked());
  assert.equal(await list.locator("tbody input:checked").count(), 1);
  assert(
    await list
      .getByRole("button", { name: "导出选中接口", exact: true })
      .evaluate((button) => button === document.activeElement),
  );
  await reviewGrpcCopy();
  await copyDialog
    .getByRole("button", { name: "确定复制", exact: true })
    .click();
  await copyDialog.waitFor({ state: "hidden" });
  const copiedGrpc = JSON.parse(await readClipboard());
  assert.equal(copiedGrpc.name, "gRPC");
  const [proto] = copiedGrpc.protos;
  assert.equal(proto.proto_name, "bundle.proto");
  assert.deepEqual(proto.include_files, []);
  assert.doesNotMatch(proto.proto_content, /\bimport\b/);
  assert.match(proto.proto_content, /message A/);
  assert.deepEqual(
    (await read()).settings.grpcDefinitions[0].files,
    p.settings.grpcDefinitions[0].files,
  );
  await grpcSelection.uncheck();
  await check();
  await list.getByLabel("选择 GraphQL", { exact: true }).uncheck();
  await list.getByLabel("选择 未选接口", { exact: true }).check();
  async function exportSelected(format, version) {
    await click("导出选中接口");
    await dialog.getByRole("radio", { name: format, exact: true }).check();
    if (format === "Swagger")
      await dialog.getByText(/Swagger 将导出 1 个 HTTP/).waitFor();
    if (version)
      await dialog.getByRole("radio", { name: version, exact: true }).check();
    const download = page.waitForEvent("download").catch(() => null);
    const waiting = page.waitForResponse((r) =>
      r.url().endsWith("/export-preview"),
    );
    await confirm.click();
    const preview = await waiting;
    assert.ok(preview.ok(), await preview.text());
    if ((await preview.json()).scope.dependencies.length) {
      await dialog.locator("#scoped-export-accept").check();
      await confirm.click();
    }
    const file = await download;
    if (process.env.DIRECTORY_PROTOCOL_EXPORT_FILE && format === "Apipost")
      await file.saveAs(process.env.DIRECTORY_PROTOCOL_EXPORT_FILE);
    await dialog.waitFor({ state: "hidden" });
    return JSON.parse(await readFile(await file.path(), "utf8"));
  }
  const interchange = await exportSelected("Apipost");
  assert.deepEqual(interchange.apis.map((r) => r.target_type).sort(), [
    "api",
    "folder",
    "grpc",
    "socket",
    "socketio",
    "sse",
    "websocket2",
  ]);
  assert.equal(
    interchange.apis.some((r) => r.name === "GraphQL"),
    false,
  );
  assert.deepEqual(Object.keys((await exportSelected("Swagger")).paths), [
    "/other",
  ]);
  const spec31 = await exportSelected("Swagger", "OpenAPI 3.1");
  assert.equal(spec31.openapi, "3.1.0");
  const spec2 = await exportSelected("Swagger", "Swagger 2.0");
  assert.equal(spec2.swagger, "2.0");
  assert.deepEqual(Object.keys(spec2.paths), ["/other"]);
  await list.getByLabel("选择 未选接口", { exact: true }).uncheck();
  await check();
  await click("修改状态");
  await dialog.getByRole("searchbox", { name: "状态" }).click();
  await dialog.getByRole("radio", { name: "已完成" }).check();
  await cancel.click();
  assert.equal(await list.locator("tbody input:checked").count(), 6);
  assert.equal(resources(await read()).filter((r) => r.statusId).length, 0);
  await click("移动选中接口");
  await dialog.getByLabel("目标目录").selectOption(folder);
  await cancel.click();
  assert.equal(await list.locator("tbody input:checked").count(), 6);
  await click("移动选中接口");
  await dialog.getByLabel("目标目录").selectOption(folder);
  await confirm.click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await list.locator("tbody input:checked").count(), 0);
  await check();
  await click("修改状态");
  await dialog.getByRole("searchbox", { name: "状态" }).click();
  await dialog.getByRole("radio", { name: "已完成" }).check();
  await confirm.click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await list.locator("tbody input:checked").count(), 0);
  assert.equal(
    resources(await read()).filter((r) => r.statusId === "ready").length,
    6,
  );
  await check();
  await click("增加标签");
  await dialog.getByRole("searchbox", { name: "标签" }).fill("批量验证");
  await dialog.locator("[data-directory-picker-create]").click();
  await confirm.click();
  await dialog.waitFor({ state: "hidden" });
  if (process.env.DIRECTORY_PROTOCOL_SCREENSHOT)
    await page.screenshot({ path: process.env.DIRECTORY_PROTOCOL_SCREENSHOT });
  const tagged = await read();
  assert.equal(
    resources(tagged).filter((r) => r.tags?.includes("批量验证")).length,
    6,
  );
  assert.equal(tagged.requests.find((r) => r.id === "outside").tags, undefined);
  await check();
  await click("移除标签");
  await dialog.getByRole("searchbox", { name: "标签" }).click();
  await dialog.getByRole("checkbox", { name: "批量验证", exact: true }).check();
  await confirm.click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(resources(await read()).flatMap((r) => r.tags).length, 0);
  await check();
  await click("删除选中接口");
  await cancel.click();
  assert.equal(await list.locator("tbody input:checked").count(), 6);
  assert.equal((await read()).apiResourceTrash, undefined);
  await click("删除选中接口");
  await confirm.click();
  await dialog.waitFor({ state: "hidden" });
  const deleted = await read();
  assert.equal(deleted.apiResourceTrash.batches.length, 6);
  assert.equal(
    deleted.requests.find((r) => r.id === "outside").deletedAt,
    undefined,
  );
  assert.equal(
    deleted.protocols.length +
      deleted.settings.socketioDefinitions.length +
      deleted.settings.grpcDefinitions.length,
    0,
  );
  await page.getByRole("button", { name: "回收站", exact: true }).click();
  const trash = page.locator("#empty-trash-dialog");
  await trash.getByRole("button", { name: "恢复 gRPC", exact: true }).click();
  await trash.getByRole("button", { name: "确认恢复" }).click();
  await trash
    .getByRole("button", { name: "恢复 gRPC", exact: true })
    .waitFor({ state: "detached" });
  const restored = await read();
  assert.equal(restored.settings.grpcDefinitions[0].folder, folder);
  assert.equal(restored.settings.grpcDefinitions[0].method, "Ask");
  assert.equal(restored.protocols.length, 0);
  await trash.getByRole("button", { name: "关闭", exact: true }).click();
  assert.deepEqual(errors, []);
  console.log("DIRECTORY_PROTOCOL_BATCH_UI_PASS");
} finally {
  await browser?.close();
  await app?.close();
  await rm(root, { recursive: true, force: true });
}
