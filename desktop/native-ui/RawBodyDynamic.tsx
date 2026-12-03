import { cleanup, signal, View } from "nsh";
import { parseDynamicEdits } from "../../public/dynamic-value-model.js";
import { dynamicFields } from "./plan-http-form";
import { Button, Choice, Field, Label, colors, row } from "./controls";
import { ProjectDialog } from "./ProjectDialog";
import type { HelperTarget } from "./RawHelperPreset";
import type { RecordData, Workspace } from "./workspace";

const sources = [
  ["fixed", "固定值"],
  ["variable", "变量"],
  ["mock", "Mock样例"],
  ["apipost-function", "原版函数模板（Query受限子集）"],
  ["apipost-header-function", "原版函数模板（Header受限子集）"],
  ["apipost-form-function", "原版函数模板（表单文本受限子集）"],
  ["apipost-body-function", "原版函数模板（完整正文受限子集）"],
];
export function RawBodyDynamic(p: {
  w: Workspace;
  target: HelperTarget;
  close: (applied?: boolean) => void;
}) {
  const t = p.target,
    w = p.w;
  const fields = signal<RecordData>({
    ...dynamicFields(t.previous || { source: "fixed", value: "" }),
    enabled: true,
  });
  const result = signal("尚未预览"),
    error = signal(""),
    pending = signal(false),
    mockDetails = signal(false);
  let applied = false;
  let version = 0,
    first: any,
    previewBox: any;
  cleanup(() => version++);
  function change(key: string, value: string) {
    version++;
    fields.set({ ...fields(), [key]: value });
    error.set("");
    result.set("尚未预览");
  }
  function read() {
    const form = fields(),
      spec = parseDynamicEdits(form, t.previous) as RecordData;
    if (
      spec.source.startsWith("apipost-") &&
      spec.source !== "apipost-body-function"
    )
      throw Error("原版函数模板来源与参数位置不匹配");
    if (spec.source === "apipost-body-function" && form.format !== "text")
      throw Error("原版正文函数模板须选择原文输出");
    return { ...spec, format: form.format };
  }
  async function apply() {
    t.apply(read());
    applied = true;
  }
  async function preview() {
    const ticket = ++version;
    try {
      if (!t.current()) throw Error("正文草稿已变化，请重新打开动态值");
      const spec = read();
      pending.set(true);
      const data = await w.api(w.projectPath() + "/dynamic-preview", "POST", {
        spec,
        functions: w.project()?.settings?.functions || [],
        environmentId: w.environment(),
        postmanCollectionId: w.current()?.postmanCollectionId,
      });
      if (ticket === version && t.current()) {
        result.set(JSON.stringify(data.value, null, 2) ?? "");
        previewBox?.reveal({ vertical: "nearest", animated: false });
      }
    } catch (e) {
      if (ticket === version) error.set((e as Error).message);
    } finally {
      pending.set(false);
    }
  }
  return (
    <ProjectDialog
      title="动态参数值"
      width={640}
      height={635}
      focus={() => first?.focus()}
      close={() => p.close(applied)}
      save={apply}
    >
      <View style={{ gap: 6 }}>
        <Label wrap color={colors().muted}>
          预览使用当前环境值，发送时会重新读取前置脚本运行后的值。固定值输入
          JSON，变量输入变量名。处理函数按逗号分隔顺序执行。
        </Label>
        <Label>来源</Label>
        <Choice
          label="动态值来源"
          bind={(v) => (first = v)}
          value={fields().source}
          options={sources.map(([value, label]) => ({ value, label }))}
          change={(v) => change("source", v)}
        />
        <If when={fields().source.startsWith("apipost-")}>
          {() => (
            <Label wrap color={colors().muted}>
              完整正文函数模板支持前后缀和多个受支持的表达式。请选择原始文本输出，运行结果会原样写入正文。
            </Label>
          )}
        </If>
        <Label>输入值 / 变量名 / Mock表达式</Label>
        <Field
          label="动态值内容"
          multiline
          value={fields().value}
          change={(v) => change("value", v)}
          style={{ height: 90, fontFamily: "monospace" }}
        />
        <Button
          label="Mock类型与种子"
          icon={mockDetails() ? "chevron-down" : "chevron-right"}
          expanded={mockDetails()}
          style={{ justifyContent: "flex-start", paddingHorizontal: 0 }}
          onPress={() => mockDetails.set(!mockDetails())}
        />
        <If when={mockDetails()}>
          {() => (
            <View style={{ gap: 5 }}>
              <Label wrap color={colors().muted}>
                支持 @cname()、@email()、@integer(min,max)
                等表达式。种子留空时每次重新生成，填写整数可以复现。
              </Label>
              <Label>Mock 类型</Label>
              <Choice
                label="Mock 类型"
                value={fields().type}
                options={[
                  "string",
                  "integer",
                  "number",
                  "boolean",
                  "object",
                  "array",
                ].map((v) => ({ label: v, value: v }))}
                change={(v) => change("type", v)}
              />
              <Field
                label="随机种子（可选）"
                placeholder="随机种子（可选）"
                value={fields().seed}
                change={(v) => change("seed", v)}
              />
            </View>
          )}
        </If>
        <Label>输出方式</Label>
        <Choice
          label="输出方式"
          value={fields().format}
          options={[
            { value: "json", label: "JSON值（自动转义/引号）" },
            { value: "text", label: "原始文本" },
          ]}
          change={(v) => change("format", v)}
        />
        <Label>处理函数</Label>
        <Field
          label="处理函数"
          value={fields().functions}
          change={(v) => change("functions", v)}
        />
        <View style={{ ...row, gap: 8 }}>
          <Button
            label="预览"
            outline
            disabled={pending()}
            onPress={() => void preview()}
          />
          <Button
            label="移除动态值"
            outline
            onPress={() => {
              try {
                t.remove();
                p.close(true);
              } catch (e) {
                error.set((e as Error).message);
              }
            }}
          />
        </View>
        <View ref={(v) => (previewBox = v)} accessibilityLiveRegion="polite">
          <Label
            wrap
            style={{
              fontFamily: "monospace",
              padding: 8,
              backgroundColor: colors().panel,
            }}
          >
            {result()}
          </Label>
        </View>
        <If when={error()}>
          {() => (
            <Label color={colors().red} wrap>
              {error()}
            </Label>
          )}
        </If>
      </View>
    </ProjectDialog>
  );
}
