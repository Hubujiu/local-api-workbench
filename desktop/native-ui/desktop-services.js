import { appInfo, Clipboard } from "nsh";
import { Application, Tray, Window } from "nsh/desktop";
import trayIcon from "./workbench-tray.png";
import { localSession, serviceFetch } from "./session.js";

export function desktopServices(launchUrl) {
  let listener,
    requested = false,
    forceQuit = false;
  const show = () => {
    const win = Window.get("main");
    win?.show();
    win?.focus();
  };
  const close = (quit = false) => {
    forceQuit ||= quit;
    if (!listener) return Application.quit();
    if (requested) return;
    requested = true;
    return listener({ quit: forceQuit });
  };
  const desktop = {
    appVersion: async () => appInfo().version,
    readClipboardText: () => Clipboard.readText(),
    writeClipboardText: (text) => Clipboard.write({ text }),
    async onCloseRequested(fn) {
      listener = fn;
    },
    async completeClose(choice, _discard, language) {
      requested = false;
      if (choice === "cancel") {
        forceQuit = false;
        Application.cancelQuitRequest();
        return;
      }
      if (choice === "quit" || forceQuit) {
        await Application.quit();
        return;
      }
      if (choice !== "tray") throw Error("无法识别关闭方式");
      Application.cancelQuitRequest();
      Tray.set({
        icon: trayIcon,
        tooltip: "Local API Workbench",
        onClick: show,
        menu: [
          {
            label: language === "en" ? "Show workbench" : "打开工作台",
            onSelect: show,
          },
          { type: "separator" },
          {
            label: language === "en" ? "Quit" : "退出",
            onSelect: () => {
              show();
              return close(true);
            },
          },
        ],
      });
      Window.get("main")?.hide();
    },
  };
  if (launchUrl) {
    const { url, token } = localSession(launchUrl);
    const transport = serviceFetch(url.origin, globalThis.fetch);
    const call = async (action, data, binary) => {
      const response = await transport("/api/desktop/" + action, {
        method: "POST",
        headers: {
          "x-native-token": token,
          "x-native-dialog": "1",
          "content-type": binary
            ? "application/octet-stream"
            : "application/json",
        },
        body: binary ?? JSON.stringify(data ?? {}),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "桌面操作失败");
      if (response.headers.get("x-native-dialog") === "1") {
        const win = Window.get("main"),
          state = win?.state();
        if (state?.visible && !state.focused) win.focus();
        if (!result || !Object.hasOwn(result, "value"))
          throw Error(result?.error || "桌面选择结果不完整");
        return result.value;
      }
      return result;
    };
    Object.assign(desktop, {
      readWorkbenchPreferences: () => call("preferences"),
      writeWorkbenchPreference: (key, value) =>
        call("preference", { key, value }),
      chooseImportDirectory: () => call("import-directory"),
      chooseDirectory: () => call("directory"),
      openProjectLocation: (id) => call("location", { id }),
      openProjectTerminal: (id) => call("terminal", { id }),
      exportProjectDocs: (id, share, format, attributes, language) =>
        call("export-project-docs", {
          id,
          share,
          format,
          attributes,
          language,
        }),
      exportDocument: (id, request, format) =>
        call("export-document", { id, request, format }),
      inferXMLSchema: (source) => call("infer-xml", { source }),
      saveFile: async (name, blob) =>
        call(
          "save-file?name=" + encodeURIComponent(name),
          null,
          new Uint8Array(await blob.arrayBuffer()),
        ),
    });
  }
  return { desktop, show, close };
}
