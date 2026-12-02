export const parseLimit = 256 * 1024;
const renderLimit = 512 * 1024;
const tokenLimit = 16000;
export const lineLimit = 4096;
const encoder = new TextEncoder();

export function prettyResponseJSON(raw) {
  if (
    typeof raw !== "string" ||
    raw.length > parseLimit ||
    encoder.encode(raw).byteLength > parseLimit
  )
    return null;
  try {
    JSON.parse(raw);
  } catch {
    return null;
  }
  const tokens = [];
  const scalar =
    /-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?|true|false|null/y;
  for (let at = 0; at < raw.length; ) {
    const ch = raw[at];
    if (" \t\r\n".includes(ch)) {
      at++;
      continue;
    }
    const start = at;
    if ("{}[]:,".includes(ch)) at++;
    else if (ch === '"') {
      at++;
      while (at < raw.length) {
        const next = raw[at++];
        if (next === "\\") at++;
        else if (next === '"') break;
      }
    } else {
      scalar.lastIndex = at;
      if (!scalar.test(raw)) return null;
      at = scalar.lastIndex;
    }
    tokens.push(raw.slice(start, at));
    if (tokens.length > tokenLimit) return null;
  }
  let depth = 0,
    size = 0,
    lines = 1;
  const parts = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i],
      prev = tokens[i - 1],
      next = tokens[i + 1];
    let chunk = t,
      newline = false;
    if (t === "{" || t === "[") {
      if (++depth > 64) return null;
      if (next !== "}" && next !== "]") {
        chunk += "\n" + " ".repeat(depth * 4);
        newline = true;
      }
    } else if (t === "}" || t === "]") {
      depth--;
      if (prev !== "{" && prev !== "[") {
        chunk = "\n" + " ".repeat(depth * 4) + t;
        newline = true;
      }
    } else if (t === ",") {
      chunk += "\n" + " ".repeat(depth * 4);
      newline = true;
    } else if (t === ":") chunk += " ";
    size += chunk.length;
    if (newline) lines++;
    if (size > renderLimit || lines > lineLimit) return null;
    parts.push(chunk);
  }
  return parts.join("");
}
