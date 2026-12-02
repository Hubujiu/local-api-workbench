import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { _electron as electron } from "playwright";
import { desktopJourneyOptions } from "./helpers/desktop-journey-options.mjs";

const args = process.argv.slice(2);
const windowsShell = args.includes("--windows-shell");
if (windowsShell) assert.equal(process.platform, "win32");
const { executable } = desktopJourneyOptions(
  args.filter((arg) => arg !== "--windows-shell"),
);
const root = await mkdtemp(path.join(tmpdir(), "local-api-tray-"));
const env = { ...process.env, LOCAL_API_DESKTOP_DATA: root };
const run = promisify(execFile);
const shellIcon = (...args) =>
  run("pwsh.exe", [
    "-NoProfile", "-STA", "-File",
    fileURLToPath(new URL("./helpers/invoke-windows-tray.ps1", import.meta.url)),
    ...args,
  ], { windowsHide: true, timeout: 15000 });
let host, child;
try {
  const existingIcons = windowsShell
    ? (await shellIcon("-ListExisting")).stdout.trim().split(/\s+/).filter(Boolean)
    : [];
  host = await electron.launch({
    executablePath: executable,
    env,
  });
  child = host.process();
  const exit = once(child, "exit");
  const page = await host.firstWindow();
  const dialog = page.getByRole("dialog", { name: "关闭工作台" });
  const close = () =>
    host.evaluate(({ BrowserWindow }) => {
      setTimeout(() => BrowserWindow.getAllWindows()[0].close(), 10);
    });
  const windowVisible = () =>
    host.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].isVisible(),
    );
  const reopen = async () => {
    if (process.platform === "win32") {
      await run(executable, [], { env, windowsHide: true, timeout: 15000 });
    } else {
      await host.evaluate(({ app }) => app.emit("second-instance"));
    }
    await page.waitForFunction(() => document.visibilityState === "visible");
    assert(await windowVisible());
  };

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
  assert(await windowVisible());

  await close();
  await dialog.getByRole("button", { name: "保存并继续" }).click();
  const tray = dialog.getByRole("radio", { name: "最小化到托盘" });
  assert(await tray.isChecked());
  await dialog.getByRole("checkbox", { name: "不再提醒" }).check();
  await dialog.getByRole("button", { name: "确定" }).click();
  await dialog.waitFor({ state: "hidden" });
  assert(!(await windowVisible()));
  assert.equal(await editor.inputValue(), "Tray draft");
  assert.match(await page.locator("#saved-state").textContent(), /已保存/);
  if (windowsShell) {
    await shellIcon(...(existingIcons.length ? ["-ExcludeIds", existingIcons.join(",")] : []));
    await page.waitForFunction(() => document.visibilityState === "visible");
    assert(await windowVisible());
    assert.equal(await editor.inputValue(), "Tray draft");
    console.log("WINDOWS_NOTIFICATION_ICON_REOPEN_PASS");
  } else await reopen();

  await close();
  await dialog.waitFor({ state: "hidden" });
  for (let attempts = 0; attempts < 20 && (await windowVisible()); attempts++)
    await new Promise((resolve) => setTimeout(resolve, 50));
  assert(!(await windowVisible()));
  await reopen();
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
} catch (error) {
  console.error("DESKTOP_TRAY_FAILED", error.message);
  throw error;
} finally {
  if (child && child.exitCode === null && child.signalCode === null) {
    await host.close();
  }
  await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
}
