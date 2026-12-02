import { chromiumExecutable } from "./helpers/chromium-executable.mjs";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, _electron as electron } from "playwright";
import { Server } from "socket.io";
import { desktopLayout } from "../desktop/build-layout.mjs";
import { createApp } from "../src/server.mjs";
import { extendedProtocolFixture } from "./fixtures/apipost-extended-protocols.mjs";

const root = await mkdtemp(join(tmpdir(), "workbench-listener-ui-"));
const peer = createServer();
const io = new Server(peer);
const outgoingEvent = process.env.SOCKETIO_TEST_EVENT ?? "listener-ack";
const sentBodies = [];
let connections = 0;
io.on("connection", (socket) => {
  connections++;
  socket.on(outgoingEvent, (body, ack) => {
    sentBodies.push(body);
    ack(body);
  });
});
peer.listen(0, "127.0.0.1");
await once(peer, "listening");
const desktop = process.argv.includes("--desktop");
let app, browser, host, child, exited;
try {
  const node = process.env.SOCKETIO_NATIVE_LISTENER_CLIPBOARD
    ? JSON.parse(
        await readFile(process.env.SOCKETIO_NATIVE_LISTENER_CLIPBOARD, "utf8"),
      )
    : extendedProtocolFixture().apis[0];
  node.url = "http://127.0.0.1:" + peer.address().port + "/";
  node.msg_data = outgoingEvent;
  node.ack = 1;
  node.mark_id ??= "1";
  node.message[1] ??= {
    name: "JSON input",
    param_id: "json-sample",
    request: { mode: "json", raw: '{"input":10}' },
  };
  const requestFixture = process.env.SOCKETIO_NATIVE_REQUEST_SCHEMA;
  if (requestFixture) {
    const source = JSON.parse(await readFile(requestFixture, "utf8"));
    node.message[1].request = source.message.find(
      (message) => message.request.raw_schema?.properties?.requestMarker,
    ).request;
  }
  const requestSchema = node.message[1].request.raw_schema?.properties
    ?.requestMarker
    ? node.message[1].request.raw_schema
    : {
        type: "object",
        properties: {
          requestMarker: {
            type: "string",
            default: "native-request-schema-marker",
          },
        },
        "x-schema-orders": ["requestMarker"],
      };
  node.message[1].request.raw_schema = requestSchema;
  const reviewedRequest = {
    ...requestSchema,
    properties: {
      ...requestSchema.properties,
      requestCount: { type: "integer", default: 7 },
    },
    "x-schema-orders": [...requestSchema["x-schema-orders"], "requestCount"],
  };
  const generatedRequest = {
    requestMarker: requestSchema.properties.requestMarker.default,
    requestCount: 7,
  };
  if (!node.message[0].response?.raw)
    node.message[0].response = { mode: "text", raw: "Text response example" };
  if (!node.message[1].response?.raw)
    node.message[1].response = { mode: "json", raw: '{"example":[1,2]}' };
  node.message[1].response.raw_schema ??= {
    type: "object",
    properties: { example: { type: "array", items: { type: "integer" } } },
    required: ["example"],
    "x-schema-orders": ["example"],
  };
  const nativeBinary = process.env.SOCKETIO_NATIVE_BINARY_CLIPBOARD
    ? JSON.parse(
        await readFile(process.env.SOCKETIO_NATIVE_BINARY_CLIPBOARD, "utf8"),
      ).message.find((message) => message.response?.mode === "binary")?.response
    : undefined;
  const binaryResponse = node.message[2]?.response ??
    nativeBinary ?? { mode: "binary", raw: "00ff0180" };
  node.message[2] ??= {
    name: "Binary response",
    param_id: "binary-example",
    request: { mode: "text", raw: "" },
    response: binaryResponse,
  };
  const binaryFixture = process.env.SOCKETIO_NATIVE_BINARY_REQUEST;
  const nativeBinaryRequests = binaryFixture
    ? JSON.parse(await readFile(binaryFixture, "utf8")).message
    : [];
  const binaryMessageStart = node.message.length;
  const binaryRequests = [
    { mode: "base64", raw: "AP8BgA==" },
    { mode: "hexadecimal", raw: "00ff0180" },
  ].map((sample, index) => {
    const request =
      nativeBinaryRequests.find(
        (message) => message.request.mode === sample.mode,
      )?.request ?? sample;
    node.message.push({
      name: "Binary " + sample.mode,
      param_id: "binary-input-" + index,
      request,
    });
    return request;
  });
  const schema = node.message[1].response.raw_schema;
  const reviewed = Object.hasOwn(schema.properties ?? {}, "visualReviewed")
    ? "workbenchReviewed"
    : "visualReviewed";
  const changedSchema = {
    ...schema,
    properties: {
      ...schema.properties,
      [reviewed]: {
        type: "boolean",
        description: "Reviewed in the field table",
        "x-schema-mock": "true",
      },
    },
    required: [...(schema.required ?? []), reviewed],
    ...(schema["x-schema-orders"]
      ? { "x-schema-orders": [...schema["x-schema-orders"], reviewed] }
      : {}),
  };
  const textExample = node.message[0].response.raw;
  const jsonExample = node.message[1].response.raw;
  const formattedExample = JSON.stringify(JSON.parse(jsonExample), null, 4);
  const editedExample = textExample + "\nWorkbench response example update";
  const existing = node.request.event?.parameter?.[0];
  node.request.event = {
    parameter: [
      {
        description: "Only this named event",
        key: "named-listener",
        value: "1",
        param_id: "listener-fixture",
        field_type: "string",
        is_checked: 1,
        not_null: 1,
        schema: { type: "string" },
        ...existing,
      },
    ],
  };
  const listener = node.request.event.parameter[0];
  assert.equal(listener.value, "1");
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
      JSON.stringify(node),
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
      JSON.stringify(node),
    );
  }
  page.setDefaultTimeout(10000);
  await page.locator("#add-request").click();
  await page.locator("#new-folder").click();
  const folderName = "Listener export scope";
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
    .locator("#tree [data-socketio-definition]")
    .filter({ hasText: node.name });
  await entry.click();
  assert.equal(
    await entry.getAttribute("aria-label"),
    "Socket.IO " + node.name,
  );
  const eventsTab = page.locator('[data-tabbed-protocol-panel="events"]');
  const sendTab = page.locator('[data-tabbed-protocol-panel="message"]');
  await eventsTab.click();
  const first = page.locator("#socketio-listener-enabled-0");
  assert.equal(await first.isChecked(), true);
  assert.equal(
    await page.locator("#socketio-listener-name-0").inputValue(),
    listener.key,
  );
  assert.equal(
    await page.locator("#socketio-listener-note-0").inputValue(),
    listener.description,
  );
  await page.locator("#socketio-listener-name-1").fill("listener-control");
  const second = page.locator("#socketio-listener-enabled-1");
  assert.equal(await second.isChecked(), false);
  assert.equal(
    await page
      .locator("#socketio-listener-name-1")
      .evaluate((el) => el === document.activeElement),
    true,
  );
  await page.locator("#socketio-listener-note-1").fill("Always received");
  await second.check();
  const firstName = page.locator("#socketio-listener-name-0");
  const firstNote = page.locator("#socketio-listener-note-0");
  const secondHandle = page.locator("#socketio-listener-move-1");
  const firstHandle = page.locator("#socketio-listener-move-0");
  await secondHandle.dragTo(page.locator('[data-socketio-listener="0"]'));
  assert.equal(await firstName.inputValue(), "listener-control");
  assert.equal(await firstNote.inputValue(), "Always received");
  assert.equal(await first.isChecked(), true);
  await firstHandle.press("ArrowDown");
  assert.equal(await firstName.inputValue(), listener.key);
  assert.equal(
    await secondHandle.evaluate((el) => el === document.activeElement),
    true,
  );
  const tail = page.locator("#socketio-listener-name-2");
  await tail.fill("disposable-listener");
  assert.equal(
    await page.locator("#socketio-listener-enabled-2").isChecked(),
    false,
  );
  await page.locator("#socketio-listener-remove-2").click();
  assert.equal(await tail.inputValue(), "");
  assert.equal(
    await tail.evaluate((el) => el === document.activeElement),
    true,
  );
  assert.equal(connections, 0);

  await page.locator("#socketio-connect").click();
  const status = page.locator("#socketio-listeners [role=status]");
  await status.getByText("当前连接监听 2 个事件", { exact: true }).waitFor();
  const evidence = page.locator("#socketio-events-result");
  io.emit(listener.key, "seen-before-switch");
  await evidence.getByText("seen-before-switch").waitFor();
  await first.press("Space");
  await status.getByText("当前连接监听 1 个事件", { exact: true }).waitFor();
  assert.equal(
    await first.evaluate((el) => el === document.activeElement),
    true,
  );
  io.emit(listener.key, "must-be-filtered");
  io.emit("listener-control", "still-listening");
  await evidence.getByText("still-listening").waitFor();
  assert.equal(await evidence.getByText("must-be-filtered").count(), 0);
  assert.equal(await evidence.getByText("seen-before-switch").count(), 1);

  await sendTab.click();
  const firstMessage = page.locator('[data-protocol-message="0"]');
  const secondMessage = page.locator('[data-protocol-message="1"]');
  const thirdMessage = page.locator('[data-protocol-message="2"]');
  const exampleToggle = page.locator("#socketio-example-toggle");
  const exampleBody = page.locator("#socketio-example-body");
  const exampleFormat = page.locator("#socketio-example-format");
  const schemaButton = page.locator("#socketio-example-schema");
  const generateExample = page.locator("#socketio-example-generate");
  const rawSchema = page.locator("#socketio-example-schema-raw");
  const requestButton = page.locator("#socketio-payload-schema");
  const generateRequest = page.locator("#socketio-payload-generate");
  const payloadBody = page.locator("#socketio-payload");
  const payloadFormat = page.locator("#socketio-payload-format");
  const payloadEncoding = page.locator("#socketio-payload-encoding");
  const sendMessage = page.locator("#socketio-send");
  const assertWireBody = async (body) => {
    const before = sentBodies.length;
    const [receipt] = await Promise.all([
      page.waitForResponse((response) =>
        /\/socketio-sessions\/[^/]+\/send$/.test(
          new URL(response.url()).pathname,
        ),
      ),
      sendMessage.click(),
    ]);
    assert(receipt.ok(), await receipt.text());
    assert.equal(sentBodies.length, before + 1);
    assert.deepEqual(sentBodies.at(-1), body);
  };
  const requestDialog = page.getByRole("dialog", {
    name: "请求数据结构",
    exact: true,
  });
  const requestRaw = requestDialog.getByRole("textbox", {
    name: "请求数据结构 JSON",
    exact: true,
  });
  const requestRawView = requestDialog.getByRole("button", {
    name: "Raw 编辑",
    exact: true,
  });
  const schemaDialog = page.getByRole("dialog", {
    name: "响应数据结构",
    exact: true,
  });
  const saveSchema = schemaDialog.locator("#dialog-save");
  const rawView = schemaDialog.locator("#socketio-schema-raw-view");
  const table = schemaDialog.getByRole("table", {
    name: "响应字段",
    exact: true,
  });
  await firstMessage.click();
  assert(await requestButton.isDisabled());
  const firstBody = await payloadBody.inputValue();
  await exampleToggle.click();
  assert.equal(await exampleFormat.inputValue(), "Text");
  assert.equal(await schemaButton.isDisabled(), true);
  assert.equal(await exampleBody.inputValue(), textExample);
  await exampleBody.fill(editedExample);
  assert.equal(
    await exampleBody.evaluate((el) => el === document.activeElement),
    true,
  );
  await secondMessage.click();
  const originalRequestBody = await payloadBody.inputValue();
  await requestButton.click();
  await requestRawView.click();
  assert.deepEqual(JSON.parse(await requestRaw.inputValue()), requestSchema);
  await requestRaw.fill("{");
  await requestDialog.locator("#dialog-save").click();
  await requestDialog
    .getByRole("alert")
    .getByText(/有效的 JSON 数据结构/)
    .waitFor();
  await page.keyboard.press("Escape");
  await requestDialog.waitFor({ state: "hidden" });
  await page.waitForFunction(
    () => document.activeElement?.id === "socketio-payload-schema",
  );
  assert.equal(await payloadBody.inputValue(), originalRequestBody);
  await requestButton.click();
  await requestRawView.click();
  await requestRaw.fill(JSON.stringify(reviewedRequest));
  await requestDialog
    .getByRole("button", { name: "字段表", exact: true })
    .click();
  await requestDialog
    .getByRole("table", { name: "请求字段", exact: true })
    .getByRole("textbox", { name: "字段名称 requestCount", exact: true })
    .waitFor();
  if (process.env.SOCKETIO_REQUEST_SCHEMA_SCREENSHOT)
    await page.screenshot({
      path: process.env.SOCKETIO_REQUEST_SCHEMA_SCREENSHOT,
    });
  await requestDialog.locator("#dialog-save").click();
  const sentBeforeGeneration = sentBodies.length;
  await generateRequest.click();
  await page.waitForFunction(() => {
    try {
      return (
        JSON.parse(document.getElementById("socketio-payload").value)
          .requestCount === 7
      );
    } catch {
      return false;
    }
  });
  assert.deepEqual(
    JSON.parse(await payloadBody.inputValue()),
    generatedRequest,
  );
  assert.equal(sentBodies.length, sentBeforeGeneration);
  assert(
    await generateRequest.evaluate(
      (button) => button === document.activeElement,
    ),
  );
  await firstMessage.click();
  assert.equal(await payloadBody.inputValue(), firstBody);
  await secondMessage.click();
  assert.deepEqual(
    JSON.parse(await payloadBody.inputValue()),
    generatedRequest,
  );
  const generatedBody = await payloadBody.inputValue();
  await assertWireBody(generatedRequest);
  for (const [text, expected] of [
    [
      '{"probe":"manual object","precise":9007199254740993}',
      {
        probe: "manual object",
        precise: 9007199254740992,
      },
    ],
    ['["manual array",1]', ["manual array", 1]],
    ['"manual string"', "manual string"],
    ["123", 123],
    ["false", false],
    ["null", null],
    ['{"broken":}', '{"broken":}'],
  ]) {
    await payloadBody.fill(text);
    await assertWireBody(expected);
  }
  await payloadFormat.selectOption("Text");
  await payloadBody.fill("  ");
  assert(await sendMessage.isDisabled());
  await payloadBody.fill('{"kind":"text"}');
  await assertWireBody('{"kind":"text"}');
  await payloadFormat.selectOption("Binary");
  assert.equal(await payloadEncoding.inputValue(), "Base64");
  const binaryContents = await payloadBody.inputValue();
  await payloadEncoding.selectOption("Hexadecimal");
  assert.equal(await payloadBody.inputValue(), binaryContents);
  await payloadBody.fill("not hexadecimal");
  const beforeInvalidBinary = sentBodies.length;
  await sendMessage.click();
  await page
    .locator("#socketio-notice")
    .getByText("请输入成对的十六进制字符", { exact: true })
    .waitFor();
  assert.equal(sentBodies.length, beforeInvalidBinary);
  await payloadFormat.selectOption("JSON");
  await payloadBody.fill("");
  assert(await sendMessage.isDisabled());
  await payloadBody.fill(generatedBody);
  for (const [index, request] of binaryRequests.entries()) {
    await page
      .locator(`[data-protocol-message="${binaryMessageStart + index}"]`)
      .click();
    assert.equal(await payloadFormat.inputValue(), "Binary");
    assert.equal(
      (await payloadEncoding.inputValue()).toLowerCase(),
      request.mode,
    );
    assert.equal(await payloadBody.inputValue(), request.raw);
    await assertWireBody(Buffer.from([0, 255, 1, 128]));
  }
  if (process.env.SOCKETIO_BINARY_REQUEST_SCREENSHOT)
    await page.screenshot({
      path: process.env.SOCKETIO_BINARY_REQUEST_SCREENSHOT,
    });
  await secondMessage.click();
  assert.equal(await exampleFormat.inputValue(), "JSON");
  assert.equal(await exampleBody.inputValue(), formattedExample);
  await schemaButton.click();
  await table.waitFor();
  await rawView.click();
  assert.deepEqual(JSON.parse(await rawSchema.inputValue()), schema);
  assert.equal(
    await rawSchema.evaluate((el) => el === document.activeElement),
    true,
  );
  await rawSchema.fill("{");
  await saveSchema.click();
  await schemaDialog
    .getByRole("alert")
    .getByText(/有效的 JSON 数据结构/)
    .waitFor();
  await page.keyboard.press("Escape");
  await schemaDialog.waitFor({ state: "hidden" });
  assert.equal(
    await schemaButton.evaluate((el) => el === document.activeElement),
    true,
  );
  await schemaButton.click();
  const addField = table.getByRole("button", {
    name: "添加 根结构 的字段",
    exact: true,
  });
  const newField = table.getByRole("textbox", {
    name: "新字段名称",
    exact: true,
  });
  await addField.click();
  assert.equal(
    await newField.evaluate((el) => el === document.activeElement),
    true,
  );
  await newField.fill("unusedVisualField");
  await newField.press("Enter");
  await table
    .getByRole("button", { name: "删除字段 unusedVisualField", exact: true })
    .click();
  await addField.click();
  await newField.fill("candidateField");
  await newField.press("Enter");
  const rename = table.getByRole("textbox", {
    name: "字段名称 candidateField",
    exact: true,
  });
  await rename.fill(reviewed);
  await rename.press("Enter");
  await table
    .getByRole("combobox", { name: "字段类型 " + reviewed, exact: true })
    .selectOption("boolean");
  await table
    .getByRole("checkbox", { name: "必填 " + reviewed, exact: true })
    .check();
  const description = table.getByRole("textbox", {
    name: "字段描述 " + reviewed,
    exact: true,
  });
  await description.fill("Reviewed in the field table");
  await description.press("Tab");
  const mockRule = table.getByRole("textbox", {
    name: "Mock 规则 " + reviewed,
    exact: true,
  });
  await mockRule.fill("true");
  await mockRule.press("Tab");
  if (process.env.SOCKETIO_FIELD_TABLE_SCREENSHOT)
    await page.screenshot({
      path: process.env.SOCKETIO_FIELD_TABLE_SCREENSHOT,
    });
  await rawView.click();
  assert.deepEqual(JSON.parse(await rawSchema.inputValue()), changedSchema);
  await saveSchema.click();
  await schemaDialog.waitFor({ state: "hidden" });
  const generatedDialog = page.getByRole("dialog", {
    name: "生成响应示例",
    exact: true,
  });
  await generateExample.click();
  assert.equal(
    JSON.parse(await generatedDialog.locator("pre").textContent())[reviewed],
    true,
  );
  await page.keyboard.press("Escape");
  await generatedDialog.waitFor({ state: "hidden" });
  assert.equal(await exampleBody.inputValue(), formattedExample);
  await page.waitForFunction(
    () => document.activeElement?.id === "socketio-example-generate",
  );
  await generateExample.click();
  await generatedDialog.waitFor();
  // A live session refresh can replace the editor while its preview is open.
  const previousEditor = await exampleBody.elementHandle();
  await page.waitForFunction((editor) => !editor.isConnected, previousEditor);
  await previousEditor.dispose();
  await generatedDialog
    .getByRole("button", { name: "应用到示例", exact: true })
    .click();
  await generatedDialog.waitFor({ state: "hidden" });
  assert.equal(JSON.parse(await exampleBody.inputValue())[reviewed], true);
  await exampleBody.fill(jsonExample);
  await exampleFormat.selectOption("Text");
  assert.equal(await exampleBody.inputValue(), jsonExample);
  await exampleFormat.selectOption("JSON");
  assert.equal(await exampleBody.inputValue(), formattedExample);
  await thirdMessage.click();
  assert.equal(await exampleFormat.inputValue(), "Binary");
  assert.equal(await exampleBody.inputValue(), binaryResponse.raw);
  assert.equal(await schemaButton.isDisabled(), true);
  await firstMessage.click();
  assert.equal(await exampleBody.inputValue(), editedExample);
  if (process.env.SOCKETIO_LISTENER_EXAMPLE_SCREENSHOT)
    await page.screenshot({
      path: process.env.SOCKETIO_LISTENER_EXAMPLE_SCREENSHOT,
    });
  await page.locator("#socketio-payload-format").selectOption("Text");
  await page.locator("#socketio-payload").fill("Ack on the same connection");
  await page.locator("#socketio-send").click();
  await page
    .locator("#socketio-result")
    .getByText("Ack on the same connection")
    .waitFor();
  await eventsTab.click();
  await first.press("Space");
  await status.getByText("当前连接监听 2 个事件", { exact: true }).waitFor();
  io.emit("unlisted-event", "outside-the-list");
  io.emit(listener.key, "seen-after-switch");
  await evidence.getByText("seen-after-switch").waitFor();
  assert.equal(await evidence.getByText("outside-the-list").count(), 0);
  assert.equal(connections, 1);
  if (process.env.SOCKETIO_LISTENER_SCREENSHOT)
    await page.screenshot({ path: process.env.SOCKETIO_LISTENER_SCREENSHOT });

  await second.press("Space");
  await status.getByText("当前连接监听 1 个事件", { exact: true }).waitFor();
  await page.locator("#socketio-stop").click();
  await page.locator("#socketio-connect").waitFor();
  const closeTab = page.locator(".tab.selected [data-close-extra-tab]");
  const dialog = page.waitForEvent("dialog");
  const close = closeTab.click();
  const confirmation = await dialog;
  const closeMessage = confirmation.message();
  await confirmation.dismiss();
  await close;
  assert.match(closeMessage, /未保存/);
  assert.equal(await firstName.inputValue(), listener.key);
  await sendTab.click();
  assert.equal(await exampleBody.inputValue(), editedExample);
  await page.locator("#socketio-save").click();
  await page
    .locator("#socketio-notice")
    .getByText(/定义已保存/)
    .waitFor();
  await page.reload();
  await entry.click();
  await eventsTab.click();
  assert.equal(await first.isChecked(), true);
  assert.equal(await second.isChecked(), false);
  assert.equal(
    await page.locator("#socketio-listener-note-1").inputValue(),
    "Always received",
  );
  await sendTab.click();
  await exampleToggle.click();
  await firstMessage.click();
  assert.equal(await exampleBody.inputValue(), editedExample);
  await secondMessage.click();
  assert.equal(await exampleBody.inputValue(), formattedExample);
  await schemaButton.click();
  await table
    .getByRole("checkbox", { name: "必填 " + reviewed, exact: true })
    .waitFor();
  await rawView.click();
  assert.deepEqual(JSON.parse(await rawSchema.inputValue()), changedSchema);
  if (process.env.SOCKETIO_LISTENER_SCHEMA_SCREENSHOT)
    await page.screenshot({
      path: process.env.SOCKETIO_LISTENER_SCHEMA_SCREENSHOT,
    });
  await page.keyboard.press("Escape");
  await schemaDialog.waitFor({ state: "hidden" });
  for (const [index, request] of binaryRequests.entries()) {
    await page
      .locator(`[data-protocol-message="${binaryMessageStart + index}"]`)
      .click();
    assert.equal(
      (await payloadEncoding.inputValue()).toLowerCase(),
      request.mode,
    );
    assert.equal(await payloadBody.inputValue(), request.raw);
  }
  await firstMessage.click();
  assert.equal(connections, 1);

  await folder.getByText(folderName, { exact: true }).click();
  await page.getByRole("button", { name: "接口列表", exact: true }).click();
  const list = page.getByRole("region", { name: "目录接口列表" });
  const selected = list.getByLabel("选择 " + node.name, { exact: true });
  await selected.check();
  const exportButton = list.getByRole("button", {
    name: "导出选中接口",
    exact: true,
  });
  const exportDialog = page.locator("#dialog");
  const confirm = exportDialog.locator("#dialog-save");
  async function confirmScope() {
    const receipt = page.waitForResponse((res) =>
      res.url().endsWith("/export-preview"),
    );
    await confirm.click();
    const preview = await receipt;
    assert.ok(preview.ok(), await preview.text());
    assert.ok((await preview.json()).scope.dependencies.length > 0);
  }
  function verifyDefinition(definition) {
    assert.equal(definition.target_type, "socketio");
    assert.equal(definition.name, node.name);
    assert.equal(definition.msg_data, outgoingEvent);
    assert.deepEqual(
      definition.request.event.parameter.map(({ key, description, value }) => ({
        key,
        description,
        value,
      })),
      [
        { key: listener.key, description: listener.description, value: "1" },
        {
          key: "listener-control",
          description: "Always received",
          value: "-1",
        },
      ],
    );
    assert.equal(definition.ack, 1);
    assert.equal(definition.message[0].response.raw, editedExample);
    assert.equal(definition.message[0].response.mode, "text");
    assert.equal(definition.message[1].response.raw, jsonExample);
    assert.equal(definition.message[1].response.mode, "json");
    assert.deepEqual(definition.message[1].response.raw_schema, changedSchema);
    assert.deepEqual(definition.message[1].request.raw_schema, reviewedRequest);
    assert.deepEqual(
      JSON.parse(definition.message[1].request.raw),
      generatedRequest,
    );
    assert.equal(definition.message[2].response.mode, "binary");
    assert.equal(definition.message[2].response.raw, binaryResponse.raw);
    assert.deepEqual(
      definition.message[2].response.raw_schema,
      binaryResponse.raw_schema ?? { type: "object" },
    );
    assert.equal(
      definition.message.find((item) => item.param_id === definition.active_id)
        .request.raw,
      "Ack on the same connection",
    );
    assert.deepEqual(
      definition.message
        .slice(1)
        .map(({ name, request }) => [name, request.mode, request.raw]),
      node.message
        .slice(1)
        .map(({ name, request }, index) => [
          name,
          request.mode,
          index === 0 ? JSON.stringify(generatedRequest, null, 4) : request.raw,
        ]),
    );
  }

  let exported;
  if (!desktop) {
    await exportButton.click();
    await confirmScope();
    await exportDialog.getByText(/手动导入文件时会跳过 Socket.IO/).waitFor();
    await exportDialog.locator("#scoped-export-accept").check();
    const download = page.waitForEvent("download").catch(() => null);
    await confirm.click();
    const file = await download;
    assert.ok(file, "Selected-interface export did not produce a download");
    const payload = JSON.parse(await readFile(await file.path(), "utf8"));
    assert.deepEqual(
      payload.apis.map((item) => item.target_type),
      ["folder", "socketio"],
    );
    exported = payload.apis.at(-1);
    verifyDefinition(exported);
    if (process.env.SOCKETIO_LISTENER_EXPORT_FILE)
      await file.saveAs(process.env.SOCKETIO_LISTENER_EXPORT_FILE);
  }
  const readClipboard = host
    ? () => host.evaluate(({ clipboard }) => clipboard.readText())
    : () => page.evaluate(() => navigator.clipboard.readText());
  const originalClipboard = await readClipboard();
  const copyChoice = exportDialog.getByRole("radio", {
    name: "Apipost 剪贴板",
    exact: true,
  });
  await exportButton.click();
  await copyChoice.check();
  await confirmScope();
  await exportDialog.getByText(/已保存定义复制到系统剪贴板/).waitFor();
  assert.equal(await confirm.textContent(), "确定复制");
  await page.keyboard.press("Escape");
  await exportDialog.waitFor({ state: "hidden" });
  assert.equal(
    await exportButton.evaluate((el) => el === document.activeElement),
    true,
  );
  assert.equal(await selected.isChecked(), true);
  assert.equal(await readClipboard(), originalClipboard);

  await exportButton.click();
  await copyChoice.check();
  await confirmScope();
  await exportDialog.getByText(/已保存定义复制到系统剪贴板/).waitFor();
  assert.equal(await exportDialog.locator("#scoped-export-accept").count(), 0);
  if (process.env.SOCKETIO_LISTENER_EXPORT_SCREENSHOT)
    await page.screenshot({
      path: process.env.SOCKETIO_LISTENER_EXPORT_SCREENSHOT,
    });
  await confirm.click();
  await exportDialog.waitFor({ state: "hidden" });
  const copied = await readClipboard();
  const definition = JSON.parse(copied);
  verifyDefinition(definition);
  if (exported) assert.deepEqual(definition, exported);
  if (process.env.SOCKETIO_LISTENER_CLIPBOARD_COPY_FILE)
    await writeFile(process.env.SOCKETIO_LISTENER_CLIPBOARD_COPY_FILE, copied, {
      mode: 0o600,
    });
  assert.equal(connections, 1);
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
  await new Promise((resolve) => io.close(resolve));
  await rm(root, { recursive: true, force: true });
}
console.log(
  desktop ? "DESKTOP_SOCKETIO_LISTENERS_UI_PASS" : "SOCKETIO_LISTENERS_UI_PASS",
);
