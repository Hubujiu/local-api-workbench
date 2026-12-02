import { execFileSync } from "node:child_process";
import {
  chmod,
  copyFile,
  cp,
  mkdir,
  rename,
  writeFile,
} from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildNativeWindow } from "./native-build.mjs";

const require = createRequire(import.meta.url);
const desktop = fileURLToPath(new URL(".", import.meta.url));

export async function stageNativeDesktop(layout, scratch, version) {
  const { bundle, executable } = await buildNativeWindow(
    path.join(scratch, "window"),
    version,
  );
  const mac = layout.platform === "darwin";
  const resources = path.dirname(layout.app);
  let windowPath;
  if (mac) {
    const target = path.join(layout.root, "LocalAPI.app");
    await cp(bundle, target, { recursive: true, verbatimSymlinks: true });
    windowPath = path.join(target, "Contents", "MacOS", "WorkbenchWindow");
    await rename(
      path.join(target, path.relative(bundle, executable)),
      windowPath,
    );
    execFileSync("/usr/libexec/PlistBuddy", [
      "-c",
      "Set :CFBundleExecutable LocalAPI",
      path.join(target, "Contents", "Info.plist"),
    ]);
  } else {
    const target = path.join(resources, "native");
    await cp(bundle, target, { recursive: true, verbatimSymlinks: true });
    windowPath = path.join(target, path.relative(bundle, executable));
  }
  const hostDir = path.join(layout.app, "desktop");
  await mkdir(hostDir, { recursive: true });
  const node = path.join(
    resources,
    layout.platform === "win32" ? "node.exe" : "node",
  );
  await copyFile(process.execPath, node);
  if (layout.platform !== "win32") await chmod(node, 0o755);
  for (const name of ["node-fs-dialogs", "node-gyp-build"]) {
    const dir = path.dirname(require.resolve(name + "/package.json"));
    await cp(dir, path.join(hostDir, "node_modules", name), {
      recursive: true,
    });
  }
  for (const name of [
    "native-launch.mjs",
    "native-host.mjs",
    "native-import-directory.mjs",
    "terminal.mjs",
    "workbench-preferences.mjs",
  ])
    await copyFile(path.join(desktop, name), path.join(hostDir, name));
  const relative = path
    .relative(resources, windowPath)
    .split(path.sep)
    .join("/");
  await writeFile(
    path.join(hostDir, "main.mjs"),
    [
      'import path from "node:path";',
      'import { fileURLToPath } from "node:url";',
      'import { launchWorkbench } from "./native-launch.mjs";',
      'const resources=fileURLToPath(new URL("../../",import.meta.url));',
      "await launchWorkbench(path.resolve(resources," +
        JSON.stringify(relative) +
        "));",
      "",
    ].join("\n"),
  );
  execFileSync(
    "rustc",
    [
      "--edition",
      "2021",
      "-C",
      "opt-level=s",
      "-C",
      "strip=symbols",
      "-o",
      layout.executable,
      path.join(desktop, "launcher.rs"),
    ],
    { stdio: "inherit" },
  );
}
