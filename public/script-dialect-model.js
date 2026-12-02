/** Explicit compatibility choice: existing projects never change semantics silently. */
export function normalizeScriptDialect(value = "legacy") {
  if (value !== "legacy" && value !== "apipost8")
    throw Error("脚本兼容模式必须为 legacy 或 apipost8");
  return value;
}
export const scriptDialectNotice =
  "切换会改变本请求及其共享脚本中的 apt.response.json、headers、cookies 、apt.variables 和请求快捷方法语义；Apipost 8 子集使用 json()、集合读取方法和请求局部变量；请求快捷方法采用现代值转换与 JSON 路径语义。pm API 不随模式切换，不代表完整 SDK 兼容。";
