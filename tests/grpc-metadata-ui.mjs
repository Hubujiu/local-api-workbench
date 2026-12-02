import { chromiumExecutable } from "./helpers/chromium-executable.mjs";
import assert from "node:assert/strict";
import { EventEmitter, once } from "node:events";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as loader from "@grpc/proto-loader";
import { chromium, _electron as electron } from "playwright";
import protobuf from "protobufjs";
import { desktopLayout } from "../desktop/build-layout.mjs";
import { Store } from "../src/runtime.mjs";
import { createApp } from "../src/server.mjs";
import { extendedProtocolFixture } from "./fixtures/apipost-extended-protocols.mjs";

const root = await mkdtemp(join(tmpdir(), "workbench-grpc-metadata-ui-"));
const desktop = process.argv.includes("--desktop");
const peer = new grpc.Server();
const received = new EventEmitter();
const calls = [];
const advancedCalls = [];
let app, browser, host, child, exited;
try {
  const nativePath = process.env.GRPC_NATIVE_METADATA_CLIPBOARD;
  const source = nativePath
    ? JSON.parse(await readFile(nativePath, "utf8"))
    : extendedProtocolFixture().apis.find(
        ({ target_type }) => target_type === "grpc",
      );
  const [proto] = source.protos;
  const [service] = proto.services;
  const [method] = service.methods;
  service.methods = [method];
  if (!nativePath) {
    method.request.metadata.parameter = [
      {
        key: "x-acceptance-ok",
        description: "Enabled synthetic metadata",
        value: "metadata-on",
        is_checked: 1,
      },
      {
        key: "x-acceptance-off",
        description: "Disabled synthetic metadata",
        value: "metadata-off",
        is_checked: -1,
      },
    ];
  }
  const [on, off] = method.request.metadata.parameter;
  const definition = grpc.loadPackageDefinition(
    loader.fromJSON(protobuf.parse(proto.proto_content).root.toJSON(), {
      longs: String,
    }),
  );
  const descriptor = service.service_name
    .split(".")
    .reduce((item, name) => item[name], definition);
  peer.addService(descriptor.service, {
    [method.name](call, reply) {
      const active = call.metadata.get(on.key.toLowerCase());
      calls.push({
        active,
        disabled: call.metadata.get(off.key.toLowerCase()),
      });
      advancedCalls.push({
        binary: call.metadata.get("x-proof-bin"),
        template: call.metadata.get("x-proof-template"),
      });
      received.emit("call");
      if (!active.includes("temporary-hold")) reply(null, call.request);
    },
  });
  const port = await new Promise((resolve, reject) => {
    peer.bindAsync(
      "127.0.0.1:0",
      grpc.ServerCredentials.createInsecure(),
      (error, value) => {
        if (error) reject(error);
        else resolve(value);
      },
    );
  });
  method.url = "127.0.0.1:" + port;
  const clipboard = JSON.stringify(source);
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
      ({ clipboard }, value) => clipboard.writeText(value),
      clipboard,
    );
  } else {
    app = await createApp({ root, port: 0 });
    browser = await chromium.launch({
      executablePath: chromiumExecutable,
      headless: true,
      args: ["--no-sandbox"],
    });
    page = await browser.newPage({
      permissions: ["clipboard-read", "clipboard-write"],
      viewport: { width: 1280, height: 900 },
    });
    await page.goto(app.launchUrl);
    await page.evaluate(
      (value) => navigator.clipboard.writeText(value),
      clipboard,
    );
  }
  page.setDefaultTimeout(10000);
  await page.locator("#add-request").click();
  await page.locator("#new-folder").click();
  const folderName = "Metadata acceptance scope";
  const folderEditor = page.getByRole("region", {
    name: "目录 工作区",
    exact: true,
  });
  await folderEditor
    .getByRole("textbox", { name: "名称", exact: true })
    .fill(folderName);
  await folderEditor.getByRole("button", { name: "保存", exact: true }).click();
  const folder = page.locator(`[data-tree-folder="${folderName}"] > summary`);
  await folder
    .getByText(folderName, { exact: true })
    .click({ button: "right" });
  await page
    .locator("#api-folder-row-menu")
    .getByRole("menuitem", { name: "粘贴接口/文本", exact: true })
    .click();
  const entry = page
    .locator("#tree [data-grpc-definition]")
    .filter({ hasText: source.name });
  const editor = page.locator("#grpc-unary-workbench.api-wire-tab");
  const metadata = editor.locator('[data-tabbed-protocol-panel="metadata"]');
  const field = (name, row) => editor.locator(`#grpc-meta-${name}-${row}`);
  const bulk = editor.locator("#grpc-metadata-select-all");
  const run = editor.locator("#grpc-run");
  const notice = editor.locator("#grpc-notice");
  const close = page.locator(".tab.selected [data-close-extra-tab]");
  const prompt = page.getByRole("dialog", {
    name: "关闭未保存的标签",
    exact: true,
  });
  const focused = (control) =>
    control.evaluate((element) => element === document.activeElement);
  const open = async () => {
    await entry.click();
    await editor
      .locator(`#grpc-method option[value="${method.name}"]`)
      .waitFor({ state: "attached" });
    assert.equal(
      await editor.locator("#grpc-method").inputValue(),
      method.name,
    );
    await metadata.click();
  };
  await open();
  assert.equal(await field("key", 0).inputValue(), on.key);
  assert.equal(await field("description", 0).inputValue(), on.description);
  assert.equal(await field("key", 1).inputValue(), off.key);
  assert.equal(await field("description", 1).inputValue(), off.description);
  assert.equal(await field("enabled", 0).isChecked(), true);
  assert.equal(await field("enabled", 1).isChecked(), false);
  assert.equal(await field("enabled", 2).isDisabled(), true);
  assert.equal(await bulk.isChecked(), false);
  assert.equal(await field("value", 0).inputValue(), "");
  assert.equal(await field("value", 1).inputValue(), "");
  await run.click();
  await notice.getByText(/为启用的 Metadata 填写参数名和临时值/).waitFor();
  assert.equal(calls.length, 0);

  await bulk.check();
  assert.equal(await field("enabled", 1).isChecked(), true);
  await bulk.uncheck();
  assert.equal(await field("enabled", 0).isChecked(), false);
  await field("enabled", 0).check();
  await field("value", 0).fill("temporary-enabled");
  await field("value", 1).fill("temporary-disabled");
  await field("key", 2).fill("x-row-to-remove");
  assert.equal(await focused(field("key", 2)), true);
  assert.equal(await field("enabled", 2).isChecked(), true);
  assert.equal(await field("enabled", 2).isDisabled(), false);
  await editor
    .getByRole("button", { name: "移除 Metadata 3", exact: true })
    .click();
  assert.equal(await focused(field("key", 2)), true);
  assert.equal(await field("key", 2).inputValue(), "");
  await field("move", 1).dragTo(editor.locator('[data-grpc-metadata-row="0"]'));
  assert.equal(await field("value", 0).inputValue(), "temporary-disabled");
  assert.equal(await field("enabled", 0).isChecked(), false);
  await field("move", 0).press("ArrowDown");
  assert.equal(await field("value", 0).inputValue(), "temporary-enabled");
  assert.equal(await focused(field("move", 1)), true);

  const updated = "Saved Metadata description";
  await field("description", 0).fill(updated);
  await close.click();
  await prompt.waitFor();
  assert.equal(
    await focused(prompt.getByRole("button", { name: "取消", exact: true })),
    true,
  );
  await page.keyboard.press("Escape");
  await prompt.waitFor({ state: "hidden" });
  assert.equal(await focused(close), true);
  assert.equal(await field("description", 0).inputValue(), updated);
  assert.equal(await field("value", 0).inputValue(), "temporary-enabled");

  await run.click();
  await notice.getByText(/执行记录已保存/).waitFor();
  assert.deepEqual(calls, [{ active: ["temporary-enabled"], disabled: [] }]);
  await field("value", 0).fill("temporary-hold");
  await Promise.all([
    once(received, "call", { signal: AbortSignal.timeout(5000) }),
    run.click(),
  ]);
  await editor.locator("#grpc-cancel").click();
  await notice.getByText(/已请求取消.*执行记录已保存/).waitFor();
  assert.deepEqual(calls[1], { active: ["temporary-hold"], disabled: [] });
  for (const [language, resultText] of [
    ["en", /Cancellation was requested.*Execution record saved/],
    ["zh-CN", /已请求取消.*执行记录已保存/],
  ]) {
    await page.locator("#appearance-settings").click();
    await page.locator("#appearance-language").selectOption(language);
    await page.locator("#appearance-dialog").waitFor({ state: "hidden" });
    await notice.getByText(resultText).waitFor();
  }
  assert.equal(calls.length, 2);

  if (process.env.GRPC_METADATA_SCREENSHOT)
    await page.screenshot({ path: process.env.GRPC_METADATA_SCREENSHOT });
  await close.click();
  await prompt.getByRole("button", { name: "保存并关闭", exact: true }).click();
  await prompt.waitFor({ state: "hidden" });
  await editor.waitFor({ state: "hidden" });
  await open();
  assert.equal(await field("description", 0).inputValue(), updated);
  assert.equal(await field("value", 0).inputValue(), "");
  assert.equal(await field("enabled", 1).isChecked(), false);
  await field("description", 0).fill("Discard this metadata edit");
  await close.click();
  await prompt.getByRole("button", { name: "不保存", exact: true }).click();
  await editor.waitFor({ state: "hidden" });
  await open();
  assert.equal(await field("description", 0).inputValue(), updated);
  await page.reload();
  await open();
  assert.equal(await field("description", 0).inputValue(), updated);
  assert.equal(await field("enabled", 1).isChecked(), false);
  assert.equal(await calls.length, 2);

  await folder.getByText(folderName, { exact: true }).click();
  await page.getByRole("button", { name: "接口列表", exact: true }).click();
  const list = page.getByRole("region", { name: "目录接口列表" });
  const selected = list.getByLabel("选择 " + source.name, { exact: true });
  const exportButton = list.getByRole("button", {
    name: "导出选中接口",
    exact: true,
  });
  const exportDialog = page.getByRole("dialog", { name: "导出", exact: true });
  const copyDialog = page.getByRole("dialog", {
    name: "复制 gRPC 接口",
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
    await copyDialog.getByText(/Metadata 值留空/).waitFor();
  };
  await selected.check();
  await reviewCopy();
  await page.keyboard.press("Escape");
  await copyDialog.waitFor({ state: "hidden" });
  assert.equal(await readClipboard(), clipboard);
  assert.equal(await selected.isChecked(), true);
  assert.equal(await focused(exportButton), true);
  await reviewCopy();
  await copyDialog
    .getByRole("button", { name: "确定复制", exact: true })
    .click();
  await copyDialog.waitFor({ state: "hidden" });
  const copied = await readClipboard();
  const returned = JSON.parse(copied);
  assert.equal(returned.name, source.name);
  const exported = returned.protos[0].services[0].methods[0];
  assert.equal(exported.name, method.name);
  assert.equal(exported.url, method.url);
  assert.deepEqual(
    exported.request.message.map(({ name, raw }) => ({ name, raw })),
    method.request.message.map(({ name, raw }) => ({ name, raw })),
  );
  assert.deepEqual(
    exported.request.metadata.parameter.map(
      ({ key, value, description, is_checked }) => ({
        key,
        value,
        description,
        is_checked,
      }),
    ),
    [
      { key: on.key, value: "", description: updated, is_checked: 1 },
      { key: off.key, value: "", description: off.description, is_checked: -1 },
    ],
  );
  if (process.env.GRPC_METADATA_CLIPBOARD_COPY_FILE)
    await writeFile(process.env.GRPC_METADATA_CLIPBOARD_COPY_FILE, copied, {
      mode: 0o600,
    });
  assert.equal(calls.length, 2);

  const store = app?.store ?? new Store(join(root, "projects"));
  const projects = await store.list();
  assert.equal(projects.length, 1);
  const saved = await store.get(projects[0].id);
  const [grpcDefinition] = saved.settings.grpcDefinitions;
  assert.deepEqual(grpcDefinition.requiredMetadata, [on.key.toLowerCase()]);
  assert.deepEqual(
    saved.settings.wireTabEditors[grpcDefinition.id].grpcMessages[0]
      .metadataRows,
    [
      { key: on.key, description: updated, enabled: true },
      { key: off.key, description: off.description, enabled: false },
    ],
  );
  assert.doesNotMatch(
    JSON.stringify(saved),
    /metadata-on|metadata-off|temporary-enabled|temporary-disabled|temporary-hold/,
  );
  const advancedPath = process.env.GRPC_NATIVE_ADVANCED_METADATA_CLIPBOARD;
  const advanced = advancedPath
    ? JSON.parse(await readFile(advancedPath, "utf8"))
    : structuredClone(source);
  advanced.name = "Advanced Metadata Workbench Return";
  const advancedMethod = advanced.protos[0].services[0].methods[0];
  advancedMethod.url = method.url;
  const rows = advancedMethod.request.metadata.parameter;
  if (!advancedPath)
    rows.push(
      { key: "x-proof-bin", value: "AP8BgA==", is_checked: 1 },
      { key: "x-proof-template", value: "{{sample}}", is_checked: 1 },
    );
  const newClipboard = JSON.stringify(advanced);
  if (host)
    await host.evaluate(
      ({ clipboard }, value) => clipboard.writeText(value),
      newClipboard,
    );
  else
    await page.evaluate(
      (value) => navigator.clipboard.writeText(value),
      newClipboard,
    );
  await folder
    .getByText(folderName, { exact: true })
    .click({ button: "right" });
  await page
    .locator("#api-folder-row-menu")
    .getByRole("menuitem", { name: "粘贴接口/文本", exact: true })
    .click();
  const advancedEntry = page.locator("#tree [data-grpc-definition]").filter({
    hasText: advanced.name,
  });
  const openAdvanced = async () => {
    await advancedEntry.waitFor({ state: "attached" });
    if (!(await advancedEntry.isVisible())) await folder.click();
    await advancedEntry.click();
    await metadata.click();
  };
  await openAdvanced();
  for (const [index, row] of rows.entries()) {
    assert.equal(await field("key", index).inputValue(), row.key);
    assert.equal(await field("value", index).inputValue(), "");
    if (row.key === "x-proof-bin")
      assert.equal(
        await field("value", index).getAttribute("placeholder"),
        "Base64",
      );
    if (row.is_checked === 1)
      await field("value", index).fill(
        row.key === "x-proof-bin" ? "AP8BgA==" : "local-runtime-marker",
      );
  }
  await run.click();
  await notice.getByText(/执行记录已保存/).waitFor();
  assert.deepEqual(advancedCalls.at(-1), {
    binary: [Buffer.from([0, 255, 1, 128])],
    template: ["local-runtime-marker"],
  });
  await editor.locator("#grpc-save").click();
  await notice.getByText(/定义已保存/).waitFor();
  await page.reload();
  await openAdvanced();
  for (const [index, row] of rows.entries()) {
    assert.equal(await field("key", index).inputValue(), row.key);
    assert.equal(await field("value", index).inputValue(), "");
  }
  await folder.getByText(folderName, { exact: true }).click();
  await page.getByRole("button", { name: "接口列表", exact: true }).click();
  await selected.uncheck();
  await list.getByLabel("选择 " + advanced.name, { exact: true }).check();
  await reviewCopy();
  await copyDialog
    .getByRole("button", { name: "确定复制", exact: true })
    .click();
  await copyDialog.waitFor({ state: "hidden" });
  const advancedCopy = await readClipboard();
  const advancedExport =
    JSON.parse(advancedCopy).protos[0].services[0].methods[0];
  assert.deepEqual(
    advancedExport.request.metadata.parameter.map(({ key, value }) => [
      key,
      value,
    ]),
    rows.map(({ key }) => [key, ""]),
  );
  if (process.env.GRPC_ADVANCED_METADATA_EXPORT)
    await writeFile(process.env.GRPC_ADVANCED_METADATA_EXPORT, advancedCopy, {
      mode: 0o600,
    });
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
  peer.forceShutdown();
  await rm(root, { recursive: true, force: true });
}
console.log(
  desktop ? "DESKTOP_GRPC_METADATA_UI_PASS" : "GRPC_METADATA_UI_PASS",
);
