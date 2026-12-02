import { installDesktopShutdown } from "../src/host-shutdown.mjs";
import { spawn } from "node:child_process";
import { installWindowClose } from "./window-close.mjs";
import { terminalLaunch } from "./terminal.mjs";
import { documentShareRoute } from "../public/document-share-model.js";
import { openWorkbenchPreferences } from "./workbench-preferences.mjs";
import {
  workbenchLanguageKey,
  workbenchText,
} from "../public/workbench-language.js";
import {
  app,
  BrowserWindow,
  session,
  ipcMain,
  shell,
  dialog,
  clipboard,
} from "electron";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "../src/server.mjs";
let service;
const windowsOverlay = process.platform === "win32";
const desktopBackground = (theme) => (theme === "dark" ? "#141922" : "#f6f7fa");
const windowOverlayColors = (theme) => ({
  height: 43,
  color: theme === "dark" ? "#0d111a" : "#eef1f7",
  symbolColor: theme === "dark" ? "#c7d3e6" : "#434d61",
});
console.error("DESKTOP_STARTING", process.versions.electron);
if (process.env.LOCAL_API_DESKTOP_DATA) {
  app.setPath("userData", process.env.LOCAL_API_DESKTOP_DATA);
}
const single = app.requestSingleInstanceLock();
if (!single) app.quit();
else
  app
    .whenReady()
    .then(async () => {
      const preferences = await openWorkbenchPreferences(
        path.join(app.getPath("userData"), "workbench-ui.json"),
      );
      service = await createApp({
        root: path.join(app.getPath("userData"), "projects"),
        resolveSystemProxy: (url) => session.defaultSession.resolveProxy(url),
        port: 0,
        rememberPort: true,
      });
      installDesktopShutdown(app, {
        async close() {
          const [receipt] = await Promise.all([
            service.close(),
            preferences.close(),
          ]);
          return receipt;
        },
      });
      session.defaultSession.setPermissionRequestHandler(
        (_contents, _permission, callback) => callback(false),
      );
      function validateSender(event) {
        if (
          !event.senderFrame ||
          new URL(event.senderFrame.url).origin !== service.url
        )
          throw Error("Untrusted renderer");
      }
      function validateWorkbenchFrame(event) {
        validateSender(event);
        if (event.sender.mainFrame !== event.senderFrame)
          throw Error("Untrusted workbench requester");
      }
      ipcMain.handle("read-workbench-preferences", (event) => {
        validateWorkbenchFrame(event);
        return preferences.read();
      });
      ipcMain.handle("write-workbench-preference", (event, key, value) => {
        validateWorkbenchFrame(event);
        return preferences.write(key, value);
      });
      ipcMain.handle("read-import-clipboard", (event) => {
        validateSender(event);
        if (event.sender.mainFrame !== event.senderFrame)
          throw Error("Untrusted clipboard requester");
        return clipboard.readText();
      });
      ipcMain.handle("write-workbench-clipboard", (event, text) => {
        validateWorkbenchFrame(event);
        if (typeof text !== "string") throw Error("Clipboard text is invalid");
        clipboard.writeText(text);
      });
      ipcMain.handle("read-app-version", (event) => {
        validateSender(event);
        return app.getVersion();
      });
      ipcMain.handle("choose-directory", async (event) => {
        validateSender(event);
        const result = await dialog.showOpenDialog({
          properties: ["openDirectory", "createDirectory"],
        });
        return result.canceled ? null : result.filePaths[0];
      });
      ipcMain.handle("open-project-location", async (event, id) => {
        validateSender(event);
        await service.store.get(id);
        const error = await shell.openPath(
          path.dirname(service.store.file(id)),
        );
        if (error) throw Error(error);
      });
      ipcMain.handle("open-project-terminal", async (event, id) => {
        validateSender(event);
        await service.store.get(id);
        const spec = terminalLaunch(path.dirname(service.store.file(id)));
        return new Promise((resolve, reject) => {
          const child = spawn(spec.command, spec.args, spec.options);
          child.once("error", reject);
          child.once("spawn", () => {
            child.unref();
            resolve({ ok: true });
          });
        });
      });
      const initialTheme = preferences.read().theme || "light";
      const win = new BrowserWindow({
        width: 1440,
        height: 960,
        minWidth: 950,
        minHeight: 680,
        title: "Local API",
        backgroundColor: desktopBackground(initialTheme),
        ...(windowsOverlay
          ? {
              titleBarStyle: "hidden",
              titleBarOverlay: windowOverlayColors(initialTheme),
            }
          : {}),
        webPreferences: {
          preload: fileURLToPath(new URL("./preload.cjs", import.meta.url)),
          nodeIntegration: false,
          contextIsolation: true,
          sandbox: true,
        },
      });
      if (windowsOverlay) {
        ipcMain.handle("set-window-overlay-theme", (event, theme) => {
          validateWorkbenchFrame(event);
          if (!["light", "dark"].includes(theme))
            throw Error("Invalid window theme request");
          win.setBackgroundColor(desktopBackground(theme));
          win.setTitleBarOverlay(windowOverlayColors(theme));
        });
      }
      win.webContents.setWindowOpenHandler(({ url }) => {
        const target = new URL(url);
        const share =
          target.origin === service.url &&
          !target.search &&
          !target.hash &&
          documentShareRoute.test(target.pathname);
        if (share || service.oauthAllowed(url)) shell.openExternal(url);
        return { action: "deny" };
      });
      win.webContents.on("will-navigate", (event, url) => {
        if (new URL(url).origin !== service.url) event.preventDefault();
      });
      const windowClose = installWindowClose(win, validateWorkbenchFrame);
      win.webContents.on("will-prevent-unload", (event) => {
        if (windowClose.allowDiscard()) {
          event.preventDefault();
          return;
        }
        const language = preferences.read()[workbenchLanguageKey];
        const text = workbenchText.bind(null, language);
        const choice = dialog.showMessageBoxSync(win, {
          type: "question",
          title: text("未保存的修改"),
          message: text("当前有未保存的修改，是否放弃并退出？"),
          buttons: [text("留在应用"), text("放弃并退出")],
          defaultId: 0,
          cancelId: 0,
        });
        if (choice === 1) event.preventDefault();
        else windowClose.resume();
      });
      win.setMenuBarVisibility(false);
      await win.loadURL(service.launchUrl);
      console.error("DESKTOP_READY", service.url);
      app.on("window-all-closed", () => app.quit());
    })
    .catch((error) => {
      console.error("DESKTOP_STARTUP_FAILURE", error.stack || error);
      app.exit(1);
    });
