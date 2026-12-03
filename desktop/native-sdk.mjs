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
const release = "0.7.2";
const checksums = {
  "linux-arm64":
    "8ac73c12fb0936707eb2216f66b63c2b359bcb9d4b553c2cca13e6add5af84b0",
  "linux-x86_64":
    "cb087e1e6afeb4ce4c2e70d8f803ccffe376b0a73d48605e492ec50fbbd45bec",
  "macos-arm64":
    "cac434767b137f0ba98e4bf609bcffa3daaa87f858c0036235a4be4a36986a42",
  "macos-x86_64":
    "b90c0d60e28cf48576b0bd39f0273755288ab3b30dde7373bfa373247534796b",
  "windows-arm64":
    "bc31a0682a0906929f5e8420cb955cd976384e606a8ce1629208431dd0458c30",
  "windows-x86_64":
    "f22684757c75e744a3ede334ee0f3c395970f81e975349f33295d61734b7d640",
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
        "下载 NSH " + release + " 失败 (HTTP " + response.statusCode + ")",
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
    if (stdout.trim().split(/\s+/)[1] === release) return "nsh";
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
  const destination = path.join(root, release + "-" + target);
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
        release +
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
