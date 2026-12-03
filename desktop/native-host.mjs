import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createWriteStream } from "node:fs";
import { mkdtemp, rename, rm } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
  readDocumentShares,
  selectedShareProject,
} from "../public/document-share-model.js";
import { exportDocumentation } from "../public/document-export.js";
import { systemPickers } from "./system-pickers.mjs";
import { chooseImportDirectory } from "./native-import-directory.mjs";
import { DOMParser } from "@xmldom/xmldom";
import { inferSchemaFromXML } from "../public/schema-inference.js";
import { terminalLaunch } from "./terminal.mjs";

// These actions belong to the desktop window. The project service and its API
// stay usable independently, including when several browsers share a project.
export async function openNativeHost({
  store,
  preferences,
  fileDialogs,
  pickerDirectory,
}) {
  const key = randomBytes(32).toString("hex");
  let address;
  const dialogs = fileDialogs ?? systemPickers(pickerDirectory);
  const pickerPaths = new Set(
    [
      "save-file",
      "directory",
      "import-directory",
      "export-document",
      "export-project-docs",
    ].map((action) => "/api/desktop/" + action),
  );
  const jsonHeaders = {
    "content-type": "application/json",
    "cache-control": "no-store",
  };
  const reply = (res, status, data) => {
    if (res.headersSent) {
      res.end(
        JSON.stringify(status < 400 ? { value: data } : { error: data.error }),
      );
    } else {
      res.writeHead(status, jsonHeaders);
      res.end(JSON.stringify(data));
    }
  };
  async function readArgs(req, limit = 8192) {
    const parts = [];
    let size = 0;
    for await (const part of req) {
      size += part.length;
      if (size > limit) throw Error("桌面操作参数太长");
      parts.push(part);
    }
    return JSON.parse(Buffer.concat(parts).toString() || "{}");
  }
  async function saveFile(req, name) {
    const filename = path.win32
      .basename(path.posix.basename(name || "export"))
      .replace(/[\x00-\x1f]/g, "")
      .slice(0, 240);
    const target = await dialogs.pickSaveFile({ defaultName: filename });
    if (!target) {
      req.resume();
      return false;
    }
    const temp = await mkdtemp(
      path.join(path.dirname(target), ".local-api-export-"),
    );
    try {
      const file = path.join(temp, "content");
      await pipeline(
        req,
        createWriteStream(file, { flags: "wx", mode: 0o600 }),
      );
      await rename(file, target);
      return true;
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  }
  async function openProject(id, terminal) {
    await store.get(id);
    const dir = path.dirname(store.file(id));
    const spec = terminal
      ? terminalLaunch(dir)
      : {
          command: { darwin: "open", linux: "xdg-open", win32: "explorer.exe" }[
            process.platform
          ],
          args: [dir],
          options: { detached: true, stdio: "ignore" },
        };
    const child = spawn(spec.command, spec.args, spec.options);
    await once(child, "spawn");
    child.unref();
  }
  const server = createServer(async (req, res) => {
    if (
      req.method !== "POST" ||
      req.headers.host !== address ||
      req.headers.origin ||
      req.headers["x-native-token"] !== key
    ) {
      req.resume();
      reply(res, 403, { error: "桌面会话无效" });
      return;
    }
    try {
      const url = new URL(req.url, "http://" + address);
      if (
        req.headers["x-native-dialog"] === "1" &&
        pickerPaths.has(url.pathname)
      ) {
        // NSH bounds the wait for response headers. A person may leave a system
        // picker open indefinitely. Send headers now and complete its body once.
        res.writeHead(200, { ...jsonHeaders, "x-native-dialog": "1" });
        res.flushHeaders();
      }
      if (url.pathname === "/api/desktop/infer-xml") {
        const { source } = await readArgs(req, 512 * 1024);
        reply(res, 200, inferSchemaFromXML(source, DOMParser));
        return;
      }
      if (url.pathname === "/api/desktop/save-file") {
        reply(res, 200, await saveFile(req, url.searchParams.get("name")));
        return;
      }
      const args = await readArgs(
        req,
        url.pathname === "/api/desktop/export-document"
          ? 12 * 1024 * 1024
          : 8192,
      );
      let value = null;
      switch (url.pathname) {
        case "/api/desktop/export-document": {
          const project = await store.get(args.id);
          const request = args.request;
          if (
            !request ||
            typeof request.name !== "string" ||
            typeof request.url !== "string" ||
            !["html", "markdown"].includes(args.format)
          )
            throw Error("文档格式或接口无效");
          const content = exportDocumentation(
            {
              ...project,
              requests: [request],
              documents: [],
              shareProtocols: [],
            },
            args.format,
            { attributeKeys: [] },
          );
          value = await saveFile(
            Readable.from([content]),
            request.name + (args.format === "html" ? ".html" : ".md"),
          );
          break;
        }
        case "/api/desktop/export-project-docs": {
          const owner = await store.get(args.id);
          const record = args.share
            ? readDocumentShares(owner).find((s) => s.id === args.share)
            : undefined;
          if (
            (args.share && !record) ||
            !["html", "markdown"].includes(args.format)
          )
            throw Error("分享或文档格式无效");
          const project = record ? selectedShareProject(owner, record) : owner;
          const attributes = record?.attributes ?? args.attributes ?? [];
          if (
            !Array.isArray(attributes) ||
            attributes.some((k) => typeof k !== "string")
          )
            throw Error("字段选择无效");
          const content = exportDocumentation(project, args.format, {
            attributeKeys: attributes,
            language: args.language === "en" ? "en" : "zh-CN",
          });
          value = await saveFile(
            Readable.from([content]),
            project.name + (args.format === "html" ? ".html" : ".md"),
          );
          break;
        }
        case "/api/desktop/preferences":
          value = preferences.read();
          break;
        case "/api/desktop/preference":
          await preferences.write(args.key, args.value);
          break;
        case "/api/desktop/import-directory":
          value = await chooseImportDirectory(dialogs);
          break;
        case "/api/desktop/directory":
          value = await dialogs.pickDirectory();
          break;
        case "/api/desktop/location":
          await openProject(args.id, false);
          break;
        case "/api/desktop/terminal":
          await openProject(args.id, true);
          break;
        default:
          reply(res, 404, { error: "未知桌面操作" });
          return;
      }
      reply(res, 200, value);
    } catch (error) {
      if (!res.destroyed) reply(res, 400, { error: error.message });
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  address = "127.0.0.1:" + server.address().port;
  return {
    session: "http://" + address + "/#token=" + key,
    async close() {
      dialogs.close?.();
      const closed = once(server, "close");
      server.close();
      await closed;
      await preferences.close();
    },
  };
}
