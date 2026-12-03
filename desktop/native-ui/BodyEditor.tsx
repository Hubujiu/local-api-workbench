import { Clipboard, cleanup, effect, keymap, signal } from "nsh";
import { caption, points } from "./controls";
import {
  Editor,
  type EditorPosition,
  type EditorProps,
  type EditorRef,
} from "nsh/base";

type Props = {
  id?: string;
  label?: string;
  value: string;
  language: EditorProps["language"];
  font: number;
  lineNumbers?: boolean;
  wrap?: boolean;
  line: number;
  decorations: NonNullable<EditorProps["decorations"]>;
  style: EditorProps["style"];
  styles: EditorProps["styles"];
  bind: (control: {
    focus(): void;
    setSelection(start: number, end: number): void;
  }) => void;
  owner: () => unknown;
  onInput: (text: string) => void;
  onSelection?: (start: number, end: number) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  onLayout?: EditorProps["onLayout"];
};

export function BodyEditor(p: Props) {
  const focused = signal(false);
  let editor: EditorRef | undefined;
  let current = p.value;
  cleanup(() => {
    focused.set(false);
    editor = undefined;
  });
  const position = (offset: number) => {
    const lines = current.slice(0, offset).split("\n");
    return { line: lines.length - 1, column: lines.at(-1)!.length };
  };
  const bind = (control: EditorRef) => {
    editor = control;
    p.bind({
      focus: () => control.focus(),
      setSelection: (start, end) =>
        control.setSelections([
          { anchor: position(start), head: position(end) },
        ]),
    });
  };
  effect(() => {
    const next = p.value;
    if (next !== current) {
      current = next;
      editor?.setValue(next);
    }
  });
  effect(() => {
    if (!focused()) return;
    const unbind = keymap.bind(
      {
        "mod+a": () => editor?.run("selectAll"),
        "mod+v": async () => {
          const owner = p.owner();
          const text = await Clipboard.readText();
          if (text !== null && focused() && p.owner() === owner)
            editor?.insert(text);
        },
      },
      { scope: "app", when: "always", overFocused: true },
    );
    cleanup(unbind);
  });
  return (
    <Editor
      ref={bind}
      testID={p.id || "body-code"}
      accessibilityLabel={caption(p.label || "请求正文")}
      defaultValue={p.value}
      language={p.language}
      lineNumbers={p.lineNumbers ?? true}
      softWrap={p.wrap}
      tabSize={2}
      fontFamily="monospace"
      fontSize={points(p.font)}
      lineHeight={points(p.line)}
      folding={false}
      indentGuides={false}
      activeLine={false}
      scrollBeyondLastLine={false}
      autoClose={false}
      autoIndent={false}
      decorations={p.decorations}
      highlighting={!p.decorations.length}
      style={p.style}
      styles={p.styles}
      onChange={({ value }) => {
        if (value === current) return;
        current = value;
        p.onInput(value);
      }}
      onSelectionChange={({ selections }) => {
        const selection = selections.at(-1);
        if (!selection || !p.onSelection) return;
        const lines = current.split("\n");
        const offset = (point: EditorPosition) =>
          lines
            .slice(0, point.line)
            .reduce((sum, line) => sum + line.length + 1, point.column);
        const anchor = offset(selection.anchor),
          head = offset(selection.head);
        p.onSelection(Math.min(anchor, head), Math.max(anchor, head));
      }}
      onFocus={() => {
        focused.set(true);
        p.onFocus?.();
      }}
      onBlur={() => {
        focused.set(false);
        p.onBlur?.();
      }}
      onLayout={p.onLayout}
    />
  );
}
