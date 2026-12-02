import { cleanup, Clipboard, signal, View, windowSize } from "nsh";
import { AlertDialog, Input } from "nsh/base";
import { mockURL } from "../../public/mock-target.js";
import { validateMockResponse } from "../../public/response-example.js";
import { Button, Field, Label, caption, colors, points, row } from "./controls";
import { ResponseExampleDialog } from "./ResponseExampleDialog";
import { ShareWindow } from "./ShareWindow";
import type { RecordData, Workspace } from "./workspace";

const exampleRule = {
  name: "示例规则",
  enabled: false,
  conditions: [{ target: "query.role", op: "eq", value: "admin" }],
  response: {
    status: 200,
    headers: { "content-type": "application/json" },
    body: '{"role":"admin"}',
    delayMs: 0,
  },
};

function MockRules(p: { w: Workspace; close: () => void }) {
  const request = p.w.current()!,
    text = signal(
      JSON.stringify(
        request.mockRules?.length ? request.mockRules : [exampleRule],
        null,
        2,
      ),
    ),
    error = signal(""),
    saving = signal(false);
  let first: any;
  async function save() {
    if (saving()) return;
    saving.set(true);
    error.set("");
    try {
      const rules = JSON.parse(text());
      if (!Array.isArray(rules) || rules.length > 100)
        throw Error("Mock规则最多100条");
      for (const rule of rules) {
        if (!Array.isArray(rule?.conditions) || rule.conditions.length > 50)
          throw Error("Mock匹配条件格式无效");
        for (const condition of rule.conditions)
          if (
            typeof condition?.target !== "string" ||
            !["eq", "neq", "contains", "exists"].includes(condition.op)
          )
            throw Error("Mock匹配操作无效");
        validateMockResponse(rule.response);
      }
      await p.w.saveMockRules(request, rules);
      p.close();
    } catch (e) {
      error.set((e as Error).message);
    } finally {
      saving.set(false);
    }
  }
  return (
    <ShareWindow
      title="条件响应期望"
      width={720}
      height={510}
      form
      action="确定"
      locked={saving()}
      submit={save}
      close={p.close}
      focus={() => first?.focus()}
    >
      <Label wrap color={colors().secondary}>
        target 支持 method、query.key、headers.name、body.path。操作 eq / neq /
        contains / exists；最多 100 条规则，延迟最多 5000 ms。
      </Label>
      <Field
        id="mock-rules-json"
        label="条件响应规则 JSON"
        bind={(v) => (first = v)}
        multiline
        disabled={saving()}
        value={text()}
        change={text.set}
        style={{
          height: Math.min(294, Math.max(132, windowSize().height - 244)),
          fontFamily: "monospace",
          padding: 10,
        }}
      />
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

export function MockWorkspace(p: { w: Workspace }) {
  const w = p.w,
    owner = w.project()!.id,
    id = w.selected();
  const examples = () => (w.current()?.examples || []) as RecordData[],
    address = () => mockURL(w.origin(), owner, id),
    modal = signal<number | "rules" | null>(null),
    locked = () => w.saving() || w.lifecycle() || !!w.running();
  let live = true,
    first: any,
    rules: any;
  let urlField: any,
    urlWidth = -1,
    urlFocused = false,
    revealTimer: ReturnType<typeof setTimeout> | undefined;
  function revealURL() {
    if (revealTimer) clearTimeout(revealTimer);
    revealTimer = setTimeout(() => {
      if (!urlFocused) urlField?.setSelection(0, 0);
    }, 20);
  }
  const editButtons = new Map<number, any>();
  cleanup(() => {
    live = false;
    if (revealTimer) clearTimeout(revealTimer);
  });
  const owns = () =>
    live &&
    w.project()?.id === owner &&
    w.selected() === id &&
    w.pane() === "apis" &&
    w.mode() === "Mock";
  function close() {
    const opened = modal();
    modal.set(null);
    setTimeout(() => {
      if (owns())
        (opened === "rules"
          ? rules
          : editButtons.get(Number(opened)) || first
        )?.focus();
    }, 0);
  }
  async function remove(index: number) {
    const previous = examples(),
      item = previous[index];
    if (!owns() || !item) return;
    const { action } = await AlertDialog.show({
      title: "移除响应示例",
      description: "移除响应示例「" + (item.name || "未命名") + "」？",
      actions: [
        { id: "cancel", label: "取消", role: "cancel" },
        { id: "delete", label: "删除", role: "destructive" },
      ],
    });
    if (action !== "delete" || !owns() || locked() || examples() !== previous)
      return;
    w.edit({ examples: previous.filter((_, i) => i !== index) });
    setTimeout(() => {
      if (owns())
        (
          editButtons.get(Math.min(index, examples().length - 1)) || first
        )?.focus();
    }, 0);
  }
  const actionStyle = { height: 35, paddingHorizontal: 11 };
  return (
    <View
      style={{
        paddingHorizontal: windowSize().width < 680 ? 6 : 25,
        paddingTop: windowSize().width < 680 ? 14 : 38,
        paddingBottom: 25,
        gap: 14,
      }}
    >
      <Label size={20} bold wrap style={{ minHeight: 29 }}>
        {caption("本地 Mock 与响应示例")}
      </Label>
      <View style={{ ...row, gap: 4, flexWrap: "wrap" }}>
        <Button
          id="mock-rules"
          label={caption("编辑条件响应期望规则")}
          outline
          style={actionStyle}
          bind={(v) => (rules = v)}
          disabled={locked()}
          onPress={() => modal.set("rules")}
        />
        <Button
          label={caption("配置智能字段 Mock")}
          outline
          style={actionStyle}
          onPress={() => {
            w.settingsSection.set("mockFieldRules");
            w.pane.set("settings");
          }}
        />
      </View>
      <Label
        wrap
        color={colors().muted}
        style={{
          lineHeight: points(19),
          minHeight: windowSize().width <= 1190 ? 38 : undefined,
        }}
      >
        指定示例时直接返回该示例；否则按顺序匹配规则，不匹配时返回首个示例；没有示例时按
        2xx JSON 响应 Schema 和项目字段规则生成。
      </Label>
      <Label
        wrap
        color={colors().muted}
        style={{
          lineHeight: points(19),
          minHeight: windowSize().width <= 1190 ? 38 : undefined,
        }}
      >
        Mock
        地址只在本机应用运行时可用。切换调试会先保存当前改动；指定示例会停用请求中同名
        example 参数，其他全局参数与脚本仍会执行。HTML
        响应隔离展示，不运行页面脚本；禁止 Set-Cookie 等修改浏览器状态的头。
      </Label>
      <View
        style={{
          ...row,
          height: 37,
          marginTop: 8,
          borderWidth: 1,
          borderColor: colors().edge,
          borderRadius: 6,
          gap: 4,
          paddingRight: 3,
        }}
      >
        <Input
          ref={(v) => (urlField = v)}
          onLayout={(e) => {
            if (urlWidth !== e.bounds.size.width) {
              urlWidth = e.bounds.size.width;
              revealURL();
            }
          }}
          onFocus={() => {
            urlFocused = true;
          }}
          onBlur={() => {
            urlFocused = false;
            revealURL();
          }}
          testID="mock-url"
          accessibilityLabel="本地 Mock 地址"
          value={address()}
          readonly
          style={{
            flex: 1,
            minWidth: 0,
            height: 35,
            paddingHorizontal: 8,
            color: colors().text,
            fontSize: points(13),
            backgroundColor: "transparent",
          }}
          focusStyle={{ outlineColor: colors().blue, outlineWidth: 1 }}
        />
        <Button
          title="复制 Mock 地址"
          icon="copy-request"
          onPress={() =>
            w.act(async () => {
              await Clipboard.write({ text: address() });
              w.say("已复制 Mock 地址");
            })
          }
        />
      </View>
      <View style={{ gap: 0 }}>
        <View style={{ ...row, gap: 8, flexWrap: "wrap" }}>
          <Button
            id="mock-add"
            bind={(v) => (first = v)}
            label={caption("＋ 新增示例")}
            outline
            style={actionStyle}
            disabled={locked()}
            onPress={() => modal.set(-1)}
          />
          <Button
            id="mock-debug"
            label={caption("用 Mock 地址调试")}
            outline
            style={actionStyle}
            disabled={locked()}
            onPress={() => w.act(() => w.useMock())}
          />
        </View>
        <Each of={examples().map((_, i) => i)} key={(i) => i}>
          {(index) => (
            <View
              style={{
                padding: windowSize().width < 680 ? 10 : 18,
                gap: 8,
                marginBottom: 14,
                borderWidth: 1,
                borderRadius: 8,
                borderColor: colors().line,
                backgroundColor: colors().bg,
              }}
            >
              <View style={{ ...row, gap: 8, flexWrap: "wrap" }}>
                <Label wrap bold style={{ flexGrow: 1, minWidth: 110 }}>
                  {examples()[index()]?.name} · {examples()[index()]?.status}
                </Label>
                <View style={{ ...row, gap: 8, flexWrap: "wrap" }}>
                  <Button
                    id={"mock-use-" + index()}
                    label={caption("调试此示例")}
                    outline
                    style={actionStyle}
                    disabled={locked()}
                    onPress={() => w.act(() => w.useMock(index()))}
                  />
                  <Button
                    id={"mock-edit-" + index()}
                    bind={(v) => editButtons.set(index(), v)}
                    label={caption("编辑")}
                    outline
                    style={actionStyle}
                    disabled={locked()}
                    onPress={() => modal.set(index())}
                  />
                  <Button
                    id={"mock-delete-" + index()}
                    label={caption("删除")}
                    outline
                    style={actionStyle}
                    disabled={locked()}
                    onPress={() => w.act(() => remove(index()))}
                  />
                </View>
              </View>
              <Label
                wrap
                size={12}
                style={{
                  fontFamily: "monospace",
                  userSelect: "text",
                  lineHeight: points(19),
                  padding: 14,
                }}
              >
                {examples()[index()]?.body ?? ""}
              </Label>
            </View>
          )}
        </Each>
      </View>
      <If when={modal() === "rules"}>
        {() => <MockRules w={w} close={close} />}
      </If>
      <If when={typeof modal() === "number"}>
        {() => (
          <ResponseExampleDialog
            w={w}
            index={modal() as number}
            close={close}
          />
        )}
      </If>
    </View>
  );
}
