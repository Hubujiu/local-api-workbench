import { Scroll, View, windowSize } from "nsh";
import { TextView } from "nsh/base";
import {
  documentationParameterRows,
  documentationResponses,
  exampleDescription,
  hasSchema,
} from "../../public/request-documentation-model.js";
import { Button, Label, caption, colors, row } from "./controls";
import type { RecordData, Workspace } from "./workspace";

const text = (template: string, values?: RecordData) =>
  caption(template).replace(/\{(\w+)\}/g, (match, key) =>
    values && Object.hasOwn(values, key) ? String(values[key]) : match,
  );
const parameterHeadings = [
  "参数",
  "示例",
  "类型 / 必填 / Schema",
  "状态",
  "说明",
];
function Table(p: { headings: string[]; rows: (string | number)[][] }) {
  const widths = () =>
    p.headings.length === 2 ? [0.3, 0.7] : [0.16, 0.34, 0.24, 0.08, 0.18];
  const width = () =>
    Math.max(p.headings.length === 2 ? 280 : 720, windowSize().width - 142);
  function entry(cells: (string | number)[], heading: boolean) {
    return (
      <View
        style={{
          flexDirection: "row",
          backgroundColor: heading ? colors().subtle : colors().bg,
          borderBottomWidth: 1,
          borderColor: colors().line,
        }}
      >
        <Each of={cells}>
          {(value, i) => (
            <View
              style={{ width: Math.floor(width() * widths()[i()]), padding: 8 }}
            >
              <Label wrap bold={heading} style={{ userSelect: "text" }}>
                {String(value() ?? "")}
              </Label>
            </View>
          )}
        </Each>
      </View>
    );
  }
  return (
    <Scroll
      horizontal
      accessibilityLabel="参数表，可横向滚动"
      style={{ minHeight: 0 }}
    >
      <View style={{ width: width() }}>
        {entry(p.headings.map(caption), true)}
        <Each of={p.rows}>{(cells) => entry(cells(), false)}</Each>
      </View>
    </Scroll>
  );
}
function Literal(p: { value: unknown }) {
  return (
    <Label
      wrap
      size={12}
      style={{
        userSelect: "text",
        fontFamily: "monospace",
        lineHeight: 19.2,
        padding: 14,
      }}
    >
      {typeof p.value === "string"
        ? p.value
        : (JSON.stringify(p.value, null, 2) ?? "")}
    </Label>
  );
}
function Markdown(p: { value: string }) {
  return (
    <TextView
      markdown={p.value}
      options={{ html: false }}
      selectable
      links="report"
      styles={{ root: { color: colors().text, fontSize: 13, lineHeight: 22 } }}
      style={{ marginTop: 13 }}
    />
  );
}
function DocHeading(p: { value: string }) {
  return (
    <Label bold style={{ lineHeight: 23, marginVertical: 17 }}>
      {p.value}
    </Label>
  );
}
function RequestDetails(p: { req: RecordData }) {
  const req = p.req;
  const response = documentationResponses(req);
  const examples: RecordData[] = req.examples || [];
  return (
    <View style={{ gap: 0 }}>
      <If when={req.scriptURLMode === "sdk"}>
        {() => (
          <Label wrap>
            {caption(
              "SDK URL对象模式：脚本可修改URL集合；此处展示请求定义，不是执行后的请求。cURL仅支持无前置脚本或操作的请求定义；OpenAPI仅支持无前置处理、无运行时状态的静态URL定义；Path须为一一对应的完整命名段，Query名称须唯一；其余请使用项目备份。",
            )}
          </Label>
        )}
      </If>
      <If when={req.queryAddEqual === false}>
        {() => (
          <Label wrap>
            {caption("空值 Query 参数不添加等号；URL 中已有查询保持原样。")}
          </Label>
        )}
      </If>
      <If when={["apipost", "apipost-name"].includes(req.cookieEncoding)}>
        {() => (
          <Label wrap>
            {text(
              "Cookie参数编码：{parts}避免重复编码；不改写显式Cookie请求头或Cookie管理器内容。",
              {
                parts: caption(
                  req.cookieEncoding === "apipost" ? "名称和值" : "仅名称",
                ),
              },
            )}
          </Label>
        )}
      </If>
      <Each
        of={[
          ["query", "Query 参数"],
          ["path", "Path 参数"],
          ["headers", "Header 参数"],
        ].filter(([key]) => req[key]?.length)}
      >
        {(g) => (
          <View style={{ gap: 0 }}>
            <DocHeading value={caption(g()[1])} />
            <Table
              headings={parameterHeadings}
              rows={documentationParameterRows(req[g()[0]], false, text)}
            />
          </View>
        )}
      </Each>
      <If when={req.bodyType && req.bodyType !== "none"}>
        {() => (
          <View style={{ gap: 0 }}>
            <DocHeading value={caption("请求体") + " · " + req.bodyType} />
            <If
              when={["form-data", "urlencoded"].includes(req.bodyType)}
              else={<Literal value={req.body} />}
            >
              {() =>
                req.form?.length ? (
                  <Table
                    headings={parameterHeadings}
                    rows={documentationParameterRows(req.form, true, text)}
                  />
                ) : (
                  <Label style={{ lineHeight: 23 }} color={colors().muted}>
                    {caption("无表单项")}
                  </Label>
                )
              }
            </If>
          </View>
        )}
      </If>
      <If when={hasSchema(req.schema)}>
        {() => (
          <View style={{ gap: 0 }}>
            <DocHeading value={caption("请求结构")} />
            <Literal value={req.schema} />
          </View>
        )}
      </If>
      <DocHeading value={caption("响应定义")} />
      <If
        when={Array.isArray(response) ? !!response.length : !!response}
        else={
          <Label style={{ lineHeight: 23 }} color={colors().muted}>
            {caption("未配置响应结构")}
          </Label>
        }
      >
        {() => <Literal value={response} />}
      </If>
      <Each of={examples}>
        {(e) => (
          <View style={{ gap: 0 }}>
            <DocHeading value={(e().name || "") + " · " + (e().status ?? "")} />
            <If when={!!exampleDescription(req, e())}>
              {() => <Label wrap>{exampleDescription(req, e())}</Label>}
            </If>
            <If when={!!Object.keys(e().headers || {}).length}>
              {() => (
                <View style={{ gap: 4 }}>
                  <Label>{caption("示例响应 Header")}</Label>
                  <Literal value={e().headers} />
                </View>
              )}
            </If>
            <If when={e().delayMs !== undefined}>
              {() => (
                <Label>
                  {text("Mock 延迟：{ms} ms（非服务时延保证）", {
                    ms: e().delayMs,
                  })}
                </Label>
              )}
            </If>
            <Literal value={e().body ?? ""} />
          </View>
        )}
      </Each>
    </View>
  );
}
export function DocumentationPreview(p: {
  w: Workspace;
  project: RecordData;
  close: () => void;
  exportDocs: () => void;
}) {
  const docs: RecordData[] = (p.project.documents || []).filter(
    (d: RecordData) => !d.deletedAt,
  );
  const requests: RecordData[] = (p.project.requests || []).filter(
    (d: RecordData) => !d.deletedAt,
  );
  const codes: RecordData[] = p.project.settings?.statusCodes || [];
  const card = () => ({
    gap: 0,
    padding: 18,
    borderWidth: 1,
    borderRadius: 8,
    borderColor: colors().line,
    backgroundColor: colors().bg,
  });
  return (
    <Scroll
      testID="document-preview-scroll"
      style={{ flex: 1, minHeight: 0, backgroundColor: colors().bg }}
    >
      <View style={{ padding: windowSize().width < 680 ? 14 : 25, gap: 14 }}>
        <View
          style={{
            ...row,
            minHeight: 41,
            marginBottom: 9,
            flexWrap: "wrap",
            gap: 6,
          }}
        >
          <Label
            id="share-preview-heading"
            bold
            size={23}
            style={{ flexGrow: 1 }}
          >
            {caption("项目文档")}
          </Label>
          <Button
            label={caption("返回分享")}
            outline
            style={{ height: 35, paddingHorizontal: 12 }}
            onPress={p.close}
          />
          <Button
            label={caption("导出文档")}
            primary
            style={{ height: 35, paddingHorizontal: 12 }}
            onPress={p.exportDocs}
          />
        </View>
        <If when={codes.length}>
          {() => (
            <View style={card()}>
              <Label bold size={16}>
                {caption("状态码 / 错误码")}
              </Label>
              <Table
                headings={["代码", "说明"]}
                rows={codes.map((c) => [c.code, c.label])}
              />
            </View>
          )}
        </If>
        <Each of={docs} key={(d) => d.id}>
          {(d) => (
            <View style={card()}>
              <View style={{ ...row, gap: 6 }}>
                <Label wrap bold size={14} style={{ flex: 1, lineHeight: 25 }}>
                  {d().title}
                </Label>
                <Button
                  label={caption("在 APIs 中打开")}
                  onPress={() => {
                    p.w.documentId.set(d().id);
                    p.w.pane.set("docs");
                  }}
                />
              </View>
              <Markdown value={d().content || ""} />
            </View>
          )}
        </Each>
        <Each of={requests} key={(r) => r.id}>
          {(r) => (
            <View style={card()}>
              <View
                style={{
                  ...row,
                  minHeight: 37,
                  alignItems: "flex-start",
                  gap: 10,
                }}
              >
                <Label
                  bold
                  size={10}
                  style={{
                    lineHeight: 18,
                    marginTop: 9,
                    fontFamily: "monospace",
                  }}
                  color={
                    r().method === "POST"
                      ? colors().amber
                      : r().method === "GET"
                        ? colors().green
                        : r().method === "DELETE"
                          ? colors().red
                          : colors().blue
                  }
                >
                  {r().method}
                </Label>
                <Label wrap bold size={14} style={{ flex: 1, lineHeight: 25 }}>
                  {r().name}
                </Label>
              </View>
              <Literal value={r().url} />
              <Markdown value={r().description || caption("暂无描述")} />
              <RequestDetails req={r()} />
            </View>
          )}
        </Each>
        <If when={!docs.length && !requests.length}>
          {() => (
            <Label color={colors().muted}>
              {caption("创建接口后自动生成文档")}
            </Label>
          )}
        </If>
      </View>
    </Scroll>
  );
}
