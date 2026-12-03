import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { Agent, get } from "node:https";
import { access, mkdir, mkdtemp, rename, rm } from "node:fs/promises";
import path from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
export const nativeShellVersion = "0.8.0";
const checksums = {
  "linux-arm64":
    "29f26339e41945a3b968b934db8cdfec41eb263d0f4a0d19e406423fcbe59160",
  "linux-x86_64":
    "fe6790b05448eae72c31638d998022c11053e5eeca8d01f3a846088e8d266f8c",
  "macos-arm64":
    "b1e2c66a6bc33ccfc46d32fddf1ff7c28afa4cb77634524b5e614a0cbb6d2dd9",
  "macos-x86_64":
    "3389b7a3ac5da147394370837928f2ce24ce5e2359230693af1368c719231587",
  "windows-arm64":
    "723c940e0de555f531cd8907455e140cc5024668005cccb94ab63f6bf44bb15d",
  "windows-x86_64":
    "fb6fcd2b3822572dfbfe55170c3b1013b41209948bc19a164e53e102bd5d5761",
};

async function releaseStream(url, agent) {
  for (let redirect = 0; redirect < 8; redirect++) {
    const response = await new Promise((resolve, reject) => {
      const request = get(url, { agent, timeout: 60000 }, resolve);
      request.once("error", reject);
      request.once("timeout", () =>
        request.destroy(Error("下载 NSH 工具链超时")),
      );
    });
    if (response.statusCode === 200) return response;
    response.resume();
    if (
      ![301, 302, 303, 307, 308].includes(response.statusCode) ||
      !response.headers.location
    )
      throw Error(
        "下载 NSH " +
          nativeShellVersion +
          " 失败 (HTTP " +
          response.statusCode +
          ")",
      );
    url = new URL(response.headers.location, url);
    if (url.protocol !== "https:") throw Error("NSH 下载重定向必须使用 HTTPS");
  }
  throw Error("NSH 下载重定向次数过多");
}

export async function nativeCLI() {
  if (process.env.NSH_CLI) return process.env.NSH_CLI;
  try {
    const { stdout } = await run("nsh", ["--version"]);
    if (stdout.trim().split(/\s+/)[1] === nativeShellVersion) return "nsh";
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const platform = { win32: "windows", linux: "linux", darwin: "macos" }[
    process.platform
  ];
  const arch = { arm64: "arm64", x64: "x86_64" }[process.arch];
  const target = platform + "-" + arch;
  if (!checksums[target])
    throw Error("请通过 NSH_CLI 指定当前平台的 Native Shell 工具链。");
  const root = fileURLToPath(
    new URL("./native-ui/.nsh/toolchains/", import.meta.url),
  );
  const destination = path.join(root, nativeShellVersion + "-" + target);
  const command = path.join("bin", platform === "windows" ? "nsh.exe" : "nsh");
  const binary = path.join(destination, command);
  try {
    await access(binary);
    return binary;
  } catch (error) {
    if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
  }
  await mkdir(root, { recursive: true });
  const temp = await mkdtemp(path.join(root, ".download-"));
  const agent = new Agent({ proxyEnv: process.env });
  try {
    const asset =
      "nsh-" + target + (platform === "windows" ? ".zip" : ".tar.gz");
    const response = await releaseStream(
      "https://github.com/longbridge/nsh/releases/download/v" +
        nativeShellVersion +
        "/" +
        asset,
      agent,
    );
    const digest = createHash("sha256");
    const verify = new Transform({
      transform(chunk, _encoding, cb) {
        digest.update(chunk);
        cb(null, chunk);
      },
    });
    const archive = path.join(temp, asset);
    await pipeline(
      response,
      verify,
      createWriteStream(archive, { flags: "wx" }),
    );
    if (digest.digest("hex") !== checksums[target])
      throw Error("NSH 工具链校验失败");
    await run("tar", ["-xf", archive, "-C", temp]);
    const source = path.join(temp, "nsh");
    await access(path.join(source, command));
    try {
      await rename(source, destination);
    } catch (error) {
      if (
        error.code !== "EEXIST" &&
        error.code !== "ENOTEMPTY" &&
        error.code !== "EPERM"
      )
        throw error;
      await access(binary);
    }
    return binary;
  } finally {
    agent.destroy();
    await rm(temp, { recursive: true, force: true });
  }
}
