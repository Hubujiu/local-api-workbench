import { View, cleanup, effect, signal } from "nsh";
import { assertModelSchema } from "../../public/model-edit.js";
import { sameProjectData } from "../../public/project-data-copy.js";
import { Button, Field, Label, colors, row } from "./controls";
import { DesignHeading } from "./DesignMetadata";
import { VisualSchema } from "./VisualSchema";
import type { Workspace } from "./workspace";

export function RequestSchema(p: { w: Workspace }) {
  const w = p.w,
    r = () => w.current()!,
    invalid = () => w.schemaInputs()[r().id];
  const raw = signal(""),
    editor = signal<{ project: string; id: string; original: any } | null>(
      null,
    );
  let lastId = "",
    lastValue: any,
    trigger: any;
  let focusTimer: ReturnType<typeof setTimeout> | undefined;
  cleanup(() => {
    if (focusTimer) clearTimeout(focusTimer);
  });
  effect(() => {
    const value = r()?.schema ?? {},
      id = r()?.id,
      issue = id ? w.schemaInputs()[id] : undefined;
    if (issue) {
      raw.set(issue.text);
      lastId = id;
      lastValue = value;
    } else if (id !== lastId || value !== lastValue) {
      lastId = id;
      lastValue = value;
      raw.set(JSON.stringify(value, null, 2));
    }
  });
  function change(text: string) {
    raw.set(text);
    let schema: any;
    try {
      schema = JSON.parse(text);
      assertModelSchema(schema);
    } catch (e) {
      w.pendingSchema(r().id, { text, error: (e as Error).message });
      return;
    }
    lastId = r().id;
    lastValue = schema;
    w.pendingSchema(r().id);
    w.edit({ schema });
  }
  function close() {
    editor.set(null);
    focusTimer = setTimeout(() => trigger?.focus(), 35);
  }
  return (
    <View style={{ gap: 9 }}>
      <DesignHeading label="请求数据结构" icon="☷" />
      <View
        style={{
          gap: 8,
          borderWidth: 1,
          borderColor: colors().line,
          borderRadius: 4,
          padding: 10,
        }}
      >
        <View style={{ ...row, flexWrap: "wrap", gap: 6 }}>
          <Button
            id="visual-schema"
            label="可视化编辑结构"
            outline
            disabled={!!invalid()}
            bind={(v) => (trigger = v)}
            onPress={() =>
              editor.set({
                project: w.project()!.id,
                id: r().id,
                original: r().schema ?? {},
              })
            }
          />
          <If
            when={
              r().graphqlEditorVersion !== 1 &&
              r().bodyType !== "binary" &&
              (w.designParameter() !== "body" || r().bodyType === "none")
            }
          >
            {() => (
              <Button
                label="基于数据结构生成"
                disabled={!!invalid()}
                onPress={() => w.act(w.generateBody)}
              />
            )}
          </If>
        </View>
        <Field
          label="请求 JSON Schema"
          id="request-schema-json"
          value={raw()}
          change={change}
          multiline
          style={{ height: 112, fontFamily: "monospace" }}
        />
        <If when={!!invalid()}>
          {() => (
            <View style={{ ...row, gap: 6, flexWrap: "wrap" }}>
              <Label wrap color={colors().red} style={{ flex: 1 }}>
                {invalid().error}
              </Label>
              <Button
                label="撤回 Schema 编辑"
                onPress={() => {
                  w.pendingSchema(r().id);
                  raw.set(JSON.stringify(r().schema ?? {}, null, 2));
                }}
              />
            </View>
          )}
        </If>
      </View>
      <If when={editor()}>
        {() => (
          <VisualSchema
            title="编辑请求结构"
            initial={editor()!.original}
            close={close}
            apply={(schema) => {
              const opening = editor();
              if (
                !opening ||
                opening.project !== w.project()?.id ||
                opening.id !== r()?.id ||
                !sameProjectData(r().schema ?? {}, opening.original) ||
                invalid()
              )
                throw Error("请求结构已经变化，请重新打开");
              w.edit({ schema });
            }}
          />
        )}
      </If>
    </View>
  );
}
