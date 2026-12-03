import {
  cp,
  mkdir,
  mkdtemp,
  readdir,
  rename,
  rm,
  writeFile,
  chmod,
} from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { build } from "esbuild";
import { stageNativeDesktop } from "../desktop/native-package.mjs";
import { nativeDesktopLayout } from "../desktop/build-layout.mjs";
import { inspectPortableTree } from "./portable-integrity.mjs";
import { desktopSourceVersion } from "./desktop-package-version.mjs";
const version = await desktopSourceVersion();
const destination = nativeDesktopLayout().root;
await mkdir(path.dirname(destination), { recursive: true });
const stage = await mkdtemp(
  path.join(path.dirname(destination), ".native-build-"),
);
const layout = nativeDesktopLayout(
  process.platform,
  path.join(stage, "LocalAPI"),
);
let preservePrevious = false;
try {
  await stageNativeDesktop(layout, stage, version);
  const nativeDirectory = path.resolve("src/vendor/dameng-native");
  for (const entry of ["src", "scripts", "LICENSE"])
    await cp(entry, path.join(layout.app, entry), {
      recursive: true,
      verbatimSymlinks: true,
      filter: (source) =>
        path.resolve(source) !== nativeDirectory &&
        path.basename(source) !== "__pycache__" &&
        !/\.py[co]$/i.test(source),
    });
  // The service imports some shared data models and offline document exporters.
  // Follow its actual module graph so the old desktop pages never enter the package.
  const serviceEntries = [
    ...(await readdir("src"))
      .filter((file) => file.endsWith(".mjs"))
      .map((file) => "./src/" + file),
    "./desktop/native-launch.mjs",
  ];
  const { metafile } = await build({
    stdin: {
      contents: serviceEntries
        .map((file) => "import " + JSON.stringify(file))
        .join("\n"),
      resolveDir: process.cwd(),
    },
    bundle: true,
    metafile: true,
    write: false,
    format: "esm",
    platform: "node",
    packages: "external",
    treeShaking: false,
  });
  for (const file of Object.keys(metafile.inputs).filter((source) =>
    source.startsWith("public/"),
  )) {
    if (
      file === "public/app.js" ||
      file.endsWith(".html") ||
      file.endsWith(".css")
    )
      throw Error("本地服务意外引入了工作台页面 " + file);
    await cp(file, path.join(layout.app, file));
  }
  // A visitor opens published documentation in their own browser. These assets only serve that document.
  for (const name of [
    "document-share-reader.js",
    "document-share-reader.css",
  ]) {
    await cp(path.join("public", name), path.join(layout.app, "public", name));
  }
  // WSL and Windows can build different helpers in the same source checkout.
  const nativeTarget = path.join(layout.app, "src/vendor/dameng-native");
  await mkdir(nativeTarget, { recursive: true });
  for (const file of [
    process.platform === "win32"
      ? "workbench-dameng-read.exe"
      : "workbench-dameng-read",
    "THIRD-PARTY-NOTICES.txt",
  ])
    await cp(path.join(nativeDirectory, file), path.join(nativeTarget, file));
  await cp("production/node_modules", path.join(layout.app, "node_modules"), {
    recursive: true,
    verbatimSymlinks: true,
  });
  await writeFile(
    path.join(layout.app, "package.json"),
    JSON.stringify({
      name: "local-api-workbench",
      version,
      type: "module",
      main: "desktop/main.mjs",
    }),
  );
  // Validate the complete graph before chmod, codesign, hashing or any smoke run.
  await inspectPortableTree(layout.root);
  if (process.platform !== "win32") await chmod(layout.executable, 0o755);
  if (process.platform === "darwin") {
    const plist = path.join(layout.root, "LocalAPI.app/Contents/Info.plist");
    execFileSync("/usr/libexec/PlistBuddy", [
      "-c",
      "Set :CFBundleDisplayName Local API",
      plist,
    ]);
    execFileSync("/usr/libexec/PlistBuddy", [
      "-c",
      "Set :CFBundleName Local API",
      plist,
    ]);
    execFileSync(
      "codesign",
      [
        "--force",
        "--deep",
        "--sign",
        "-",
        path.join(layout.root, "LocalAPI.app"),
      ],
      { stdio: "inherit" },
    );
  }
  const integrity = await inspectPortableTree(layout.root);
  const previous = path.join(stage, "previous");
  let moved = false;
  try {
    await rename(destination, previous);
    moved = true;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  try {
    await rename(layout.root, destination);
  } catch (error) {
    if (moved) {
      try {
        await rename(previous, destination);
      } catch (restoreFailure) {
        preservePrevious = true;
        throw new AggregateError(
          [error, restoreFailure],
          "构建替换失败。上一个可用版本保存在 " + previous,
        );
      }
    }
    throw error;
  }
  console.log(`PORTABLE_LINK_INTEGRITY_PASS ${integrity.links.length}`);
  console.log(
    JSON.stringify({
      platform: process.platform,
      arch: process.arch,
      executable: nativeDesktopLayout().executable,
    }),
  );
} finally {
  if (!preservePrevious) await rm(stage, { recursive: true, force: true });
}
