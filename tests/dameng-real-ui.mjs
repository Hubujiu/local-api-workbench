import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, _electron as electron } from "playwright";
import { desktopLayout } from "../desktop/build-layout.mjs";
import { createApp } from "../src/server.mjs";
import { chromiumExecutable } from "./helpers/chromium-executable.mjs";

assert.equal(
  process.env.LOCALAPI_DAMENG_REAL,
  "1",
  "DM8 real service required",
);
assert.equal(process.env.LOCALAPI_DAMENG_PREVIEW, "read-only");
assert.ok(
  process.env.LOCALAPI_DAMENG_REAL_CONFIG,
  "DM8 reader configuration required",
);
const config = JSON.parse(
  await readFile(process.env.LOCALAPI_DAMENG_REAL_CONFIG, "utf8"),
);
const desktop = process.argv.includes("--desktop");
const root = await mkdtemp(join(tmpdir(), "workbench-dm8-real-ui-"));
const name = "DM8 read fixture";
const rows = [
  {
    ID: "1",
    AMOUNT: "12345678901234567890.125",
    PAYLOAD: { type: "blob", base64: "AAH/" },
  },
];
let host, browser, app;
try {
  let page;
  if (desktop) {
    host = await electron.launch({
      executablePath: desktopLayout().executable,
      env: { ...process.env, LOCAL_API_DESKTOP_DATA: root },
    });
    page = await host.firstWindow();
  } else {
    app = await createApp({ root, port: 0 });
    browser = await chromium.launch({
      executablePath: chromiumExecutable,
      headless: true,
    });
    page = await browser.newPage();
    await page.goto(app.launchUrl);
  }
  page.setDefaultTimeout(15000);
  const db = (id) => page.locator("#db-" + id);
  const fillSecret = async (id, value) => {
    try {
      await db(id).fill(value);
    } catch {
      assert.fail(`Could not fill the DM8 ${id} field`);
    }
  };
  await page.locator('.rail [data-page="dictionary"]').click();
  await page
    .locator('.dictionary-side-nav [data-page="database-manager"]')
    .click();
  await db("manager-configure").click();
  await db("type")
    .locator('option[value="dameng"]')
    .waitFor({ state: "attached" });
  await db("type").selectOption("dameng");
  assert.ok(await db("tls").isChecked());
  assert.ok(await db("tls").isDisabled());
  await db("host").fill(config.host);
  await db("port").fill(String(config.port ?? 5236));
  await db("user").fill(config.user);
  await db("ca").fill(config.ca);
  await db("relations").fill("WORKBENCH.READ_FIXTURE");
  await db("sql").fill(
    "SELECT id, amount, payload FROM WORKBENCH.READ_FIXTURE WHERE id>=:p1 AND id<=:p0 ORDER BY id",
  );
  await db("params").fill("[1,0]");

  const query = async () => {
    const [response] = await Promise.all([
      page.waitForResponse(
        (r) => r.request().method() === "POST" && r.url().endsWith("/database"),
      ),
      db("query").click(),
    ]);
    await page.locator("#db-query:enabled").waitFor();
    assert.ok(
      (await db("password").inputValue()) === "",
      "Password field should clear after a query",
    );
    assert.ok(
      (await db("client-key").inputValue()) === "",
      "Client key field should clear after a query",
    );
    return response;
  };
  if (process.env.LOCALAPI_DAMENG_REQUIRE_CLIENT_CERT === "1") {
    await fillSecret("password", config.password);
    const denied = await query();
    assert.equal(
      denied.ok(),
      false,
      "The service must reject a missing client identity",
    );
    assert.match((await denied.json()).error, /DAMENG_READ_FAILED_NO_RESULT/);
  }
  const fillIdentity = async () => {
    await fillSecret("password", config.password);
    if (config.clientCert) {
      await db("client-cert").fill(config.clientCert);
      await fillSecret("client-key", config.clientKey);
    }
  };
  await fillIdentity();
  assert.equal((await query()).status(), 200);
  assert.deepEqual(JSON.parse(await db("result").innerText()).rows, rows);
  if (process.env.DM8_UI_EVIDENCE) {
    await mkdir(process.env.DM8_UI_EVIDENCE, { recursive: true });
    await db("result").evaluate((result) =>
      result.scrollTo(0, result.scrollHeight),
    );
    await db("result").screenshot({
      path: join(
        process.env.DM8_UI_EVIDENCE,
        desktop ? "dm8-desktop-row.png" : "dm8-browser-row.png",
      ),
    });
  }

  await fillIdentity();
  await db("register").click();
  await db("connection-name").fill(name);
  await page.getByRole("button", { name: "确认授权", exact: true }).click();
  await page.locator("#dialog").waitFor({ state: "hidden" });
  await db("connections").click();
  const connection = page
    .locator("#dialog-content p")
    .filter({ hasText: name });
  await connection.locator("[data-revoke-db]").click();
  await page
    .locator("#dialog-content")
    .getByText(/已撤销/)
    .waitFor();
  await page.keyboard.press("Escape");
  await db("connections").click();
  await page
    .locator("#dialog-content")
    .getByText(/没有已授权连接/)
    .waitFor();
} finally {
  try {
    await host?.close();
    await browser?.close();
  } finally {
    await app?.close();
    await rm(root, {
      recursive: true,
      force: true,
      maxRetries: 6,
      retryDelay: 200,
    });
  }
}
console.log(desktop ? "DESKTOP_DM8_REAL_UI_PASS" : "BROWSER_DM8_REAL_UI_PASS");
