export const dictionaryParameterTypes = [
  "string",
  "number",
  "integer",
  "boolean",
  "object",
  "array",
  "null",
];

export function normalizeDictionaryHints(input) {
  if (input === undefined) return;
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw Error("字典字段约束必须为对象");
  const numeric = ["minimum", "maximum", "multipleOf"];
  const nonnegative = [
    "minLength",
    "maxLength",
    "minItems",
    "maxItems",
    "precision",
  ];
  const textFields = ["mock", "format", "pattern"];
  const result = {};
  if (input.nullable === true) result.nullable = true;
  if (input.constant !== undefined) {
    const encoded = JSON.stringify(input.constant);
    if (!encoded || new TextEncoder().encode(encoded).length > 8192)
      throw Error("字典常量最多 8 KiB");
    result.constant = input.constant;
  }
  for (const key of textFields) {
    const value = input[key];
    if (value === undefined || value === "") continue;
    if (typeof value !== "string" || value.length > 2000)
      throw Error("字典文本约束必须为 2000 字以内的文本");
    result[key] = value;
  }
  for (const key of [...numeric, ...nonnegative]) {
    const value = input[key];
    if (value === undefined) continue;
    if (
      !Number.isFinite(value) ||
      (nonnegative.includes(key) &&
        (!Number.isSafeInteger(value) || value < 0)) ||
      (key === "multipleOf" && value <= 0)
    )
      throw Error("字典数值约束无效");
    result[key] = value;
  }
  for (const [min, max] of [
    ["minimum", "maximum"],
    ["minLength", "maxLength"],
    ["minItems", "maxItems"],
  ])
    if (result[min] > result[max]) throw Error("最大值须大于或等于最小值");
  return Object.keys(result).length ? result : undefined;
}
