import { Scroll, View, cleanup, computed, signal, windowSize } from "nsh";
import { prettyResponseJSON } from "../../public/response-json.js";
import {
  Button,
  Field,
  Glyph,
  Label,
  MenuChoice,
  caption,
  colors,
  row,
} from "./controls";
import { TCPSettings } from "./TCPSettings";
import { WirePanelTabs } from "./WirePanelTabs";
import { WireResponseCode } from "./WireResponseCode";
import { openSavedShare } from "./share-data";
import { tcpDefinition, tcpMessageFormats, tcpScripts } from "./tcp-workspace";
import type { Wire } from "./Protocols";
import type { RecordData, Workspace } from "./workspace";

const requestPanels: [string, string][] = [
  ["message", "请求体"],
  ["after", "后执行操作"],
  ["settings", "设置"],
];
const responsePanels: [string, string][] = [
  ["result", "实时响应"],
  ["examples", "响应示例"],
  ["actual", "实际请求"],
  ["console", "控制台"],
];
const hints: Record<string, string> = {
  fixed: '[{"value":"ABC","width":5,"pad":" ","align":"left"}]',
  delimited: '{"fields":["A","B"],"delimiter":"|","trailing":false}',
  iso8583: '{"mti":"0200","fields":{},"profile":{}}',
};
const messageFormatOptions = tcpMessageFormats.map(({ value, label }) => ({
  value,
  label: caption(label),
}));

export function TCPMethod(p: {
  w: Workspace;
  tab: Wire;
  register: (actions: { connect: () => void; save: () => void }) => void;
  openTCP: (id: string) => void;
  save: () => Promise<void>;
}) {
  const { w, tab } = p;
  const state = tab.tcp!,
    def = tab.def,
    result = tab.output;
  const compact = () => windowSize().width <= 650;
  const busy = () => tab.pending() || w.lifecycle();
  const saved = () =>
    w
      .project()
      ?.protocols?.find(
        (entry: RecordData) =>
          entry.id === tab.id && entry.type === "tcp" && !entry.deletedAt,
      );
  const parent = () =>
    state.parent?.definition() ||
    w
      .project()
      ?.protocols?.find(
        (entry: RecordData) =>
          entry.id === state.parentId &&
          entry.type === "tcp" &&
          !entry.deletedAt,
      );
  const openExample = signal(-1);
  const responseBody = () => String(result()?.body ?? "");
  const pretty = computed(() => prettyResponseJSON(responseBody()));
  let disposed = false;
  cleanup(() => (disposed = true));

  function edit(patch: RecordData) {
    if (busy()) return;
    def.set({ ...def(), ...patch });
    tab.dirty.set(true);
  }
  function write(update: () => void) {
    if (busy()) return;
    update();
    tab.dirty.set(true);
  }
  async function send() {
    if (busy() || w.project()?.id !== tab.project) return;
    const {
      url,
      port,
      name,
      duration,
      completion,
      delimiterHex,
      receiveEncoding,
      templateMode,
      sendEmptyMessage,
    } = tcpDefinition(def(), state.timeout(), true);
    const request = {
      type: "tcp",
      host: url.replace(/^\[|\]$/g, ""),
      port,
      duration,
      completion,
      delimiterHex,
      receiveEncoding,
      templateMode,
      sendEmptyMessage,
      message: state.payload(),
      ...(templateMode === "variables"
        ? { environmentId: w.environment() }
        : {}),
    };
    const protocolScripts = tcpScripts(state.before, state.after());
    const runId = crypto.randomUUID();
    tab.pending.set(true);
    state.run.set(runId);
    state.actual.set(request);
    state.response.set("result");
    state.elapsed.set(undefined);
    result.set(null);
    const started = Date.now();
    try {
      const receipt = await w.api(
        "/projects/" + encodeURIComponent(tab.project) + "/protocol",
        "POST",
        { ...request, name, runId, protocolScripts },
        undefined,
        undefined,
        runId,
      );
      if (
        receipt?.runId !== runId ||
        typeof receipt.recordSaved !== "boolean" ||
        (receipt.recordSaved &&
          (typeof receipt.recordId !== "string" || !receipt.recordId))
      )
        throw Error("TCP 执行回执不匹配");
      result.set(receipt);
    } catch (error) {
      result.set({ error: (error as Error).message });
    } finally {
      state.elapsed.set(Date.now() - started);
      state.run.set("");
      state.stopping.set(false);
      tab.pending.set(false);
    }
  }
  async function cancel() {
    const id = state.run();
    if (!id || state.stopping()) return;
    state.stopping.set(true);
    try {
      const receipt = await w.api("/cancel", "POST", { id });
      if (!receipt?.ok) throw Error("取消回执不匹配");
    } catch (error) {
      if (state.run() === id) state.stopping.set(false);
      throw error;
    }
  }
  const connect = () => w.act(send);
  const save = () => w.act(p.save);
  p.register({ connect, save });

  const status = () => {
    if (state.stopping()) return "正在取消";
    if (state.run()) return "等待响应";
    if (result()?.error === "TCP 请求已取消") return "已取消";
    if (result()?.error) return "请求失败";
    if (result()?.timedOut) return "已超时";
    if (result()?.partial) return "响应未收全";
    return result() ? "已结束" : "";
  };
  const control = () => ({
    height: 36,
    borderWidth: 1,
    borderColor: colors().line,
  });
  const divider = () => ({ borderBottomWidth: 1, borderColor: colors().line });
  const box = () => ({
    minWidth: 0,
    borderWidth: 1,
    borderColor: colors().line,
    borderRadius: 7,
    backgroundColor: colors().surface,
    overflow: "hidden" as const,
  });
  function empty(label: string, icon = "protocol-tcp") {
    return (
      <View
        style={{
          minHeight: 170,
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          padding: 12,
        }}
      >
        <Glyph name={icon} size={21} color={colors().muted} />
        <Label color={colors().muted} wrap>
          {caption(label)}
        </Label>
      </View>
    );
  }
  function capture() {
    const source = responseBody();
    if (!source || busy()) return;
    if (
      state.examples().length >= 10 ||
      new TextEncoder().encode(source).length > 65536
    )
      throw Error("最多保存 10 个、每个不超过 64 KiB 的响应示例");
    openExample.set(state.examples().length);
    write(() => state.examples.set([...state.examples(), source]));
  }
  function responseView() {
    switch (state.response()) {
      case "examples":
        return (
          <View style={{ padding: 10, gap: 7 }}>
            <Button
              id="tcp-example-save"
              label={caption("保存为响应示例")}
              outline
              disabled={busy() || !responseBody()}
              onPress={() => w.act(capture)}
              style={{ alignSelf: "flex-start" }}
            />
            <Each
              of={state.examples().map((_, index) => index)}
              key={(index) => index}
            >
              {(index) => (
                <View style={{ gap: 5 }}>
                  <View style={{ ...row, gap: 6 }}>
                    <Button
                      label={caption("示例") + " " + (index() + 1)}
                      expanded={openExample() === index()}
                      onPress={() =>
                        openExample.set(
                          openExample() === index() ? -1 : index(),
                        )
                      }
                    />
                    <Button
                      title={caption("移除此示例")}
                      icon="close"
                      disabled={busy()}
                      onPress={() =>
                        write(() => {
                          state.examples.set(
                            state
                              .examples()
                              .filter((_, offset) => offset !== index()),
                          );
                          openExample.set(-1);
                        })
                      }
                    />
                  </View>
                  <If when={openExample() === index()}>
                    {() => (
                      <WireResponseCode
                        id={"tcp-example-content-" + index()}
                        label="响应示例"
                        text={state.examples()[index()]}
                        height={125}
                      />
                    )}
                  </If>
                </View>
              )}
            </Each>
          </View>
        );
      case "actual":
        return (
          <If when={state.actual()} else={empty("暂无数据")}>
            {(actual) => (
              <WireResponseCode
                id="tcp-actual"
                label="实际请求"
                text={JSON.stringify(actual(), null, 2)}
                json
              />
            )}
          </If>
        );
      case "console": {
        const logs = () =>
          [
            result()?.error,
            result()?.decodeError,
            ...(result()?.scriptLogs || []).map((entry: unknown) =>
              typeof entry === "string" ? entry : JSON.stringify(entry),
            ),
          ]
            .filter(Boolean)
            .join("\n");
        return (
          <If when={logs()} else={empty("暂无数据")}>
            {(text) => (
              <WireResponseCode id="tcp-console" label="控制台" text={text()} />
            )}
          </If>
        );
      }
      default:
        return (
          <If
            when={result()?.body !== undefined}
            else={empty(
              result()?.error ||
                (state.run()
                  ? "等待服务端响应"
                  : "输入地址并发送请求后查看响应"),
            )}
          >
            {() => (
              <View>
                <If when={result()?.framing || result()?.decodeError}>
                  {() => (
                    <View
                      style={{
                        ...row,
                        ...divider(),
                        flexWrap: "wrap",
                        gap: 7,
                        padding: 8,
                      }}
                    >
                      <If when={result()?.framing}>
                        {(framing) => (
                          <Label
                            id="tcp-framing"
                            color={
                              framing().matched
                                ? colors().green
                                : colors().amber
                            }
                            size={12}
                          >
                            {caption(
                              framing().matched
                                ? "已匹配分隔符"
                                : "尚未匹配分隔符",
                            )}
                            {framing().trailingSize
                              ? " · " +
                                framing().trailingSize +
                                " B " +
                                caption("尾随数据")
                              : ""}
                          </Label>
                        )}
                      </If>
                      <If when={result()?.decodeError}>
                        {(error) => (
                          <Label color={colors().amber} wrap>
                            {error()}
                          </Label>
                        )}
                      </If>
                    </View>
                  )}
                </If>
                <WireResponseCode
                  id="tcp-result-body"
                  label="响应正文"
                  text={pretty() ?? responseBody()}
                  json={pretty() !== null}
                />
                <If when={result()?.decoded}>
                  {(decoded) => (
                    <WireResponseCode
                      id="tcp-decoded"
                      label="解码结果"
                      text={JSON.stringify(decoded(), null, 2)}
                      json
                      height={162}
                    />
                  )}
                </If>
              </View>
            )}
          </If>
        );
    }
  }

  return (
    <Scroll
      testID="tcp-method-scroll"
      style={{
        flex: 1,
        minHeight: 0,
        padding: 13,
        backgroundColor: colors().bg,
      }}
    >
      <View style={{ gap: 10, minWidth: 0 }}>
        <View
          style={{ ...row, gap: 8, flexWrap: compact() ? "wrap" : "nowrap" }}
        >
          <Label bold size={16}>
            {caption("TCP方法")}
          </Label>
          <Field
            label={caption("定义名称")}
            value={def().name || ""}
            change={(name) => edit({ name })}
            disabled={busy()}
            maxLength={200}
            style={{ flex: 1, minWidth: 112 }}
          />
          <If when={saved()}>
            {() => (
              <Button
                label={caption("分享")}
                disabled={busy()}
                onPress={() =>
                  w.act(() =>
                    openSavedShare(w, tab.type, tab.id, () => !disposed),
                  )
                }
              />
            )}
          </If>
          <Button
            id="protocol-save"
            label={caption("保存")}
            disabled={busy()}
            onPress={save}
          />
        </View>
        <View style={{ ...row, gap: 7, minWidth: 0 }}>
          <Field
            id="protocol-url"
            label={caption("连接地址")}
            placeholder="127.0.0.1"
            value={String(def().url || "")}
            change={(url) => edit({ url })}
            disabled={busy()}
            style={{ ...control(), flex: 1, minWidth: 0 }}
          />
          <Field
            label={caption("端口")}
            placeholder="9001"
            value={def().port ? String(def().port) : ""}
            change={(port) => edit({ port })}
            disabled={busy()}
            style={{ ...control(), width: compact() ? 56 : 82 }}
          />
          <Button
            id="tcp-send"
            primary
            gradient
            label={caption("发送")}
            disabled={busy()}
            onPress={connect}
            style={{ height: 36, paddingHorizontal: 12 }}
          />
        </View>
        <If when={(state.parentId && parent()) || state.run()}>
          {() => (
            <View style={{ ...row, gap: 7, flexWrap: "wrap", minWidth: 0 }}>
              <If when={state.parentId && parent()}>
                {(client) => (
                  <View style={{ ...row, gap: 7, minWidth: 0, flexShrink: 1 }}>
                    <Label color={colors().muted}>
                      {caption("上级客户端")}
                    </Label>
                    <Button
                      id="tcp-parent"
                      label={client().name}
                      outline
                      disabled={busy()}
                      onPress={() => p.openTCP(state.parentId)}
                      style={{ maxWidth: compact() ? 112 : 265, flexShrink: 1 }}
                    />
                  </View>
                )}
              </If>
              <If when={state.run()}>
                {() => (
                  <Button
                    id="tcp-cancel"
                    label={caption("取消")}
                    outline
                    disabled={state.stopping()}
                    onPress={() => w.act(cancel)}
                  />
                )}
              </If>
            </View>
          )}
        </If>
        <View style={box()}>
          <WirePanelTabs
            id="tcp-panel"
            label="请求参数"
            items={requestPanels}
            active={state.panel()}
            choose={state.panel.set}
            inset={4}
            style={divider()}
          />
          <View style={{ padding: 9, gap: 8 }}>
            <If when={state.panel() === "settings"}>
              {() => (
                <TCPSettings
                  w={w}
                  tab={tab}
                  methods={[]}
                  edit={edit}
                  open={p.openTCP}
                />
              )}
            </If>
            <If when={state.panel() === "after"}>
              {() => (
                <Field
                  id="tcp-after"
                  label={caption("后置脚本（JavaScript）")}
                  multiline
                    placeholder="console.log(wire.result);"
                  disabled={busy()}
                  value={state.after()}
                  change={(text) => write(() => state.after.set(text))}
                  style={{ ...control(), height: 125, fontFamily: "monospace" }}
                />
              )}
            </If>
            <If when={state.panel() === "message"}>
              {() => (
                <>
                  <MenuChoice
                    id="tcp-message-format"
                    label={caption("请求体格式")}
                    value={state.message().format}
                    options={messageFormatOptions}
                    change={(format) =>
                      write(() =>
                        state.message.set({ ...state.message(), format }),
                      )
                    }
                    disabled={busy()}
                    style={{
                      ...control(),
                      alignSelf: "flex-start",
                      maxWidth: "100%",
                      minWidth: 118,
                    }}
                  />
                  <Field
                    id="tcp-message-body"
                    label={caption(
                      hints[state.message().format]
                        ? "报文配置（JSON）"
                        : "请求正文",
                    )}
                    multiline
                    placeholder={hints[state.message().format] || ""}
                    value={state.message().body}
                    disabled={busy()}
                    change={(body) =>
                      write(() =>
                        state.message.set({ ...state.message(), body }),
                      )
                    }
                    style={{
                      ...control(),
                      height: compact() ? 113 : 146,
                      fontFamily: "monospace",
                    }}
                  />
                </>
              )}
            </If>
          </View>
        </View>
        <View testID="tcp-response" style={box()}>
          <View
            style={{
              ...divider(),
              ...row,
              flexWrap: compact() ? "wrap" : "nowrap",
              minWidth: 0,
            }}
          >
            <WirePanelTabs
              id="tcp-response"
              label="响应视图"
              items={responsePanels}
              active={state.response()}
              choose={state.response.set}
              inset={4}
              style={compact() ? { width: "100%" } : { flex: 1 }}
            />
            <If when={status()}>
              {(label) => (
                <View
                  accessibilityLiveRegion="polite"
                  style={{
                    ...row,
                    flexWrap: "wrap",
                    gap: 7,
                    minHeight: 29,
                    paddingHorizontal: 8,
                  }}
                >
                  <Label
                    id="tcp-status"
                    bold
                    size={12}
                    color={
                      result()?.error
                        ? colors().red
                        : result()?.partial
                          ? colors().amber
                          : colors().blue
                    }
                  >
                    {caption(label())}
                  </Label>
                  <Label size={11} color={colors().muted}>
                    {[
                      state.elapsed() === undefined
                        ? ""
                        : state.elapsed() + " ms",
                      typeof result()?.size === "number"
                        ? result()?.size + " B"
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Label>
                </View>
              )}
            </If>
          </View>
          <If when={result()?.persistenceError}>
            {(error) => (
              <Label color={colors().amber} wrap style={{ padding: 8 }}>
                {error()}
              </Label>
            )}
          </If>
          <Each of={[state.response()]} key={(key) => key}>
            {responseView}
          </Each>
        </View>
      </View>
    </Scroll>
  );
}
