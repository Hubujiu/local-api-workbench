import { uiHTML } from "./workbench-language.js";
import { normalizeScriptURLMode } from "./script-dialect-model.js";
export {
  normalizeScriptURLMode,
  scriptURLModeNotice,
} from "./script-dialect-model.js";
export function scriptURLModeOptions(value) {
  const mode = normalizeScriptURLMode(value);
  return uiHTML`<option value="string" ${mode === "string" ? "selected" : ""}>原有 URL 字符串</option><option value="sdk" ${mode === "sdk" ? "selected" : ""}>SDK URL 对象（有界子集）</option>`;
}
