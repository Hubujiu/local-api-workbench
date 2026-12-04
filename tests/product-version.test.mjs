import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../src/server.mjs";
import {
  productBuild,
  checkedProductVersion,
} from "../public/product-version.js";

test("desktop build label cannot mislabel local fallback or display non-version fields", () => {
  assert.deepEqual(productBuild("0.1.1", "2.4.9"), {
    version: "2.4.9",
    label: "桌面应用版本",
  });
  assert.deepEqual(
    productBuild("0.1.1", { version: "2.4.9", path: "never display" }),
    { version: "0.1.1", label: "本地服务版本" },
  );
  assert.deepEqual(productBuild("/private/path"), {
    version: "",
    label: "本地服务版本",
  });
  assert.equal(checkedProductVersion("1.02.3"), "");
});

test("the native app manifest and desktop package identify the same product version", async () => {
  const metadata = async (path) =>
    JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
  const [ui, desktop, root] = await Promise.all(
    [
      "../desktop/native-ui/nsh.json",
      "../desktop/package.json",
      "../package.json",
    ].map(metadata),
  );
  assert.equal(ui.version, desktop.version);
  assert.equal(ui.version, root.version);
  assert.equal(productBuild("", ui.version).label, "桌面应用版本");
});

test("standalone session reports the actual module package version without another endpoint", async () => {
  const folder = await mkdtemp(join(tmpdir(), "product-version-"));
  const app = await createApp({ root: folder, port: 0 });
  try {
    const packageVersion = JSON.parse(
      await readFile(new URL("../package.json", import.meta.url), "utf8"),
    ).version;
    const open = await fetch(app.url + "/api/session", {
      headers: { "x-local-token": app.token },
    });
    assert.equal(open.status, 200);
    const receipt = await open.json();
    assert.deepEqual(Object.keys(receipt).sort(), [
      "instanceId",
      "token",
      "version",
    ]);
    assert.equal(receipt.version, packageVersion);
    assert.equal((await fetch(app.url + "/api/session")).status, 403);
  } finally {
    await app.close();
    await rm(folder, { recursive: true, force: true });
  }
});
