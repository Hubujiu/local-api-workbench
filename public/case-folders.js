import {
  validateCaseFolders,
  orderedCaseEntries,
} from "./case-folder-model.js";
export {
  validateCaseFolders,
  saveCaseFolder,
  removeEmptyCaseFolder,
  caseFolderPath,
  caseRunOrder,
} from "./case-folder-model.js";
import { uiHTML, uiText } from "./workbench-language.js";
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function caseCards(
  project,
  sourceRequestId,
  results = new Map(),
  busy = false,
  selected = new Set(),
  collapsedResults = new Set(),
) {
  const folders = validateCaseFolders(project).filter(
      (f) => f.sourceRequestId === sourceRequestId,
    ),
    cases = (project.cases || []).filter(
      (c) => c.sourceRequestId === sourceRequestId,
    );
  function group(id) {
    return (
      orderedCaseEntries(cases.filter((c) => (c.folderId || "") === id))
        .map(
          (c) =>
            uiHTML`<article class="interface-case-row${selected.has(c.id) ? " case-row-selected" : ""}"><div class="case-list-row-head"><input type="checkbox" data-select-case="${esc(c.id)}" aria-label="选择用例 ${esc(c.name)}" ${selected.has(c.id) ? "checked" : ""} ${busy ? "disabled" : ""}><span class="method ${esc(c.request.method)}">${esc(c.request.method)}</span><strong class="case-list-name">${esc(c.name)}</strong><div class="case-list-row-actions"><details class="case-row-address"><summary aria-label="${esc(c.name)} 的快照地址">地址</summary><code>${esc(c.request.url)}</code></details><button data-run-case="${esc(c.id)}" ${busy ? "disabled" : ""}>运行用例</button><button data-edit-case="${esc(c.id)}" ${busy ? "disabled" : ""}>编辑快照</button><button data-delete-case="${esc(c.id)}" class="danger" ${busy ? "disabled" : ""}>删除</button></div></div>${results.has(c.id) ? (collapsedResults.has(c.id) ? `<details class="case-result" data-case-result="${esc(c.id)}"><summary>${uiText(results.get(c.id)?.outcome === "passed" ? "通过" : results.get(c.id)?.outcome === "error" ? "调用错误" : results.get(c.id)?.outcome === "not-run" ? "本批次未运行" : "未通过")} · ${results.get(c.id)?.status != null ? "HTTP " + esc(results.get(c.id).status) : results.get(c.id)?.outcome === "not-run" ? "未发送" : "未取得HTTP响应"}${results.get(c.id)?.evidenceTruncated ? " · 摘要" : ""}</summary><pre data-case-result-body>${esc(JSON.stringify(results.get(c.id), null, 2))}</pre></details>` : `<pre data-case-result-body>${esc(JSON.stringify(results.get(c.id), null, 2))}</pre>`) : ""}</article>`,
        )
        .join("") +
      orderedCaseEntries(folders.filter((f) => (f.parentId || "") === id))
        .map(
          (f) =>
            uiHTML`<details class="model-folder" data-case-folder="${esc(f.id)}" open><summary><span>${esc(f.name)}</span><span class="model-folder-actions"><button data-edit-case-folder="${esc(f.id)}">编辑分组</button><button data-delete-case-folder="${esc(f.id)}" class="danger" ${folders.some((x) => x.parentId === f.id) || cases.some((c) => c.folderId === f.id) ? 'disabled title="只能删除空分组"' : ""}>删除空分组</button></span></summary><div class="model-folder-content">${group(f.id) || uiHTML('<p class="muted">空用例分组</p>')}</div></details>`,
        )
        .join("")
    );
  }
  return (
    group("") ||
    uiHTML(
      '<div class="notice">尚无用例。可分别验证成功、参数缺失和认证失败等场景。</div>',
    )
  );
}
