import {
  parseApipostFunctionTemplate,
  isApipostFunctionSource,
} from "./apipost-function-template.js";
import { copyProjectData } from "./project-data-copy.js";
export function parseDynamicEdits(fields, previous = {}) {
  if (!fields.enabled) return null;
  if (
    ![
      "fixed",
      "variable",
      "mock",
      "apipost-function",
      "apipost-header-function",
      "apipost-form-function",
      "apipost-body-function",
    ].includes(fields.source)
  )
    throw Error("动态值来源无效");
  let value = fields.value;
  if (fields.source === "fixed") {
    try {
      value = JSON.parse(value);
    } catch {
      throw Error("固定动态值必须是有效JSON");
    }
    if (
      JSON.stringify(value, (_key, v) => {
        if (typeof v === "number" && !Number.isFinite(v))
          throw Error("动态值必须是有限JSON值");
        return v;
      }) === undefined
    )
      throw Error("动态值必须是JSON");
  } else if (typeof value !== "string" || !value.trim())
    throw Error("变量名或Mock表达式不能为空");
  if (new TextEncoder().encode(JSON.stringify(value)).length > 65536)
    throw Error("动态值超过64KiB");
  const functions = String(fields.functions || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  if (functions.length > 10) throw Error("动态值最多10个处理函数");
  if (isApipostFunctionSource(fields.source)) {
    const parsed = parseApipostFunctionTemplate(value);
    if (
      fields.source === "apipost-function" &&
      (parsed.fieldExpression || parsed.fieldExpressions)
    )
      throw Error("原版Query模板暂不支持表达式前后缀");
    if (functions.length) throw Error("原版函数模板暂不支持额外加工链");
  }
  const next = {
    ...copyProjectData(previous),
    source: fields.source,
    value,
    functions,
  };
  if (fields.source === "mock") {
    if (
      !["string", "integer", "number", "boolean", "object", "array"].includes(
        fields.type,
      )
    )
      throw Error("Mock类型无效");
    next.type = fields.type;
    if (String(fields.seed ?? "").trim() === "") delete next.seed;
    else {
      const seed = Number(fields.seed);
      if (!Number.isSafeInteger(seed) || seed < 0 || seed > 4294967295)
        throw Error("Mock种子必须为0至4294967295的整数");
      next.seed = seed;
    }
  } else {
    delete next.type;
    delete next.seed;
  }
  return next;
}
