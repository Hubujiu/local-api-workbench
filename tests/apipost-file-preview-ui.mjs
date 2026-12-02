import { chromiumExecutable } from "./helpers/chromium-executable.mjs";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, _electron as electron } from "playwright";
import { desktopLayout } from "../desktop/build-layout.mjs";
import { exportApipost } from "../src/apipost-export.mjs";
import { normalizeRequest } from "../src/core.mjs";
import { Store } from "../src/runtime.mjs";
import { createApp } from "../src/server.mjs";
import { pickProjectUI } from "./helpers/pick-project-ui.mjs";

const desktop = process.argv.includes("--desktop");
const root = await mkdtemp(join(tmpdir(), "workbench-native-file-preview-"));
const store = new Store(desktop ? join(root, "projects") : root);
let browser, app, host, exited;
try {
  await store.init();
  const owner = await store.create("Apipost preview destination");
  const other = await store.create("Unaffected preview project");
  const baseline = await store.get(owner.id);
  const otherBaseline = await store.get(other.id);
  const fixture = {
    ...owner,
    name: "Same-name file scope",
    folders: ["Repeated", "Repeated (2)"],
    settings: {
      ...owner.settings,
      folderDisplayNames: { "Repeated (2)": "Repeated" },
      folderDescriptions: {
        Repeated: "First branch",
        "Repeated (2)": "Second branch",
      },
    },
    requests: ["Repeated", "Repeated (2)"].map((folder, index) =>
      normalizeRequest({
        name: "Apipost endpoint " + index,
        id: "fixture-" + index,
        folder,
        url: "http://127.0.0.1:1/" + index,
      }),
    ),
  };
  const source = process.env.APIPOST_FILE_PREVIEW_SOURCE
    ? JSON.parse(
        await readFile(process.env.APIPOST_FILE_PREVIEW_SOURCE, "utf8"),
      )
    : exportApipost(fixture);
  const [first, second] = source.apis.filter(
    ({ target_type }) => target_type === "api",
  );
  const branch = source.apis.find(
    (item) => item.target_id === second.parent_id,
  );
  const file = {
    name: "apipost-export.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(source)),
  };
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
    page = await browser.newPage({ viewport: { width: 1200, height: 850 } });
    await page.goto(app.launchUrl);
  }
  page.setDefaultTimeout(12000);
  await pickProjectUI(page, owner.id);
  await page.locator('.rail [data-page="settings"]').click();
  const anchor = page.locator('[data-settings-anchor="settings-import"]');
  if (!(await anchor.isVisible()))
    await page.getByText("导入/导出", { exact: true }).click();
  await anchor.click();
  const surface = page.locator(".settings-import-page");
  const open = surface.getByRole("button", {
    name: "预览 Apipost",
    exact: true,
  });
  const preview = page.getByRole("dialog", {
    name: "预览 Apipost",
    exact: true,
  });
  const confirm = preview.getByRole("button", {
    name: "确认导入",
    exact: true,
  });
  await surface
    .locator('input[name="local-import-source"][value="apipost-file"]')
    .check();
  await surface.locator("#import-file").setInputFiles(file);
  await open.click();
  const firstChoice = preview
    .locator("label")
    .filter({ hasText: first.name })
    .getByRole("checkbox");
  const secondChoice = preview
    .locator("label")
    .filter({ hasText: second.name })
    .getByRole("checkbox");
  assert(await firstChoice.isChecked());
  assert(await secondChoice.isChecked());
  assert.deepEqual(await store.get(owner.id), baseline);
  await firstChoice.uncheck();
  assert(await confirm.isDisabled());
  await page.keyboard.press("Escape");
  await preview.waitFor({ state: "hidden" });
  assert(await open.evaluate((node) => node === document.activeElement));
  assert.deepEqual(await store.get(owner.id), baseline);
  await open.click();
  assert(await firstChoice.isChecked());
  await firstChoice.uncheck();
  await preview.getByRole("button", { name: "更新预览", exact: true }).click();
  await preview
    .getByText("预览已更新。所选资源及必要依赖可确认导入。", { exact: true })
    .waitFor();
  if (process.env.APIPOST_FILE_PREVIEW_SCREENSHOT)
    await page.screenshot({
      path: process.env.APIPOST_FILE_PREVIEW_SCREENSHOT,
    });
  await confirm.click();
  await preview.waitFor({ state: "hidden" });
  const saved = await store.get(owner.id);
  assert.deepEqual(
    saved.requests.map(({ name }) => name),
    [second.name],
  );
  const [request] = saved.requests;
  assert.deepEqual(saved.settings.folderDescriptions, {
    [request.folder]: branch.description,
  });
  assert.equal(saved.settings.folderDisplayNames[request.folder], branch.name);
  assert.deepEqual(await store.get(other.id), otherBaseline);
  await page.reload();
  await page
    .locator("#tree [data-request]")
    .filter({ hasText: second.name })
    .waitFor({ state: "attached" });
  assert.equal(
    await page
      .locator("#tree [data-request]")
      .filter({ hasText: first.name })
      .count(),
    0,
  );
  console.log(
    desktop
      ? "APIPOST_FILE_PREVIEW_DESKTOP_PASS"
      : "APIPOST_FILE_PREVIEW_UI_PASS",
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
