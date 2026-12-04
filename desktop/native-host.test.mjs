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
        return {
          id,
          name: "本地测试",
          requests: [
            {
              id: "one",
              name: "已选接口",
              url: "http://localhost/one",
              method: "GET",
            },
            {
              id: "two",
              name: "其他接口",
              url: "http://localhost/two",
              method: "GET",
            },
          ],
          documents: [],
          settings: {
            documentShares: [
              {
                id: "55555555-5555-4555-8555-555555555555",
                name: "筛选文档",
                kind: "custom",
                period: "permanent",
                access: "public",
                updatedAt: Date.now(),
                expiresAt: null,
                refs: ["http:one"],
                attributes: [],
              },
            ],
          },
        };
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
  const xml = await call(
    "infer-xml",
    JSON.stringify({
      source: '<order code="A"><item>one</item><item>two</item></order>',
    }),
  );
  assert.equal(xml.status, 200);
  const schema = await xml.json();
  assert.deepEqual(schema.example, {
    order: { $: { code: "A" }, item: ["one", "two"] },
  });
  assert.notEqual(
    (
      await call(
        "infer-xml",
        JSON.stringify({ source: "<!DOCTYPE order><order/>" }),
      )
    ).status,
    200,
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
  const shared = await call(
    "export-project-docs",
    JSON.stringify({
      id: "fixture",
      share: "55555555-5555-4555-8555-555555555555",
      format: "html",
      language: "zh-CN",
    }),
  );
  assert.equal(await shared.json(), true);
  assert.equal(chosen.at(-1), "筛选文档.html");
  const html = await readFile(target, "utf8");
  assert.match(html, /已选接口/);
  assert.doesNotMatch(html, /其他接口/);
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

test("directory imports read only the folder the user picked and reject changed or unrecognized entries", async (t) => {
  const { chooseImportDirectory } = await import(
    "./native-import-directory.mjs"
  );
  const { mkdir, symlink } = await import("node:fs/promises");
  const dir = await mkdtemp(path.join(tmpdir(), "native-apipost-project-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const dialogs = { pickDirectory: async () => dir };
  assert.equal(
    await chooseImportDirectory({ pickDirectory: async () => null }),
    null,
  );
  await mkdir(path.join(dir, "apis"));
  await writeFile(path.join(dir, "project.json"), '{"name":"导入"}');
  await writeFile(path.join(dir, "apis", "one.json"), '{"name":"接口"}');
  const source = await chooseImportDirectory(dialogs);
  assert.equal(source.name, path.basename(dir));
  assert.equal(source.document.format, "apipost-offline-directory-v1");
  assert.deepEqual(source.document.files.map((f) => f.path).sort(), [
    "apis/one.json",
    "project.json",
  ]);
  assert.equal(
    source.document.files.find((f) => f.path === "project.json").text,
    '{"name":"导入"}',
  );
  await writeFile(path.join(dir, "outside.txt"), "unused");
  await assert.rejects(chooseImportDirectory(dialogs), /未支持/);
  await rm(path.join(dir, "outside.txt"));
  if (process.platform !== "win32") {
    await symlink(
      path.join(dir, "project.json"),
      path.join(dir, "apis", "two.json"),
    );
    await assert.rejects(chooseImportDirectory(dialogs), /未支持/);
  }
});

test("native picker sends headers while open, then delivers its single result or error", async (t) => {
  const pathResult = Promise.withResolvers(),
    opened = Promise.withResolvers();
  let count = 0;
  const host = await openNativeHost({
    preferences: { close: async () => {} },
    fileDialogs: {
      async pickDirectory() {
        if (++count === 1) {
          opened.resolve();
          return pathResult.promise;
        }
        throw Error("系统目录不可用");
      },
    },
  });
  t.after(() => host.close());
  const { url, token } = localSession(host.session),
    request = () =>
      fetch(url.origin + "/api/desktop/directory", {
        method: "POST",
        headers: {
          "x-native-token": token,
          "x-native-dialog": "1",
          "content-type": "application/json",
        },
        body: "{}",
      });
  const pending = request();
  await opened.promise;
  try {
    const response = await Promise.race([
      pending,
      new Promise((_, reject) => {
        const timer = setTimeout(
          () =>
            reject(Error("Native picker headers were delayed until selection")),
          2000,
        );
        timer.unref();
      }),
    ]);
    assert.equal(response.headers.get("x-native-dialog"), "1");
    pathResult.resolve("/chosen");
    assert.deepEqual(await response.json(), { value: "/chosen" });
  } finally {
    pathResult.resolve(null);
  }
  assert.deepEqual(await (await request()).json(), { error: "系统目录不可用" });
  assert.equal(count, 2);
});
