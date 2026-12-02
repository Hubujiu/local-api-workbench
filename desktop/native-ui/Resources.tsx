import { Scroll, View, signal } from "nsh";
import { TextView } from "nsh/base";
import { caption, Button, Field, Glyph, Label, colors, row } from "./controls";
import { DatabaseConnection, DatabaseManager } from "./Database";
import { Directory } from "./Directory";
import { groupRecentHistory } from "../../public/recent-history-model.js";
import { saveModel } from "../../public/model-edit.js";
import type { RecordData, Workspace } from "./workspace";

type Props = { w: Workspace };
function Empty(p: { text: string }) {
  return (
    <View style={{ alignItems: "center", paddingVertical: 38, gap: 10 }}>
      <Glyph name="body-empty" size={28} />
      <Label color={colors().muted}>{p.text}</Label>
    </View>
  );
}
function Documents(p: Props) {
  const w = p.w;
  const filter = signal(""),
    preview = signal(false);
  const docs = (): RecordData[] =>
    (w.project()?.documents || []).filter((d: RecordData) => !d.deletedAt);
  const document = () => docs().find((d) => d.id === w.documentId());
  const change = (patch: RecordData) =>
    w.updateProject({
      documents: w
        .project()!
        .documents.map((d: RecordData) =>
          d.id === w.documentId() ? { ...d, ...patch } : d,
        ),
    });
  return (
    <View style={{ gap: 12 }}>
      <View style={{ ...row, gap: 10 }}>
        <Field
          label="搜索文档"
          placeholder="搜索文档"
          value={filter()}
          change={filter.set}
          style={{ flex: 1 }}
        />
        <Button
          label="新建文档"
          outline
          icon="add"
          onPress={() => {
            w.newDocument();
            preview.set(false);
          }}
        />
      </View>
      <Each
        of={docs().filter((d) =>
          d.title?.toLowerCase().includes(filter().trim().toLowerCase()),
        )}
        key={(d) => d.id}
      >
        {(d) => (
          <Button
            label={d().title}
            icon="protocol-markdown"
            selected={w.documentId() === d().id}
            style={{ justifyContent: "flex-start" }}
            onPress={() => w.documentId.set(d().id)}
          />
        )}
      </Each>
      <If
        when={document()}
        else={<Empty text={docs().length ? "选择文档" : "暂无文档"} />}
      >
        {() => (
          <View
            style={{
              gap: 10,
              paddingTop: 12,
              borderTopWidth: 1,
              borderColor: colors().line,
            }}
          >
            <Field
              label={caption("文档标题")}
              value={document()?.title || ""}
              change={(title) => change({ title })}
              style={{ fontSize: 17, fontWeight: "600" }}
            />
            <View style={{ ...row, gap: 6 }}>
              <Button
                label={caption("编辑")}
                selected={!preview()}
                onPress={() => preview.set(false)}
              />
              <Button
                label={caption("预览")}
                selected={preview()}
                onPress={() => preview.set(true)}
              />
              <View style={{ flex: 1 }} />
              <Button label="保存文档" onPress={() => w.act(w.save)} />
            </View>
            <If
              when={preview()}
              else={
                <Field
                  label={caption("Markdown 正文")}
                  multiline
                  value={document()?.content || ""}
                  change={(content) => change({ content })}
                  style={{ height: 280, fontFamily: "monospace", padding: 10 }}
                />
              }
            >
              {() => (
                <TextView
                  testID="document-preview"
                  markdown={document()?.content || ""}
                  options={{ html: false }}
                  selectable
                  links="report"
                  styles={{ root: { color: colors().text } }}
                  style={{ padding: 8 }}
                />
              )}
            </If>
          </View>
        )}
      </If>
    </View>
  );
}
function History(p: Props) {
  const w = p.w;
  const filter = signal(""),
    active = signal("");
  const entries = (): RecordData[] => w.project()?.history || [];
  const groups = () =>
    groupRecentHistory(
      entries().filter((r) =>
        String(r.name || r.request?.url || "")
          .toLowerCase()
          .includes(filter().trim().toLowerCase()),
      ),
    ) as {
      label: string;
      rows: { record: RecordData; time: { label: string } | null }[];
    }[];
  const selected = () => entries().find((r) => r.id === active());
  return (
    <View style={{ gap: 10 }}>
      <Field
        label="搜索历史"
        placeholder="搜索接口名称"
        value={filter()}
        change={filter.set}
        style={{ maxWidth: 360 }}
      />
      <Each of={groups()} key={(g) => g.label}>
        {(g) => (
          <View style={{ gap: 4 }}>
            <Label color={colors().muted}>{g().label}</Label>
            <Each of={g().rows} key={(h) => h.record.id}>
              {(h) => (
                <Button
                  title={h().record.name}
                  selected={active() === h().record.id}
                  style={{ justifyContent: "flex-start", height: 40 }}
                  onPress={() => active.set(h().record.id)}
                >
                  <Glyph name="▤" size={16} />
                  <Label color={colors().blue} size={11} bold>
                    {h().record.request?.method || ""}
                  </Label>
                  <Label style={{ flex: 1 }}>{h().record.name}</Label>
                  <Label color={colors().muted} size={11}>
                    {h().time?.label || "未记录时间"}
                  </Label>
                </Button>
              )}
            </Each>
          </View>
        )}
      </Each>
      <If when={!groups().length}>{() => <Empty text="暂无数据" />}</If>
      <If when={selected()}>
        {() => (
          <View
            style={{
              gap: 8,
              borderTopWidth: 1,
              borderColor: colors().line,
              paddingVertical: 12,
            }}
          >
            <Label size={15} bold>
              {selected()?.name}
            </Label>
            <Label wrap color={colors().secondary}>
              {selected()?.request?.method} {selected()?.request?.url}
            </Label>
            <Label color={colors().muted}>
              {selected()?.response?.status}　
              {selected()?.response?.duration ?? selected()?.durationMs} ms
            </Label>
            <Label wrap style={{ fontFamily: "monospace", userSelect: "text" }}>
              {selected()?.response?.body || selected()?.failure || ""}
            </Label>
            <If when={w.requests().some((r) => r.id === selected()?.stepId)}>
              {() => (
                <Button
                  label="打开接口"
                  outline
                  style={{ alignSelf: "flex-start" }}
                  onPress={() => w.select(selected()!.stepId)}
                />
              )}
            </If>
          </View>
        )}
      </If>
    </View>
  );
}
function Models(p: Props) {
  const w = p.w;
  const filter = signal(""),
    index = signal<number | null>(null),
    name = signal(""),
    source = signal(""),
    problem = signal("");
  const data = (): RecordData[] => w.project()?.dictionary || [];
  const edit = (i: number) => {
    const m = data()[i];
    index.set(i);
    name.set(m?.name || "");
    source.set(
      JSON.stringify(m?.schema || { type: "object", properties: {} }, null, 2),
    );
    problem.set("");
  };
  function save() {
    try {
      if (!name().trim()) throw Error("请输入模型名称");
      const schema = JSON.parse(source()),
        i = index();
      if (i === null || !w.project()) return;
      const next = { ...w.project() };
      saveModel(
        next,
        i < 0 ? undefined : i,
        { name: name().trim(), schema },
        crypto.randomUUID(),
      );
      w.updateProject(next);
      index.set(null);
      w.say("模型已更新");
    } catch (e) {
      problem.set((e as Error).message);
    }
  }
  return (
    <View style={{ gap: 10 }}>
      <View style={{ ...row, gap: 8 }}>
        <Field
          label="搜索模型"
          placeholder="搜索数据模型"
          value={filter()}
          change={filter.set}
          style={{ flex: 1 }}
        />
        <Button
          label={caption("新建模型")}
          icon="add"
          outline
          onPress={() => edit(-1)}
        />
      </View>
      <Each
        of={data()
          .map((m, i) => ({ m, i }))
          .filter((x) =>
            x.m.name?.toLowerCase().includes(filter().toLowerCase()),
          )}
        key={(x) => x.i}
      >
        {(x) => (
          <View
            style={{
              ...row,
              height: 43,
              paddingHorizontal: 9,
              borderBottomWidth: 1,
              borderColor: colors().line,
            }}
          >
            <Glyph name="♧" />
            <Label bold style={{ flex: 1, marginLeft: 8 }}>
              {x().m.name}
            </Label>
            <Button label={caption("编辑")} onPress={() => edit(x().i)} />
            <Button
              label={caption("应用到当前接口")}
              disabled={!w.current()}
              onPress={() => {
                w.edit({ schema: JSON.parse(JSON.stringify(x().m.schema)) });
                w.mode.set("设计");
                w.select(w.selected());
              }}
            />
          </View>
        )}
      </Each>
      <If
        when={index() !== null}
        else={
          <If when={!data().length}>{() => <Empty text="暂无数据模型" />}</If>
        }
      >
        {() => (
          <View style={{ gap: 8 }}>
            <Field
              label={caption("模型名称")}
              placeholder={caption("模型名称")}
              value={name()}
              change={name.set}
            />
            <Field
              label="模型 JSON Schema"
              multiline
              value={source()}
              change={source.set}
              style={{ height: 190, fontFamily: "monospace" }}
            />
            <If when={problem()}>
              {() => (
                <Label color={colors().red} wrap>
                  {problem()}
                </Label>
              )}
            </If>
            <View style={{ ...row, justifyContent: "flex-end", gap: 8 }}>
              <Button label={caption("取消")} onPress={() => index.set(null)} />
              <Button label="保存模型" primary onPress={save} />
            </View>
          </View>
        )}
      </If>
    </View>
  );
}
function Dictionary(p: Props) {
  const page = signal<"models" | "database-manager" | "database">("models");
  const manage = () => page.set("database-manager");
  return (
    <View style={{ gap: 12 }}>
      <If when={page() === "models"}>
        {() => (
          <View style={{ gap: 14 }}>
            <View style={{ ...row, justifyContent: "space-between", gap: 8 }}>
              <Label id="resource-heading" size={20} bold>
                {caption("数据字典")}
              </Label>
              <Button label={caption("数据库管理")} outline onPress={manage} />
            </View>
            <Models w={p.w} />
          </View>
        )}
      </If>
      <If when={page() === "database-manager"}>
        {() => (
          <DatabaseManager
            w={p.w}
            back={() => page.set("models")}
            configure={() => page.set("database")}
          />
        )}
      </If>
      <If when={page() === "database"}>
        {() => <DatabaseConnection w={p.w} manage={manage} />}
      </If>
    </View>
  );
}
export function Resources(p: Props) {
  const w = p.w;
  const title = () =>
    ({
      recent: "最近",
      docs: "文档",
      dictionary: "数据模型",
      git: "Git",
      trash: "回收站",
      settings: "项目基本信息",
      apis: "APIs",
      directory: "目录",
    })[w.pane()];
  return (
    <Scroll style={{ flex: 1, padding: 24, backgroundColor: colors().bg }}>
      <If when={w.pane() !== "dictionary" && w.pane() !== "directory"}>
        {() => (
          <Label
            id={
              w.pane() === "settings"
                ? "project-basic-heading"
                : "resource-heading"
            }
            size={20}
            bold
            style={{ marginBottom: 18 }}
          >
            {caption(title())}
          </Label>
        )}
      </If>
      <If when={w.pane() === "recent"}>{() => <History w={w} />}</If>
      <If when={w.pane() === "directory"}>
        {() => (
          <Each of={[w.activeFolder()]} key={(f) => f}>
            {() => <Directory w={w} />}
          </Each>
        )}
      </If>
      <If when={w.pane() === "docs"}>{() => <Documents w={w} />}</If>
      <If when={w.pane() === "dictionary"}>
        {() => (
          <Each
            of={w.project()?.id ? [w.project()!.id as string] : []}
            key={(id) => id}
          >
            {() => <Dictionary w={w} />}
          </Each>
        )}
      </If>
      <If when={w.pane() === "git"}>
        {() => (
          <View style={{ gap: 12, alignItems: "flex-start" }}>
            <Label>本地项目目录</Label>
            <Button
              label="打开项目目录"
              icon="folder"
              outline
              onPress={() =>
                w.act(() => w.desktop?.openProjectLocation(w.project()?.id))
              }
            />
            <Button
              label="打开项目终端"
              outline
              onPress={() =>
                w.act(() => w.desktop?.openProjectTerminal(w.project()?.id))
              }
            />
          </View>
        )}
      </If>
      <If when={w.pane() === "settings"}>
        {() => (
          <View style={{ maxWidth: 650, gap: 10 }}>
            <Label>{caption("项目名称")}</Label>
            <Field
              label={caption("项目名称")}
              value={w.project()?.name || ""}
              change={(name) => w.updateProject({ name })}
            />
            <Label>{caption("项目描述")}</Label>
            <Field
              label={caption("项目描述")}
              value={w.project()?.description || ""}
              multiline
              change={(description) => w.updateProject({ description })}
              style={{ height: 80 }}
            />
            <Button
              label={caption("保存项目")}
              primary
              style={{ alignSelf: "flex-start", marginTop: 6 }}
              onPress={() => w.act(w.save)}
            />
          </View>
        )}
      </If>
    </Scroll>
  );
}
