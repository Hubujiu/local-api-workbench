import { computed, View } from "nsh";
import {
  TextView,
  type TextViewBlock,
  type TextViewInline,
  type TextViewDocument,
} from "nsh/base";
import { Label, points } from "./controls";

function presentation(source: string): TextViewDocument {
  if (new TextEncoder().encode(source).length > 262144)
    throw Error("可视化输出超过256KiB或格式无效");
  let nodes = 0;
  function visit(depth: number) {
    if (++nodes > 10000 || depth > 32)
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
  function blocks(values: TextViewBlock[], depth: number): TextViewBlock[] {
    const out: TextViewBlock[] = [];
    for (const b of values) {
      visit(depth);
      switch (b.type) {
        case "paragraph":
        case "heading":
          out.push({ ...b, content: inline(b.content, depth + 1) });
          break;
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
      }
    }
    return out;
  }
  // Parse response data into NSH text blocks before mounting any content.
  return { blocks: blocks(TextView.parseHtml(source).blocks, 0) };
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
        {(doc) => (
          <TextView
            document={doc()}
            selectable
            links="report"
            codeBlockActions={[]}
            renderImage={() => null}
            styles={{
              root: { color: "#262626", fontSize: points(14) },
              table: { borderColor: "#cccccc" },
              tableHeaderCell: {
                backgroundColor: "#f3f3f3",
                color: "#262626",
                fontWeight: "700",
              },
              tableCell: { padding: 8, borderColor: "#cccccc", borderWidth: 1 },
            }}
          />
        )}
      </If>
    </View>
  );
}
