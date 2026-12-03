import { View, signal, windowSize } from "nsh";
import { inferSchemaFromJSON } from "../../public/schema-inference.js";
import {
  readGraphQLNamedQueries,
  readGraphQLNamedResponse,
  prepareGraphQLNamedQueryChange,
} from "../../public/graphql-named-queries.js";
import { editResponseExample } from "../../public/response-example.js";
import { Choice, Field, Label, colors, row } from "./controls";
import { DesignTabs } from "./DesignTabs";
import { ShareWindow } from "./ShareWindow";
import type { RecordData, Workspace } from "./workspace";
import { ResultLiteral } from "./ResponseEvidence";

type Target = {
  key: string;
  name: string;
  status?: number;
  row?: RecordData;
  named?: boolean;
};
export function ResponseCapture(p: {
  w: Workspace;
  source: RecordData;
  target: Target;
  close: () => void;
}) {
  const w = p.w,
    request = w.current()!,
    owner = w.project()!.id,
    source = p.source,
    t = p.target;
  const named = t.named,
    prior = named ? readGraphQLNamedResponse(request, t.key) : undefined;
  const tab = signal("body"),
    detail = signal("structure"),
    error = signal(""),
    original = source.body;
  const name = signal(t.name),
    status = signal(String(t.status ?? source.status)),
    delay = signal(String(t.row?.delayMs ?? 0));
  const media = source.headers?.["content-type"],
    guessed =
      typeof media === "string" && /^[\x20-\x7e]{1,512}$/.test(media)
        ? { "content-type": media }
        : {};
  const headers = signal(JSON.stringify(t.row?.headers || guessed, null, 2)),
    body = signal(original);
  let inferred = "",
    format = "JSON";
  try {
    if (named) {
      JSON.parse(original);
      inferred = JSON.stringify(prior?.schema ?? { type: "object" }, null, 2);
    } else if (original.length <= 256 * 1024)
      inferred = JSON.stringify(inferSchemaFromJSON(original), null, 2);
  } catch {
    format = "Text";
  }
  const kind = signal(format),
    schema = signal(
      inferred || JSON.stringify(prior?.schema ?? { type: "object" }, null, 2),
    );
  if (named && format === "Text") detail.set("example");
  const owned = () =>
    w.project()?.id === owner &&
    w.current() === request &&
    w.activeResult() === source &&
    w.pane() === "apis" &&
    w.mode() === "调试" &&
    w.responseTab() === "实时响应";
  function save() {
    try {
      if (!owned() || w.running() || w.saving())
        throw Error("响应或接口已变化，请重新操作");
      if (named) {
        if (
          w.graphqlDrafts()[request.id] ||
          !readGraphQLNamedQueries(request)?.items.some(
            (item) => item.id === t.key,
          )
        )
          throw Error("GraphQL 查询已变化，请重新打开");
        const chosen =
          kind() === "JSON"
            ? schema().trim()
              ? JSON.parse(schema())
              : undefined
            : prior?.schema;
        const patch = prepareGraphQLNamedQueryChange(request, {
          type: "response",
          id: t.key,
          response: {
            format: kind(),
            body: body(),
            ...(chosen ? { schema: chosen } : {}),
          },
        });
        if (patch) w.edit(patch);
        p.close();
        return;
      }
      if (t.row) w.exampleDrafts.assertReplaceable(t.row);
      const examples = [...(request.examples || [])],
        index = t.row ? examples.indexOf(t.row) : examples.length;
      if (index < 0) throw Error("示例已变化，请重新选择");
      const example = editResponseExample(t.row || {}, {
        name: name(),
        status: Number(status()),
        delayMs: Number(delay()),
        body: body(),
        headers: JSON.parse(headers().trim() || "{}"),
      });
      examples[index] = example;
      if (
        examples.length > 1000 ||
        examples.reduce(
          (n, r) => n + new TextEncoder().encode(r.body).length,
          0,
        ) >
          8 * 1024 * 1024
      )
        throw Error("响应示例超出数量或正文容量限制");
      w.edit({ examples });
      w.exampleSelections.set(request.id, String(index));
      p.close();
      w.responseTab.set("响应示例");
    } catch (e) {
      error.set((e as Error).message);
    }
  }
  const editStyle = () => ({
    height: Math.max(100, Math.min(235, windowSize().height * 0.32)),
    fontFamily: "monospace",
  });
  return (
    <ShareWindow
      title={
        named
          ? "GraphQL 响应示例"
          : t.name + "（" + (t.status ?? source.status) + "）"
      }
      framed
      form
      width={768}
      height={550}
      close={p.close}
      submit={save}
      action="确定"
    >
      <If
        when={!named}
        else={
          <Choice
            label="示例格式"
            value={kind()}
            options={[
              { label: "JSON", value: "JSON" },
              { label: "Text", value: "Text" },
            ]}
            change={(v) => {
              kind.set(v);
              detail.set(v === "JSON" ? "structure" : "example");
            }}
          />
        }
      >
        {() => (
          <DesignTabs
            id="capture-section"
            label="响应示例配置"
            tabs={[
              ["body", "Body"],
              ["header", "Header"],
              ["settings", "期望设置"],
            ]}
            value={tab()}
            change={tab.set}
          />
        )}
      </If>
      <If when={tab() === "body"}>
        {() => (
          <View style={{ gap: 8 }}>
            <DesignTabs
              id="capture-body"
              label="响应体配置"
              tabs={
                kind() === "Text" && named
                  ? [["example", "示例"]]
                  : [
                      ["structure", "数据结构"],
                      ["example", "示例"],
                    ]
              }
              value={detail()}
              change={detail.set}
            />
            <If
              when={detail() === "structure"}
              else={
                <Field
                  label="响应内容"
                  multiline
                  value={body()}
                  change={body.set}
                  style={editStyle()}
                />
              }
            >
              {() => (
                <If
                  when={named}
                  else={
                    inferred ? (
                      <ResultLiteral value={inferred} />
                    ) : (
                      <Label color={colors().muted}>
                        此响应没有可推断的 JSON 结构。
                      </Label>
                    )
                  }
                >
                  {() => (
                    <Field
                      label="JSON 数据结构"
                      multiline
                      value={schema()}
                      change={schema.set}
                      style={editStyle()}
                    />
                  )}
                </If>
              )}
            </If>
          </View>
        )}
      </If>
      <If when={tab() === "header"}>
        {() => (
          <>
            <Label>响应头（JSON 对象）</Label>
            <Field
              label="示例响应头 JSON"
              multiline
              value={headers()}
              change={headers.set}
              style={editStyle()}
            />
          </>
        )}
      </If>
      <If when={tab() === "settings"}>
        {() => (
          <View
            style={{
              ...row,
              alignItems: "flex-start",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <View style={{ flex: 1, minWidth: 125, gap: 4 }}>
              <Label>名称</Label>
              <Field label="示例名称" value={name()} change={name.set} />
            </View>
            <View style={{ width: 90, gap: 4 }}>
              <Label>状态码</Label>
              <Field label="示例状态码" value={status()} change={status.set} />
            </View>
            <View style={{ width: 100, gap: 4 }}>
              <Label>延迟（ms）</Label>
              <Field label="示例延迟" value={delay()} change={delay.set} />
            </View>
          </View>
        )}
      </If>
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
