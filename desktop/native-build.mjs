import { execFile } from "node:child_process";
import { mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { buildRunner, verifyRunner } from "./native-runner.mjs";
import { nativeCLI, nativeShellVersion } from "./native-sdk.mjs";

const exec = promisify(execFile);
export async function buildNativeWindow(output, version) {
  const platform = { darwin: "macos", linux: "linux", win32: "windows" }[
    process.platform
  ];
  if (!platform) throw Error("此平台无法构建 Native Shell 桌面应用");
  await mkdir(output, { recursive: true });
  const runtime = await buildRunner(platform, output);
  const cwd = fileURLToPath(new URL("./native-ui/", import.meta.url));
  const args = ["package", ".", "--target", platform, "--out", output];
  if (version) args.push("--app-version", version);
  try {
    const result = await exec(await nativeCLI(), args, {
      cwd,
      env: { ...process.env, NSH_RUNTIME: runtime },
    });
    process.stdout.write(result.stdout);
    process.stderr.write(result.stderr);
  } catch (error) {
    if (error.code === "ENOENT")
      throw Error(
        `请安装 Native Shell ${nativeShellVersion}，或通过 NSH_CLI 指定 nsh 程序。`,
        { cause: error },
      );
    throw error;
  } finally {
    await rm(runtime, { recursive: true, force: true });
  }
  const entries = await readdir(output, { withFileTypes: true });
  const directory = entries.find(
    (e) => e.isDirectory() && (platform !== "macos" || e.name.endsWith(".app")),
  );
  if (!directory) throw Error("没有找到 Native Shell 应用包");
  const bundle = path.join(output, directory.name);
  const binDir =
    platform === "macos" ? path.join(bundle, "Contents", "MacOS") : bundle;
  const bins = await readdir(binDir, { withFileTypes: true });
  const binary = bins.find(
    (e) =>
      e.isFile() &&
      (platform === "windows" ? /^Local\s?API\.exe$/i : /^Local\s?API$/i).test(
        e.name,
      ),
  );
  if (!binary) throw Error("没有找到 Native Shell 可执行文件");
  const executable = path.join(binDir, binary.name);
  verifyRunner(executable, platform);
  return { bundle, executable };
}
