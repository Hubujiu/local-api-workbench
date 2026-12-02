import { app, ipcMain, Menu, Tray } from "electron";
import { fileURLToPath } from "node:url";

export function installWindowClose(win, validateFrame) {
  let ready = false;
  let requested = false;
  let quitting = false;
  let discardOnExit = false;
  let tray;
  let currentLanguage = "zh";

  const show = () => {
    if (win.isDestroyed()) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  };
  const quit = () => {
    show();
    app.quit();
  };
  const hide = () => {
    if (!tray) {
      const icon = fileURLToPath(
        new URL("../public/assets/workbench-tray.png", import.meta.url),
      );
      tray = new Tray(icon);
      tray.setToolTip("Local API Workbench");
      tray.on("click", show);
      tray.on("double-click", show);
    }
    const english = currentLanguage === "en";
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: english ? "Show workbench" : "打开工作台", click: show },
        { type: "separator" },
        { label: english ? "Quit" : "退出", click: quit },
      ]),
    );
    win.hide();
  };
  win.webContents.on(
    "did-start-navigation",
    ({ isMainFrame, isSameDocument }) => {
      if (isMainFrame && !isSameDocument) {
        ready = false;
        requested = false;
      }
    },
  );
  ipcMain.handle("desktop-close-ready", (event) => {
    validateFrame(event);
    if (event.sender !== win.webContents) throw Error("Invalid desktop window");
    ready = true;
  });
  ipcMain.handle("desktop-close-choice", (event, action, discard, language) => {
    validateFrame(event);
    if (
      event.sender !== win.webContents ||
      !ready ||
      !requested ||
      !["cancel", "tray", "quit"].includes(action) ||
      typeof discard !== "boolean"
    )
      throw Error("Invalid close choice");
    currentLanguage = language === "en" ? "en" : "zh";
    if (action === "tray") hide();
    requested = false;
    if (action === "quit") {
      discardOnExit = discard;
      app.quit();
    }
  });
  win.on("close", (event) => {
    if (quitting || !ready || win.webContents.isCrashed()) return;
    event.preventDefault();
    if (requested) return;
    requested = true;
    win.webContents.send("desktop-close-request");
  });
  app.on("before-quit", () => {
    quitting = true;
  });
  app.on("will-quit", () => tray?.destroy());
  app.on("second-instance", show);
  app.on("activate", show);
  return {
    allowDiscard: () => discardOnExit,
    resume() {
      quitting = false;
      discardOnExit = false;
    },
  };
}
