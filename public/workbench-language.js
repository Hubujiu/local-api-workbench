import { english } from "./workbench-english.js";

export const workbenchLanguageKey = "workbench-language";
export const workbenchLanguages = ["zh-CN", "en"];
let language = "zh-CN";

export function applyWorkbenchLanguage(value, doc) {
  language = workbenchLanguages.includes(value) ? value : "zh-CN";
  doc.documentElement.lang = language;
  doc.title =
    language === "en"
      ? "Local API · API Workbench"
      : "Local API · 本地接口工作台";
}

export function uiText(caption, fields) {
  return workbenchText(language, caption, fields);
}

export function workbenchText(locale, caption, fields) {
  const text =
    locale === "en" && Object.hasOwn(english, caption)
      ? english[caption]
      : caption;
  return fields
    ? text.replace(/\{(\w+)\}/g, (key, name) =>
        Object.hasOwn(fields, name) ? String(fields[name]) : key,
      )
    : text;
}

// Translate only the literal parts of a UI template. Interpolations can contain
// request names, responses, Markdown, or entire child views and stay untouched.
const boundary = "\u0001";
const cache = new WeakMap();

function translatedPart(part) {
  return part.replace(/^(\s*)([\s\S]*?)(\s*)$/, (whole, before, text, after) =>
    Object.hasOwn(english, text) ? before + english[text] + after : whole,
  );
}

function translateLiteralParts(source) {
  const sections = source.split(/(<[^>]*>)/g);
  const protectedTags = [];
  return sections
    .map((part) => {
      if (part.startsWith("<")) {
        const tag = part.match(/^<(\/?)([a-z][\w-]*)\b/i);
        if (!tag) return part;
        const [, closing, tagName] = tag;
        if (closing && tagName === protectedTags.at(-1)) protectedTags.pop();
        if (
          !closing &&
          ["code", "pre", "textarea", "script", "style"].includes(tagName)
        )
          protectedTags.push(tagName);
        // An option without a value uses its label as its model value.
        if (!closing && tagName === "option" && !/\svalue\s*=/i.test(part))
          protectedTags.push(tagName);
        if (protectedTags.length) return part;
        return part.replace(
          /\b(aria-label|placeholder|title|alt)="([^"]*)"/g,
          (whole, name, caption) => {
            const translated = caption
              .split(boundary)
              .map(translatedPart)
              .join(boundary);
            return translated === caption
              ? whole
              : name +
                  '="' +
                  translated.replace(/&/g, "&amp;").replace(/"/g, "&quot;") +
                  '"';
          },
        );
      }
      return protectedTags.length
        ? part
        : part.split(boundary).map(translatedPart).join(boundary);
    })
    .join("");
}

export function uiHTML(parts, ...values) {
  if (typeof parts === "string")
    return language === "en" ? translateLiteralParts(parts) : parts;
  let chunks = parts;
  if (language === "en") {
    chunks = cache.get(parts);
    if (!chunks) {
      chunks = translateLiteralParts(parts.join(boundary)).split(boundary);
      cache.set(parts, chunks);
    }
  }
  let html = chunks[0];
  for (let i = 0; i < values.length; i++) html += values[i] + chunks[i + 1];
  return html;
}
