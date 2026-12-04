import type {
  TextViewBlock,
  TextViewCustomNode,
  TextViewInline,
} from "nsh/base";

export type PreviewCell = {
  row: number;
  column: number;
  rowSpan: number;
  columnSpan: number;
  header: boolean;
  blocks: TextViewBlock[];
};

export type PreviewTable = {
  columns: number;
  caption: TextViewBlock[];
  cells: PreviewCell[];
};

export const previewTableTags = [
  "table",
  "caption",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
].map((tag) => ({ name: tag, tag }));

function tags(node: TextViewCustomNode): TextViewCustomNode[] {
  // The native HTML reader can place adjacent elements in a paragraph's run.
  return [
    ...(node.content ?? []),
    ...(node.children ?? []).flatMap<TextViewInline | TextViewBlock>((block) =>
      block.type === "paragraph" ? block.content : [block],
    ),
  ].filter((child) => child.type === "custom");
}

function span(value: string | undefined) {
  const digits = value?.trim();
  return digits && /^[0-9]+$/.test(digits) ? Number(digits) : 1;
}

function openColumn(
  occupied: number[],
  start: number,
  row: number,
  width: number,
) {
  let run = 0;
  for (let column = start; ; column++) {
    run = (occupied[column] ?? 0) > row ? 0 : run + 1;
    if (run === width) return column - width + 1;
  }
}

export function previewTable(
  table: TextViewCustomNode,
  readCell: (node: TextViewCustomNode) => TextViewBlock[],
  maxSlots: number,
): PreviewTable | undefined {
  const parts = tags(table);
  const sections = [
    ...parts.filter((part) => part.name === "thead"),
    ...parts.filter((part) => part.name === "tbody"),
    ...parts.filter((part) => part.name === "tfoot"),
  ].map((section) => tags(section).filter((row) => row.name === "tr"));
  const ungrouped = parts.filter((part) => part.name === "tr");
  if (ungrouped.length) sections.push(ungrouped);
  const rows = sections.reduce((total, section) => total + section.length, 0);
  const cells: PreviewCell[] = [];
  let row = 0;
  let columns = 0;
  for (const section of sections) {
    const end = row + section.length;
    const occupied: number[] = [];
    for (const entry of section) {
      let column = 0;
      for (const cell of tags(entry)) {
        if (cell.name !== "th" && cell.name !== "td") continue;
        const vertical = span(cell.attributes?.rowspan);
        const rowSpan =
          vertical === 0 ? end - row : Math.min(vertical, end - row);
        const columnSpan = Math.max(
          1,
          Math.min(span(cell.attributes?.colspan), 64),
        );
        column = openColumn(occupied, column, row, columnSpan);
        const right = column + columnSpan;
        columns = Math.max(columns, right);
        if (rows * columns > maxSlots)
          throw Error("可视化内容超过节点或深度限制");
        cells.push({
          row,
          column,
          rowSpan,
          columnSpan,
          header: cell.name === "th",
          blocks: readCell(cell),
        });
        for (; column < right; column++) occupied[column] = row + rowSpan;
      }
      row++;
    }
  }
  if (!columns) return undefined;
  const caption = parts.find((part) => part.name === "caption");
  return { columns, cells, caption: caption ? readCell(caption) : [] };
}
