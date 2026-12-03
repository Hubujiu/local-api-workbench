import { computed } from "nsh";
import { Editor } from "nsh/base";
import { codeMarks } from "./code-colors";
import { caption, colors, points } from "./controls";

export function WireResponseCode(p: {
  id: string;
  label: string;
  text: string;
  json?: boolean;
  height?: number;
}) {
  const marks = computed(() => (p.json ? codeMarks(p.text, "response") : []));
  return (
    <Editor
      testID={p.id}
      accessibilityLabel={caption(p.label)}
      readOnly
      value={p.text}
      language={p.json ? "json" : "text"}
      decorations={marks()}
      highlighting={false}
      softWrap
      lineNumbers={false}
      folding={false}
      activeLine={false}
      indentGuides={false}
      scrollBeyondLastLine={false}
      fontFamily="monospace"
      fontSize={points(12)}
      lineHeight={points(17)}
      style={{ height: p.height ?? 235, backgroundColor: colors().bg }}
      styles={{
        line: { color: colors().text },
        content: { padding: 9 },
      }}
    />
  );
}
