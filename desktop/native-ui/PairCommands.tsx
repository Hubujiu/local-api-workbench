import { signal, View, type ViewStyle } from "nsh";
import { parseDynamicEdits } from "../../public/dynamic-value-model.js";
import { formFileRepresentation } from "../../public/form-field-types.js";
import { DynamicFields } from "./PlanHTTPFields";
import { dynamicFields } from "./plan-http-form";
import { Button, Label, colors, row } from "./controls";
import { DictionaryParameter } from "./DictionaryParameter";
import { ShareWindow } from "./ShareWindow";
import type { RecordData, Workspace } from "./workspace";

type PairGroup = "query" | "headers" | "path" | "form" | "cookies";
export type PairCommand = {
  mode: "choose" | "define" | "dynamic";
  index: number;
};

export function PairCommands(p: {
  w: Workspace;
  group: PairGroup;
  index: number;
  entry: RecordData;
  buttonStyle: ViewStyle;
  formTable?: boolean;
  open: (command: PairCommand) => void;
  remove: () => void;
}) {
  function open(mode: PairCommand["mode"]) {
    if (
      mode === "dynamic" &&
      p.group === "form" &&
      formFileRepresentation(p.entry)
    ) {
      p.w.say("文件参数不能配置动态文本值");
      return;
    }
    p.open({ mode, index: p.index });
  }
  return (
    <View
      style={{
        ...row,
        gap: p.formTable ? 2 : 3,
        flexWrap: p.formTable ? "nowrap" : "wrap",
        justifyContent: p.formTable ? "flex-start" : "flex-end",
      }}
    >
      <Button
        title={"编辑动态值 " + (p.entry.key || p.index + 1)}
        label={p.entry.dynamic ? "动态✓" : "动态"}
        size={12}
        outline
        style={p.buttonStyle}
        onPress={() => open("dynamic")}
      />
      <Button
        title={"为参数 " + (p.index + 1) + " 选择字典项"}
        label="字典"
        size={12}
        outline
        style={p.buttonStyle}
        onPress={() => open("choose")}
      />
      <Button
        title={"定义参数 " + (p.entry.key || p.index + 1)}
        label="定义"
        size={12}
        outline
        style={p.buttonStyle}
        onPress={() => open("define")}
      />
      <Button
        title="删除参数"
        icon="close"
        size={12}
        outline
        style={p.buttonStyle}
        onPress={p.remove}
      />
    </View>
  );
}

export function PairDialog(p: {
  w: Workspace;
  group: PairGroup;
  command: PairCommand;
  close: () => void;
}) {
  if (p.command.mode === "dynamic")
    return (
      <DynamicPair
        w={p.w}
        group={p.group}
        index={p.command.index}
        close={p.close}
      />
    );
  return (
    <DictionaryParameter
      w={p.w}
      group={p.group}
      index={p.command.index}
      mode={p.command.mode}
      close={p.close}
    />
  );
}

function DynamicPair(p: {
  w: Workspace;
  group: PairGroup;
  index: number;
  close: () => void;
}) {
  const project = p.w.project()?.id,
    request = p.w.current()!,
    entry = request[p.group][p.index];
  const fields = signal<RecordData>(dynamicFields(entry.dynamic)),
    error = signal("");
  function apply() {
    try {
      if (
        p.w.project()?.id !== project ||
        p.w.current()?.id !== request.id ||
        p.w.current()?.[p.group]?.[p.index] !== entry
      )
        throw Error("参数草稿已经变化，请重新打开");
      const spec = parseDynamicEdits(fields(), entry.dynamic);
      const next = { ...entry };
      if (spec) next.dynamic = spec;
      else delete next.dynamic;
      p.w.replacePair(p.group, p.index, next);
      p.close();
    } catch (e) {
      error.set((e as Error).message);
    }
  }
  return (
    <ShareWindow
      title="编辑动态值"
      form
      width={560}
      height={550}
      action="确定"
      close={p.close}
      submit={apply}
    >
      <DynamicFields value={fields()} change={fields.set} />
      <If when={!!error()}>
        {() => (
          <Label color={colors().red} wrap>
            {error()}
          </Label>
        )}
      </If>
    </ShareWindow>
  );
}
