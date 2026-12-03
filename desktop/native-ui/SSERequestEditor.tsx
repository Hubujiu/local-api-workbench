import { Scroll, View, windowSize, type ViewRef } from "nsh";
import {
  sseBodyHints,
  sseBodyTypes,
  sseMethods,
  sseRequestPanels,
} from "../../public/wire-http-model.js";
import { adjacentTab } from "./DesignTabs";
import { Button, Field, Label, MenuChoice, caption, colors, options, row } from "./controls";
import { openSavedShare } from "./share-data";
import type { Wire } from "./Protocols";
import type { SSEFields } from "./sse-request";
import type { RecordData, Workspace } from "./workspace";

const panels = sseRequestPanels.map(([id]) => id);
const bodyTypes = sseBodyTypes.map(([value, label]) => ({ value, label }));
const authTypes = [
  { value: "none", label: "无认证" },
  { value: "bearer", label: "Bearer Token" },
  { value: "basic", label: "Basic Auth" },
];
const textFields = {
  headers: ["请求头（每行名称: 值）", "Accept: text/event-stream"],
  query: ["请求参数（每行名称=值）", "page=1"],
  path: ["路径参数（每行名称=值）", "id=123"],
  cookies: ["Cookie（每行名称=值）", "name=value"],
  before: ["前置脚本（JavaScript）", "console.log(wire.request);"],
  after: ["后置脚本（JavaScript）", "console.log(wire.request);"],
} as const;

export function SSERequestEditor(p: {
  w: Workspace;
  tab: Wire;
  current: () => boolean;
  connect: () => void;
  save: () => void;
}) {
  const { w, tab } = p;
  const state = tab.sse!;
  const fields = state.draft;
  const panel = state.panel;
  const controls = new Map<string, ViewRef>();
  const compact = () => windowSize().width <= 650;
  const stacked = () => windowSize().width <= 500;
  const def = tab.def;
  const method = () => def().method || "GET";
  const allowsBody = () => !["GET", "HEAD"].includes(method());
  const activeConnection = () => !!tab.session();
  const saved = () => w.project()?.protocols?.some((entry: RecordData) =>
    entry.type === "sse" && entry.id === tab.id && !entry.deletedAt,
  );
  const choiceStyle = () => ({
    height: 36,
    borderWidth: 1,
    borderColor: colors().line,
    backgroundColor: colors().bg,
  });
  function edit(patch: RecordData) {
    if (tab.pending()) return;
    def.set({ ...def(), ...patch });
    tab.dirty.set(true);
  }
  function change(key: keyof SSEFields, value: string) {
    if (tab.pending() || value === fields()[key]) return;
    fields.set({ ...fields(), [key]: value });
    if (!["headers", "cookies", "authType", "authValue"].includes(key))
      tab.dirty.set(true);
  }
  function choose(key: string) {
    panel.set(key);
    requestAnimationFrame(() => {
      if (!p.current() || panel() !== key) return;
      controls.get(key)?.focus();
      controls.get(key)?.reveal({ horizontal: "nearest", vertical: "nearest", animated: false });
    });
  }
  const editor = (key: keyof SSEFields, label: string, hint = "") => (
    <Field
      id={"sse-" + key}
      label={caption(label)}
      placeholder={hint}
      value={fields()[key]}
      change={(value) => change(key, value)}
      disabled={tab.pending()}
      multiline
      style={{
        height: compact() ? 128 : 147,
        borderColor: colors().line,
        fontFamily: "monospace",
        textAlignVertical: "top",
      }}
    />
  );
  function renderPanel() {
    switch (panel()) {
      case "auth":
        return (
          <View style={{ ...row, flexWrap: "wrap", alignItems: "flex-start", gap: 8 }}>
            <MenuChoice
              id="sse-auth-type"
              label={caption("认证类型")}
              options={authTypes.map(({ value, label }) => ({ value, label: caption(label) }))}
              value={fields().authType}
              disabled={tab.pending()}
              style={{ ...choiceStyle(), width: 133 }}
              change={(value) => change("authType", value)}
            />
            <If when={fields().authType !== "none"}>
              {() => (
                <Field
                  id="sse-auth-value"
                  label={caption(fields().authType === "basic" ? "用户名:密码" : "Token")}
                  value={fields().authValue}
                  change={(value) => change("authValue", value)}
                  disabled={tab.pending()}
                  secret
                  style={{ height: 36, flexGrow: 1, minWidth: 110 }}
                />
              )}
            </If>
          </View>
        );
      case "body":
        return (
          <View style={{ gap: 8 }}>
            <MenuChoice
              id="sse-body-type"
              label={caption("Body 类型")}
              options={bodyTypes}
              value={allowsBody() ? fields().bodyType : "none"}
              disabled={tab.pending() || !allowsBody()}
              style={{ ...choiceStyle(), width: 133 }}
              change={(value) => change("bodyType", value)}
            />
            <If
              when={allowsBody() && fields().bodyType !== "none"}
              else={<Label color={colors().muted} wrap>{caption("当前请求未包含 Body")}</Label>}
            >
              {() => editor(
                "body",
                "请求正文",
                sseBodyHints[fields().bodyType as keyof typeof sseBodyHints] || "",
              )}
            </If>
          </View>
        );
      default: {
        const key = panel() as keyof typeof textFields;
        const [label, hint] = textFields[key];
        return editor(key, label, hint);
      }
    }
  }
  return (
    <View testID="sse-workspace" style={{ gap: 12, minWidth: 0 }}>
      <View style={{ ...row, gap: 8, flexDirection: stacked() ? "column" : "row" }}>
        <View style={{ ...row, minWidth: 0, gap: 5, alignSelf: "stretch", flexGrow: 1 }}>
          <Label>{caption("名称")}</Label>
          <Field
            id="sse-name"
            label={caption("名称")}
            value={def().name || ""}
            change={(name) => edit({ name })}
            maxLength={200}
            disabled={tab.pending()}
            style={{ height: 36, flex: 1, maxWidth: 312, borderColor: colors().line }}
          />
        </View>
        <View style={{ ...row, gap: 8, alignSelf: stacked() ? "flex-end" : "auto" }}>
          <If when={saved()}>
            {() => (
              <Button label={caption("分享")} outline disabled={tab.pending()} onPress={() =>
                w.act(() => openSavedShare(w, "sse", tab.id, p.current))
              } />
            )}
          </If>
          <Button id="sse-save" label={caption("保存")} primary gradient disabled={tab.pending()} onPress={p.save} />
        </View>
      </View>
      <View style={{ ...row, gap: 7, flexWrap: stacked() ? "wrap" : "nowrap" }}>
        <MenuChoice
          id="sse-method"
          label={caption("方法")}
          options={options(sseMethods)}
          value={method()}
          change={(method) => edit({ method })}
          disabled={tab.pending() || activeConnection()}
          style={{ ...choiceStyle(), width: stacked() ? 66 : 84 }}
        />
        <Field
          id="protocol-url"
          label="URL"
          placeholder={caption("输入事件流 URL")}
          value={def().url || ""}
          change={(url) => edit({ url })}
          disabled={tab.pending() || activeConnection()}
          bind={(field) => {
            if (!field || !tab.focusURL) return;
            tab.focusURL = false;
            requestAnimationFrame(() => {
              if (p.current()) field.focus();
            });
          }}
          style={{ height: 36, flex: 1, borderColor: colors().line }}
        />
        <View style={{ ...row, width: stacked() ? "100%" : undefined, justifyContent: "flex-end" }}>
          <Button
            id="protocol-connect"
            label={caption(activeConnection() ? "关闭连接" : "发送")}
            primary
            gradient
            disabled={tab.pending()}
            onPress={p.connect}
            style={{ height: 36, minWidth: 60 }}
          />
        </View>
      </View>
      <View style={{ gap: 9, minHeight: 210 }}>
        <Scroll horizontal scrollbar={false} style={{ height: 36, borderBottomWidth: 1, borderColor: colors().line }}>
          <View role="tablist" accessibilityLabel={caption("请求参数")} style={{ ...row, gap: 4, height: 35 }}>
            <Each of={sseRequestPanels} key={(entry) => entry[0]}>
              {(entry) => (
                <Button
                  id={"sse-panel-" + entry()[0]}
                  role="tab"
                  label={caption(entry()[1])}
                  selected={panel() === entry()[0]}
                  tabStop={panel() === entry()[0]}
                  bind={(view) => {
                    if (view) controls.set(entry()[0], view);
                    else controls.delete(entry()[0]);
                  }}
                  onPress={() => choose(entry()[0])}
                  onKey={(key) => {
                    const next = adjacentTab(panels, entry()[0], key);
                    if (next) choose(next);
                  }}
                  style={{
                    height: 34,
                    borderRadius: 0,
                    borderBottomWidth: 2,
                    borderColor: panel() === entry()[0] ? colors().blue : "transparent",
                  }}
                />
              )}
            </Each>
          </View>
        </Scroll>
        <Each of={[panel()]} key={(key) => key}>{() => renderPanel()}</Each>
      </View>
    </View>
  );
}
