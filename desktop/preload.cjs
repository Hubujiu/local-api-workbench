const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("desktop", {
  onCloseRequested: (callback) => {
    ipcRenderer.on("desktop-close-request", () => callback());
    return ipcRenderer.invoke("desktop-close-ready");
  },
  completeClose: (action, discard, language) =>
    ipcRenderer.invoke("desktop-close-choice", action, discard, language),
  appVersion: () => ipcRenderer.invoke("read-app-version"),
  windowsOverlay: process.platform === "win32",
  setWindowOverlayTheme: (theme) =>
    ipcRenderer.invoke("set-window-overlay-theme", theme),
  readWorkbenchPreferences: () =>
    ipcRenderer.invoke("read-workbench-preferences"),
  writeWorkbenchPreference: (key, value) =>
    ipcRenderer.invoke("write-workbench-preference", key, value),
  readClipboardText: () => ipcRenderer.invoke("read-import-clipboard"),
  writeClipboardText: (text) =>
    ipcRenderer.invoke("write-workbench-clipboard", text),
  openProjectTerminal: (id) => ipcRenderer.invoke("open-project-terminal", id),
  chooseDirectory: () => ipcRenderer.invoke("choose-directory"),
  openProjectLocation: (id) => ipcRenderer.invoke("open-project-location", id),
});
