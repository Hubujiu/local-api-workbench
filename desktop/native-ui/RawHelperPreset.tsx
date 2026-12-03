import {
  cleanup,
  effect,
  keymap,
  reduceMotion,
  Scroll,
  signal,
  View,
  windowSize,
} from "nsh";
import { Dialog, Input } from "nsh/base";
import {
  bodyDynamicToken,
  rawHelperFixedValue,
  rawHelperMockGroups,
  rawHelperMockPreset,
} from "../../public/raw-helper-model.js";
import { Button, Field, Label, colors, points, row } from "./controls";
import { mountProjectDialog } from "./ProjectDialog";
import type { RecordData } from "./workspace";

export type HelperKind = "variable" | "fixed" | "mock" | "dynamic";
export type HelperTarget = {
  kind: HelperKind;
  id: string;
  previous?: RecordData;
  names: { name: string; scope: string }[];
  current: () => boolean;
  apply: (spec?: RecordData, name?: string) => void;
  remove: () => void;
};
const groups = rawHelperMockGroups as [string, string[][]][];
export function RawHelperPreset(p: {
  target: HelperTarget;
  close: (applied?: boolean) => void;
}) {
  const t = p.target,
    variable = t.kind === "variable",
    fixed = t.kind === "fixed";
  const title = variable ? "引用变量" : fixed ? "固定值" : "Mock数据";
  const query = signal(""),
    name = signal(""),
    input = signal(""),
    searchFocus = signal(false),
    expanded = signal<string[]>([]),
    error = signal("");
  let first: any,
    beforeSearch: string[] = [];
  const btns = new Map<string, any>();
  const term = () => query().trim().toLowerCase();
  const variables = () =>
    t.names.filter((item) => item.name.toLowerCase().includes(term()));
  const matches = (rule: string[]) =>
    !term() || [rule[1], rule[2]].some((v) => v.toLowerCase().includes(term()));
  const shownGroups = () =>
    groups
      .map(([label, rules]) => ({
        label,
        rules: rules.filter(
          (r) => matches(r) || label.toLowerCase().includes(term()),
        ),
      }))
      .filter((g) => g.rules.length);
  const spec = () =>
    fixed ? rawHelperFixedValue(input()) : rawHelperMockPreset(name());
  const can = () =>
    variable ? variables().some((v) => v.name === name()) : !!spec();
  function search(q: string) {
    const wasFiltering = !!term();
    query.set(q);
    if (!variable) {
      if (term()) {
        if (!wasFiltering) beforeSearch = expanded();
        expanded.set(shownGroups().map((g) => g.label));
      } else if (wasFiltering) expanded.set(beforeSearch);
    }
    if (
      variable
        ? !variables().some((v) => v.name === name())
        : !shownGroups().some((g) => g.rules.some((r) => r[0] === name()))
    )
      name.set("");
  }
  function submit() {
    if (!can()) return;
    try {
      t.apply(variable ? undefined : spec()!.spec, name());
      p.close(true);
    } catch (e) {
      error.set((e as Error).message);
    }
  }
  function step(key: string, value = "") {
    const ids = variable
      ? variables().map((v) => v.name)
      : shownGroups()
          .filter((g) => expanded().includes(g.label))
          .flatMap((g) => g.rules.map((r) => r[0]));
    const at = ids.indexOf(value);
    if (key === "ArrowUp" && at === 0) {
      first?.focus();
      return;
    }
    const target =
      key === "Home"
        ? 0
        : key === "End"
          ? ids.length - 1
          : key === "ArrowUp"
            ? at - 1
            : key === "ArrowDown"
              ? at + 1
              : -1;
    const node = btns.get(ids[target]);
    if (node) {
      node.focus();
      node.reveal({ vertical: "nearest", animated: false });
    }
  }
  effect(() => {
    if (fixed || !searchFocus()) return;
    // The focused native text input owns arrow keys unless its shortcut opts in.
    cleanup(
      keymap.bind(
        { down: () => step("ArrowDown") },
        {
          when: "always",
          overFocused: true,
          scope: "app",
        },
      ),
    );
  });
  mountProjectDialog();
  cleanup(
    keymap.bind(
      { escape: () => p.close(), "mod+s": submit },
      { when: "always", scope: "app", overFocused: true },
    ),
  );
  const height = () => Math.min(536, windowSize().height - 36),
    width = () => Math.min(360, windowSize().width - 24);
  const shifted = () =>
    windowSize().width >= 1000 && windowSize().height >= 720;
  return (
    <Dialog
      testID="raw-helper-preset"
      accessibilityLabel={title}
      animation={reduceMotion() ? "none" : "fade"}
      closeOnEscape={false}
      closeOnBackdropPress
      onOpen={() => setTimeout(() => first?.focus(), 40)}
      onOpenChange={(e) => {
        if (!e.open) p.close();
      }}
      backdropStyle={{
        backgroundColor: "transparent",
        backdropFilter: "blur(3px)",
      }}
      style={{
        position: "absolute",
        width: width(),
        height: height(),
        left:
          (windowSize().width - width()) / 2 +
          (shifted() ? Math.min(windowSize().width * 0.15, 194) : 0),
        top: (windowSize().height - height()) / 2 - (shifted() ? 34 : 0),
        borderWidth: 1,
        borderRadius: 4,
        borderColor: colors().line,
        boxShadow: "0 8px 21px rgba(0,0,0,0.13)",
        backgroundColor: colors().surface,
        overflow: "hidden",
      }}
    >
      <View testID="raw-preset-frame" style={{ flex: 1, minHeight: 0 }}>
        <View
          style={{
            ...row,
            justifyContent: "space-between",
            height: 47,
            paddingHorizontal: 18,
          }}
        >
          <Label size={16} bold>
            {title}
          </Label>
          <Button
            title="关闭"
            icon="close"
            size={14}
            style={{ width: 26, paddingHorizontal: 0 }}
            onPress={() => p.close()}
          />
        </View>
        <Scroll style={{ flex: 1, minHeight: 0, paddingHorizontal: 18 }}>
          <View style={{ gap: 5, minHeight: Math.max(170, height() - 112) }}>
            <Label color={colors().muted}>
              {variable ? "变量名" : fixed ? "固定值" : "Mock 规则"}
            </Label>
            <Input
              ref={(v) => (first = v)}
              testID="raw-preset-search"
              accessibilityLabel={
                fixed ? "固定值" : variable ? "搜索变量" : "搜索 Mock 规则"
              }
              autoCapitalize="none"
              autoCorrect={false}
              value={fixed ? input() : query()}
              placeholder={
                fixed
                  ? "输入固定文本"
                  : variable
                    ? "请输入或选择变量名"
                    : "搜索已支持的规则"
              }
              onChange={(e) => (fixed ? input.set(e.value) : search(e.value))}
              submitBehavior="submit"
              onFocus={() => searchFocus.set(true)}
              onBlur={() => searchFocus.set(false)}
              style={{
                height: 32,
                paddingHorizontal: 9,
                borderWidth: 1,
                borderColor: colors().edge,
                borderRadius: 5,
                color: colors().text,
                fontSize: points(13),
                backgroundColor: colors().bg,
              }}
              focusStyle={{ borderColor: colors().blue }}
            />
            <If when={variable}>
              {() => (
                <View>
                  <Scroll
                    accessibilityLabel="可引用的变量"
                    style={{
                      maxHeight: 218,
                      borderWidth: 1,
                      borderColor: colors().line,
                      borderRadius: 4,
                    }}
                  >
                    <Each of={variables()} key={(v) => v.name}>
                      {(v) => (
                        <View
                          role="button"
                          focusable
                          accessibilityLabel={v().name}
                          accessibilityState={{ pressed: name() === v().name }}
                          ref={(node) => {
                            if (node) btns.set(v().name, node);
                            else btns.delete(v().name);
                          }}
                          captureKeys={["ArrowDown", "ArrowUp", "End", "Home"]}
                          onKeyDown={(e) => step(e.key, v().name)}
                          onPress={() => name.set(v().name)}
                          style={{
                            ...row,
                            paddingHorizontal: 9,
                            minHeight: 30,
                            justifyContent: "space-between",
                            gap: 6,
                            backgroundColor:
                              name() === v().name ? colors().soft : colors().bg,
                          }}
                          hoverStyle={{ backgroundColor: colors().hover }}
                          focusVisibleStyle={{
                            outlineWidth: 1,
                            outlineColor: colors().blue,
                          }}
                        >
                          <Label style={{ flexShrink: 1 }}>{v().name}</Label>
                          <Label size={11} color={colors().muted}>
                            {v().scope}
                          </Label>
                        </View>
                      )}
                    </Each>
                    <If when={!variables().length}>
                      {() => (
                        <Label
                          wrap
                          color={colors().muted}
                          style={{ padding: 8 }}
                        >
                          {t.names.length
                            ? "没有匹配的变量"
                            : "当前项目没有可引用的变量"}
                        </Label>
                      )}
                    </If>
                  </Scroll>
                  <Label wrap color={colors().muted} style={{ marginTop: 9 }}>
                    仅列出已配置的变量名，运行时作用域可能变化。
                  </Label>
                </View>
              )}
            </If>
            <If when={fixed}>
              {() => (
                <Label wrap color={colors().muted} style={{ marginTop: 7 }}>
                  以 JSON 字符串插入，不执行加工函数。
                </Label>
              )}
            </If>
            <If when={t.kind === "mock"}>
              {() => (
                <Scroll
                  accessibilityLabel="内置 Mock 规则"
                  style={{
                    maxHeight: 278,
                    borderWidth: 1,
                    borderColor: colors().line,
                    borderRadius: 6,
                    padding: 7,
                  }}
                >
                  <Label color={colors().muted} wrap>
                    Workbench 内置规则，仅在实际发送时生成。
                  </Label>
                  <Each of={shownGroups()} key={(g) => g.label}>
                    {(g) => (
                      <View>
                        <Button
                          label={g().label}
                          icon={
                            expanded().includes(g().label)
                              ? "chevron-down"
                              : "chevron-right"
                          }
                          expanded={expanded().includes(g().label)}
                          style={{
                            height: 28,
                            justifyContent: "flex-start",
                            paddingHorizontal: 2,
                          }}
                          onPress={() =>
                            expanded.set(
                              expanded().includes(g().label)
                                ? expanded().filter((v) => v !== g().label)
                                : [...expanded(), g().label],
                            )
                          }
                        />
                        <If when={expanded().includes(g().label)}>
                          {() => (
                            <Each of={g().rules} key={(r) => r[0]}>
                              {(r) => (
                                <Button
                                  title={r()[1]}
                                  selected={name() === r()[0]}
                                  pressed={name() === r()[0]}
                                  keys={["ArrowUp", "ArrowDown", "Home", "End"]}
                                  onKey={(key) => step(key, r()[0])}
                                  bind={(v) => {
                                    if (v) btns.set(r()[0], v);
                                    else btns.delete(r()[0]);
                                  }}
                                  style={{
                                    justifyContent: "space-between",
                                    height: 29,
                                    paddingLeft: 14,
                                    paddingRight: 5,
                                  }}
                                  onPress={() => name.set(r()[0])}
                                >
                                  <Label size={12} style={{ flexShrink: 1 }}>
                                    {r()[1]}
                                  </Label>
                                  <Label size={11} color={colors().muted}>
                                    {r()[2]}
                                  </Label>
                                </Button>
                              )}
                            </Each>
                          )}
                        </If>
                      </View>
                    )}
                  </Each>
                  <If when={!shownGroups().length}>
                    {() => (
                      <Label color={colors().muted}>没有匹配的内置规则</Label>
                    )}
                  </If>
                </Scroll>
              )}
            </If>
            <If when={!variable}>
              {() => (
                <View style={{ marginTop: "auto", gap: 5 }}>
                  <Label color={colors().muted}>表达式</Label>
                  <Field
                    label="表达式"
                    value={can() ? bodyDynamicToken(t.id) : ""}
                    readonly
                    change={() => {}}
                    style={{ backgroundColor: colors().subtle }}
                  />
                  <If when={fixed}>
                    {() => (
                      <View style={{ gap: 4 }}>
                        <Label color={colors().muted}>预览</Label>
                        <Field
                          label="固定值预览"
                          readonly
                          value={rawHelperFixedValue(input())?.preview || ""}
                          change={() => {}}
                          style={{ backgroundColor: colors().subtle }}
                        />
                        <If when={!!input() && !can()}>
                          {() => (
                            <Label color={colors().red} wrap>
                              固定值不能超过 64 KiB（按 JSON 编码计）
                            </Label>
                          )}
                        </If>
                      </View>
                    )}
                  </If>
                </View>
              )}
            </If>
            <If when={error()}>
              {() => (
                <Label wrap color={colors().red}>
                  {error()}
                </Label>
              )}
            </If>
          </View>
        </Scroll>
        <View
          style={{
            ...row,
            height: 54,
            paddingHorizontal: 18,
            gap: 8,
            justifyContent: "flex-end",
          }}
        >
          <Button label="取消" outline onPress={() => p.close()} />
          <Button
            id="raw-preset-confirm"
            label="确定"
            primary
            disabled={!can()}
            onPress={submit}
          />
        </View>
      </View>
    </Dialog>
  );
}
