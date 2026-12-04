import { execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const installed = fileURLToPath(new URL("./pickers/", import.meta.url));
export function systemPickers(directory = installed) {
  const children = new Set();
  let closed = false;
  function pick(mode, name = "") {
    if (closed) return Promise.resolve(null);
    const windows = process.platform === "win32";
    const mac = process.platform === "darwin";
    const command = mac
      ? "/usr/bin/osascript"
      : path.join(directory, windows ? "windows-picker.exe" : "gtk-picker");
    const args = [
      ...(mac ? [path.join(directory, "macos.applescript")] : []),
      mode,
      ...(mode === "save" ? [name] : []),
    ];
    return new Promise((resolve, reject) => {
      const child = execFile(
        command,
        args,
        {
          windowsHide: true,
          encoding: "utf8",
          maxBuffer: 1024 * 1024,
        },
        (error, stdout) => {
          children.delete(child);
          if (closed) return resolve(null);
          if (error)
            return reject(Error("无法完成系统文件选择，请重新打开选择器。"));
          // Only the helper's line terminator is removed. Whitespace belongs to the file name.
          const selected = stdout.replace(windows ? /\r\n$/ : /\n$/, "");
          if (selected && !path.isAbsolute(selected))
            return reject(Error("系统未返回本机绝对路径"));
          resolve(selected || null);
        },
      );
      children.add(child);
    });
  }
  return {
    pickDirectory: () => pick("directory"),
    pickSaveFile: ({ defaultName }) => pick("save", defaultName),
    close() {
      closed = true;
      for (const child of children) child.kill();
    },
  };
}
