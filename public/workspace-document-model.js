export function workspaceDocumentById(project, id) {
  if (typeof id !== "string" || !id) return null;
  const matches = (project?.documents || []).filter((doc) => doc.id === id);
  return matches.length === 1 ? matches[0] : null;
}

export function documentCounts(content) {
  const text = String(content ?? "");
  return `字数: ${Array.from(text).length}　行数: ${text.split(/\r\n?|\n/).length}`;
}
