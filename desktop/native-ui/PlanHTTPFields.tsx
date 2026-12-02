import { Picker, View, cleanup, signal, windowSize, type JSX } from "nsh";
import { scriptDialectNotice } from "../../public/script-dialect-model.js";
import { Button, Choice, Field, Label, colors, options, row } from "./controls";
import { AuthScope } from "./ProjectParameters";
import { ShareCheck } from "./SharePicker";
import { dynamicFields, type HTTPForm } from "./plan-http-form";
import type { RecordData } from "./workspace";

function Section(p: {
  label: string;
  open?: boolean;
  children: () => JSX.Element;
}) {
  const open = signal(!!p.open);
  return (
    <View
      style={{
        gap: 5,
        borderBottomWidth: 1,
        borderColor: colors().line,
        paddingBottom: 5,
      }}
    >
      <Button
        label={p.label}
        expanded={open()}
        icon={open() ? "chevron-down" : "chevron-right"}
        style={{ justifyContent: "flex-start", paddingHorizontal: 0 }}
        onPress={() => open.set(!open())}
      />
      <If when={open()}>{p.children}</If>
    </View>
  );
}
function Line(p: {
  label: string;
  value: any;
  change: (v: string) => void;
  values?: string[];
  long?: boolean;
  secret?: boolean;
  bind?: (v: any) => void;
}) {
  return (
    <View style={{ gap: 5 }}>
      <Label color={colors().secondary}>{p.label}</Label>
      <If
        when={p.values}
        else={
          <Field
            label={p.label}
            bind={p.bind}
            value={String(p.value ?? "")}
            change={p.change}
            multiline={p.long}
            secret={p.secret}
            style={{
              height: p.long ? 82 : 32,
              fontFamily: p.long ? "monospace" : undefined,
            }}
          />
        }
      >
        {() => (
          <Choice
            label={p.label}
            value={String(p.value ?? "")}
            options={options(p.values!)}
            change={p.change}
            style={{
              justifyContent: "flex-start",
              borderWidth: 1,
              borderColor: colors().edge,
            }}
          />
        )}
      </If>
    </View>
  );
}
export function DynamicFields(p: {
  value: RecordData;
  change: (next: RecordData) => void;
}) {
  const set = (key: string, value: any) =>
    p.change({ ...p.value, [key]: value });
  return (
    <View style={{ gap: 7 }}>
      <View style={row}>
        <ShareCheck
          label="启用动态值"
          on={!!p.value.enabled}
          change={() => set("enabled", !p.value.enabled)}
        />
        <Label>启用动态值</Label>
      </View>
      <If when={p.value.enabled}>
        {() => (
          <View style={{ gap: 7 }}>
            <Line
              label="动态值来源"
              value={p.value.source}
              values={[
                "fixed",
                "variable",
                "mock",
                "apipost-function",
                "apipost-header-function",
                "apipost-form-function",
                "apipost-body-function",
              ]}
              change={(v) => set("source", v)}
            />
            <Line
              label="固定 JSON / 变量名 / Mock 表达式"
              long
              value={p.value.value}
              change={(v) => set("value", v)}
            />
            <Line
              label="依次处理函数（逗号分隔）"
              value={p.value.functions}
              change={(v) => set("functions", v)}
            />
            <If when={p.value.source === "mock"}>
              {() => (
                <View style={{ gap: 7 }}>
                  <Line
                    label="Mock 类型"
                    value={p.value.type}
                    values={[
                      "string",
                      "integer",
                      "number",
                      "boolean",
                      "object",
                      "array",
                    ]}
                    change={(v) => set("type", v)}
                  />
                  <Line
                    label="Mock 种子"
                    value={p.value.seed}
                    change={(v) => set("seed", v)}
                  />
                </View>
              )}
            </If>
          </View>
        )}
      </If>
    </View>
  );
}
function Pairs(p: { f: HTTPForm; group: string; label: string }) {
  const f = p.f,
    k = p.group,
    busy = signal(""),
    error = signal("");
  let mounted = true,
    generation = 0;
  cleanup(() => {
    mounted = false;
    ++generation;
  });
  async function pick(r: RecordData) {
    const token = ++generation,
      owns = () =>
        mounted &&
        token === generation &&
        f.rows(k).some((v) => v.keyId === r.keyId && v.type === "file");
    busy.set(r.keyId);
    error.set("");
    try {
      const [file] = await Picker.pickFiles({
        multiple: false,
        maxSize: 6 * 1024 * 1024,
      });
      if (!file || !owns()) return;
      if (file.status === "tooLarge") throw Error("文件不能超过 6 MiB");
      if (!file.file) throw Error("未能读取文件");
      const bytes = new Uint8Array(await file.file.arrayBuffer());
      if (!owns()) return;
      let data = "";
      for (let i = 0; i < bytes.length; i += 8192)
        data += String.fromCharCode(...bytes.subarray(i, i + 8192));
      f.patch(k, r.keyId, {
        filename: file.file.name,
        value: btoa(data),
        requiresFile: false,
      });
    } catch (e) {
      if (owns()) error.set((e as Error).message);
    } finally {
      if (mounted && generation === token) busy.set("");
    }
  }
  return (
    <Section label={p.label}>
      {() => (
        <View style={{ gap: 7 }}>
          <Each of={f.rows(k)} key={(r) => r.keyId}>
            {(r) => {
              const update = (key: string, val: any) =>
                f.patch(k, r().keyId, { [key]: val });
              return (
                <View style={{ gap: 4, paddingBottom: 5 }}>
                  <View
                    style={{
                      ...row,
                      flexWrap: windowSize().width < 590 ? "wrap" : "nowrap",
                      gap: 5,
                    }}
                  >
                    <ShareCheck
                      label={"启用 " + p.label + " 参数"}
                      on={r().enabled}
                      change={() => update("enabled", !r().enabled)}
                    />
                    <Field
                      label={p.label + " 参数名"}
                      placeholder="参数名"
                      value={r().key}
                      change={(v) => update("key", v)}
                      style={{ flex: 1, minWidth: 65 }}
                    />
                    <If when={k === "form"}>
                      {() => (
                        <Choice
                          label="表单类型"
                          value={r().type}
                          options={[
                            { value: "text", label: "文本" },
                            { value: "file", label: "文件" },
                          ]}
                          change={(type) => {
                            ++generation;
                            busy.set("");
                            f.patch(k, r().keyId, {
                              type,
                              value: "",
                              filename: "",
                              requiresFile: type === "file",
                            });
                          }}
                        />
                      )}
                    </If>
                    <If
                      when={k === "form" && r().type === "file"}
                      else={
                        <Field
                          id={"plan-" + k + "-value-" + r().index}
                          label={p.label + " 参数值"}
                          placeholder="参数值"
                          value={r().value}
                          change={(v) => update("value", v)}
                          style={{ flex: 1, minWidth: 64 }}
                        />
                      }
                    >
                      {() => (
                        <Button
                          title="选择表单文件"
                          label={
                            busy() === r().keyId
                              ? "读取中…"
                              : r().filename || "选择文件"
                          }
                          disabled={!!busy()}
                          onPress={() => void pick(r())}
                        />
                      )}
                    </If>
                    <Button
                      icon="close"
                      title={"移除 " + p.label + " 参数"}
                      onPress={() => f.remove(k, r().keyId)}
                    />
                  </View>
                  <Section label="动态值">
                    {() => (
                      <DynamicFields
                        value={r().dynamic}
                        change={(v) => update("dynamic", v)}
                      />
                    )}
                  </Section>
                </View>
              );
            }}
          </Each>
          <Button
            label={k === "form" ? "添加表单字段" : "添加 " + p.label + " 参数"}
            outline
            style={{ alignSelf: "flex-start" }}
            onPress={() => f.add(k)}
          />
          <If when={!!error()}>
            {() => (
              <Label wrap color={colors().red}>
                {error()}
              </Label>
            )}
          </If>
        </View>
      )}
    </Section>
  );
}
function Rules(p: { f: HTTPForm; kind: "assertions" | "extract" }) {
  const f = p.f,
    k = p.kind,
    assert = k === "assertions";
  return (
    <Section label={assert ? "断言" : "变量提取"}>
      {() => (
        <View style={{ gap: 8 }}>
          <Each of={f.rows(k)} key={(r) => r.keyId}>
            {(r) => {
              const field = (key: string, label: string, values?: string[]) => (
                <Line
                  label={label}
                  value={r()[key]}
                  values={values}
                  change={(v) => f.patch(k, r().keyId, { [key]: v })}
                />
              );
              return (
                <View
                  style={{
                    gap: 6,
                    padding: 7,
                    borderWidth: 1,
                    borderColor: colors().line,
                    borderRadius: 4,
                  }}
                >
                  {assert ? (
                    <View style={{ gap: 5 }}>
                      {field("target", "断言目标")}
                      {field("op", "操作", [
                        "eq",
                        "neq",
                        "contains",
                        "exists",
                        "lt",
                        "gt",
                      ])}
                      {field("value", "预期值（JSON 或文本）")}
                    </View>
                  ) : (
                    <View style={{ gap: 5 }}>
                      {field("name", "变量名")}
                      {field("scope", "作用域", [
                        "runtime",
                        "local",
                        "environment",
                        "global",
                      ])}
                      {field("source", "提取来源", [
                        "json",
                        "header",
                        "cookie",
                        "duration",
                        "text",
                        "regex",
                        "xml",
                      ])}
                      {field("path", "路径 / Header / XPath")}
                      {field("group", "捕获组")}
                    </View>
                  )}
                  <Button
                    label="移除规则"
                    onPress={() => f.remove(k, r().keyId)}
                  />
                </View>
              );
            }}
          </Each>
          <Button
            outline
            label={assert ? "添加断言" : "添加提取"}
            style={{ alignSelf: "flex-start" }}
            onPress={() => f.add(k)}
          />
        </View>
      )}
    </Section>
  );
}
export function PlanHTTPFields(p: { f: HTTPForm }) {
  const f = p.f;
  let editor: any;
  const field = (
    k: string,
    label: string,
    fallback = "",
    values?: string[],
    long = false,
  ) => (
    <Line
      label={label}
      value={f.field(k, fallback)}
      values={values}
      long={long}
      change={(v) => f.set(k, v)}
    />
  );
  return (
    <View style={{ gap: 9 }}>
      <Label wrap color={colors().muted}>
        仅编辑此步骤快照。变量使用 {"{{name}}"}。
      </Label>
      {field("name", "步骤名称")}
      {field("method", "快照请求方法", "GET", [
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "HEAD",
        "OPTIONS",
      ])}
      {field("url", "快照请求 URL")}
      <Each
        of={[
          ["headers", "Header"],
          ["query", "Query"],
          ["path", "Path"],
          ["cookies", "Cookie"],
        ]}
      >
        {(v) => <Pairs f={f} group={v()[0]} label={v()[1]} />}
      </Each>
      <Section label="请求体" open>
        {() => (
          <View style={{ gap: 8 }}>
            {field("bodyType", "Body 类型", "none", [
              "none",
              "json",
              "raw",
              "form-data",
              "urlencoded",
              "binary",
              "msgpack",
            ])}
            <Line
              label="快照请求体"
              long
              bind={(v) => (editor = v)}
              value={f.field("body", "")}
              change={(v) => f.set("body", v)}
            />
            <Section label="Raw Body 动态值">
              {() => (
                <View style={{ gap: 8 }}>
                  <Each of={Object.keys(f.body())} key={(id) => id}>
                    {(id) => {
                      const token = () => "{{@value:" + id() + "}}",
                        set = (v: RecordData) =>
                          f.bodyValues({ ...f.body(), [id()]: v });
                      return (
                        <View style={{ gap: 5 }}>
                          <Label wrap>{token()}</Label>
                          <Line
                            label="输出格式"
                            values={["json", "text"]}
                            value={f.body()[id()].format}
                            change={(v) =>
                              set({ ...f.body()[id()], format: v })
                            }
                          />
                          <DynamicFields value={f.body()[id()]} change={set} />
                          <View style={{ ...row, gap: 5, flexWrap: "wrap" }}>
                            <Button
                              label="插入正文光标处"
                              onPress={() => {
                                editor?.focus();
                                editor?.insertText(token());
                              }}
                            />
                            <Button
                              label="移除定义和占位符"
                              onPress={() => {
                                const next = { ...f.body() };
                                delete next[id()];
                                f.bodyValues(next);
                                f.set(
                                  "body",
                                  f.field("body", "").split(token()).join(""),
                                );
                              }}
                            />
                          </View>
                        </View>
                      );
                    }}
                  </Each>
                  <Button
                    label="添加 Body 动态值"
                    disabled={Object.keys(f.body()).length >= 100}
                    onPress={() =>
                      f.bodyValues({
                        ...f.body(),
                        [crypto.randomUUID()]: dynamicFields({
                          source: "fixed",
                          value: null,
                          format: "json",
                        }),
                      })
                    }
                  />
                </View>
              )}
            </Section>
            <Pairs
              f={f}
              group="form"
              label="表单字段（form-data / urlencoded）"
            />
          </View>
        )}
      </Section>
      <Section label="连接与证书">
        {() => (
          <View style={{ gap: 7 }}>
            {field("timeout", "超时（100–60000 ms）", "15000")}
            {field("httpVersion", "协议版本", "1.1", ["1.1", "2"])}
            {field("proxy", "HTTP/HTTPS 代理")}
            <Each
              of={[
                ["ca", "自定义 CA（PEM）"],
                ["proxyCa", "HTTPS 代理 CA（PEM）"],
                ["cert", "客户端证书（PEM）"],
                ["key", "客户端私钥（PEM）"],
                ["passphrase", "私钥口令"],
              ]}
            >
              {(v) => (
                <Line
                  label={v()[1]}
                  long={v()[0] !== "passphrase"}
                  secret={["key", "passphrase"].includes(v()[0])}
                  value={f.field("tls", {})[v()[0]] || ""}
                  change={(text) =>
                    f.set("tls", { ...f.field("tls", {}), [v()[0]]: text })
                  }
                />
              )}
            </Each>
          </View>
        )}
      </Section>
      <Section label="认证">
        {() => (
          <AuthScope
            value={f.field("auth", { type: "none" })}
            change={(v) => f.set("auth", v)}
          />
        )}
      </Section>
      <Rules f={f} kind="assertions" />
      <Rules f={f} kind="extract" />
      <Section label="本步骤脚本">
        {() => (
          <View style={{ gap: 7 }}>
            {field("scriptDialect", "脚本兼容模式", "legacy", [
              "legacy",
              "apipost8",
            ])}
            <Label wrap color={colors().muted}>
              {scriptDialectNotice}
            </Label>
            {field("beforeScript", "前置脚本（隔离 VM）", "", undefined, true)}
            {field("afterScript", "后置脚本（隔离 VM）", "", undefined, true)}
          </View>
        )}
      </Section>
    </View>
  );
}
