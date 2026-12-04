import assert from "node:assert/strict";
import {
  MSI_OPERATION_TIMEOUT_MS,
  waitForMsiExit,
} from "./helpers/msi-process-deadline.mjs";
import { createHash } from "node:crypto";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import http from "node:http";
import {
  mkdtemp,
  mkdir,
  readFile,
  rename,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { exerciseRestartJourney } from "./helpers/restart-journey-ui.mjs";
import { assertCleanDesktopExit } from "./helpers/desktop-restart-receipt.mjs";
import { hardStopDesktopProcess } from "./helpers/desktop-hard-stop.mjs";
import {
  assertProductRollbackLog,
  assertRuntimeIdentity,
  inventory,
  loadProductPlan,
  noAlias,
} from "./helpers/installed-product-contract.mjs";

const args = process.argv.slice(2);
assert.equal(
  [5, 6].includes(args.length),
  true,
  "Use --plan FILE --expected-plan-sha256 DIGEST --execute-in-disposable-windows",
);
assert.equal(args[0], "--plan");
assert.equal(args[2], "--expected-plan-sha256");
assert.equal(args[4], "--execute-in-disposable-windows");
if (args.length === 6) assert.equal(args[5], "--exercise-product-rollback");
const exerciseRollback = args.length === 6;
assert.equal(process.platform, "win32", "Native disposable Windows required");
const plan = await loadProductPlan(path.resolve(args[1]), args[3]);
if (exerciseRollback)
  assert.ok(
    plan.rollbackFixture,
    "Explicit rollback requested but pinned fault fixture missing",
  );
assert.ok(path.isAbsolute(process.env.LOCALAPPDATA));
await noAlias(process.env.LOCALAPPDATA);
const target = path.join(process.env.LOCALAPPDATA, plan.directory);
await assert.rejects(
  stat(target),
  { code: "ENOENT" },
  "Existing installation refused",
);
await assert.rejects(
  stat(target + ".retained-foreign"),
  { code: "ENOENT" },
  "Existing retained directory refused",
);
const root = await mkdtemp(path.join(tmpdir(), "installed-product-journey-"));
await noAlias(root);
const profile = path.join(root, "synthetic-profile");
const evidence = path.join(root, "evidence");
await mkdir(profile);
await mkdir(evidence);
await writeFile(
  path.join(profile, "workbench-ui.json"),
  JSON.stringify({
    "desktop-close-mode": "quit",
    "desktop-close-remember": "true",
  }),
);
const { _electron: electron } = await import(
  "../packaging/windows-msi/journey-tools/node_modules/playwright/index.mjs"
);
const hits = [],
  errors = [],
  hosts = [],
  steps = [];
const result = {
  kind: "installed-product-lifecycle",
  planSha256: args[3],
  sourceHeads: plan.packages.map((p) => p.head),
  root,
  target,
  steps,
  nativeProductJourneyPassed: false,
  productRollbackVerified: false,
  rollbackRequested: exerciseRollback,
  signatureVerified: false,
  iceValidated: false,
};
console.log("INSTALLED_PRODUCT_EVIDENCE", evidence);
const peer = http.createServer((req, res) => {
  hits.push({
    authorization: req.headers.authorization,
    database: req.headers["x-journey-db"],
  });
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ value: "journey-response" }));
});
const foreignName = "foreign-product-journey-sentinel.txt";
const foreignBytes = "Retain foreign application-directory file";
const foreignDigest = createHash("sha256").update(foreignBytes).digest("hex");
async function bounded(promise, label, ms = 30000) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error(label)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
async function packageInventory(item, foreign) {
  assert.deepEqual(await inventory(target), {
    ...(item?.contract.fileHashes ?? {}),
    ...(foreign ? { [foreignName]: foreignDigest } : {}),
  });
}
async function registration(expected) {
  const script = fileURLToPath(
    new URL(
      "../scripts/check_installed_product_registration.ps1",
      import.meta.url,
    ),
  );
  const { stdout } = await promisify(execFile)(
    "pwsh.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-File",
      script,
      "-Plan",
      path.resolve(args[1]),
      "-Expected",
      expected,
      ...(expected === "restore-old" ? ["-Evidence", evidence] : []),
    ],
    {
      timeout: expected === "restore-old" ? 1_260_000 : 30_000,
      windowsHide: true,
      shell: false,
    },
  );
  const observations = JSON.parse(stdout);
  steps.push({
    label: "registration-" + expected,
    observations,
  });
  return observations;
}
async function install(item, label, remove = false, expectedExitCode = 0) {
  // Recheck pinned bytes immediately before the external installer invocation.
  assert.equal(
    createHash("sha256")
      .update(await readFile(item.msi.path))
      .digest("hex"),
    item.msi.sha256,
  );
  const before = await inventory(profile);
  const command = path.join(process.env.SystemRoot, "System32", "msiexec.exe");
  const operation = {
    label,
    startedAt: new Date().toISOString(),
    timeoutMs: MSI_OPERATION_TIMEOUT_MS,
    expectedExitCode,
    outcome: "running",
    profilePreserved: false,
  };
  steps.push(operation);
  const started = performance.now();
  console.log("MSI_OPERATION_START", JSON.stringify(operation));
  const child = spawn(
    command,
    [
      remove ? "/x" : "/i",
      item.msi.path,
      "/qn",
      "/norestart",
      "REBOOT=ReallySuppress",
      "/L*v",
      path.join(evidence, label + ".log"),
    ],
    { shell: false, windowsHide: true, stdio: "ignore" },
  );
  try {
    const [code, signal] = await waitForMsiExit(child, label);
    Object.assign(operation, { exitCode: code, signal, outcome: "exited" });
    assert.equal(signal, null);
    assert.equal(code, expectedExitCode, "MSI operation failed: " + label);
    assert.deepEqual(
      await inventory(profile),
      before,
      "Installer must not mutate profile/project files",
    );
    Object.assign(operation, { outcome: "passed", profilePreserved: true });
  } catch (error) {
    operation.outcome =
      error.code === "MSI_TIMEOUT" ? "uncertain-timeout" : "failed";
    operation.error = error.message;
    throw error;
  } finally {
    operation.elapsedMs = Math.round(performance.now() - started);
    operation.finishedAt = new Date().toISOString();
    try {
      operation.logBytes = (
        await stat(path.join(evidence, label + ".log"))
      ).size;
    } catch {
      /* Diagnostic only, never mask the operation outcome. */
    }
    console.log("MSI_OPERATION_END", JSON.stringify(operation));
  }
}
async function launch(item, generation, foreign) {
  await packageInventory(item, foreign);
  const pkg = JSON.parse(
    await readFile(path.join(target, "resources/app/package.json"), "utf8"),
  );
  assert.equal(pkg.version, item.version);
  const executable = path.join(target, "LocalAPI.exe");
  const native = await stat(path.join(target, "resources/native")).catch(
    (error) => {
      if (error.code !== "ENOENT") throw error;
      return null;
    },
  );
  if (native?.isDirectory()) return launchNative(executable, item, generation);
  const application = await electron.launch({
    executablePath: executable,
    acceptDownloads: true,
    env: { ...process.env, LOCAL_API_DESKTOP_DATA: profile },
    timeout: 30000,
  });
  const child = application.process(),
    exit = once(child, "exit"),
    closed = once(child, "close");
  let saved = false,
    stopped = false,
    tail = "",
    tracing = false;
  child.stderr?.on("data", (chunk) => {
    tail = (tail + String(chunk)).slice(-512);
    if (tail.includes("LOCAL_API_SHUTDOWN_SAVED")) saved = true;
  });
  const host = {
    application,
    child,
    async endTrace() {
      if (tracing) {
        tracing = false;
        await application.context().tracing.stop({
          path: path.join(evidence, `generation-${generation}.zip`),
        });
      }
    },
    async quit() {
      await host.endTrace();
      await application.evaluate(({ app }) => {
        setTimeout(() => app.quit(), 10);
      });
      const [code, signal] = await bounded(
        exit,
        "Clean application exit timed out",
      );
      await bounded(closed, "Application pipes did not close");
      stopped = true;
      assertCleanDesktopExit({
        code,
        signal,
        saved,
        forced: false,
        closed: true,
      });
    },
    async cleanup() {
      if (!stopped && child.exitCode === null && child.signalCode === null) {
        await host.endTrace().catch(() => {});
        await hardStopDesktopProcess(child);
        await bounded(closed, "Owned desktop cleanup timed out");
        stopped = true;
      }
    },
  };
  hosts.push(host);
  const actual = await application.evaluate(({ app }) => ({
    version: app.getVersion(),
    executable: process.execPath,
    appPath: app.getAppPath(),
    userData: app.getPath("userData"),
  }));
  assertRuntimeIdentity(actual, {
    version: item.version,
    executable,
    appPath: path.join(target, "resources/app"),
    userData: profile,
  });
  const page = await application.firstWindow();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.locator("#new-project").waitFor();
  await application
    .context()
    .tracing.start({ screenshots: true, snapshots: true, sources: true });
  tracing = true;
  const token = await page.evaluate(
    () =>
      sessionStorage.getItem("local-api-token") ||
      new URLSearchParams(location.hash.slice(1)).get("token"),
  );
  assert.ok(token);
  steps.push({
    label: "launch-" + generation,
    version: actual.version,
    executable: actual.executable,
    isolatedProfile: true,
  });
  return Object.assign(host, { page, token, url: new URL(page.url()).origin });
}
async function launchNative(executable, item, generation) {
  const child = spawn(executable, [], {
    env: { ...process.env, LOCAL_API_DESKTOP_DATA: profile },
    stdio: ["ignore", "ignore", "pipe"],
    windowsHide: true,
  });
  const closed = once(child, "close");
  closed.catch(() => {});
  let saved = false;
  let tail = "";
  child.stderr.on("data", (chunk) => {
    tail = (tail + String(chunk)).slice(-512);
    if (tail.includes("LOCAL_API_SHUTDOWN_SAVED")) saved = true;
  });
  const runProbe = (...args) =>
    promisify(execFile)(
      process.env.WORKBENCH_INSTALLED_TEST_PYTHON || "python",
      [
        fileURLToPath(
          new URL("./helpers/installed_native_window.py", import.meta.url),
        ),
        String(child.pid),
        executable,
        profile,
        ...args,
      ],
      { timeout: 35000, windowsHide: true },
    );
  const host = {
    native: true,
    child,
    async quit() {
      await runProbe("--close");
      const [code, signal] = await bounded(closed, "Clean NSH exit timed out");
      assertCleanDesktopExit({
        code,
        signal,
        saved,
        forced: false,
        closed: true,
      });
    },
    async cleanup() {
      if (child.pid && child.exitCode === null && child.signalCode === null) {
        await hardStopDesktopProcess(child);
        await bounded(closed, "Owned NSH cleanup timed out");
      }
    },
  };
  hosts.push(host);
  const native = JSON.parse((await runProbe()).stdout);
  const session = await fetch(native.origin + "/api/session", {
    headers: { "x-local-token": native.token },
    signal: AbortSignal.timeout(10000),
  });
  assert.ok(session.ok, "Installed NSH service did not accept its own session");
  assertRuntimeIdentity(
    {
      version: (await session.json()).version,
      executable: native.executable,
      appPath: path.join(target, "resources/app"),
      userData: native.userData,
    },
    {
      version: item.version,
      executable,
      appPath: path.join(target, "resources/app"),
      userData: profile,
    },
  );
  await runProbe(
    "--capture",
    path.join(evidence, `generation-${generation}.png`),
  );
  steps.push({
    label: "launch-" + generation,
    version: item.version,
    executable,
    isolatedProfile: true,
  });
  return Object.assign(host, { token: native.token, url: native.origin });
}
async function exportAll(host, minimumProjects = 2) {
  async function read(route) {
    const response = await fetch(host.url + route, {
      headers: { "x-local-token": host.token },
      signal: AbortSignal.timeout(10000),
    });
    assert.ok(response.ok, "Installed project read failed: " + route);
    return response.json();
  }
  const values = [];
  for (const project of await read("/api/projects")) {
    values.push(
      await read(
        `/api/projects/${encodeURIComponent(project.id)}/export?format=native`,
      ),
    );
  }
  values.sort((a, b) => a.id.localeCompare(b.id));
  assert.ok(
    values.length >= minimumProjects && values.some((p) => p.runs?.length > 0),
    "Retained project and execution history required",
  );
  return values;
}
try {
  const databaseFile = path.join(root, "journey.sqlite");
  const db = new DatabaseSync(databaseFile);
  try {
    db.exec(
      "CREATE TABLE fixture(value TEXT); INSERT INTO fixture VALUES('journey-db')",
    );
  } finally {
    db.close();
  }
  await new Promise((resolve, reject) => {
    peer.once("error", reject);
    peer.listen(0, "127.0.0.1", resolve);
  });
  const [old, next] = plan.packages;
  await registration("absent");
  await install(old, "first-install");
  await registration("old");
  let host = await launch(old, 1, false);
  await writeFile(path.join(target, foreignName), foreignBytes, { flag: "wx" });
  await exerciseRestartJourney({
    initialPage: host.page,
    databaseFile,
    hits,
    peerURL: `http://127.0.0.1:${peer.address().port}`,
    screenshotPath: (name) => path.join(evidence, name),
    mark: (label) => steps.push({ label }),
    restart: async () => {
      const previous = host,
        count = hits.length;
      let mostRecentToken = previous.token;
      const beforeUpgrade = await exportAll(previous, 1);
      await previous.quit();
      await assert.rejects(
        fetch(previous.url + "/api/session", {
          signal: AbortSignal.timeout(5000),
        }),
      );
      if (exerciseRollback) {
        await install(
          { ...next, msi: plan.rollbackFixture.msi },
          "rollback-probe",
          false,
          1603,
        );
        assertProductRollbackLog(
          (await readFile(path.join(evidence, "rollback-probe.log"))).toString(
            "utf16le",
          ),
        );
        const [previousProduct] = await registration("after-failure");
        const oldState = previousProduct.contexts.find(
          (entry) => entry.context === 2,
        ).state;
        if (oldState === "1") {
          // Windows can restore all files but leave the old per-user MSI advertised.
          // Restore that precise product using the original, digest-checked media.
          const profileBefore = await inventory(profile);
          const { backup } = await registration("restore-old");
          assert.deepEqual(await inventory(profile), profileBefore);
          assert.equal(
            await readFile(path.join(backup, foreignName), "utf8"),
            foreignBytes,
          );
          await packageInventory(old, false);
          // Add the preserved fixture file back to exercise ownership on the next upgrade.
          await writeFile(path.join(target, foreignName), foreignBytes, {
            flag: "wx",
          });
          result.rollbackRecovery = "original-media";
        } else {
          result.rollbackRecovery = "windows-installer";
        }
        await registration("old");
        await packageInventory(old, true);
        const restored = await launch(old, "rollback-restored", true);
        assert.notEqual(restored.token, previous.token);
        assert.equal(hits.length, count, "Rollback must not replay traffic");
        assert.deepEqual(
          await exportAll(restored, 1),
          beforeUpgrade,
          "Rollback must restore original full project exports and history",
        );
        await writeFile(
          path.join(evidence, "rollback-restored-exports.json"),
          JSON.stringify(beforeUpgrade, null, 2),
        );
        await restored.page.screenshot({
          path: path.join(evidence, "rollback-restored-old-product.png"),
        });
        await restored.quit();
        mostRecentToken = restored.token;
        result.productRollbackVerified = true;
        steps.push({
          label: "actual-old-product-rollback-verified",
          failedMsiSha256: plan.rollbackFixture.msi.sha256,
          sourceMsiSha256: next.msi.sha256,
        });
      }
      await install(next, "upgrade");
      await registration("new");
      host = await launch(next, 2, true);
      assert.notEqual(host.child.pid, previous.child.pid);
      assert.notEqual(host.token, previous.token);
      assert.notEqual(host.token, mostRecentToken);
      assert.equal(
        (
          await fetch(host.url + "/api/session", {
            headers: { "x-local-token": mostRecentToken },
            signal: AbortSignal.timeout(5000),
          })
        ).status,
        403,
      );
      assert.equal(hits.length, count, "Upgrade must not replay traffic");
      if (host.native) {
        assert.deepEqual(
          await exportAll(host, 1),
          beforeUpgrade,
          "Installed NSH must reopen the same projects and execution history",
        );
        return null;
      }
      return host.page;
    },
  });
  const before = await exportAll(host, host.native ? 1 : 2),
    count = hits.length;
  await writeFile(
    path.join(evidence, "before-uninstall-exports.json"),
    JSON.stringify(before, null, 2),
  );
  await host.quit();
  const dataBefore = await inventory(profile);
  await install(next, "uninstall", true);
  await registration("absent");
  await packageInventory(null, true);
  assert.deepEqual(await inventory(profile), dataBefore);
  // Keep the foreign sentinel directory. Never recursively delete it to permit reinstall.
  await rename(target, target + ".retained-foreign");
  await install(next, "reinstall");
  await registration("new");
  const preUninstallHost = host;
  host = await launch(next, 3, false);
  assert.notEqual(host.token, preUninstallHost.token);
  assert.equal(
    (
      await fetch(host.url + "/api/session", {
        headers: { "x-local-token": preUninstallHost.token },
        signal: AbortSignal.timeout(5000),
      })
    ).status,
    403,
  );
  assert.equal(hits.length, count, "Reinstall must not replay traffic");
  const after = await exportAll(host, host.native ? 1 : 2);
  assert.deepEqual(
    after,
    before,
    "Reinstall must retain complete exports and execution history",
  );
  await writeFile(
    path.join(evidence, "after-reinstall-exports.json"),
    JSON.stringify(after, null, 2),
  );
  assert.deepEqual(errors, []);
  await host.quit();
  await install(next, "final-uninstall", true);
  await registration("absent");
  // Empty directories are permitted by this candidate's native component contract.
  try {
    assert.deepEqual(await inventory(target), {});
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  assert.equal(hits.length, count);
  result.nativeProductJourneyPassed = true;
} catch (error) {
  result.error = error.message;
  throw error;
} finally {
  const cleanupErrors = [];
  for (const host of hosts) {
    try {
      await host.cleanup();
    } catch (error) {
      cleanupErrors.push(error.message);
    }
  }
  try {
    if (peer.listening) {
      peer.closeAllConnections();
      await bounded(
        new Promise((resolve) => peer.close(resolve)),
        "Synthetic peer cleanup timed out",
      );
    }
  } catch (error) {
    cleanupErrors.push(error.message);
  }
  if (cleanupErrors.length) {
    result.cleanupErrors = cleanupErrors;
    result.nativeProductJourneyPassed = false;
    process.exitCode = 1;
  }
  // Keep synthetic profile, exports, traces, logs and uncertain MSI state for inspection.
  await writeFile(
    path.join(evidence, "product-lifecycle-result.json"),
    JSON.stringify(result, null, 2),
  );
}
