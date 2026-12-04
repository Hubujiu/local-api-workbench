import { Scroll, Text, View, signal, windowSize } from "nsh";
import { httpResponseHeaderRows } from "../../public/http-response-headers.js";
import { prettyResponseJSON } from "../../public/response-json.js";
import { assertionCounts } from "../../public/assertion-state.js";
import { Button, Glyph, Label, caption, colors, points, row } from "./controls";
import { adjacentTab } from "./DesignTabs";
import { StaticResponse } from "./StaticResponse";
import type { RecordData, Workspace } from "./workspace";

const cookieHeadings = [
  "Name",
  "Value",
  "Domain",
  "Path",
  "Expires",
  "HttpOnly",
  "Secure",
];
const unsentSections = [
  ["header", "Header", "未定义请求头"],
  ["query", "Query", "未定义 URL 参数"],
  ["path", "Path", "未定义路径参数"],
  ["body", "Body", "未定义请求体"],
];
export function ResultLiteral(p: { value: unknown }) {
  return (
    <Text
      style={{
        fontFamily: "monospace",
        color: colors().text,
        fontSize: points(13),
        lineHeight: points(20),
        userSelect: "text",
      }}
    >
      {typeof p.value === "string"
        ? p.value
        : (JSON.stringify(p.value, null, 2) ?? "")}
    </Text>
  );
}
function EmptyData(p: { message?: string }) {
  return (
    <View
      style={{
        minHeight: 178,
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        paddingBottom: 18,
      }}
    >
      <View style={{ opacity: 0.5 }}>
        <Glyph name="body-empty" size={50} />
      </View>
      <Label color={colors().muted}>{caption(p.message || "暂无数据")}</Label>
    </View>
  );
}
function UnsentActual(p: { w: Workspace }) {
  const w = p.w,
    request = w.current()!,
    key = w.project()!.id + "/" + request.id,
    active = signal(w.unsentSections.get(key) || "header");
  const refs = new Map<string, any>(),
    narrow = () => windowSize().width <= 760;
  function choose(id: string, focus = false) {
    w.unsentSections.set(key, id);
    active.set(id);
    if (focus) {
      refs.get(id)?.focus();
      refs.get(id)?.reveal({
        horizontal: "nearest",
        vertical: "nearest",
        animated: false,
      });
    }
  }
  return (
    <Scroll style={{ flex: 1 }}>
      <View style={{ paddingTop: narrow() ? 10 : 16 }}>
        <Label
          bold
          size={14}
          style={{ lineHeight: points(narrow() ? 18 : 22) }}
        >
          {caption("请求URL")}
        </Label>
        <View
          style={{
            ...row,
            gap: 8,
            minHeight: narrow() ? 18 : 22,
            marginTop: narrow() ? 4 : 10,
            marginBottom: narrow() ? 10 : 39,
          }}
        >
          <If
            when={[
              "GET",
              "POST",
              "PUT",
              "PATCH",
              "DELETE",
              "HEAD",
              "OPTIONS",
            ].includes(w.current()?.method)}
          >
            {() => (
              <Label
                bold
                size={11}
                color={
                  w.current()!.method === "POST"
                    ? colors().amber
                    : colors().blue
                }
              >
                {w.current()!.method}
              </Label>
            )}
          </If>
          <Label size={12} color={colors().muted}>
            {caption("未发送")}
          </Label>
        </View>
        <Label
          bold
          size={14}
          style={{ lineHeight: points(narrow() ? 18 : 22) }}
        >
          {caption("请求参数")}
        </Label>
        <Scroll
          horizontal
          scrollbar={false}
          style={{ height: narrow() ? 36 : 43, marginTop: 2 }}
        >
          <View
            role="tablist"
            accessibilityLabel="实际请求参数"
            style={{ ...row, height: "100%", gap: narrow() ? 4 : 12 }}
          >
            <Each of={unsentSections} key={(v) => v[0]}>
              {(tab) => (
                <Button
                  id={"unsent-" + tab()[0]}
                  role="tab"
                  label={tab()[1]}
                  selected={active() === tab()[0]}
                  tabStop={active() === tab()[0]}
                  bind={(v) => refs.set(tab()[0], v)}
                  onPress={() => choose(tab()[0], true)}
                  onKey={(k) => {
                    const id = adjacentTab(
                      unsentSections.map((v) => v[0]),
                      tab()[0],
                      k,
                    );
                    if (id) choose(id, true);
                  }}
                  style={{
                    height: "100%",
                    minWidth: narrow() ? 42 : 48,
                    paddingHorizontal: narrow() ? 5 : 7,
                    borderRadius: 0,
                    backgroundColor: "transparent",
                    borderBottomWidth: 2,
                    borderBottomColor:
                      active() === tab()[0] ? colors().blue : "transparent",
                  }}
                />
              )}
            </Each>
          </View>
        </Scroll>
        <View
          role="tabpanel"
          focusable
          accessibilityLabel={unsentSections.find((v) => v[0] === active())![1]}
          style={{
            borderWidth: 1,
            borderColor: colors().line,
            borderRadius: 3,
          }}
          focusVisibleStyle={{ outlineWidth: 2, outlineColor: colors().blue }}
        >
          <EmptyData
            message={unsentSections.find((v) => v[0] === active())![2]}
          />
          <If when={active() === "body"}>
            {() => (
              <Label
                color={colors().muted}
                style={{ position: "absolute", left: 10, top: 8 }}
              >
                {caption("类型:")}
              </Label>
            )}
          </If>
        </View>
      </View>
    </Scroll>
  );
}
function UnsentTable(p: { cookie: boolean }) {
  const width = signal(600);
  return (
    <Scroll style={{ flex: 1 }}>
      <View
        onLayout={(e) => width.set(e.bounds.size.width)}
        style={{
          borderWidth: 1,
          borderColor: colors().line,
          borderRadius: 3,
          marginTop: 12,
        }}
      >
        <If when={p.cookie} else={<EmptyData />}>
          {() => (
            <Scroll
              horizontal
              focusable
              accessibilityLabel="响应 Cookie 表格滚动区"
            >
              <View
                role="table"
                accessibilityLabel="响应 Cookie"
                style={{ width: Math.max(560, width() - 2) }}
              >
                <View
                  role="row"
                  style={{
                    ...row,
                    height: 37,
                    borderBottomWidth: 1,
                    borderColor: colors().line,
                  }}
                >
                  <Each of={cookieHeadings}>
                    {(item) => (
                      <View
                        role="columnheader"
                        style={{
                          flex: item() === "Secure" ? 2 : 3,
                          paddingHorizontal: 8,
                        }}
                      >
                        <Label color={colors().muted}>{item()}</Label>
                      </View>
                    )}
                  </Each>
                </View>
                <EmptyData />
              </View>
            </Scroll>
          )}
        </If>
      </View>
    </Scroll>
  );
}
function Headers(p: { rows: string[][] }) {
  const width = () => (windowSize().width <= 760 ? "38%" : "25%");
  function pair(v: string[], heading = false) {
    return (
      <View
        role="row"
        style={{
          ...row,
          minHeight: 37,
          paddingVertical: 7,
          borderBottomWidth: 1,
          borderColor: colors().line,
        }}
      >
        <Each of={v}>
          {(t, i) => (
            <View
              role={heading ? "columnheader" : "cell"}
              style={{
                ...(i() === 0 ? { width: width() } : { flex: 1 }),
                paddingHorizontal: 8,
                minWidth: 0,
              }}
            >
              <Label
                wrap
                color={heading ? colors().muted : colors().text}
                style={{ userSelect: "text" }}
              >
                {t()}
              </Label>
            </View>
          )}
        </Each>
      </View>
    );
  }
  return (
    <View
      role="table"
      accessibilityLabel="网络响应头"
      style={{
        borderWidth: 1,
        borderBottomWidth: 0,
        borderColor: colors().line,
        borderRadius: 3,
        marginTop: 12,
      }}
    >
      {pair([caption("参数名"), caption("参数值")], true)}
      <Each of={p.rows}>{(v) => pair(v())}</Each>
      <If when={!p.rows.length}>
        {() => (
          <Label color={colors().muted} style={{ padding: 8 }}>
            {caption("暂无响应头")}
          </Label>
        )}
      </If>
    </View>
  );
}
export function PendingResponse(p: { w: Workspace; section: string }) {
  const w = p.w;
  if (!w.running()) {
    if (p.section === "实际请求" && w.current()?.graphqlEditorVersion !== 1)
      return <UnsentActual w={w} />;
    if (p.section === "响应头" || p.section === "Cookie")
      return <UnsentTable cookie={p.section === "Cookie"} />;
  }
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: 13,
      }}
    >
      <View
        style={{
          width: 88,
          height: 88,
          borderRadius: 44,
          backgroundImage:
            "radial-gradient(circle, " +
            colors().blue +
            "20 0%, " +
            colors().blue +
            "0b 52%, transparent 74%)",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Glyph name="rocket" size={52} color={colors().blue} />
      </View>
      <Label color={colors().secondary}>
        {caption("输入 URL 后点击发送获取响应结果")}
      </Label>
      <Label color={colors().muted} size={11}>
        {globalThis.process?.platform === "darwin"
          ? "⌘ + Enter 发送请求 · ⌘ + S 保存接口"
          : caption("Ctrl + Enter 发送请求 · Ctrl + S 保存接口")}
      </Label>
    </View>
  );
}
export function ResponseEvidence(p: {
  w: Workspace;
  result: RecordData;
  section: string;
}) {
  const w = p.w,
    r = p.result,
    section = p.section,
    headers = httpResponseHeaderRows(r);
  async function download() {
    if (w.activeResult() !== r || typeof r.rawBodyBase64 !== "string") return;
    const bytes = Uint8Array.from(atob(r.rawBodyBase64), (ch) =>
      ch.charCodeAt(0),
    );
    if (!w.desktop?.saveFile) throw Error("桌面保存服务不可用");
    await w.desktop.saveFile(
      "response.bin",
      new Blob([bytes], { type: "application/octet-stream" }),
    );
  }
  const data = () =>
    (
      ({
        响应头: r.headers,
        Cookie: r.headers?.["set-cookie"] ?? [],
        实际请求: r.request,
        控制台: r.logs,
        提取变量: r.extracted,
        脚本子请求: r.subrequests,
      }) as RecordData
    )[section];
  const counts = () => assertionCounts(r.assertions);
  function content() {
    if (section === "响应头" && headers) return <Headers rows={headers} />;
    if (section === "断言结果")
      return (
        <View style={{ gap: 10 }}>
          <Label wrap>
            {caption("通过")} {counts().passed} · {caption("失败")}{" "}
            {counts().failed} · {caption("跳过")} {counts().skipped}
            （跳过项未执行，不计为通过）
          </Label>
          <ResultLiteral value={r.assertions || []} />
        </View>
      );
    if (section === "可视化")
      return typeof r.visualization === "string" ? (
        <View style={{ gap: 8 }}>
          <Label wrap color={colors().muted}>
            隔离静态预览：不执行脚本、不加载外部资源、不打开链接。可用
            apt.visualizer.set(template, data)。
          </Label>
          <StaticResponse source={r.visualization} />
        </View>
      ) : (
        <Label wrap color={colors().muted}>
          后置脚本调用 apt.visualizer.set(template, data) 后在此预览；支持
          Handlebars 表格、列表；采用内置样式。
        </Label>
      );
    if (section === "脚本视图")
      return r.scriptResponse ? (
        <View style={{ gap: 12 }}>
          <Label wrap color={colors().muted}>
            脚本处理视图，不改写网络响应、预设断言或最终成功状态。Header、耗时和大小仍属于原始网络响应。
          </Label>
          <Label>
            处理状态：{r.scriptResponse.status ?? r.status} · 网络状态：
            {r.status}
          </Label>
          <ResultLiteral value={r.scriptResponse.body ?? r.body ?? ""} />
        </View>
      ) : (
        <Label wrap color={colors().muted}>
          后置脚本可用 pm.response.setBody(value) / setCode(code)
          创建处理视图；不改写原始网络证据。
        </Label>
      );
    return (
      <ResultLiteral
        value={
          section === "实时响应"
            ? typeof r.body === "string"
              ? (prettyResponseJSON(r.body) ?? r.body)
              : r.body
            : data()
        }
      />
    );
  }
  return (
    <Scroll style={{ flex: 1 }}>
      <View
        style={{
          gap: 10,
          paddingTop: section === "响应头" ? 0 : 12,
          paddingBottom: 12,
        }}
      >
        <If when={!!r.error}>
          {() => (
            <Label wrap color={colors().red}>
              {r.error}
            </Label>
          )}
        </If>
        <If when={typeof r.rawBodyBase64 === "string"}>
          {() => (
            <Button
              outline
              label="下载原始二进制响应"
              style={{ alignSelf: "flex-start" }}
              onPress={() => w.act(download)}
            />
          )}
        </If>
        <If when={r.codecError}>
          {() => (
            <Label wrap color={colors().muted}>
              解码失败，以下为 Base64：{r.codecError}
            </Label>
          )}
        </If>
        {content()}
      </View>
    </Scroll>
  );
}
