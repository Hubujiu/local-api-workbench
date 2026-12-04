import { normalizeScriptDialect } from "./script-dialect-model.js";
import { validateAuth } from "./auth-model.js";
import { copyProjectData } from "./project-data-copy.js";
export function applyStepEdits(step, fields, pairGroups, rules = {}) {
  const next = copyProjectData(step);
  next.name = String(fields.name || "").trim();
  if (!next.name) throw Error("步骤名称不能为空");
  for (const key of [
    "method",
    "url",
    "bodyType",
    "body",
    "beforeScript",
    "afterScript",
    "proxy",
  ])
    if (Object.hasOwn(fields, key)) next.request[key] = fields[key];
  if (Object.hasOwn(fields, "scriptDialect"))
    next.request.scriptDialect = normalizeScriptDialect(fields.scriptDialect);
  if (Object.hasOwn(fields, "timeout")) {
    const timeout = Number(fields.timeout);
    if (!Number.isInteger(timeout) || timeout < 100 || timeout > 60000)
      throw Error("超时须为100至60000毫秒");
    next.request.timeout = timeout;
  }
  if (Object.hasOwn(fields, "httpVersion")) {
    if (!["1.1", "2"].includes(fields.httpVersion)) throw Error("协议版本无效");
    next.request.httpVersion = fields.httpVersion;
  }
  if (fields.tls) {
    next.request.tls = { ...next.request.tls };
    for (const key of ["ca", "proxyCa", "cert", "key", "passphrase"])
      if (Object.hasOwn(fields.tls, key))
        next.request.tls[key] = String(fields.tls[key]);
  }
  for (const key of ["headers", "query", "path", "cookies", "form"]) {
    if (!pairGroups[key]) continue;
    next.request[key] = pairGroups[key].map((row) => {
      const result = {
        ...(Number.isInteger(row.index)
          ? copyProjectData(step.request[key]?.[row.index] || {})
          : {}),
        key: String(row.key),
        value: String(row.value),
        enabled: Boolean(row.enabled),
      };
      if (Object.hasOwn(row, "dynamic")) {
        if (row.dynamic === null) delete result.dynamic;
        else result.dynamic = copyProjectData(row.dynamic);
      }
      if (key === "form") {
        if (row.type === "file" && result.dynamic)
          throw Error("文件参数不能配置动态文本，请关闭动态值");
        if (!["text", "file"].includes(row.type)) throw Error("表单类型无效");
        result.type = row.type;
        if (row.type === "file") {
          result.filename = String(row.filename || "");
          result.requiresFile = Boolean(row.requiresFile);
        } else {
          delete result.filename;
          delete result.requiresFile;
        }
      }
      return result;
    });
  }
  if (Object.hasOwn(fields, "bodyDynamic")) {
    const definitions = fields.bodyDynamic;
    if (
      !definitions ||
      typeof definitions !== "object" ||
      Array.isArray(definitions) ||
      Object.keys(definitions).length > 100
    )
      throw Error("Body动态定义最多100项");
    for (const [id, spec] of Object.entries(definitions)) {
      if (
        !/^[A-Za-z0-9_-]{1,100}$/.test(id) ||
        ["__proto__", "prototype", "constructor"].includes(id)
      )
        throw Error("Body动态标识无效");
      if (!spec || !["json", "text"].includes(spec.format))
        throw Error("Body动态值输出格式无效");
    }
    for (const match of String(next.request.body || "").matchAll(
      /\{\{@value:([A-Za-z0-9_-]{1,100})\}\}/g,
    ))
      if (!Object.hasOwn(definitions, match[1]))
        throw Error("正文仍引用已关闭或移除的Body动态值");
    next.request.bodyDynamic = copyProjectData(definitions);
  }
  if (fields.auth) {
    validateAuth(fields.auth);
    next.request.auth = copyProjectData(fields.auth);
  }
  for (const kind of ["assertions", "extract"])
    if (rules[kind]) {
      next.request[kind] = rules[kind].map((row) => {
        const rule = {
          ...(row.index >= 0
            ? copyProjectData(step.request[kind]?.[row.index] || {})
            : {}),
        };
        if (kind === "assertions") {
          if (
            !row.target.trim() ||
            !["eq", "neq", "contains", "exists", "lt", "gt"].includes(row.op)
          )
            throw Error("断言目标或操作无效");
          let value = row.value;
          try {
            value = JSON.parse(value);
          } catch {}
          return { ...rule, target: row.target.trim(), op: row.op, value };
        }
        if (
          !row.name.trim() ||
          ["__proto__", "prototype", "constructor"].includes(row.name.trim())
        )
          throw Error("提取变量名称无效");
        if (
          ![
            "json",
            "header",
            "cookie",
            "duration",
            "text",
            "regex",
            "xml",
          ].includes(row.source) ||
          !["runtime", "local", "environment", "global"].includes(row.scope)
        )
          throw Error("提取来源或作用域无效");
        const group = Number(row.group || 0);
        if (!Number.isInteger(group) || group < 0 || group > 99)
          throw Error("捕获组须为0至99");
        return {
          ...rule,
          name: row.name.trim(),
          source: row.source,
          scope: row.scope,
          path: row.path,
          group,
        };
      });
    }
  return next;
}
