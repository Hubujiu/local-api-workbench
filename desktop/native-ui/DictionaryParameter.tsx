import { signal, View } from "nsh";
import {
  effectiveParameterDictionary,
  dictionaryValue,
  matchesDictionarySearch,
} from "../../public/dictionary-parameter-model.js";
import {
  formFileRepresentation,
  formTextExample,
} from "../../public/form-field-types.js";
import { assertModelSchema } from "../../public/model-edit.js";
import { Button, Choice, Field, Label, colors, row } from "./controls";
import { ShareCheck } from "./SharePicker";
import { ShareWindow } from "./ShareWindow";
import type { RecordData, Workspace } from "./workspace";

export function DictionaryParameter(p: {
  w: Workspace;
  group: string;
  index: number;
  mode: "choose" | "define";
  close: () => void;
}) {
  const w = p.w,
    request = w.current()!,
    project = w.project()!,
    group = p.group,
    initial = request[group] || [],
    entry = initial[p.index] || {};
  const entries = (): RecordData[] =>
    effectiveParameterDictionary(w.project() || {});
  const chosen = signal(entries()[0]?.id || ""),
    search = signal(""),
    desc = signal(entry.description || ""),
    required = signal(entry.required === true),
    raw = signal(JSON.stringify(entry.schema ?? { type: "string" }, null, 2)),
    error = signal("");
  const suggestions = (): RecordData[] =>
    [...(project.settings?.parameterDescriptions || [])].sort(
      (a, b) => Number(b.key === entry.key) - Number(a.key === entry.key),
    );
  const suggestion = signal("");
  function save() {
    try {
      if (
        w.project()?.id !== project.id ||
        w.current() !== request ||
        (request[group] || initial) !== initial
      )
        throw Error("参数草稿已变化，请重新打开");
      const next = initial.slice();
      let replacement: RecordData,
        capture: RecordData | null = null;
      if (p.mode === "choose") {
        const item = entries().find((v) => v.id === chosen());
        if (!item) throw Error("请选择字典参数");
        if (group === "form" && formFileRepresentation(entry))
          throw Error("请先将文件字段切换为文本");
        const val = dictionaryValue(item);
        replacement = {
          enabled: true,
          ...entry,
          key: item.key,
          value: typeof val === "object" ? JSON.stringify(val) : String(val),
          description: item.description,
          required: item.required === true,
          schema: {
            type: item.type,
            ...(item.enum ? { enum: item.enum } : {}),
          },
        };
      } else {
        const schema = JSON.parse(raw());
        assertModelSchema(schema);
        replacement = {
          ...entry,
          description: desc(),
          required: required(),
          schema,
        };
        if (replacement.key && replacement.description)
          capture = {
            key: replacement.key,
            type: schema?.type || "string",
            description: desc(),
            example:
              group === "form"
                ? formTextExample(replacement)
                : replacement.value,
          };
      }
      delete replacement.schemaDefined;
      if (p.index < 0) next.push(replacement);
      else next[p.index] = replacement;
      w.edit({ [group]: next });
      if (capture) w.rememberParameter(capture);
      p.close();
    } catch (e) {
      error.set((e as Error).message);
    }
  }
  return (
    <ShareWindow
      title={p.mode === "choose" ? "参数字典" : "参数定义"}
      height={450}
      action={p.mode === "choose" ? "应用" : "保存"}
      close={p.close}
      submit={save}
    >
      <If
        when={p.mode === "choose"}
        else={
          <View style={{ gap: 7 }}>
            <Label>说明</Label>
            <Field label="参数说明" value={desc()} change={desc.set} />
            <If when={suggestions().length}>
              {() => (
                <View style={{ ...row, gap: 6 }}>
                  <Choice
                    label="参数说明库条目"
                    value={suggestion()}
                    options={[
                      { value: "", label: "请选择" },
                      ...suggestions().map((v) => ({
                        value: v.key,
                        label: v.key + " · " + v.description.slice(0, 120),
                      })),
                    ]}
                    change={suggestion.set}
                    style={{ flex: 1 }}
                  />
                  <Button
                    label="采用说明"
                    disabled={!suggestion()}
                    onPress={() =>
                      desc.set(
                        suggestions().find((v) => v.key === suggestion())
                          ?.description || "",
                      )
                    }
                  />
                </View>
              )}
            </If>
            <View style={row}>
              <ShareCheck
                label="必填"
                on={required()}
                change={() => required.set(!required())}
              />
              <Label>必填</Label>
            </View>
            <Label>JSON Schema</Label>
            <Field
              label="参数 JSON Schema"
              multiline
              value={raw()}
              change={raw.set}
              style={{ height: 140, fontFamily: "monospace" }}
            />
          </View>
        }
      >
        {() => (
          <View style={{ gap: 7 }}>
            <Field
              label="查找字典参数"
              placeholder="搜索参数名称或描述"
              value={search()}
              change={(v) => {
                search.set(v);
                const visible = entries().filter((e) =>
                  matchesDictionarySearch(e, v),
                );
                if (!visible.some((e) => e.id === chosen()))
                  chosen.set(visible[0]?.id || "");
              }}
            />
            <Choice
              label="选择字典参数"
              options={entries()
                .filter((e) => matchesDictionarySearch(e, search()))
                .map((e) => ({
                  value: e.id,
                  label:
                    e.key +
                    " · " +
                    e.type +
                    (e.description ? " · " + e.description : ""),
                }))}
              value={chosen()}
              change={chosen.set}
            />
            <If when={!chosen()}>
              {() => <Label color={colors().muted}>暂无匹配参数</Label>}
            </If>
          </View>
        )}
      </If>
      <If when={error()}>
        {() => (
          <Label color={colors().red} wrap>
            {error()}
          </Label>
        )}
      </If>
    </ShareWindow>
  );
}
