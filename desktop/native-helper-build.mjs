import { execFileSync } from "node:child_process";
import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const sources = fileURLToPath(new URL("./pickers/", import.meta.url));

export function compileWindowsHelper(output, sourceFiles, options = []) {
  const compiler = path.join(
    process.env.SystemRoot || "C:\\Windows",
    "Microsoft.NET",
    "Framework",
    "v4.0.30319",
    "csc.exe",
  );
  execFileSync(
    compiler,
    [
      "/nologo",
      "/platform:anycpu",
      "/optimize+",
      "/out:" + output,
      ...options,
      ...sourceFiles,
    ],
    { stdio: "inherit" },
  );
}

export async function stageNativeHelpers(output) {
  await mkdir(output, { recursive: true });
  if (process.platform === "darwin") {
    await copyFile(
      path.join(sources, "macos.applescript"),
      path.join(output, "macos.applescript"),
    );
    return;
  }
  if (process.platform === "win32") {
    compileWindowsHelper(
      path.join(output, "windows-picker.exe"),
      [path.join(sources, "windows.cs")],
      ["/target:winexe", "/reference:System.Windows.Forms.dll"],
    );
    compileWindowsHelper(path.join(output, "windows-system-proxy.exe"), [
      fileURLToPath(new URL("./windows-system-proxy.cs", import.meta.url)),
    ]);
    return;
  }
  // pkg-config backslash-escapes spaces in include and library paths.
  const flags =
    execFileSync("pkg-config", ["--cflags", "--libs", "gtk4"], {
      encoding: "utf8",
    })
      .trim()
      .match(/(?:\\.|[^\s\\])+/g)
      ?.map((word) => word.replace(/\\(.)/g, "$1")) || [];
  execFileSync(
    "cc",
    [
      "-std=c11",
      "-O2",
      "-Wno-deprecated-declarations",
      path.join(sources, "linux.c"),
      "-o",
      path.join(output, "gtk-picker"),
      ...flags,
    ],
    { stdio: "inherit" },
  );
}
