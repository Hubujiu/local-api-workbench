import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { link, readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ignoreLocalDataFiles } from "./data-root-files.mjs";
import { promisify } from "node:util";
import { exportDocumentation } from "../public/document-export.js";
import {
  localShareAvailable,
  readDocumentShares,
  selectedShareProject,
} from "../public/document-share-model.js";
import { workbenchText } from "../public/workbench-language.js";

const derive = promisify(scrypt);
const readPolicy =
  "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const gatePolicy =
  "default-src 'none'; style-src 'self'; base-uri 'none'; frame-ancestors 'none'";
const escapeText = (text) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const escapeAttribute = (text) => escapeText(text).replaceAll('"', "&quot;");

function readerLanguage(header = "") {
  let language = "zh-CN";
  let quality = 0;
  for (const entry of header.split(",")) {
    const match =
      /^(en|zh)(?:-[a-z0-9]{1,8})*(?:\s*;\s*q=(0(?:\.\d{0,3})?|1(?:\.0{0,3})?))?$/i.exec(
        entry.trim(),
      );
    if (!match) continue;
    const weight = Number(match[2] ?? 1);
    if (weight <= quality) continue;
    language = match[1].toLowerCase() === "en" ? "en" : "zh-CN";
    quality = weight;
  }
  return language;
}

function page(language, title, content) {
  return `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeText(title)} · Local API</title><link rel="stylesheet" href="/document-share-reader.css"></head><body><main><small>Local API Workbench</small><h1>${escapeText(title)}</h1>${content}</main></body></html>`;
}

// Publish a fully written private key atomically, including across app instances.
async function ownerKey(root) {
  await ignoreLocalDataFiles(root);
  const file = join(root, ".document-share-key");
  try {
    return await readFile(file);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const temporary = file + "." + randomBytes(12).toString("hex");
  await writeFile(temporary, randomBytes(32), { flag: "wx", mode: 0o600 });
  try {
    await link(temporary, file);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  } finally {
    await unlink(temporary);
  }
  return readFile(file);
}

export function createDocumentShareAccess(store) {
  const signingKey = randomBytes(32);
  const attempts = new Map();
  let activeChecks = 0;
  const lifetime = 8 * 60 * 60 * 1000;

  async function credential(projectId, id, password) {
    if (
      typeof password !== "string" ||
      !password.length ||
      password.length > 64
    )
      throw Error("请输入 1 到 64 位访问密码");
    const salt = randomBytes(16);
    const iv = randomBytes(12);
    const cipher = createCipheriv(
      "aes-256-gcm",
      await ownerKey(store.root),
      iv,
    );
    cipher.setAAD(Buffer.from(projectId + "/" + id));
    const encrypted = Buffer.concat([
      cipher.update(password, "utf8"),
      cipher.final(),
    ]);
    return {
      salt: salt.toString("hex"),
      hash: (await derive(password, salt, 32)).toString("hex"),
      ownerCopy: Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString(
        "base64",
      ),
    };
  }

  async function ownerPassword(project, id) {
    const value = readDocumentShares(project).find(
      (entry) => entry.id === id && entry.access === "password",
    )?.credential?.ownerCopy;
    if (typeof value !== "string" || value.length > 512) return null;
    try {
      const encrypted = Buffer.from(value, "base64");
      const decipher = createDecipheriv(
        "aes-256-gcm",
        await ownerKey(store.root),
        encrypted.subarray(0, 12),
      );
      decipher.setAAD(Buffer.from(project.id + "/" + id));
      decipher.setAuthTag(encrypted.subarray(12, 28));
      return Buffer.concat([
        decipher.update(encrypted.subarray(28)),
        decipher.final(),
      ]).toString("utf8");
    } catch {
      // A restored backup can still check passwords with its portable verifier.
      return null;
    }
  }

  function signature(path, share, deadline) {
    return createHmac("sha256", signingKey)
      .update(
        JSON.stringify([
          path,
          share.updatedAt,
          share.credential.salt,
          share.credential.hash,
          deadline,
        ]),
      )
      .digest();
  }

  async function reader(req, res, url, [, projectId, id]) {
    const language = readerLanguage(req.headers["accept-language"]);
    const text = (caption) => workbenchText(language, caption);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Vary", "Accept-Language");
    res.setHeader("Content-Language", language);
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Content-Security-Policy", readPolicy);
    const project =
      !url.search && (await store.get(projectId).catch(() => null));
    const share =
      project &&
      !project.archived &&
      readDocumentShares(project).find((entry) => entry.id === id);
    if (!share || !localShareAvailable(share)) {
      res.setHeader(
        "Content-Security-Policy",
        gatePolicy + "; form-action 'none'",
      );
      res.writeHead(404);
      return res.end(
        page(
          language,
          text("文档不可用"),
          "<p>" + escapeText(text("分享可能已关闭、过期或删除。")) + "</p>",
        ),
      );
    }
    const protectedLink = share.access === "password";
    if (req.method !== "GET" && !(protectedLink && req.method === "POST")) {
      res.setHeader("Allow", protectedLink ? "GET, POST" : "GET");
      res.writeHead(405);
      return res.end();
    }
    if (protectedLink) {
      const form = (status, message = "") => {
        const error = text(message);
        if (
          req.method === "POST" &&
          req.headers.accept === "application/json"
        ) {
          res.writeHead(status, {
            "Content-Type": "application/json; charset=utf-8",
          });
          return res.end(JSON.stringify({ error }));
        }
        const nonce = randomBytes(16).toString("base64");
        res.setHeader(
          "Content-Security-Policy",
          gatePolicy +
            `; script-src 'nonce-${nonce}'; connect-src 'self'; form-action 'self'`,
        );
        res.setHeader("Referrer-Policy", "same-origin");
        res.writeHead(status);
        return res.end(
          page(
            language,
            share.name,
            `<form method="post" id="share-challenge" data-verification-failed="${escapeAttribute(text("无法验证密码，请重试"))}" data-connection-failed="${escapeAttribute(text("无法连接到工作台，请重试"))}">
          <label for="password">${escapeText(text("访问密码"))}</label>
          <input id="password" name="password" type="password" required maxlength="64" placeholder="${escapeAttribute(text("请输入密码"))}" autocomplete="current-password" autofocus aria-describedby="error"${error ? ' aria-invalid="true"' : ""}>
          <p id="error" role="alert"${error ? "" : " hidden"}>${escapeText(error)}</p>
          <button>${escapeText(text("立即查看"))}</button></form>
          <script nonce="${nonce}" src="/document-share-reader.js" defer></script>`,
          ),
        );
      };
      const path = url.pathname;
      if (req.method === "POST") {
        if (
          req.headers["content-type"]?.split(";")[0] !==
          "application/x-www-form-urlencoded"
        )
          return form(415, "请通过访问密码表单查看文档");
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 1024) return form(413, "密码输入过长");
          chunks.push(chunk);
        }
        const fields = new URLSearchParams(Buffer.concat(chunks).toString());
        const password = fields.get("password");
        if (fields.size !== 1 || !password?.length || password.length > 64)
          return form(400, "请输入 1 到 64 位访问密码");
        const now = Date.now();
        for (const [key, value] of attempts)
          if (value.until <= now) attempts.delete(key);
        const budget = attempts.get(path) || { count: 0, until: now + 60000 };
        if (
          activeChecks >= 4 ||
          budget.count >= 8 ||
          (!attempts.has(path) && attempts.size >= 512)
        ) {
          res.setHeader("Retry-After", "60");
          return form(429, "尝试过于频繁，请稍后再试");
        }
        budget.count++;
        attempts.set(path, budget);
        activeChecks++;
        let hash;
        try {
          hash = await derive(
            password,
            Buffer.from(share.credential.salt, "hex"),
            32,
          );
        } finally {
          activeChecks--;
        }
        if (!timingSafeEqual(hash, Buffer.from(share.credential.hash, "hex")))
          return form(403, "密码错误");
        attempts.delete(path);
        const deadline = Math.min(now + lifetime, share.expiresAt ?? Infinity);
        const value =
          deadline + "." + signature(path, share, deadline).toString("hex");
        res.setHeader(
          "Set-Cookie",
          `wb_doc=${value}; HttpOnly; SameSite=Strict; Path=${path}; Max-Age=${Math.floor((deadline - now) / 1000)}`,
        );
        if (req.headers.accept === "application/json") res.writeHead(204);
        else res.writeHead(303, { Location: path });
        return res.end();
      }
      const grant = /(?:^|;\s*)wb_doc=(\d{1,16})\.([a-f0-9]{64})(?:;|$)/.exec(
        req.headers.cookie || "",
      );
      if (
        !grant ||
        Number(grant[1]) <= Date.now() ||
        !timingSafeEqual(
          Buffer.from(grant[2], "hex"),
          signature(path, share, Number(grant[1])),
        )
      )
        return form(200);
    }
    return res.end(
      exportDocumentation(selectedShareProject(project, share), "html", {
        attributeKeys: share.attributes,
        language,
      }),
    );
  }
  return { reader, credential, ownerPassword };
}
