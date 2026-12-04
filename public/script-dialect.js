import { uiHTML } from "./workbench-language.js";
import { normalizeScriptDialect } from "./script-dialect-model.js";
export {
  normalizeScriptDialect,
  scriptDialectNotice,
} from "./script-dialect-model.js";
export function scriptDialectOptions(value) {
  const selected = normalizeScriptDialect(value);
  return uiHTML`<option value="legacy" ${selected === "legacy" ? "selected" : ""}>原有兼容模式（JSON属性 / 环境变量）</option><option value="apipost8" ${selected === "apipost8" ? "selected" : ""}>Apipost 8 子集（JSON方法 / 请求变量）</option>`;
}
