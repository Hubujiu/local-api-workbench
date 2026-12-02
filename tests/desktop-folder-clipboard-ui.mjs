import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { _electron as electron } from "playwright";
import { desktopLayout } from "../desktop/build-layout.mjs";

const profile = await mkdtemp(join(tmpdir(), "workbench-folder-clipboard-"));
let host, child, exited;
try {
  host = await electron.launch({
    executablePath: desktopLayout().executable,
    env: { ...process.env, LOCAL_API_DESKTOP_DATA: profile },
  });
  child = host.process();
  exited = once(child, "exit");
  const page = await host.firstWindow();
  const name = "Scope for clipboard";
  const description = "Saved desktop folder description";
  await page.locator("#add-request").click();
  await page.locator("#new-folder").click();
  const editor = page.getByRole("region", { name: "目录 工作区", exact: true });
  await editor.getByRole("textbox", { name: "名称", exact: true }).fill(name);
  await editor
    .getByRole("textbox", { name: "目录 Markdown 正文" })
    .fill(description);
  await editor.getByRole("button", { name: "保存", exact: true }).click();

  const sentinel = "desktop clipboard cancellation fixture";
  await host.evaluate(
    ({ clipboard }, text) => clipboard.writeText(text),
    sentinel,
  );
  const entries = page.locator("#tree").getByText(name, { exact: true });
  const menu = page.locator("#api-folder-row-menu");
  const copy = menu.getByRole("menuitem", { name: "复制", exact: true });
  await entries.click({ button: "right" });
  await copy.waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await menu.isVisible(), false);
  assert.equal(
    await page.evaluate(() => document.activeElement.dataset.folderMenu),
    name,
  );
  assert.equal(
    await host.evaluate(({ clipboard }) => clipboard.readText()),
    sentinel,
  );

  await entries.click({ button: "right" });
  await copy.click();
  await page.locator("#toast").getByText("复制成功", { exact: true }).waitFor();
  const copied = JSON.parse(
    await host.evaluate(({ clipboard }) => clipboard.readText()),
  );
  assert.deepEqual(copied.folders, [name]);
  assert.equal(copied.folderSettings.folderDescriptions[name], description);

  await page.locator("#add-request").click();
  await page.locator('[data-tree-import="paste"]').click();
  await entries.nth(1).waitFor();
  assert.equal(await entries.count(), 2);
  await host.evaluate(({ app }) => setTimeout(() => app.quit(), 50));
  assert.deepEqual(await exited, [0, null]);
  console.log("DESKTOP_FOLDER_CLIPBOARD_UI_PASS");
} finally {
  if (child && child.exitCode === null && child.signalCode === null) {
    child.kill("SIGKILL");
    await exited;
  }
  await rm(profile, { recursive: true, force: true });
}
