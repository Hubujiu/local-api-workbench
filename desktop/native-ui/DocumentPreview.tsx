import { computed, openUrl, View, windowSize } from "nsh";
import {
  TextView,
  type TextViewBlock,
  type TextViewDocument,
  type TextViewInline,
} from "nsh/base";
import { inlineImagePixels } from "../../public/inline-image.js";
import { colors, points } from "./controls";

const allowedLink = (url: string) =>
  /^(https?:\/\/|mailto:|#)/i.test(url) && !/[\u0000-\u0020\u007f]/.test(url);
export function parseDocument(source: string): TextViewDocument {
  if (source.length > 256 * 1024)
    return {
      blocks: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "文档超过256KiB预览限制，请导出Markdown查看原文。",
            },
          ],
        },
      ],
    };
  let pixels = 0;
  function inline(items: TextViewInline[]): TextViewInline[] {
    const out: TextViewInline[] = [];
    for (const item of items) {
      if (item.type === "image") {
        const size = inlineImagePixels(item.src);
        if (size && pixels + size <= 16000000) {
          pixels += size;
          out.push(item);
        } else if (item.alt) out.push({ type: "text", text: item.alt });
      } else if (item.type === "link") {
        const content = inline(item.content);
        if (allowedLink(item.url)) out.push({ ...item, content });
        else out.push(...content);
      } else if ("content" in item && item.content)
        out.push({ ...item, content: inline(item.content) });
      else out.push(item);
    }
    return out;
  }
  function blocks(items: TextViewBlock[]): TextViewBlock[] {
    return items.map((b) => {
      switch (b.type) {
        case "paragraph":
        case "heading":
          return { ...b, content: inline(b.content) };
        case "codeBlock":
          return { ...b, content: b.content ? inline(b.content) : undefined };
        case "list":
          return {
            ...b,
            items: b.items.map((i) => ({ ...i, children: blocks(i.children) })),
          };
        case "blockquote":
          return { ...b, children: blocks(b.children) };
        case "details":
          return {
            ...b,
            summary: inline(b.summary),
            children: blocks(b.children),
          };
        case "table": {
          const cells = (row: typeof b.head) =>
            row.map((c) => ({ ...c, content: inline(c.content) }));
          return { ...b, head: cells(b.head), rows: b.rows?.map(cells) };
        }
        default:
          return b;
      }
    });
  }
  const doc = TextView.parse(source, {
    html: false,
    math: false,
    alerts: false,
  });
  return {
    blocks: blocks(doc.blocks),
    footnotes: doc.footnotes?.map((f) => ({
      ...f,
      children: blocks(f.children),
    })),
  };
}
export function DocumentPreview(p: {
  source: string;
  error: (msg: string) => void;
}) {
  const doc = computed(() => parseDocument(p.source));
  const wide = () => windowSize().width >= 1240;
  const nodes = new Map<string, any>();
  async function link(url: string) {
    if (!allowedLink(url)) return;
    if (url.startsWith("#")) {
      let anchor = url.slice(1);
      try {
        anchor = decodeURIComponent(anchor);
      } catch {
        return;
      }
      nodes
        .get(anchor)
        ?.reveal({ vertical: "start", horizontal: "nearest", animated: false });
      return;
    }
    try {
      if (!(await openUrl(url)).opened) throw Error("未能打开链接");
    } catch (e) {
      p.error((e as Error).message);
    }
  }
  function level(block: TextViewBlock) {
    return block.type === "heading" ? block.level : 0;
  }
  function gap(block: TextViewBlock, next?: TextViewBlock) {
    const h = level(block),
      upcoming = next ? level(next) : 0;
    if (wide()) return upcoming && upcoming <= 2 ? 24 : 16;
    return Math.max(
      h === 1 ? 13.5 : h === 2 ? 9.75 : 13,
      upcoming === 1 ? 27 : upcoming === 2 ? 19.5 : 13,
    );
  }
  return (
    <View testID="document-preview" style={{ minWidth: 0 }}>
      <Each of={doc().blocks}>
        {(block, index) => (
          <View
            ref={(node) => {
              const b = block();
              if (b.type === "heading" && b.anchor) {
                if (node) nodes.set(b.anchor, node);
                else nodes.delete(b.anchor);
              }
            }}
            style={{
              minWidth: 0,
              marginBottom: gap(block(), doc().blocks[index() + 1]),
              borderColor: colors().line,
              borderBottomWidth:
                block().type === "heading" &&
                (level(block()) === 1 || (wide() && level(block()) === 2))
                  ? 1
                  : 0,
              paddingBottom: level(block()) === 1 ? 8 : 0,
            }}
          >
            <TextView
              document={{ blocks: [block()], footnotes: [] }}
              selectable
              links="report"
              onLinkPress={(e) => void link(e.url)}
              styles={{
                root: {
                  color: colors().text,
                  fontSize: points(wide() ? 14 : 13),
                  lineHeight: points(wide() ? 21 : 22),
                },
                heading1: {
                  color: colors().text,
                  fontSize: points(wide() ? 28 : 27),
                  lineHeight: points(wide() ? 35 : 46),
                  fontWeight: "700",
                },
                heading2: {
                  color: colors().text,
                  fontSize: points(wide() ? 21 : 19.5),
                  lineHeight: points(wide() ? 26 : 33),
                  fontWeight: "700",
                },
                list: { paddingLeft: wide() ? 7 : 19, gap: wide() ? 4 : 0 },
                listMarker: { color: colors().text },
                paragraph: {
                  margin: 0,
                  fontSize: points(wide() ? 14 : 13),
                  lineHeight: points(wide() ? 21 : 22),
                },
                link: { color: colors().blue },
                code: {
                  backgroundColor: "transparent",
                  fontFamily: "monospace",
                  color: colors().text,
                },
                blockquote: {
                  borderColor: colors().text,
                  borderLeftWidth: 3,
                  paddingLeft: 13,
                  opacity: 0.8,
                  color: colors().text,
                },
              }}
            />
          </View>
        )}
      </Each>
      <If when={doc().footnotes?.length}>
        {() => (
          <TextView
            document={{ blocks: [], footnotes: doc().footnotes }}
            selectable
            links="report"
            onLinkPress={(e) => void link(e.url)}
          />
        )}
      </If>
    </View>
  );
}
