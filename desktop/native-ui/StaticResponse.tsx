import { computed, Scroll, signal, View } from "nsh";
import {
  TextView,
  type TextViewBlock,
  type TextViewCustomNode,
  type TextViewInline,
  type TextViewDocument,
} from "nsh/base";
import { Label, points } from "./controls";
import {
  previewTable,
  previewTableTags,
  type PreviewTable,
} from "./response-preview-table";

const maxNodes = 10000;

function isInlineTable(
  value: TextViewInline,
): value is TextViewInline & TextViewCustomNode {
  return value.type === "custom" && value.name === "table";
}

function presentation(source: string): TextViewDocument {
  if (new TextEncoder().encode(source).length > 262144)
    throw Error("可视化输出超过256KiB或格式无效");
  let nodes = 0;
  function visit(depth: number) {
    if (++nodes > maxNodes || depth > 32)
      throw Error("可视化内容超过节点或深度限制");
  }
  function inline(values: TextViewInline[], depth: number): TextViewInline[] {
    const out: TextViewInline[] = [];
    for (const v of values) {
      visit(depth);
      switch (v.type) {
        case "text":
        case "code":
        case "break":
          out.push(v);
          break;
        case "strong":
        case "emphasis":
        case "strikethrough":
        case "underline":
        case "small":
          out.push({ type: v.type, content: inline(v.content, depth + 1) });
          break;
        case "textStyle":
        case "highlight":
          out.push(...inline(v.content, depth + 1));
          break;
      }
    }
    return out;
  }
  function table(node: TextViewCustomNode, depth: number): TextViewBlock[] {
    const layout = previewTable(
      node,
      (cell) => {
        visit(depth + 1);
        return blocks(
          cell.children?.length
            ? cell.children
            : [{ type: "paragraph", content: cell.content ?? [] }],
          depth + 2,
        );
      },
      maxNodes,
    );
    return layout ? [{ type: "custom", name: "table", data: layout }] : [];
  }
  function blocks(values: TextViewBlock[], depth: number): TextViewBlock[] {
    const out: TextViewBlock[] = [];
    for (const b of values) {
      visit(depth);
      switch (b.type) {
        case "paragraph":
        case "heading": {
          if (!b.content.some(isInlineTable)) {
            out.push({ ...b, content: inline(b.content, depth + 1) });
            break;
          }
          let run: TextViewInline[] = [];
          for (const value of b.content) {
            if (isInlineTable(value)) {
              if (run.length) out.push({ ...b, content: run });
              run = [];
              visit(depth + 1);
              out.push(...table(value, depth + 1));
            } else run.push(...inline([value], depth + 1));
          }
          if (run.length) out.push({ ...b, content: run });
          break;
        }
        case "blockquote":
          out.push({ type: b.type, children: blocks(b.children, depth + 1) });
          break;
        case "list":
          out.push({
            ...b,
            items: b.items.map((item) => ({
              children: blocks(item.children, depth + 1),
            })),
          });
          break;
        case "table": {
          const cells = (v: typeof b.head) =>
            v.map((cell) => {
              visit(depth + 1);
              return { ...cell, content: inline(cell.content, depth + 2) };
            });
          out.push({
            type: "table",
            head: cells(b.head),
            rows: b.rows?.map(cells),
          });
          break;
        }
        case "codeBlock":
        case "rule":
          out.push(b);
          break;
        case "custom":
          if (b.name === "table") out.push(...table(b, depth));
          break;
      }
    }
    return out;
  }
  // Parse response data into NSH text blocks before mounting any content.
  const parsed = TextView.parseHtml(
    source,
    /\browspan\s*=/i.test(source) ? previewTableTags : undefined,
  );
  return { blocks: blocks(parsed.blocks, 0) };
}

function ResponseText(p: { document: TextViewDocument; header?: boolean }) {
  return (
    <TextView
      document={p.document}
      selectable
      links="report"
      codeBlockActions={[]}
      renderImage={() => null}
      renderCustom={(node) =>
        node.name === "table" ? (
          <MergedTable table={node.data as PreviewTable} />
        ) : null
      }
      styles={{
        root: {
          color: "#262626",
          fontSize: points(14),
          fontWeight: p.header ? "700" : undefined,
        },
        table: { borderColor: "#cccccc" },
        tableHeaderCell: {
          backgroundColor: "#f3f3f3",
          color: "#262626",
          fontWeight: "700",
        },
        tableCell: { padding: 8, borderColor: "#cccccc", borderWidth: 1 },
      }}
    />
  );
}

function MergedTable(p: { table: PreviewTable }) {
  const available = signal(0);
  const gridWidth = () => Math.max(available(), p.table.columns * points(104));
  const line = "#cccccc";
  return (
    <View style={{ minWidth: 0, gap: 4 }}>
      <If when={p.table.caption.length > 0}>
        <ResponseText document={{ blocks: p.table.caption }} header />
      </If>
      <Scroll
        horizontal
        testID="response-table-scroll"
        onLayout={(event) => available.set(event.bounds.size.width)}
        style={{ alignSelf: "stretch", minWidth: 0, flexShrink: 0 }}
      >
        <View
          testID="response-table-grid"
          style={{
            display: "grid",
            width: gridWidth(),
            gridTemplateColumns: `repeat(${p.table.columns}, minmax(0px, 1fr))`,
            borderColor: line,
            borderTopWidth: 1,
            borderLeftWidth: 1,
          }}
        >
          <Each of={p.table.cells} key={(cell) => cell.column + "," + cell.row}>
            {(cell) => (
              <View
                testID={`response-table-cell-${cell().row}-${cell().column}`}
                style={{
                  gridRow: `${cell().row + 1} / span ${cell().rowSpan}`,
                  gridColumn: `${cell().column + 1} / span ${cell().columnSpan}`,
                  minWidth: 0,
                  padding: 8,
                  borderColor: line,
                  borderBottomWidth: 1,
                  borderRightWidth: 1,
                  backgroundColor: cell().header ? "#f3f3f3" : "#ffffff",
                }}
              >
                <ResponseText
                  document={{ blocks: cell().blocks }}
                  header={cell().header}
                />
              </View>
            )}
          </Each>
        </View>
      </Scroll>
    </View>
  );
}

export function StaticResponse(p: { source: string }) {
  const data = computed(() => {
    try {
      return { document: presentation(p.source) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  });
  return (
    <View
      style={{
        padding: 16,
        backgroundColor: "#ffffff",
        borderRadius: 5,
        minHeight: 200,
      }}
    >
      <If
        when={data().document}
        else={
          <Label wrap color="#475569">
            {data().error}
          </Label>
        }
      >
        {(doc) => <ResponseText document={doc()} />}
      </If>
    </View>
  );
}
