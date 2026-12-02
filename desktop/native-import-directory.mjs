import { constants } from "node:fs";
import { lstat, open, opendir, realpath } from "node:fs/promises";
import path from "node:path";
import {
  allowedDirectoryPath,
  readDirectoryEntries,
} from "../public/apipost-directory-model.js";

export async function chooseImportDirectory(dialogs) {
  const picked = await dialogs.pickDirectory();
  if (!picked) return null;
  const root = await realpath(picked);
  const entries = [];
  const directories = new Set([
    "apis",
    "envs",
    "samples",
    "schemas",
    "settings",
    "executions",
    "executions/flows",
    "executions/runs",
  ]);
  const changed = () => Error("读取期间目录内容发生变化，请重新选择");
  async function walk(folder, relative) {
    if ((await realpath(folder)) !== folder) throw changed();
    for await (const entry of await opendir(folder)) {
      const name = relative ? relative + "/" + entry.name : entry.name;
      const target = path.join(folder, entry.name);
      if (entry.isDirectory() && directories.has(name))
        await walk(target, name);
      else {
        if (!entry.isFile() || !allowedDirectoryPath(name))
          throw Error("目录包含未支持的项目：" + name);
        if (entries.length >= 5000) throw Error("最多选择 5000 个 JSON 文件");
        const before = await lstat(target);
        if (!before.isFile()) throw changed();
        entries.push({
          path: name,
          size: before.size,
          async arrayBuffer() {
            if ((await realpath(target)) !== target) throw changed();
            const handle = await open(
              target,
              constants.O_RDONLY | (constants.O_NOFOLLOW || 0),
            );
            try {
              const matches = (stat) =>
                stat.isFile() &&
                stat.dev === before.dev &&
                stat.ino === before.ino &&
                stat.size === before.size &&
                stat.mtimeMs === before.mtimeMs &&
                stat.ctimeMs === before.ctimeMs;
              if (!matches(await handle.stat())) throw changed();
              const bytes = new Uint8Array(before.size);
              for (let offset = 0; offset < bytes.length; ) {
                const result = await handle.read(
                  bytes,
                  offset,
                  bytes.length - offset,
                  offset,
                );
                if (!result.bytesRead) throw changed();
                offset += result.bytesRead;
              }
              if (
                !matches(await handle.stat()) ||
                (await realpath(target)) !== target
              )
                throw changed();
              return bytes.buffer;
            } finally {
              await handle.close();
            }
          },
        });
      }
    }
  }
  await walk(root, "");
  return {
    name: path.basename(root),
    document: await readDirectoryEntries(entries),
  };
}
