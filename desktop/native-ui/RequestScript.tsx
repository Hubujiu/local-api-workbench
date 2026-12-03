import {
  View,
  cleanup,
  effect,
  keymap,
  signal,
  windowSize,
  type InputRef,
} from "nsh";
import {
  httpScriptSnippets,
  scriptSnippetInsertion,
} from "../../public/http-script-snippet-model.js";
import { Button, Field, Glyph, Label, colors, points, row } from "./controls";
import { BodyEditor } from "./BodyEditor";
import { ShareWindow } from "./ShareWindow";
import type { Workspace } from "./workspace";

export type Phase = "before" | "after";

export function ScriptDialog(p: {
  w: Workspace;
  phase: Phase;
  close: () => void;
}) {
  const w = p.w,
    id = w.selected(),
    project = w.project()?.id,
    key = p.phase + "Script";
  const original = w.current()?.[key] || "",
    draft = signal(original),
    error = signal(""),
    focused = signal(false);
  let input: { focus(): void } | undefined;
  function apply() {
    if (
      w.project()?.id !== project ||
      w.selected() !== id ||
      w.pane() !== "apis" ||
      w.mode() !== "调试" ||
      w.parameter() !== p.phase ||
      (w.current()?.[key] || "") !== original
    ) {
      error.set("接口或脚本已变更，请关闭并重新打开编辑器");
      return;
    }
    if (draft() !== original) w.edit({ [key]: draft() });
    p.close();
  }
  return (
    <ShareWindow
      title={(p.phase === "before" ? "前置" : "后置") + "脚本编辑器"}
      width={Math.min(1100, Math.round(windowSize().width * 0.92))}
      height={Math.min(800, Math.round(windowSize().height * 0.88))}
      framed
      form
      splitEditor
      focus={() => input?.focus()}
      close={p.close}
      submit={apply}
      action="应用到接口"
    >
      <Label wrap color={colors().muted} style={{ marginVertical: 12 }}>
        这是临时草稿。应用只更新当前接口，不执行脚本、不自动保存项目；取消或 Esc
        放弃本次编辑。
      </Label>
      <View style={{ flex: 1, minHeight: 0, gap: 4 }}>
        <Label>JavaScript</Label>
        <BodyEditor
          id="expanded-script-code"
          label={p.phase === "before" ? "前置脚本" : "后置脚本"}
          bind={(v) => {
            input = v;
          }}
          value={draft()}
          onInput={draft.set}
          owner={() => w.current()}
          language="text"
          font={13}
          line={21}
          lineNumbers={false}
          wrap={false}
          decorations={[]}
          onFocus={() => focused.set(true)}
          onBlur={() => focused.set(false)}
          style={{
            flex: 1,
            minHeight: 45,
            backgroundColor: colors().bg,
            borderWidth: 1,
            borderColor: focused() ? colors().blue : colors().edge,
            borderRadius: 5,
          }}
          styles={{
            content: { color: colors().text, padding: 8 },
          }}
        />
      </View>
      <If when={!!error()}>
        {() => (
          <Label wrap color={colors().red}>
            {error()}
          </Label>
        )}
      </If>
    </ShareWindow>
  );
}

export function InlineScript(p: {
  w: Workspace;
  phase: Phase;
  folded: boolean;
  fold: (next: boolean) => void;
  bind?: (ref: InputRef) => void;
}) {
  const w = p.w,
    id = w.selected(),
    project = w.project()?.id,
    key = p.phase + "Script";
  const r = () => w.current() || {},
    text = () => String(r()[key] || "");
  const compact = () => windowSize().width <= 760;
  const snippets = () =>
    [
      "graphqlEditorVersion",
      "nativeTasks",
      "nativeInheritance",
      "importedNativeTaskSource",
      "importedScriptTasks",
      "graphqlVariableTemplate",
    ].every((k) => r()[k] === undefined);
  let input: InputRef | undefined,
    start = 0,
    end = 0,
    mounted = true;
  type SnippetEdit = {
    source: string;
    value: string;
    start: number;
    end: number;
    caret: number;
  };
  let pending: SnippetEdit | undefined;
  const undo: SnippetEdit[] = [],
    redo: SnippetEdit[] = [];
  const focused = signal(false),
    historyRevision = signal(0);
  const owns = () =>
    mounted &&
    w.selected() === id &&
    w.project()?.id === project &&
    w.mode() === "调试" &&
    w.pane() === "apis" &&
    w.parameter() === p.phase;
  cleanup(() => {
    mounted = false;
  });
  function restore(textValue: string, a: number, b: number) {
    const position = () => {
      if (!owns() || text() !== textValue) return;
      input?.focus();
      input?.setSelection(a, b);
      start = a;
      end = b;
    };
    position();
    setTimeout(position, 0);
  }
  function travel(back: boolean) {
    const from = back ? undo : redo,
      to = back ? redo : undo,
      item = from.at(-1);
    if (!item || !owns() || text() !== (back ? item.value : item.source))
      return;
    from.pop();
    to.push(item);
    const next = back ? item.source : item.value;
    w.edit({ [key]: next });
    historyRevision.set(historyRevision() + 1);
    restore(next, back ? item.start : item.caret, back ? item.end : item.caret);
  }
  effect(() => {
    historyRevision();
    if (!focused()) return;
    const bindings: Record<string, () => void> = {};
    if (undo.at(-1)?.value === text()) bindings["mod+z"] = () => travel(true);
    if (redo.at(-1)?.source === text()) {
      bindings["mod+shift+z"] = () => travel(false);
      bindings["mod+y"] = () => travel(false);
    }
    if (Object.keys(bindings).length)
      cleanup(
        keymap.bind(bindings, {
          scope: "app",
          when: "always",
          overFocused: true,
        }),
      );
  });
  function edit(value: string) {
    if (!owns()) return;
    const item = pending;
    pending = undefined;
    if (item && text() === item.source) {
      // A host can normalize line endings or reset the selection during the native insertion.
      // Retain one contiguous sequence of snippet edits across that controlled-value correction.
      if (undo.length && undo.at(-1)!.value !== item.source) undo.length = 0;
      undo.push(item);
      if (undo.length > 32) undo.shift();
      redo.length = 0;
      w.edit({ [key]: item.value });
      historyRevision.set(historyRevision() + 1);
      restore(item.value, item.caret, item.caret);
    } else {
      if (redo.length) {
        redo.length = 0;
        historyRevision.set(historyRevision() + 1);
      }
      w.edit({ [key]: value });
    }
  }
  function insert(code: string) {
    if (!input || !snippets() || p.folded || !owns()) return;
    const source = text(),
      change = scriptSnippetInsertion(
        source,
        Math.min(end, source.length),
        code,
      );
    // Some input hosts normalize line endings when inserting text. Keep the document's original line terminators.
    pending = {
      source,
      start,
      end,
      value:
        source.slice(0, change.start) +
        change.replacement +
        source.slice(change.end),
      caret: change.start + change.replacement.length,
    };
    input.focus();
    input.setSelection(change.start, change.end);
    input.insertText(change.replacement);
  }
  const tall = () => (snippets() && !p.folded && !compact() ? 149 : 116);
  return (
    <View
      style={{
        flexDirection: compact() ? "column" : "row",
        minWidth: 0,
        alignItems: "stretch",
        paddingTop: !compact() && windowSize().width >= 1240 ? 16 : 0,
        paddingLeft: !compact() && windowSize().width >= 1240 ? 12 : 0,
        paddingRight: !compact() && windowSize().width >= 1240 ? 24 : 0,
      }}
    >
      <Field
        id="script-code"
        label={p.phase === "before" ? "前置脚本" : "后置脚本"}
        multiline
        bind={(v) => {
          input = v;
          p.bind?.(v);
        }}
        value={text()}
        change={edit}
        focus={() => focused.set(true)}
        blur={() => focused.set(false)}
        selection={(first, last) => {
          start = Math.min(first, last);
          end = Math.max(first, last);
        }}
        placeholder={
          p.phase === "before"
            ? "apt.setVar('requestId', 'demo');"
            : "pm.test('status', () => pm.expect(pm.response.code).to.equal(200));"
        }
        style={{
          flex: compact() ? undefined : 1,
          minWidth: 0,
          height: tall(),
          borderWidth: 1,
          borderColor: "transparent",
          borderRadius: 0,
          padding: 8,
          fontFamily: "monospace",
        }}
      />
      <If when={snippets()}>
        {() => (
          <View
            style={{
              minWidth: 0,
              width: compact()
                ? "100%"
                : p.folded
                  ? 40
                  : Math.min(277, windowSize().width * 0.25),
              borderWidth: 1,
              borderColor: colors().line,
              borderRadius: 4,
              overflow: "hidden",
            }}
          >
            <View
              testID="script-snippets"
              role="button"
              accessibilityLabel="常用脚本"
              accessibilityState={{ expanded: !p.folded }}
              onPress={() => p.fold(!p.folded)}
              style={{
                ...row,
                flexDirection: p.folded && !compact() ? "column" : "row",
                alignItems: "center",
                justifyContent:
                  p.folded && !compact() ? "flex-start" : "space-between",
                gap: 6,
                minHeight: 34,
                height: p.folded && !compact() ? "100%" : undefined,
                paddingHorizontal: 8,
                paddingVertical: p.folded && !compact() ? 7 : 3,
                cursor: "pointer",
              }}
              hoverStyle={{ backgroundColor: colors().hover }}
              focusVisibleStyle={{
                outlineWidth: 2,
                outlineColor: colors().blue,
                outlineOffset: -2,
              }}
            >
              <Label
                wrap={p.folded && !compact()}
                style={{ lineHeight: points(20) }}
              >
                {p.folded && !compact() ? "常\n用\n脚\n本" : "常用脚本"}
              </Label>
              <Glyph
                name={p.folded ? "chevron-down" : "chevron-right"}
                size={12}
              />
            </View>
            <If when={!p.folded}>
              {() => (
                <>
                  <Each of={httpScriptSnippets(p.phase)} key={(v) => v.id}>
                    {(item) => (
                      <Button
                        id={"script-snippet-" + item().id}
                        label={item().label}
                        style={{
                          height: 28,
                          justifyContent: "flex-start",
                          paddingHorizontal: 9,
                          borderRadius: 0,
                        }}
                        onPress={() => insert(item().code)}
                      />
                    )}
                  </Each>
                  <Label
                    size={12}
                    wrap
                    color={colors().muted}
                    style={{ paddingHorizontal: 9, marginVertical: 6 }}
                  >
                    在当前行后插入，不运行或保存。
                  </Label>
                </>
              )}
            </If>
          </View>
        )}
      </If>
    </View>
  );
}
