import { signal, View, windowSize } from "nsh";
import { dictionaryFormats } from "../../public/dictionary-parameter-model.js";
import { dictionaryParameterTypes } from "../../public/dictionary-schema.js";
import { Button, Choice, Field, Label, colors, options, row } from "./controls";
import {
  dictionaryEntry,
  dictionaryFields,
  numericRules,
} from "./dictionary-data";
import { Toggle } from "./SettingRow";
import { ShareWindow } from "./ShareWindow";
import type { RecordData } from "./workspace";

export function DictionaryEntry(p: {
  entry: RecordData;
  editing: boolean;
  save: (v: RecordData) => Promise<void>;
  close: () => void;
}) {
  const entry = p.entry,
    form = signal(dictionaryFields(entry)),
    error = signal(""),
    busy = signal(false);
  const formats: Record<string, string[]> = dictionaryFormats;
  const set = (key: string, value: any) =>
    form.set({ ...form(), [key]: value });
  let nameControl: any;
  const field = (key: string, label: string, long = false) => (
    <View style={{ flex: 1, minWidth: 0, gap: 6, height: long ? 78 : 50 }}>
      <Label size={12} color={colors().muted} style={{ height: 16 }}>
        {label}
      </Label>
      <Field
        id={"dict-" + key}
        bind={(v) => {
          if (key === "key") nameControl = v;
        }}
        label={label}
        value={String(form()[key] ?? "")}
        multiline={long}
        style={{ height: long ? 56 : 28 }}
        change={(v) => set(key, v)}
      />
    </View>
  );
  const toggle = (key: string, label: string) => (
    <View style={{ ...row, gap: 5, minHeight: 28 }}>
      <Label>{label}</Label>
      <Toggle
        label={label}
        checked={!!form()[key]}
        change={(on) => set(key, on)}
      />
    </View>
  );
  const line = () => ({
    flexDirection:
      windowSize().width < 560 ? ("column" as const) : ("row" as const),
    gap: 12,
  });
  async function save() {
    if (busy()) return;
    busy.set(true);
    try {
      await p.save(dictionaryEntry(entry, form()));
      p.close();
    } catch (e) {
      error.set((e as Error).message);
    } finally {
      busy.set(false);
    }
  }
  return (
    <ShareWindow
      title={p.editing ? "编辑字典参数" : "新建字典参数"}
      height={684}
      form
      focus={() => nameControl?.focus()}
      close={p.close}
      locked={busy()}
      action="确定"
      submit={() => void save()}
    >
      <View style={line()}>
        {field("key", "参数名称")}
        {field("note", "备注名")}
      </View>
      <Choice
        label="参数类型"
        id="dict-type"
        value={form().type}
        options={options(dictionaryParameterTypes)}
        change={(v) => set("type", v)}
        style={{ height: 28, borderWidth: 1, borderColor: colors().edge }}
      />
      <View
        style={{
          borderBottomWidth: 1,
          borderColor: colors().line,
          paddingBottom: 4,
        }}
      >
        {toggle("nullable", "允许为空")}
      </View>
      <View style={{ ...row, gap: 16 }}>
        {toggle("useEnum", "枚举")}
        {toggle("useConstant", "常量")}
      </View>
      <If when={form().useEnum}>{() => field("enum", "枚举值", true)}</If>
      <If when={form().useConstant}>{() => field("constant", "常量值")}</If>
      {field("mock", "Mock")}
      {field("example", "示例值")}
      <View style={line()}>
        {field("default", "默认值")}
        <View style={{ flex: 1, minWidth: 0, gap: 6, height: 50 }}>
          <Label size={12} color={colors().muted} style={{ height: 16 }}>
            Format
          </Label>
          <View style={{ ...row, gap: 2 }}>
            <Field
              id="dict-format"
              label="Format"
              placeholder="选择或输入"
              value={form().format || ""}
              change={(v) => set("format", v)}
              style={{ height: 28, flex: 1 }}
            />
            <If when={!!formats[form().type]?.length}>
              {() => (
                <Choice
                  label="格式建议"
                  value=""
                  options={formats[form().type].map((value) => ({
                    value,
                    label: value,
                  }))}
                  change={(v) => set("format", v)}
                  style={{ width: 24, height: 28, paddingHorizontal: 0 }}
                />
              )}
            </If>
          </View>
        </View>
      </View>
      <If when={!!numericRules(form().type).length}>
        {() => (
          <View style={line()}>
            <Each of={numericRules(form().type)} key={(v) => v[0]}>
              {(v) => field(v()[0], v()[1])}
            </Each>
          </View>
        )}
      </If>
      <If when={form().type === "string"}>
        {() => field("pattern", "Pattern")}
      </If>
      {field("description", "字段描述", true)}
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
