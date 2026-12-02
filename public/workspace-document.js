import { uiHTML, uiText } from "./workbench-language.js";
import { markdownTools } from "./design-markdown.js";
import { workspaceMarkdownIcon } from "./workspace-markdown-icons.js";
import { icon } from "./icons.js";
import { renderMarkdown } from "./vendor/markdown-renderer.js";

const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );

export function workspaceDocumentById(project, id) {
  if (typeof id !== "string" || !id) return null;
  const matches = (project?.documents || []).filter((doc) => doc.id === id);
  return matches.length === 1 ? matches[0] : null;
}

export function documentWorkspaceTabs(project, openedIds, activeId, drafts) {
  return openedIds
    .map((id) => workspaceDocumentById(project, id))
    .filter(Boolean)
    .map((doc) => {
      const title = doc.title || "未命名文档";
      return uiHTML`<div class="tab${doc.id === activeId ? " selected" : ""}"${drafts?.has(doc) ? " data-draft-tab" : ""}><button type="button" class="ghost tab-switch" data-open-document-tab="${esc(doc.id)}" ${doc.id === activeId ? 'aria-current="page"' : ""}><span class="method MD">MD</span> <span data-workspace-document-tab-name>${esc(title)}</span></button><button type="button" class="ghost tab-close" data-close-document-tab="${esc(doc.id)}" aria-label="关闭 ${esc(title)}">${icon("close")}</button></div>`;
    })
    .join("");
}

export function documentCounts(content) {
  const text = String(content ?? "");
  return `字数: ${Array.from(text).length}　行数: ${text.split(/\r\n?|\n/).length}`;
}

function workspaceDocumentToolbar() {
  const image = uiHTML`<button type="button" class="ghost" id="workspace-document-image" aria-label="插入本地图片" title="插入本地 PNG/JPEG 图片">${workspaceMarkdownIcon("image")}</button>`;
  return markdownTools
    .map(
      ([key, , label]) =>
        `<button type="button" class="ghost" data-workspace-markdown="${key}" aria-label="${esc(label)}" title="${esc(label)}">${workspaceMarkdownIcon(key)}</button>${key === "link" ? image : ""}`,
    )
    .join("");
}

export function workspaceDocumentHTML(
  doc,
  { editing, saving, status, shareable, synchronized = true },
) {
  const title = doc.title || "未命名文档";
  const content = String(doc.content ?? "");
  const preview = uiHTML`<article class="markdown-content workspace-document-preview" id="workspace-document-preview" aria-label="文档预览" tabindex="0">${renderMarkdown(content)}</article>`;
  return uiHTML`<section class="workspace-document" aria-label="本地 Markdown 文档">
    <header class="workspace-document-head">
      ${
        editing
          ? uiHTML`<input id="workspace-document-title" aria-label="文档标题" value="${esc(doc.title)}" autocomplete="off">`
          : `<h1>${esc(title)}</h1>`
      }
      ${status ? `<span class="subtle workspace-document-status">${esc(status)}</span>` : ""}
      <div class="workspace-document-actions">${shareable ? uiHTML('<button type="button" id="workspace-document-share">分享</button>') : ""}<button type="button" id="workspace-document-settings">文档设置</button><button type="button" id="workspace-document-toggle">${uiText(editing ? "预览" : "编辑")}</button><button type="button" id="save" class="primary" title="保存此项目的所有待保存修改" ${saving ? "disabled" : ""}>保存项目</button></div>
    </header>
    ${
      editing
        ? uiHTML`<div class="workspace-document-editor"><div class="workspace-document-toolbar" role="group" aria-label="文档格式工具">${workspaceDocumentToolbar()}</div><input id="workspace-document-image-file" type="file" accept="image/png,image/jpeg" hidden><div class="workspace-document-panes"><textarea id="workspace-document-text" aria-label="Markdown 正文" spellcheck="false">\n${esc(content)}</textarea>${preview}</div><footer class="workspace-document-footer"><small id="workspace-document-count">${documentCounts(content)}</small><div class="workspace-document-scroll-actions"><label><input id="workspace-document-sync" type="checkbox" ${synchronized ? "checked" : ""}> 同步滚动</label><button type="button" class="ghost" id="workspace-document-top">回到顶部</button></div></footer></div>`
        : preview
    }
  </section>`;
}

export function prepareWorkspaceDocumentLinks(container) {
  for (const link of container.querySelectorAll("a[href]")) {
    if (link.getAttribute("href").startsWith("#")) continue;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
}
