import { apipostFileSelectionScope as sourceScope } from "./import-selection-model.js";
export const apipostFileSelectionScope = (preview) =>
  sourceScope(preview, uiText);
export {
  openAPISelectionScope,
  scopedOpenAPIInput,
  assertOpenAPISubsetPlan,
} from "./import-selection-model.js";
const actionText = { create: "新增", reuse: "复用", skip: "未选" };

export function bindOpenAPISelection(root, initialFresh, hooks) {
  const all = root.querySelector("#openapi-review-all");
  const checks = [...root.querySelectorAll("[data-openapi-review-check]")];
  const count = root.querySelector("#openapi-review-count");
  const refresh = root.querySelector("#openapi-review-refresh");
  const message = root.querySelector("#openapi-review-selection-status");
  const actions = [...root.querySelectorAll("[data-openapi-review-action]")];
  const read = () =>
    checks.filter((check) => check.checked).map((check) => check.value);
  const matchesSelection = (keys) => {
    const remaining = new Set(keys);
    return (
      remaining.size === keys.length &&
      read().every((key) => remaining.delete(key)) &&
      remaining.size === 0
    );
  };
  let generation = 0,
    loading = false,
    locked = false,
    fresh = initialFresh;
  const sync = () => {
    const selected = read().length;
    all.checked = selected === checks.length;
    all.indeterminate = selected > 0 && selected < checks.length;
    count.textContent =
      uiText(hooks.apipost ? "资源" : "接口") +
      "（" +
      selected +
      "/" +
      checks.length +
      "）";
    refresh.disabled = locked || loading || fresh || selected === 0;
  };
  const invalidate = () => {
    generation++;
    fresh = false;
    hooks.invalidate();
    for (const element of actions) element.textContent = "待更新";
    message.textContent = uiText(
      read().length
        ? "选择已变化，更新预览后才能确认。"
        : hooks.apipost
          ? "未选中资源，不会导入任何内容。"
          : "未选中接口，不会导入任何内容。",
    );
    sync();
  };
  for (const check of checks) check.addEventListener("change", invalidate);
  all.addEventListener("change", () => {
    for (const check of checks) check.checked = all.checked;
    invalidate();
  });
  refresh.addEventListener("click", async () => {
    if (locked || loading || fresh) return;
    const keys = read();
    if (!keys.length) return;
    const requested = generation;
    const matches = () => generation === requested && matchesSelection(keys);
    loading = true;
    message.textContent = uiText("正在更新所选范围的预览…");
    sync();
    try {
      const accepted = await hooks.preview(keys);
      if (locked || !root.isConnected || !matches()) return;
      const byKey = new Map(
        accepted.preview.items.map((row) => [row.key, row.action]),
      );
      for (const element of actions)
        element.textContent = uiText(
          actionText[byKey.get(element.dataset.openapiReviewAction)],
        );
      fresh = true;
      hooks.accept(accepted);
      message.textContent = uiText(
        hooks.apipost
          ? "预览已更新。所选资源及必要依赖可确认导入。"
          : "预览已更新。所选接口及必要依赖可确认导入。",
      );
    } catch (error) {
      if (!locked && root.isConnected && matches())
        message.textContent = uiText(error.message);
    } finally {
      loading = false;
      if (!locked && root.isConnected) sync();
    }
  });
  sync();
  return {
    matches: matchesSelection,
    lock() {
      locked = true;
      for (const control of [all, ...checks, refresh]) control.disabled = true;
    },
  };
}
import { uiText } from "./workbench-language.js";
