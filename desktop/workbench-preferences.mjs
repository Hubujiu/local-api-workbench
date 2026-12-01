import { readFile, rename, stat, writeFile } from "node:fs/promises";
import { normalizeWorkbenchPreference } from "../public/workbench-storage.js";

export async function openWorkbenchPreferences(file) {
  let preferences = {};
  try {
    if ((await stat(file)).size <= 8192) {
      const saved = JSON.parse(await readFile(file, "utf8"));
      const pairs = Object.entries(saved).flatMap(([key, raw]) => {
        const value = normalizeWorkbenchPreference(key, raw);
        return typeof value === "string" ? [[key, value]] : [];
      });
      preferences = Object.fromEntries(pairs);
    }
  } catch {}
  let pending = Promise.resolve();
  return {
    read: () => ({ ...preferences }),
    write(key, raw) {
      const value = normalizeWorkbenchPreference(key, raw);
      if (value === undefined) throw Error("Invalid workbench preference");
      const update = pending
        .catch(() => {})
        .then(async () => {
          const next = { ...preferences };
          if (value === null) delete next[key];
          else next[key] = value;
          const temporary = file + ".new";
          await writeFile(temporary, JSON.stringify(next) + "\n", {
            mode: 0o600,
          });
          await rename(temporary, file);
          preferences = next;
        });
      pending = update;
      return update;
    },
    close: () => pending.catch(() => {}),
  };
}
