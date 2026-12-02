import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { _electron as electron } from "playwright";
import { desktopLayout } from "../desktop/build-layout.mjs";

const root = await mkdtemp(path.join(tmpdir(), "local-api-tray-"));
let child;
try {
  const host = await electron.launch({
    executablePath: desktopLayout().executable,
    env: { ...process.env, LOCAL_API_DESKTOP_DATA: root },
  });
  child = host.process();
  const exit = once(child, "exit");
  const page = await host.firstWindow();
  const dialog = page.getByRole("dialog", { name: "关闭工作台" });
  const close = () =>
    host.evaluate(({ BrowserWindow }) => {
      setTimeout(() => BrowserWindow.getAllWindows()[0].close(), 10);
    });
  const focusedAndVisible = () =>
    host.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].isVisible(),
    );

  await page.locator("#appearance-settings").waitFor();
  await page.locator(".sidebar [data-request]").first().click();
  const editor = page.locator("#request-name");
  await editor.fill("Tray draft");
  await close();
  await dialog.getByRole("button", { name: "取消" }).waitFor();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await editor.inputValue(), "Tray draft");
  assert(await editor.evaluate((node) => node === document.activeElement));
  assert(await focusedAndVisible());

  await close();
  await dialog.getByRole("button", { name: "保存并继续" }).click();
  const tray = dialog.getByRole("radio", { name: "最小化到托盘" });
  assert(await tray.isChecked());
  await dialog.getByRole("checkbox", { name: "不再提醒" }).check();
  await dialog.getByRole("button", { name: "确定" }).click();
  await dialog.waitFor({ state: "hidden" });
  assert(!(await focusedAndVisible()));
  assert.equal(await editor.inputValue(), "Tray draft");
  assert.match(await page.locator("#saved-state").textContent(), /已保存/);
  await host.evaluate(({ app }) => {
    app.emit("second-instance");
  });
  assert(await focusedAndVisible());

  await close();
  await dialog.waitFor({ state: "hidden" });
  for (
    let attempts = 0;
    attempts < 20 && (await focusedAndVisible());
    attempts++
  )
    await new Promise((resolve) => setTimeout(resolve, 50));
  assert(!(await focusedAndVisible()));
  await host.evaluate(({ app }) => {
    app.emit("second-instance");
  });
  await page.locator("#appearance-settings").click();
  await page.getByRole("tab", { name: "扩展设置" }).click();
  await page.locator("#workbench-close-behavior").selectOption("quit");
  await page.locator("#appearance-close").click();
  await close();
  assert.deepEqual(await exit, [0, null]);
  const saved = JSON.parse(
    await readFile(path.join(root, "workbench-ui.json"), "utf8"),
  );
  assert.equal(saved["desktop-close-mode"], "quit");
  assert.equal(saved["desktop-close-remember"], "true");
  console.log("DESKTOP_TRAY_PASS");
} finally {
  if (child && child.exitCode === null && child.signalCode === null) {
    const closed = once(child, "exit");
    child.kill();
    await closed;
  }
  await rm(root, { recursive: true, force: true });
}
