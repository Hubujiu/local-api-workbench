export function escapeCode(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ],
  );
}
export function* jsonTokens(source) {
  const expression =
    /"(?:\\.|[^"\\])*"(?=\s*:)|"(?:\\.|[^"\\])*"|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b|\b(?:true|false|null)\b/g;
  for (const match of source.matchAll(expression)) {
    const token = match[0];
    const type = token.startsWith('"')
      ? /^\s*:/.test(source.slice(match.index + token.length))
        ? "key"
        : "string"
      : /^-?\d/.test(token)
        ? "number"
        : "literal";
    yield { start: match.index, end: match.index + token.length, type };
  }
}
export function highlightJSON(source) {
  let html = "",
    offset = 0;
  for (const { start, end, type } of jsonTokens(source)) {
    html += escapeCode(source.slice(offset, start));
    html += `<span class="syntax-${type}">${escapeCode(source.slice(start, end))}</span>`;
    offset = end;
  }
  return html + escapeCode(source.slice(offset));
}
