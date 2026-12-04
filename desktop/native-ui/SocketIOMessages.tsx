import { Scroll, View, cleanup, signal, windowSize } from "nsh";
import { AlertDialog, Checkbox } from "nsh/base";
import {
  Glyph,
  Button,
  Choice,
  Field,
  Label,
  colors,
  row,
  options,
} from "./controls";

import { ProjectDialog } from "./ProjectDialog";
import { validateSocketIOExampleSchema } from "../../public/socketio-example-schema.js";
import { prettyResponseJSON } from "../../public/response-json.js";
import type { Wire } from "./Protocols";
import type { SocketMessage } from "./socketio";
import type { Workspace } from "./workspace";

export function SocketIOMessages(p: {
  tab: Wire;
  w: Workspace;
  locked: boolean;
  canSend: boolean;
  send: () => void;
  edit: (k: string, v: string | boolean) => void;
}) {
  const socket = p.tab.socket!,
    s = socket.snapshot,
    messages = socket.messages,
    index = socket.active,
    message = () => messages()[index()];
  const example = signal(false),
    renaming = signal(-1),
    schema = signal(""),
    schemaText = signal(""),
    generating = signal(false);
  const toolbar = {
    ...row,
    alignItems: "flex-end",
    gap: 8,
    flexWrap: "wrap",
  } as const;
  const mono = { fontFamily: "monospace" };
  const inputBox = () => ({
    height: 37,
    borderWidth: 1,
    borderColor: colors().edge,
    borderRadius: 5,
  });
  const narrow = () => windowSize().width < 830;
  const mark = () => p.tab.dirty.set(true);
  function change(patch: Partial<SocketMessage>) {
    messages.set(
      messages().map((m, i) => (i === index() ? { ...m, ...patch } : m)),
    );
    mark();
  }
  function select(i: number) {
    index.set(i);
    renaming.set(-1);
    mark();
  }
  function add() {
    if (messages().length >= 100) return;
    messages.set([
      ...messages(),
      { name: "消息 " + (messages().length + 1), format: "Text", body: "" },
    ]);
    select(messages().length - 1);
    renaming.set(index());
  }
  async function remove(i: number) {
    const before = messages();
    if (before.length < 2) return;
    const result = await AlertDialog.show({
      title: "删除消息",
      description: before[i].name,
      actions: [
        { id: "cancel", label: "取消", role: "cancel" },
        { id: "remove", label: "删除", role: "destructive" },
      ],
    });
    if (result.action !== "remove" || before !== messages() || !mounted) return;
    const next = before.filter((_, j) => j !== i);
    const selected = index();
    index.set(
      Math.min(next.length - 1, selected > i ? selected - 1 : selected),
    );
    messages.set(next);
    renaming.set(-1);
    mark();
  }
  let mounted = true;
  cleanup(() => {
    mounted = false;
  });
  function openSchema(where: string) {
    schemaText.set(
      JSON.stringify(
        (where === "request"
          ? message().requestSchema
          : message().response?.schema) || { type: "object" },
        null,
        2,
      ),
    );
    schema.set(where);
  }
  function updateResponse(
    fields: Partial<NonNullable<SocketMessage["response"]>>,
  ) {
    change({
      response: { format: "Text", body: "", ...message().response, ...fields },
    });
  }
  async function generate(request: boolean) {
    const before = message(),
      i = index();
    generating.set(true);
    try {
      const design = (request
        ? before.requestSchema
        : before.response?.schema) || { type: "object" };
      const { sample } = await p.w.api(
        "/projects/" + encodeURIComponent(p.tab.project) + "/sample",
        "POST",
        { schema: design, socketioExample: true },
      );
      const owns = () =>
        mounted &&
        index() === i &&
        before === message() &&
        p.w.project()?.id === p.tab.project;
      if (!owns()) return;
      const body = JSON.stringify(sample, null, 4);
      if (request) change({ body });
      else {
        const result = await AlertDialog.show({
          title: "生成响应示例",
          description: body,
          actions: [
            { id: "cancel", label: "取消", role: "cancel" },
            { id: "apply", label: "应用" },
          ],
        });
        if (result.action === "apply" && owns()) updateResponse({ body });
      }
    } finally {
      generating.set(false);
    }
  }
  return (
    <View style={{ flexDirection: narrow() ? "column" : "row", gap: 10 }}>
      <View style={{ width: narrow() ? undefined : "19.75%", gap: 6 }}>
        <Scroll
          horizontal={narrow()}
          style={{ maxHeight: narrow() ? 35 : 220 }}
        >
          <View style={{ flexDirection: narrow() ? "row" : "column", gap: 3 }}>
            <Each of={messages().map((_, i) => i)} key={(i) => i}>
              {(i) => (
                <View style={{ ...row, gap: 2 }}>
                  <If
                    when={renaming() === i()}
                    else={
                      <Button
                        label={messages()[i()]?.name}
                        selected={i() === index()}
                        disabled={p.locked}
                        style={{
                          flexGrow: 1,
                          height: 34,
                          justifyContent: "flex-start",
                          backgroundColor: "transparent",
                          borderBottomWidth: i() === index() ? 2 : 0,
                          borderColor: colors().blue,
                        }}
                        onPress={() => {
                          if (i() === index()) renaming.set(i());
                          else select(i());
                        }}
                      />
                    }
                  >
                    {() => (
                      <Field
                        label="消息名称"
                        value={messages()[i()]?.name || ""}
                        change={(v) => change({ name: v })}
                        submit={() => renaming.set(-1)}
                        style={{ flexGrow: 1, minWidth: 64 }}
                      />
                    )}
                  </If>
                  <If when={messages().length > 1}>
                    {() => (
                      <Button
                        title={"删除消息 " + messages()[i()]?.name}
                        icon="close"
                        disabled={p.locked}
                        onPress={() => p.w.act(() => remove(i()))}
                      />
                    )}
                  </If>
                </View>
              )}
            </Each>
          </View>
        </Scroll>
        <Button
          label="新增"
          icon="add"
          style={{ height: 35, borderRadius: 5 }}
          outline
          disabled={p.locked || messages().length >= 100}
          onPress={add}
        />
      </View>
      <View style={{ ...(narrow() ? {} : { flex: 1 }), gap: 6, minWidth: 0 }}>
        <Label>消息正文</Label>
        <Field
          id="socketio-body"
          label="消息"
          multiline
          disabled={p.locked}
          value={message().body}
          change={(v) => change({ body: v })}
          style={{ ...mono, height: 117 }}
        />
        <View style={toolbar}>
          <View style={{ gap: 4 }}>
            <Label>格式</Label>
            <Choice
              style={{ ...inputBox(), minWidth: 91 }}
              label="消息格式"
              value={
                ["Base64", "Hexadecimal"].includes(message().format)
                  ? "Binary"
                  : message().format
              }
              options={options(["Text", "JSON", "Binary", "参数数组"])}
              disabled={p.locked}
              change={(v) => change({ format: v === "Binary" ? "Base64" : v })}
            />
          </View>
          <If when={["Base64", "Hexadecimal"].includes(message().format)}>
            {() => (
              <View style={{ gap: 4 }}>
                <Label>二进制编码</Label>
                <Choice
                  style={inputBox()}
                  label="二进制编码"
                  value={message().format}
                  options={options(["Base64", "Hexadecimal"])}
                  disabled={p.locked}
                  change={(v) => change({ format: v })}
                />
              </View>
            )}
          </If>
          <View style={{ gap: 4, width: narrow() ? 132 : 161 }}>
            <Label>事件名</Label>
            <Field
              style={{ height: 37 }}
              label="事件"
              value={s().event}
              placeholder="默认 message"
              disabled={p.locked}
              change={(v) => p.edit("event", v)}
            />
          </View>
          <Checkbox
            accessibilityLabel="等待对端 Ack"
            checked={s().expectAck}
            disabled={p.locked}
            onChange={(e) => p.edit("expectAck", e.checked)}
            style={{
              height: 43,
              paddingHorizontal: 2,
              gap: 5,
              alignItems: "center",
              justifyContent: "flex-end",
            }}
            hitSlop={3}
            indicatorStyle={{
              height: 13,
              width: 13,
              borderWidth: 1,
              borderColor: s().expectAck ? colors().blue : colors().muted,
              borderRadius: 3,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: s().expectAck ? colors().blue : colors().bg,
            }}
            indicator={
              s().expectAck ? (
                <Glyph name="check" size={10} color="#ffffff" />
              ) : undefined
            }
            focusVisibleStyle={{
              outlineWidth: 2,
              outlineColor: colors().blue,
              borderRadius: 4,
            }}
          >
            <Label>Ack</Label>
          </Checkbox>
          <Button
            id="protocol-send"
            label="发送"
            outline
            disabled={!p.canSend}
            onPress={p.send}
            style={{ alignSelf: "flex-end", height: 35, paddingHorizontal: 12 }}
          />
        </View>
        <View style={toolbar}>
          <Button
            style={{ height: 35, paddingHorizontal: 12 }}
            label="请求数据结构"
            outline
            disabled={p.locked || message().format !== "JSON"}
            onPress={() => openSchema("request")}
          />
          <Button
            style={{ height: 35, paddingHorizontal: 12 }}
            label="从设计请求参数生成"
            outline
            disabled={p.locked || generating() || message().format !== "JSON"}
            onPress={() => p.w.act(() => generate(true))}
          />
        </View>
        <Button
          label="响应示例"
          icon={example() ? "chevron-down" : "chevron-right"}
          outline
          style={{
            height: 39,
            justifyContent: "flex-start",
            borderColor: colors().line,
            marginTop: 5,
          }}
          onPress={() => example.set(!example())}
        />
        <If when={example()}>
          {() => (
            <View style={{ gap: 6 }}>
              <View style={toolbar}>
                <Choice
                  label="示例格式"
                  value={message().response?.format || "Text"}
                  options={options(["Text", "JSON", "Binary"])}
                  disabled={p.locked}
                  change={(v) => updateResponse({ format: v })}
                />
                <Button
                  label="数据结构"
                  disabled={p.locked || message().response?.format !== "JSON"}
                  onPress={() => openSchema("response")}
                />
                <Button
                  label="生成响应示例"
                  disabled={
                    p.locked ||
                    generating() ||
                    message().response?.format !== "JSON"
                  }
                  onPress={() => p.w.act(() => generate(false))}
                />
              </View>
              <Label>响应示例正文</Label>
              <Field
                label="响应示例正文"
                multiline
                value={message().response?.body || ""}
                change={(v) => updateResponse({ body: v })}
                style={{ ...mono, height: 92 }}
              />
              <If
                when={
                  message().response?.format === "JSON" &&
                  !!message().response?.body
                }
              >
                {() => (
                  <Button
                    label="格式化 JSON"
                    onPress={() => {
                      const body = prettyResponseJSON(
                        message().response?.body || "",
                      );
                      if (body !== null) updateResponse({ body });
                    }}
                  />
                )}
              </If>
            </View>
          )}
        </If>
      </View>
      <If when={!!schema()}>
        {() => (
          <ProjectDialog
            title={schema() === "request" ? "请求数据结构" : "响应数据结构"}
            height={365}
            close={() => schema.set("")}
            save={async () => {
              const v = JSON.parse(schemaText());
              validateSocketIOExampleSchema(v);
              if (schema() === "request") change({ requestSchema: v });
              else updateResponse({ schema: v });
            }}
          >
            <Label>JSON Schema</Label>
            <Field
              label="JSON Schema"
              multiline
              value={schemaText()}
              change={schemaText.set}
              style={{ ...mono, height: 200 }}
            />
          </ProjectDialog>
        )}
      </If>
    </View>
  );
}
