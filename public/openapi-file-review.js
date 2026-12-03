import { uiHTML, uiText } from "./workbench-language.js";
import {
  kindLabels,
  actionLabels,
  importReviewPresentation,
} from "./import-review-model.js";
export {
  apipostImportKinds,
  assertOpenAPIReview,
  assertOpenAPIApplyReceipt,
  readDefinitionFileReviewInput,
} from "./import-review-model.js";
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function openAPIReviewMarkup({
  projectName,
  fileName,
  preview,
  input,
  canApply,
  scope,
}) {
  const {
    apipost,
    count,
    rows: items,
    notice,
  } = importReviewPresentation(preview, input, scope, canApply, uiText);
  const advertised = ["api", "model", "environment", "folder"];
  const rows = items.map(({ row, choice, method, name }) => {
    const operation = `<strong class="openapi-file-method">${esc(method)}</strong><span>${esc(name)}</span>`;
    const content = choice
      ? `<label class="openapi-file-choice"><input type="checkbox" value="${esc(row.key)}" data-openapi-review-check checked>${operation}</label>`
      : method
        ? operation
        : `<span>${esc(name)}</span>`;
    return `<li>${content}<span class="openapi-file-action"${scope ? ` data-openapi-review-action="${esc(row.key)}"` : ""}>${uiText(scope && !canApply ? "待更新" : actionLabels[row.action])}</span></li>`;
  });
  const destination = uiText("{file} · 导入到「{project}」", {
    file: fileName,
    project: projectName,
  });
  const warnings = preview.warnings.length
    ? uiText("有 {count} 条警告。", { count: preview.warnings.length })
    : "";
  const blockers = preview.blockers.length
    ? uiText("有 {count} 处阻止导入的冲突。", {
        count: preview.blockers.length,
      })
    : "";
  return uiHTML`<section class="openapi-file-review" tabindex="-1" aria-label="文件导入计划">
    <div class="openapi-file-summary" aria-label="资源数量">${advertised.map((kind) => `<span${scope && !apipost && kind === "api" ? ' id="openapi-review-count" role="status"' : ""}>${uiText(kindLabels[kind])}（${scope && !apipost && kind === "api" ? count(kind) + "/" : ""}${count(kind)}）</span>`).join("")}${scope && apipost ? '<span id="openapi-review-count" role="status"></span>' : ""}</div>
    <p class="openapi-file-destination">${esc(destination)}</p>
    ${scope ? uiHTML`<div class="openapi-file-selection-tools"><label><input type="checkbox" id="openapi-review-all" checked>${uiText(apipost ? "全选资源" : "全选接口")}</label><button type="button" id="openapi-review-refresh">更新预览</button></div><p id="openapi-review-selection-status" role="status">${canApply ? "" : uiText("请更新预览以核对实际导入的依赖。")}</p>` : ""}
    ${rows.length ? uiHTML`<ul class="openapi-file-items" aria-label="计划导入资源">${rows.join("")}</ul>` : ""}
    <p class="openapi-file-note">${[uiText(notice), uiText("此预览不保存项目或发送请求。"), warnings, blockers].filter(Boolean).join(" ")}</p>
    <p id="openapi-file-review-error" role="alert"></p>
  </section>`;
}
