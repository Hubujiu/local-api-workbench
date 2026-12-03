import { execFile } from "node:child_process";
import path from "node:path";

export function windowsSystemProxy(directory) {
  const helper = path.join(directory, "windows-system-proxy.exe");
  return (address) => {
    const url = new URL(address);
    url.username = "";
    url.password = "";
    url.hash = "";
    if (url.protocol === "https:") {
      // Match the HTTPS URI Chromium exposes to proxy auto-configuration.
      url.pathname = "/";
      url.search = "";
    }
    return new Promise((resolve, reject) => {
      const child = execFile(
        helper,
        { windowsHide: true, timeout: 12000, maxBuffer: 4096 },
        (error, stdout) => {
          if (error)
            reject(Error("无法解析 Windows 系统代理", { cause: error }));
          else resolve(stdout.trim());
        },
      );
      child.stdin.on("error", () => {});
      child.stdin.end(url.href + "\n");
    });
  };
}
