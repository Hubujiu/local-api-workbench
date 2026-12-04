import { jsonTokens } from "../../public/code-format.js";
function* markupTokens(value: string) {
  for (const item of value.matchAll(
    /<!--[^]*?-->|<!\[CDATA\[[^]*?\]\]>|<\/?[A-Za-z][^<>]{0,2000}>/g,
  ))
    yield {
      start: item.index!,
      end: item.index! + item[0].length,
      type: "key",
    };
}
export function codeMarks(
  value: string,
  pane: "debug" | "design" | "response",
  markup = false,
) {
  const debug = pane === "debug";
  const marks = [];
  const hues = {
    key: ["#9f2d52", "#f472b6"],
    string: [debug ? "#1d4ed8" : "#0f766e", "#6ee7b7"],
    number: [debug ? "#0e9f76" : "#6d28d9", "#c4b5fd"],
    literal: [pane === "design" ? "#0369a1" : "#1d4ed8", "#7dd3fc"],
  };
  let offset = 0,
    line = 0,
    column = 0;
  function point(pos: number) {
    const parts = value.slice(offset, pos).split("\n");
    offset = pos;
    line += parts.length - 1;
    column =
      parts.length === 1
        ? column + parts[0].length
        : parts[parts.length - 1].length;
    return { line, column };
  }
  for (const t of markup ? markupTokens(value) : jsonTokens(value)) {
    const [light, dark] = hues[t.type as keyof typeof hues];
    marks.push({
      range: { start: point(t.start), end: point(t.end) },
      class: "text-[" + light + "] dark:text-[" + dark + "]",
    });
  }
  return marks;
}
