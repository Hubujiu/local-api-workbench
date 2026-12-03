import { spawn } from "node:child_process";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "../src/server.mjs";
import { createHostShutdown } from "../src/host-shutdown.mjs";
import { openNativeHost } from "./native-host.mjs";
import { openWorkbenchPreferences } from "./workbench-preferences.mjs";
import { windowsSystemProxy } from "./windows-system-proxy.mjs";

const configHome = () => {
  if (process.platform === "darwin")
    return path.join(homedir(), "Library", "Application Support");
  if (process.platform === "win32")
    return process.env.APPDATA || path.join(homedir(), "AppData", "Roaming");
  return process.env.XDG_CONFIG_HOME || path.join(homedir(), ".config");
};

export async function launchWorkbench(
  executable,
  helperDirectory = fileURLToPath(new URL("./pickers/", import.meta.url)),
) {
  const data =
    process.env.LOCAL_API_DESKTOP_DATA ||
    path.join(configHome(), "local-api-desktop-nsh");
  let child,
    host,
    service,
    stopping = false;
  const stop = () => {
    if (stopping) return;
    stopping = true;
    child?.kill("SIGTERM");
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  try {
    service = await createApp({
      root: path.join(data, "projects"),
      port: 0,
      rememberPort: true,
      legacyEnvironmentProxy: true,
      resolveSystemProxy:
        process.platform === "win32"
          ? windowsSystemProxy(helperDirectory)
          : undefined,
    });
    const preferences = await openWorkbenchPreferences(
      path.join(data, "workbench-ui.json"),
    );
    host = await openNativeHost({
      store: service.store,
      preferences,
      pickerDirectory: helperDirectory,
    });
    if (stopping) return;
    // The renderer's network access is limited to the local service.
    const rendererEnvironment = Object.fromEntries(
      Object.entries(process.env).filter(
        ([name]) => !/^(?:https?|all|no)_proxy$/i.test(name),
      ),
    );
    const env = {
      ...rendererEnvironment,
      LOCAL_API_NATIVE_SESSION: service.launchUrl,
      LOCAL_API_NATIVE_HOST: host.session,
    };
    child = spawn(executable, [], { env, stdio: "inherit" });
    await new Promise((resolve, reject) => {
      child.once("error", reject);
      child.once("exit", (code, signal) => {
        if (code === 0 || stopping) resolve();
        else reject(Error("原生窗口意外退出 (" + (code ?? signal) + ")"));
      });
    });
  } finally {
    if (service) {
      const shutdown = createHostShutdown({
        async close() {
          const [receipt] = await Promise.all([service.close(), host?.close()]);
          return receipt;
        },
      });
      process.exitCode = (await shutdown()) || process.exitCode || 0;
    }
    process.removeListener("SIGINT", stop);
    process.removeListener("SIGTERM", stop);
  }
}
