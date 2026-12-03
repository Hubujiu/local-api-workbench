import {
  dictionaryNumberRules,
  shownValue,
  typedDictionaryValue,
} from "../../public/dictionary-parameter-model.js";
import {
  dictionaryParameterTypes,
  normalizeDictionaryHints,
} from "../../public/dictionary-schema.js";
import type { RecordData } from "./workspace";

export const identity = (v: RecordData) => JSON.stringify([v.key, v.type]);
export function dictionaryFields(entry: RecordData): RecordData {
  const hints = entry.hints || {};
  return {
    ...hints,
    key: entry.key || "",
    note: entry.note || "",
    description: entry.description || "",
    type: entry.type || "string",
    default: shownValue(entry.default) ?? "",
    example: shownValue(entry.example) ?? "",
    constant: shownValue(hints.constant) ?? "",
    useConstant: hints.constant !== undefined,
    useEnum: Array.isArray(entry.enum),
    enum: entry.enum === undefined ? "" : JSON.stringify(entry.enum),
    nullable: !!hints.nullable,
  };
}
export function dictionaryEntry(
  entry: RecordData,
  form: RecordData,
): RecordData {
  const initial = dictionaryFields(entry);
  const key = form.key.trim(),
    type = form.type;
  if (
    !key ||
    key.length > 200 ||
    ["constructor", "__proto__", "prototype"].includes(key)
  )
    throw Error("参数名无效");
  if (!dictionaryParameterTypes.includes(type)) throw Error("参数类型无效");
  const next: RecordData = {
    ...entry,
    key,
    type,
    note: form.note,
    description: form.description,
  };
  const read = (k: string, label: string, old: unknown) =>
    type === initial.type && initial[k] === form[k]
      ? old
      : form[k] !== ""
        ? typedDictionaryValue(form[k], type, label)
        : undefined;
  for (const [k, label] of [
    ["default", "默认值"],
    ["example", "示例值"],
  ]) {
    const val = read(k, label, entry[k]);
    if (val === undefined) delete next[k];
    else next[k] = val;
  }
  if (form.useEnum) {
    const raw = form.enum.trim();
    if (raw.startsWith("[")) {
      try {
        next.enum = JSON.parse(raw);
      } catch {
        throw Error("枚举值须为有效的 JSON 数组");
      }
      if (!Array.isArray(next.enum)) throw Error("枚举值须为数组");
    } else
      next.enum = raw
        .split(/\r?\n/)
        .filter((v: string) => v.trim())
        .map((v: string) => typedDictionaryValue(v, type, "枚举值"));
  } else delete next.enum;
  const hints: RecordData = {
    nullable: form.nullable,
    mock: form.mock,
    format: form.format,
  };
  if (type === "string") hints.pattern = form.pattern;
  if (form.useConstant) {
    hints.constant = read("constant", "常量值", entry.hints?.constant);
    if (hints.constant === undefined) throw Error("请输入常量值");
  }
  for (const [k] of numericRules(type))
    if (form[k] !== "" && form[k] != null) hints[k] = Number(form[k]);
  const normalized = normalizeDictionaryHints(hints);
  if (normalized) next.hints = normalized;
  else delete next.hints;
  return next;
}
export function numericRules(type: string): string[][] {
  if (type === "string" || type === "array") return dictionaryNumberRules[type];
  if (type === "integer") return dictionaryNumberRules.numeric;
  if (type === "number")
    return [...dictionaryNumberRules.numeric, ["precision", "精度"]];
  return [];
}
