import { cp, mkdir, rename, writeFile, chmod } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { desktopLayout } from "../desktop/build-layout.mjs";
import { inspectPortableTree } from "./portable-integrity.mjs";
import { desktopSourceVersion } from "./desktop-package-version.mjs";
const version = await desktopSourceVersion();
const layout = desktopLayout();
await mkdir(layout.root, { recursive: true });
await cp("desktop/node_modules/electron/dist", layout.root, {
  recursive: true,
  verbatimSymlinks: true,
});
await inspectPortableTree(layout.root);
if (process.platform === "darwin") {
  await rename(
    path.join(layout.root, "Electron.app"),
    path.join(layout.root, "LocalAPI.app"),
  );
} else {
  await rename(
    path.join(
      layout.root,
      process.platform === "win32" ? "electron.exe" : "electron",
    ),
    layout.executable,
  );
}
await mkdir(layout.app, { recursive: true });
const nativeDirectory = path.resolve("src/vendor/dameng-native");
for (const entry of ["src", "public", "scripts", "LICENSE"])
  await cp(entry, path.join(layout.app, entry), {
    recursive: true,
    verbatimSymlinks: true,
    filter: (source) =>
      path.resolve(source) !== nativeDirectory &&
      path.basename(source) !== "__pycache__" &&
      !/\.py[co]$/i.test(source),
  });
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
await mkdir(path.join(layout.app, "desktop"), { recursive: true });
for (const file of [
  "build-layout.mjs",
  "main.mjs",
  "preload.cjs",
  "terminal.mjs",
  "window-close.mjs",
  "workbench-preferences.mjs",
]) {
  await cp(path.join("desktop", file), path.join(layout.app, "desktop", file));
}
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
console.log(`PORTABLE_LINK_INTEGRITY_PASS ${integrity.links.length}`);
console.log(
  JSON.stringify({
    platform: process.platform,
    arch: process.arch,
    executable: layout.executable,
  }),
);
