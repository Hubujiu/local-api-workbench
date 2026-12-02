import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { openNativeHost } from "./native-host.mjs";
import { openWorkbenchPreferences } from "./workbench-preferences.mjs";
import { localSession } from "./native-ui/session.js";

test("desktop exports respect the user's destination and cancellation, and preferences survive restart", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "native-window-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const target = path.join(root, "export.bin"),
    settings = path.join(root, "preferences.json");
  const chosen = [];
  let cancel = true;
  const host = await openNativeHost({
    store: {
      get: async (id) => {
        assert.equal(id, "fixture");
        return { id, name: "本地测试", settings: {} };
      },
    },
    preferences: await openWorkbenchPreferences(settings),
    fileDialogs: {
      pickDirectory: async () => null,
      pickSaveFile: async ({ defaultName }) => {
        chosen.push(defaultName);
        return cancel ? null : target;
      },
    },
  });
  t.after(() => host.close());
  const { url, token } = localSession(host.session);
  const call = (name, body, headers = {}) =>
    fetch(new URL("/api/desktop/" + name, url), {
      method: "POST",
      headers: { "x-native-token": token, ...headers },
      body,
    });
  assert.equal(
    (await call("directory", null, { "x-native-token": "" })).status,
    403,
  );
  assert.equal(
    (await call("directory", null, { Origin: "https://example.com" })).status,
    403,
  );
  assert.equal(await (await call("directory")).json(), null);
  await writeFile(target, "previous");
  const data = Uint8Array.of(0, 128, 255, 10, 0);
  assert.equal(
    await (await call("save-file?name=..%2Fsample.bin", data)).json(),
    false,
  );
  assert.equal(await readFile(target, "utf8"), "previous");
  cancel = false;
  assert.equal(
    await (await call("save-file?name=sample.bin", data)).json(),
    true,
  );
  assert.deepEqual(await readFile(target), Buffer.from(data));
  assert.deepEqual(chosen, ["sample.bin", "sample.bin"]);
  const exported = await call(
    "export-document",
    JSON.stringify({
      id: "fixture",
      format: "markdown",
      request: {
        name: "接口草稿",
        method: "GET",
        url: "http://127.0.0.1/sample",
        description: "示例内容",
      },
    }),
  );
  assert.equal(await exported.json(), true);
  assert.equal(chosen.at(-1), "接口草稿.md");
  assert.match(await readFile(target, "utf8"), /示例内容/);
  assert.equal(
    (await call("preference", JSON.stringify({ key: "theme", value: "dark" })))
      .status,
    200,
  );
  assert.deepEqual(await (await call("preferences")).json(), { theme: "dark" });
  assert.deepEqual((await openWorkbenchPreferences(settings)).read(), {
    theme: "dark",
  });
  assert.deepEqual((await readdir(root)).sort(), [
    "export.bin",
    "preferences.json",
  ]);
});
