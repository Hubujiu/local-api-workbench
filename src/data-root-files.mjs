import { appendFile, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

export async function ignoreLocalDataFiles(root) {
  const file = join(root, ".gitignore");
  let existing;
  try {
    existing = await readFile(file, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    existing = "";
  }
  const lines = new Set(existing.split(/\r?\n/));
  const missing = [
    ".mcp-config.json",
    ".mcp-config.json.*.tmp",
    ".document-share-key",
    ".document-share-key.*",
    ".workbench-port",
    ".workbench-port.*.tmp",
  ].filter((rule) => !lines.has(rule));
  if (missing.length)
    await appendFile(
      file,
      (existing && !existing.endsWith("\n") ? "\n" : "") +
        missing.join("\n") +
        "\n",
    );
}

export async function readWorkbenchPort(root) {
  try {
    const raw = (await readFile(join(root, ".workbench-port"), "utf8")).trim();
    const port = Number(raw);
    return /^\d{1,5}$/.test(raw) && port > 0 && port <= 65535 ? port : 0;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return 0;
  }
}
export async function saveWorkbenchPort(root, port) {
  await ignoreLocalDataFiles(root);
  const file = join(root, ".workbench-port");
  const temporary = file + "." + randomUUID() + ".tmp";
  try {
    await writeFile(temporary, String(port) + "\n", { mode: 0o600 });
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
}
