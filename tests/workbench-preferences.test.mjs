import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { openWorkbenchPreferences } from "../desktop/workbench-preferences.mjs";
import { restoreWorkbenchStorage } from "../public/workbench-storage.js";

test("workbench preferences stay bounded and survive concurrent UI edits and restart", async () => {
  const fixtureRoot = await mkdtemp(join(tmpdir(), "workbench-preferences-"));
  const file = join(fixtureRoot, "workbench-ui.json");
  try {
    await writeFile(
      file,
      JSON.stringify({ theme: "light", "local-api-token": "fixture" }),
    );
    const disk = await openWorkbenchPreferences(file);
    assert.deepEqual(disk.read(), { theme: "light" });
    assert.throws(
      () => disk.write("local-api-token", "fixture"),
      /Invalid workbench preference/,
    );
    const browserStorage = new Map();
    assert.equal(await restoreWorkbenchStorage(browserStorage), browserStorage);
    const bridge = {
      readWorkbenchPreferences: async () => disk.read(),
      writeWorkbenchPreference: (key, value) => disk.write(key, value),
    };
    const errors = [];
    const settings = await restoreWorkbenchStorage(
      browserStorage,
      bridge,
      (error) => errors.push(error),
    );
    assert.equal(settings.getItem("theme"), "light");
    settings.setItem("theme", "dark");
    settings.setItem("workbench-language", "en");
    settings.setItem("workbench-language", "invalid");
    settings.setItem("compact-ui", "true");
    settings.setItem("appearance-font-scale", "110");
    settings.setItem("api-sidebar-width", "336");
    settings.setItem("after-send-open-response", "on");
    settings.removeItem("after-send-open-response");
    settings.setItem("new-http-redirect", "100");
    settings.setItem(
      "local-api-workbench-defaults",
      JSON.stringify({ requestMethod: "GET", extra: "fixture" }),
    );
    assert.equal(settings.getItem("theme"), "dark");
    await disk.close();
    const restored = await openWorkbenchPreferences(file);
    assert.equal(restored.read().theme, "dark");
    assert.equal(restored.read()["workbench-language"], "en");
    assert.equal(restored.read()["compact-ui"], "true");
    assert.equal(restored.read()["appearance-font-scale"], "110");
    assert.equal(restored.read()["api-sidebar-width"], "336");
    assert.equal(restored.read()["after-send-open-response"], undefined);
    assert.equal(restored.read()["new-http-redirect"], undefined);
    assert.equal(
      JSON.parse(restored.read()["local-api-workbench-defaults"]).requestMethod,
      "GET",
    );
    assert.ok(!(await readFile(file, "utf8")).includes("fixture"));
    assert.deepEqual(errors, []);
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});
