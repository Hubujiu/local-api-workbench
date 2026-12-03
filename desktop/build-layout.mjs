import path from "node:path";

function layout(platform, root, macExecutable) {
  if (!["win32", "darwin", "linux"].includes(platform))
    throw Error("不支持的桌面平台");
  return {
    platform,
    root,
    executable: path.join(
      root,
      platform === "darwin"
        ? path.join("LocalAPI.app/Contents/MacOS", macExecutable)
        : platform === "win32"
          ? "LocalAPI.exe"
          : "LocalAPI",
    ),
    app: path.join(
      root,
      platform === "darwin"
        ? "LocalAPI.app/Contents/Resources/app"
        : "resources/app",
    ),
  };
}

export function desktopLayout(platform = process.platform) {
  return layout(platform, path.resolve("dist/LocalAPI"), "Electron");
}

export function nativeDesktopLayout(
  platform = process.platform,
  root = path.resolve("dist/LocalAPI-NSH"),
) {
  return layout(platform, root, "LocalAPI");
}
