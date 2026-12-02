import { uiHTML, uiText } from "./workbench-language.js";
import {
  kindLabels,
  actionLabels,
  apipostImportKinds,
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
// Only a single direct JSON operation can be unambiguously labeled with
// source metadata; otherwise present the authoritative planned row counts.
function singleOperationHint(document) {
  let source;
  try {
    source = JSON.parse(document.replace(/^\uFEFF/, ""));
  } catch {
    return null;
  }
  if (!source?.openapi && !source?.swagger) return null;
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  let found;
  for (const [path, item] of Object.entries(source.paths || {})) {
    if (!path.startsWith("/") || !item || typeof item !== "object" || item.$ref)
      return null;
    for (const [method, descriptor] of Object.entries(item)) {
      if (!methods.includes(method)) continue;
      if (found || !descriptor || typeof descriptor !== "object") return null;
      found = {
        method: method.toUpperCase(),
        label:
          typeof descriptor.summary === "string" && descriptor.summary
            ? descriptor.summary
            : path,
      };
    }
  }
  return found
    ? `<strong class="openapi-file-method">${found.method}</strong><span>${esc(found.label.slice(0, 180))}</span>`
    : null;
}

export function openAPIReviewMarkup({
  projectName,
  fileName,
  preview,
  input,
  canApply,
  scope,
}) {
  const apipost = input.format === "apipost";
  const labels = apipost ? apipostImportKinds : kindLabels;
  const groups = Object.groupBy(preview.items, (row) => row.kind);
  const advertised = ["api", "model", "environment", "folder"];
  const count = (kind) => groups[kind]?.length || 0;
  const hint =
    !apipost && count("api") === 1 ? singleOperationHint(input.document) : null;
  const order = Object.keys(labels);
  const grouped = [
    ...order.flatMap((kind) => groups[kind] || []),
    ...preview.items.filter((item) => !Object.hasOwn(labels, item.kind)),
  ];
  const counters = new Map();
  const rows = grouped.map((row) => {
    const index = (counters.get(row.kind) || 0) + 1;
    counters.set(row.kind, index);
    const label = Object.hasOwn(labels, row.kind)
      ? uiText(labels[row.kind])
      : uiText("其他资源");
    const operation = scope?.labels.get(row.key);
    const content = operation
      ? `<label class="openapi-file-choice"><input type="checkbox" value="${esc(row.key)}" data-openapi-review-check checked><strong class="openapi-file-method">${esc(operation.method ?? label)}</strong><span>${esc(operation.label)}</span></label>`
      : row.kind === "api" && hint
        ? hint
        : `<span>${esc(row.sourceName || label + " " + index)}</span>`;
    return `<li>${content}<span class="openapi-file-action"${scope ? ` data-openapi-review-action="${esc(row.key)}"` : ""}>${uiText(scope && !canApply ? "待更新" : actionLabels[row.action])}</span></li>`;
  });
  const notice = preview.blockers.length
    ? "发现冲突，未导入任何内容。"
    : preview.noOp
      ? "没有需要导入的变化。"
      : scope
        ? apipost
          ? "只导入所选资源及必要依赖，改变选择后需先更新预览。"
          : "只导入所选接口及必要依赖，改变选择后需先更新预览。"
        : canApply
          ? "本次确认将导入全部计划项，不支持逐项选择。"
          : "该计划包含本安全导入入口不支持的变更，未导入任何内容。";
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
