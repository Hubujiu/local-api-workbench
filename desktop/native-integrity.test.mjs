import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { localSession, serviceFetch } from "./native-ui/session.js";

const desktop = fileURLToPath(new URL("./", import.meta.url));

test("the actual native window bundles NSH views and cannot pull in the browser workbench", async () => {
  const { metafile } = await build({
    absWorkingDir: desktop,
    entryPoints: ["native-ui/App.tsx"],
    bundle: true,
    metafile: true,
    write: false,
    format: "esm",
    platform: "neutral",
    jsx: "preserve",
    external: ["nsh", "nsh/*"],
    loader: { ".png": "dataurl" },
  });
  const inputs = Object.keys(metafile.inputs).map((p) =>
    p.replaceAll("\\", "/"),
  );
  assert(inputs.includes("native-ui/RequestEditor.tsx"));
  assert(inputs.includes("native-ui/BodyEditor.tsx"));
  for (const input of inputs) {
    assert.doesNotMatch(
      input,
      /node_modules\/(?:electron|linkedom|playwright|puppeteer|jsdom)|\.html$|\.css$|\.generated\/|public\/app\.js$/,
    );
    if (!/\.[jt]sx?$/.test(input)) continue;
    const source = await readFile(path.join(desktop, input), "utf8");
    assert.doesNotMatch(
      source,
      /\b(?:document\.(?:createElement|querySelector|getElementById)|new BrowserWindow|loadURL|innerHTML|dangerouslySetInnerHTML|WebView)\b/,
      input,
    );
  }
  const { capabilities } = JSON.parse(
    await readFile(path.join(desktop, "native-ui/nsh.json"), "utf8"),
  );
  assert.equal(
    Object.hasOwn(capabilities, "webview"),
    false,
    "A WebView capability can preload WebKit on macOS",
  );
  assert.deepEqual(capabilities.openUrl, {
    schemes: ["http", "https", "mailto"],
  });
  assert.deepEqual(capabilities.network.http, [
    { host: "127.0.0.1", schemes: ["http"], pathPrefixes: ["/api"] },
  ]);
  const manifest = await readFile(
    path.join(desktop, "native-ui/package.json"),
    "utf8",
  );
  const lock = JSON.parse(
    await readFile(path.join(desktop, "package-lock.json"), "utf8"),
  );
  const browserPackage =
    /"(?:electron(?:\/[^"]*)?|playwright(?:-core)?|puppeteer(?:-core)?|linkedom|jsdom)"/;
  assert.doesNotMatch(manifest, browserPackage);
  assert.doesNotMatch(
    JSON.stringify(lock.packages["native-ui"]),
    browserPackage,
  );
});

test("the native window requests only the local data API", async () => {
  const { url } = localSession(
    "http://127.0.0.1:41682/#token=" + "a".repeat(64),
  );
  const requests = [];
  const call = serviceFetch(url.origin, (...args) => requests.push(args));
  for (const page of [
    "/",
    "/index.html",
    "/app.js",
    "/api/../app.js",
    "http://example.com/api/projects",
  ])
    assert.throws(() => call(page));
  call("/api/projects");
  assert.deepEqual(requests, [
    ["http://127.0.0.1:41682/api/projects", { redirect: "error" }],
  ]);
});
