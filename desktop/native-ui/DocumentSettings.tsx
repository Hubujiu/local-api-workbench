import { View, signal } from "nsh";
import {
  attributeOptions,
  validateAttributeDefinitions,
  validateAttributeValues,
} from "../../public/attribute-model.js";
import { Button, Choice, Field, Label, colors, row } from "./controls";
import { ProjectDialog } from "./ProjectDialog";
import { ShareCheck } from "./SharePicker";
import { DocumentPreview } from "./DocumentPreview";
import { documentTextEditor } from "./document-edit";
import type { RecordData, Workspace } from "./workspace";

export function DocumentSettings(p: {
  w: Workspace;
  doc: RecordData;
  close: () => void;
}) {
  const w = p.w,
    before = p.doc,
    owner = w.project()!,
    fields: RecordData[] = owner.settings?.attributes || [],
    statuses: RecordData[] = owner.settings?.statuses || [];
  const draft = signal({ ...before }),
    attrs = signal({ ...before.attributes });
  const set = (field: string, value: string) =>
    draft.set({ ...draft(), [field]: value });
  const setAttr = (key: string, value: unknown) =>
    attrs.set({ ...attrs(), [key]: value });
  const active = () =>
    w.pane() === "docs" &&
    w.documentId() === before.id &&
    w.project() === owner;
  let first: any, imageButton: any;
  const editor = documentTextEditor(
    () => String(draft().content ?? ""),
    (value) => set("content", value),
    active,
  );
  async function apply() {
    if (!active() || w.documentById(before.id) !== before)
      throw Error("项目或文档草稿已变化，请重新打开文档设置");
    validateAttributeDefinitions(fields);
    const values = { ...attrs() };
    for (const f of fields.filter((v) => v.enabled !== false)) {
      const key = f.key,
        value = values[key];
      if (f.type === "boolean") values[key] = value === true;
      else if (f.type === "multiselect") values[key] = value || [];
      else if (value === "" || value === undefined) delete values[key];
      else if (f.type === "number") values[key] = Number(value);
    }
    validateAttributeValues(values, fields);
    w.editDocument(before, { ...draft(), attributes: values });
  }
  return (
    <ProjectDialog
      title="项目文档"
      submitLabel="应用到项目草稿"
      width={640}
      height={710}
      save={apply}
      close={p.close}
      focus={() => first?.focus()}
    >
      <View style={{ gap: 6 }}>
        <Label>标题</Label>
        <Field
          id="document-settings-title"
          bind={(v) => (first = v)}
          label="标题"
          value={draft().title || ""}
          change={(v) => set("title", v)}
        />
        <Label>目录</Label>
        <Field
          label="文档目录"
          value={draft().folder || ""}
          change={(v) => set("folder", v)}
        />
        <Label>状态</Label>
        <Choice
          label="文档状态"
          value={draft().statusId || ""}
          options={[
            { value: "", label: "未设置状态" },
            ...(draft().statusId &&
            !statuses.some((s) => s.id === draft().statusId)
              ? [{ value: draft().statusId, label: "已删除状态（保留标记）" }]
              : []),
            ...statuses.map((s) => ({ value: s.id, label: s.name })),
          ]}
          change={(v) => set("statusId", v)}
          style={{
            height: 34,
            justifyContent: "space-between",
            borderWidth: 1,
            borderColor: colors().edge,
          }}
        />
        <Each of={fields.filter((f) => f.enabled !== false)} key={(f) => f.key}>
          {(field) => {
            const f = field(),
              value = () => attrs()[f.key],
              options = (): { value: string; label: string }[] =>
                attributeOptions(f);
            return (
              <View style={{ gap: 4, marginVertical: 4 }}>
                <Label>{f.label}</Label>
                <If
                  when={f.type === "boolean"}
                  else={
                    <If
                      when={f.type === "select"}
                      else={
                        <If
                          when={f.type === "multiselect"}
                          else={
                            <Field
                              label={f.label}
                              placeholder={f.description || ""}
                              multiline={f.type === "string"}
                              value={String(value() ?? "")}
                              change={(v) => setAttr(f.key, v)}
                              style={{
                                minHeight: f.type === "string" ? 76 : 32,
                              }}
                            />
                          }
                        >
                          {() => (
                            <Each of={options()} key={(o) => o.value}>
                              {(opt) => {
                                const on = () =>
                                  Array.isArray(value()) &&
                                  value().includes(opt().value);
                                const toggle = () =>
                                  setAttr(
                                    f.key,
                                    on()
                                      ? value().filter(
                                          (v: string) => v !== opt().value,
                                        )
                                      : [...(value() || []), opt().value],
                                  );
                                return (
                                  <View style={row}>
                                    <ShareCheck
                                      label={opt().label}
                                      on={on()}
                                      change={toggle}
                                    />
                                    <Button
                                      label={opt().label}
                                      onPress={toggle}
                                    />
                                  </View>
                                );
                              }}
                            </Each>
                          )}
                        </If>
                      }
                    >
                      {() => (
                        <Choice
                          label={f.label}
                          options={[
                            { value: "", label: "未选择" },
                            ...options(),
                          ]}
                          value={value() ?? ""}
                          change={(v) => setAttr(f.key, v)}
                        />
                      )}
                    </If>
                  }
                >
                  {() => (
                    <ShareCheck
                      label={f.label}
                      on={value() === true}
                      change={() => setAttr(f.key, !value())}
                    />
                  )}
                </If>
              </View>
            );
          }}
        </Each>
        <Label>Markdown 正文</Label>
        <Field
          label="设置中的 Markdown 正文"
          multiline
          bind={editor.bind}
          value={String(draft().content ?? "")}
          change={editor.change}
          selection={editor.select}
          focus={() => editor.focused.set(true)}
          blur={() => editor.focused.set(false)}
          style={{ height: 148, fontFamily: "monospace" }}
        />
        <Label wrap>插入本地图片（PNG/JPEG，最多128KiB，随文档离线保存）</Label>
        <Button
          label="选择本地图片"
          outline
          bind={(v) => (imageButton = v)}
          onPress={() => w.act(() => editor.image(() => imageButton?.focus()))}
        />
        <Label>实时预览</Label>
        <DocumentPreview source={String(draft().content ?? "")} error={w.say} />
      </View>
    </ProjectDialog>
  );
}
