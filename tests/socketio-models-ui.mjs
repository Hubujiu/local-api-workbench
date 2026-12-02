import { chromiumExecutable } from "./helpers/chromium-executable.mjs";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, _electron as electron } from "playwright";
import { desktopLayout } from "../desktop/build-layout.mjs";
import { socketIOReferenceModelId } from "../public/socketio-example-schema.js";
import { Store } from "../src/runtime.mjs";
import { createApp } from "../src/server.mjs";
import { extendedProtocolFixture } from "./fixtures/apipost-extended-protocols.mjs";
import { pickProjectUI } from "./helpers/pick-project-ui.mjs";

const desktop = process.argv.includes("--desktop");
const root = await mkdtemp(join(tmpdir(), "workbench-socketio-models-"));
const store = new Store(desktop ? join(root, "projects") : root);
let app, browser, host, exited;
try {
  await store.init();
  const path = process.env.SOCKETIO_NATIVE_MODEL_CLIPBOARD;
  const original = path
    ? JSON.parse(await readFile(path, "utf8"))
    : extendedProtocolFixture().apis[0];
  original.name = "SocketIO Model Return Acceptance";
  original.url = "http://127.0.0.1:1/";
  const message = original.message[1] ?? original.message[0];
  if (!path) message.response = { mode: "json", raw: "{}", raw_parameter: [] };
  assert.equal(
    message.response?.mode,
    "json",
    "Expected a JSON model response",
  );
  message.response.raw_schema ??= {
    type: "object",
    properties: {
      inline: { type: "string" },
      abcdef012345: { "x-tmp-properties": true },
    },
    "x-schema-orders": ["inline", "abcdef012345", "modelSlot"],
    required: ["abcdef012345", "modelSlot"],
    "x-schema-refs": {
      modelSlot: { $ref: "#/components/schemas/testing-model" },
    },
  };
  original.active_id = message.param_id;
  const composition = original.message.find(
    ({ name, response }) =>
      name === "Local Composition" &&
      response?.raw_schema?.properties?.choice?.anyOf,
  ) ?? {
    name: "Combination scope",
    param_id: "workbench-combination-regression",
    request: { mode: "json", raw: "{}" },
    response: {
      mode: "json",
      raw: '{"before":"retained until confirmation"}',
      raw_schema: {
        type: "object",
        properties: {
          choice: { anyOf: [{ type: "integer", default: 7 }] },
          merged: {
            allOf: [
              {
                type: "object",
                properties: { first: { type: "integer", default: 2 } },
              },
              {
                type: "object",
                properties: { second: { type: "string", default: "two" } },
              },
            ],
          },
          unique: {
            oneOf: [
              { type: "string", default: "one-wire" },
              { type: "integer", default: 9 },
            ],
          },
        },
      },
    },
  };
  if (!original.message.includes(composition))
    original.message.push(composition);
  const [initialReference] = Object.values(
    message.response.raw_schema["x-schema-refs"],
  );
  const modelID = socketIOReferenceModelId(initialReference);
  const importedPatch = initialReference["x-schema-overrides"]?.code;
  if (importedPatch !== undefined)
    original.name = "SocketIO Model Field Settings Workbench Return";
  const model = {
    id: modelID,
    name: "SocketIO Model Acceptance",
    schema: {
      type: "object",
      properties: {
        code: {
          type: "string",
          description: "Synthetic marker",
          default: "isolated-model",
        },
      },
      required: ["code"],
    },
  };
  const extra = {
    id: "second-model",
    name: "Additional response model",
    schema: {
      type: "object",
      properties: {
        generatedLocalNumber: { type: "integer", "x-schema-mock": "9" },
      },
    },
  };
  const rootComposition = {
    id: "root-combination-model",
    name: "SocketIO Root Combination Acceptance",
    schema: { allOf: [model.schema, extra.schema] },
  };
  const key = "Model clip scope";
  const foreign = await store.create("Unrelated Socket.IO project");
  foreign.dictionary = [
    { ...model, id: "foreign-id", name: "Foreign project model" },
  ];
  foreign.folders = [key];
  await store.save(foreign);
  const owner = await store.create("Socket.IO model project");
  owner.dictionary = [
    model,
    extra,
    { id: "primitive-model", name: "Scalar model", schema: { type: "string" } },
    rootComposition,
  ];
  owner.folders = [key];
  await store.save(owner);
  let page;
  if (desktop) {
    host = await electron.launch({
      executablePath: desktopLayout().executable,
      env: { ...process.env, LOCAL_API_DESKTOP_DATA: root },
    });
    exited = once(host.process(), "exit");
    page = await host.firstWindow();
  } else {
    app = await createApp({ root, port: 0 });
    browser = await chromium.launch({
      executablePath: chromiumExecutable,
      headless: true,
    });
    page = await browser.newPage({
      viewport: { width: 1250, height: 880 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    await page.goto(app.launchUrl);
  }
  page.setDefaultTimeout(12000);
  const setClipboard = (value) =>
    desktop
      ? host.evaluate(({ clipboard }, text) => clipboard.writeText(text), value)
      : page.evaluate((text) => navigator.clipboard.writeText(text), value);
  const getClipboard = () =>
    desktop
      ? host.evaluate(({ clipboard }) => clipboard.readText())
      : page.evaluate(() => navigator.clipboard.readText());
  const folder = page.locator(`[data-tree-folder="${key}"] > summary`);
  const entry = page
    .locator("#tree [data-socketio-definition]")
    .filter({ hasText: original.name });
  const schemaButton = page.locator("#socketio-example-schema");
  const schema = page.getByRole("dialog", {
    name: "响应数据结构",
    exact: true,
  });
  const picker = page.getByRole("dialog", { name: "选择模型", exact: true });
  const search = picker.getByRole("searchbox", { name: "搜索模型名称" });
  const add = schema.getByRole("button", {
    name: "添加 根结构 的字段",
    exact: true,
  });
  const link = schema.getByRole("button", { name: "引用模型", exact: true });
  const saveSchema = schema.getByRole("button", { name: "确定", exact: true });
  const generate = page.locator("#socketio-example-generate");
  const response = page.getByRole("dialog", {
    name: "生成响应示例",
    exact: true,
  });
  const active = (element) =>
    element.evaluate((el) => el.ownerDocument.activeElement === el);
  const open = async () => {
    await entry.click();
    await page.locator('[data-tabbed-protocol-panel="message"]').click();
    if (!(await schemaButton.isVisible()))
      await page.locator("#socketio-example-toggle").click();
    await schemaButton.click();
  };
  const paste = async (id) => {
    await pickProjectUI(page, id);
    await setClipboard(JSON.stringify(original));
    await folder.click({ button: "right" });
    await page
      .getByRole("menuitem", { name: "粘贴接口/文本", exact: true })
      .click();
    await open();
  };
  const openPicker = async () => {
    await add.click();
    await link.click();
    assert(await active(search));
  };
  const raw = async () => {
    await schema.getByRole("button", { name: "Raw 编辑", exact: true }).click();
    return JSON.parse(
      await schema
        .getByRole("textbox", { name: "响应数据结构 JSON" })
        .inputValue(),
    );
  };
  const save = async () => {
    await page.locator("#socketio-save").click();
    await page
      .locator("#socketio-notice")
      .getByText(/定义已保存/)
      .waitFor();
  };

  await paste(foreign.id);
  await schema.getByText(`缺少模型 ${modelID}`, { exact: true }).waitFor();
  await openPicker();
  assert.equal(
    await picker.getByRole("checkbox", { name: model.name }).count(),
    0,
  );
  await picker
    .getByRole("checkbox", { name: "Foreign project model" })
    .waitFor();
  await page.keyboard.press("Escape");
  await picker.waitFor({ state: "hidden" });
  assert(await active(link));
  await page.keyboard.press("Escape");
  await schema.waitFor({ state: "hidden" });
  assert(await active(schemaButton));
  await generate.click();
  await page.getByText("当前项目缺少引用的模型", { exact: true }).waitFor();

  await schemaButton.click();
  const relink = schema.getByRole("button", { name: "更换模型", exact: true });
  await relink.click();
  const replacement = picker.getByRole("radio", {
    name: "Foreign project model",
    exact: true,
  });
  await replacement.check();
  await page.keyboard.press("Escape");
  await picker.waitFor({ state: "hidden" });
  assert(await active(relink));
  await relink.click();
  assert(!(await replacement.isChecked()));
  await replacement.check();
  await picker.getByRole("button", { name: "确认", exact: true }).click();
  await schema.getByText("Foreign project model", { exact: true }).waitFor();
  const rebound = await raw();
  const [replacementReference] = Object.values(rebound["x-schema-refs"]);
  assert.equal(socketIOReferenceModelId(replacementReference), "foreign-id");
  assert.deepEqual(
    replacementReference["x-schema-overrides"],
    initialReference["x-schema-overrides"],
  );
  await saveSchema.click();
  await save();

  await paste(owner.id);
  const summary = schema
    .locator("summary")
    .getByText(model.name, { exact: true });
  await summary.click();
  const hiddenLine = schema.getByText("code · 已隐藏", { exact: true });
  const showField = schema.getByRole("button", {
    name: "显示字段 code",
    exact: true,
  });
  if (importedPatch === null) {
    await hiddenLine.waitFor();
    await showField.click();
  }
  const descriptionLine = (text) =>
    schema.getByText("code · string · " + text, { exact: true });
  const beforeDescription =
    importedPatch?.description ?? model.schema.properties.code.description;
  const beforeDefault =
    importedPatch?.default ?? model.schema.properties.code.default;
  await descriptionLine(beforeDescription).waitFor();
  const editField = schema.getByRole("button", {
    name: "字段设置 code",
    exact: true,
  });
  const fieldDialog = page.getByRole("dialog", {
    name: "字段设置 · code",
    exact: true,
  });
  const description = fieldDialog.getByRole("textbox", {
    name: "字段描述",
    exact: true,
  });
  const defaultValue = fieldDialog.getByRole("textbox", {
    name: "默认值（JSON）",
    exact: true,
  });
  const confirmField = fieldDialog.getByRole("button", {
    name: "确认",
    exact: true,
  });
  await editField.click();
  assert(await active(description));
  assert.equal(await description.inputValue(), beforeDescription);
  assert.equal(await defaultValue.inputValue(), JSON.stringify(beforeDefault));
  await description.fill("This should be discarded");
  await defaultValue.fill("123");
  await confirmField.click();
  await fieldDialog
    .getByRole("alert")
    .getByText(/标量 JSON/)
    .waitFor();
  assert(await active(defaultValue));
  await page.keyboard.press("Escape");
  await fieldDialog.waitFor({ state: "hidden" });
  assert(await active(editField));
  await descriptionLine(beforeDescription).waitFor();
  await editField.click();
  const restoreDescription = fieldDialog.getByRole("button", {
    name: "恢复模型说明",
    exact: true,
  });
  const restoreDefault = fieldDialog.getByRole("button", {
    name: "恢复模型默认值",
    exact: true,
  });
  assert.equal(
    await restoreDescription.isEnabled(),
    importedPatch?.description !== undefined,
  );
  assert.equal(
    await restoreDefault.isEnabled(),
    importedPatch?.default !== undefined,
  );
  if (await restoreDescription.isEnabled()) {
    await restoreDescription.click();
    assert.equal(
      await description.inputValue(),
      model.schema.properties.code.description,
    );
  }
  if (await restoreDefault.isEnabled()) {
    await restoreDefault.click();
    assert.equal(
      await defaultValue.inputValue(),
      JSON.stringify(model.schema.properties.code.default),
    );
  }
  await confirmField.click();
  await descriptionLine(model.schema.properties.code.description).waitFor();
  await schema
    .getByRole("button", { name: "隐藏字段 code", exact: true })
    .click();
  await hiddenLine.waitFor();
  assert(await active(summary));
  const suppressed = await raw();
  assert.equal(
    Object.values(suppressed["x-schema-refs"])[0]["x-schema-overrides"].code,
    null,
  );
  await saveSchema.click();
  await save();
  await page.reload();
  await open();
  await summary.click();
  await hiddenLine.waitFor();
  await page.keyboard.press("Escape");
  await generate.click();
  assert(
    !Object.hasOwn(
      JSON.parse(await response.locator("pre").textContent()),
      "code",
    ),
  );
  await response.getByRole("button", { name: "取消", exact: true }).click();
  await schemaButton.click();
  await summary.click();
  await showField.click();
  await descriptionLine(model.schema.properties.code.description).waitFor();
  await editField.click();
  const override = "Description reviewed in Workbench";
  const defaultOverride = "WorkBench default marker";
  const advanced = fieldDialog.locator(".socketio-model-advanced");
  const enumeration = advanced.getByRole("textbox", {
    name: "枚举（JSON数组）",
  });
  const format = advanced.getByRole("textbox", { name: "Format", exact: true });
  const mock = advanced.getByRole("textbox", {
    name: "Mock 规则",
    exact: true,
  });
  const advancedPatch = {
    enum: ["enum-alpha", "enum-beta"],
    format: "date",
    "x-schema-mock": '@string("a",3)',
  };
  await description.fill(override);
  await defaultValue.fill(JSON.stringify(defaultOverride));
  await advanced.locator("summary").click();
  await enumeration.fill("[3]");
  await confirmField.click();
  await fieldDialog
    .getByRole("alert")
    .getByText(/枚举须为与字段类型一致/)
    .waitFor();
  assert(await active(enumeration));
  await enumeration.fill(JSON.stringify(advancedPatch.enum));
  await format.fill(advancedPatch.format);
  await mock.fill(advancedPatch["x-schema-mock"]);
  if (process.env.SOCKETIO_MODEL_OVERRIDE_SCREENSHOT)
    await page.screenshot({
      path: process.env.SOCKETIO_MODEL_OVERRIDE_SCREENSHOT,
    });
  await confirmField.click();
  await descriptionLine(override).waitFor();
  await summary.click();
  await openPicker();
  assert(
    await picker.getByRole("checkbox", { name: /Scalar model/ }).isDisabled(),
  );
  assert(
    await picker
      .getByRole("checkbox", { name: new RegExp(rootComposition.name) })
      .isDisabled(),
  );
  assert.equal(
    await picker
      .getByRole("checkbox", { name: "Foreign project model" })
      .count(),
    0,
  );
  const choice = picker.getByRole("checkbox", {
    name: extra.name,
    exact: true,
  });
  await search.fill("Additional response");
  await choice.check();
  await search.fill("no models in this filter");
  await picker.getByText("没有匹配的模型", { exact: true }).waitFor();
  await search.fill("Additional response");
  assert(await choice.isChecked());
  await picker.getByRole("button", { name: "取消", exact: true }).click();
  assert(await active(link));
  await link.click();
  assert.equal(await choice.isChecked(), false);
  await choice.check();
  if (process.env.SOCKETIO_MODELS_SCREENSHOT)
    await page.screenshot({ path: process.env.SOCKETIO_MODELS_SCREENSHOT });
  await picker.getByRole("button", { name: "确认", exact: true }).click();
  const linked = await raw();
  assert.deepEqual(
    Object.values(linked["x-schema-refs"]).map(socketIOReferenceModelId),
    [modelID, extra.id],
  );
  assert.doesNotMatch(JSON.stringify(linked), /x-tmp-properties/);
  assert.deepEqual(
    Object.values(linked["x-schema-refs"])[0]["x-schema-overrides"],
    {
      code: {
        description: override,
        default: defaultOverride,
        ...advancedPatch,
      },
    },
  );
  await saveSchema.click();
  await save();
  await page.reload();
  await open();
  await summary.click();
  await descriptionLine(override).waitFor();
  await editField.click();
  assert.equal(
    await defaultValue.inputValue(),
    JSON.stringify(defaultOverride),
  );
  assert.equal(await format.inputValue(), advancedPatch.format);
  await advanced
    .getByRole("button", { name: "恢复模型高级设置", exact: true })
    .click();
  assert.equal(await enumeration.inputValue(), "");
  assert.equal(await mock.inputValue(), "");
  await restoreDescription.click();
  assert.equal(
    await defaultValue.inputValue(),
    JSON.stringify(defaultOverride),
  );
  await fieldDialog.getByRole("button", { name: "取消", exact: true }).click();
  await descriptionLine(override).waitFor();
  const extraRow = schema.getByRole("row").filter({ hasText: extra.name });
  await extraRow.getByRole("button", { name: "解除关联", exact: true }).click();
  const detached = await raw();
  assert.deepEqual(
    Object.values(detached["x-schema-refs"]).map(socketIOReferenceModelId),
    [modelID],
  );
  assert.deepEqual(
    detached.properties.generatedLocalNumber,
    extra.schema.properties.generatedLocalNumber,
  );
  await saveSchema.click();
  await generate.click();
  const example = JSON.parse(await response.locator("pre").textContent());
  assert.equal(example.code, "aaa");
  assert.equal(example.generatedLocalNumber, 9);
  await response
    .getByRole("button", { name: "应用到示例", exact: true })
    .click();
  await save();

  const selectComposition = page
    .locator("[data-protocol-message]")
    .getByText(composition.name, { exact: true });
  await selectComposition.click();
  const originalExample = await page
    .locator("#socketio-example-body")
    .inputValue();
  const initialBranches =
    composition.response.raw_schema.properties.choice.anyOf;
  const branchLabel = "anyOf 分支 " + (initialBranches.length + 1);
  const append = schema.getByRole("button", {
    name: "添加 choice 的分支",
    exact: true,
  });
  const branchType = schema.getByRole("combobox", {
    name: "字段类型 " + branchLabel,
    exact: true,
  });
  const branchRemove = schema.getByRole("button", {
    name: "删除字段 " + branchLabel,
    exact: true,
  });
  const choiceType = schema.getByRole("combobox", {
    name: "字段类型 choice",
    exact: true,
  });
  await schemaButton.click();
  assert.equal(await choiceType.inputValue(), "anyOf");
  await append.click();
  assert.equal(await branchType.inputValue(), "object");
  assert(await active(append));
  await branchRemove.click();
  assert(await branchType.isHidden());
  assert(await active(append));
  await choiceType.selectOption("oneOf");
  await schema
    .getByRole("combobox", {
      name: "字段类型 oneOf 分支 1",
      exact: true,
    })
    .first()
    .waitFor();
  await page.keyboard.press("Escape");
  await schema.waitFor({ state: "hidden" });
  assert(await active(schemaButton));
  await schemaButton.click();
  assert.equal(await choiceType.inputValue(), "anyOf");
  await append.click();
  await branchType.selectOption("boolean");
  if (process.env.SOCKETIO_COMPOSITION_SCREENSHOT)
    await page.screenshot({
      path: process.env.SOCKETIO_COMPOSITION_SCREENSHOT,
    });
  const changedComposition = await raw();
  assert.deepEqual(changedComposition.properties.choice.anyOf, [
    ...initialBranches,
    { type: "boolean" },
  ]);
  await saveSchema.click();
  await generate.click();
  const combinationSample = JSON.parse(
    await response.locator("pre").textContent(),
  );
  assert.deepEqual(combinationSample.merged, { first: 2, second: "two" });
  assert(["one-wire", 9].includes(combinationSample.unique));
  await response.getByRole("button", { name: "取消", exact: true }).click();
  assert.equal(
    await page.locator("#socketio-example-body").inputValue(),
    originalExample,
  );
  assert(await active(generate));
  await generate.click();
  const savedCombinationSample = JSON.parse(
    await response.locator("pre").textContent(),
  );
  await response
    .getByRole("button", { name: "应用到示例", exact: true })
    .click();
  await save();
  await page.reload();
  await open();
  assert.equal(await branchType.inputValue(), "boolean");
  await page.keyboard.press("Escape");
  await schema.waitFor({ state: "hidden" });

  await folder.click();
  await page.getByRole("button", { name: "接口列表", exact: true }).click();
  const list = page.getByRole("region", { name: "目录接口列表" });
  await list.getByLabel("选择 " + original.name, { exact: true }).check();
  await list.getByRole("button", { name: "导出选中接口", exact: true }).click();
  await page.getByRole("radio", { name: /Apipost 剪贴板/ }).check();
  await page.locator("#dialog-save").click();
  const confirm = page.getByRole("dialog", {
    name: "复制 Socket.IO 接口",
    exact: true,
  });
  await confirm
    .getByText("剪贴板只携带模型引用。目标项目需要同 ID 的模型。", {
      exact: true,
    })
    .waitFor();
  await confirm.getByText(/重新粘贴后可能隐藏有覆盖设置的字段/).waitFor();
  await confirm.getByRole("button", { name: "确定复制", exact: true }).click();
  await confirm.waitFor({ state: "hidden" });
  const clipboard = await getClipboard();
  const copied = JSON.parse(clipboard);
  const stored = copied.message.find((entry) => entry.name === message.name);
  assert.deepEqual(stored.response.raw_schema, detached);
  assert.equal(JSON.parse(stored.response.raw).code, "aaa");
  const storedCombination = copied.message.find(
    (entry) => entry.name === composition.name,
  );
  assert.deepEqual(storedCombination.response.raw_schema, changedComposition);
  assert.deepEqual(
    JSON.parse(storedCombination.response.raw),
    savedCombinationSample,
  );
  if (process.env.SOCKETIO_MODELS_EXPORT)
    await writeFile(process.env.SOCKETIO_MODELS_EXPORT, clipboard);
  assert.deepEqual((await store.get(owner.id)).dictionary, owner.dictionary);
  assert.deepEqual(
    (await store.get(foreign.id)).dictionary,
    foreign.dictionary,
  );
  console.log(
    desktop ? "SOCKETIO_MODELS_DESKTOP_PASS" : "SOCKETIO_MODELS_UI_PASS",
  );
} finally {
  await browser?.close();
  await app?.close();
  if (host) {
    await host.close();
    await exited;
  }
  await rm(root, { recursive: true, force: true });
}
