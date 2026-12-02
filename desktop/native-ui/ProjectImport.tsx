import { Picker, View, cleanup, signal } from "nsh";
import { Button, Glyph, Label, caption, colors, row } from "./controls";
import { ProjectDialog } from "./ProjectDialog";
import { Toggle } from "./SettingRow";
import {
  assertOpenAPIReview,
  assertOpenAPIApplyReceipt,
  readDefinitionFileReviewInput,
  actionLabels,
  apipostImportKinds,
} from "../../public/import-review-model.js";
import {
  apipostFileSelectionScope,
  openAPISelectionScope,
  scopedOpenAPIInput,
  assertOpenAPISubsetPlan,
} from "../../public/import-selection-model.js";
import type { Workspace, RecordData } from "./workspace";

const sources = [
  ["openapi", "Swagger / OpenAPI", "JSON / YAML", "☷", "json,yaml,yml"],
  ["postman", "Postman", "Collection JSON", "☷", "json"],
  ["apipost", "Apipost", "项目 JSON", "☷", "json"],
  ["curl", "cURL", "命令文本", "▤", "txt,curl,sh"],
  ["markdown", "Markdown", ".md 文档", "protocol-markdown", "md,markdown"],
  ["restore", "Workbench 备份", "项目 JSON", "▧", "json"],
  ["directory", "Apipost 原版目录", "实验性 JSON 子集", "⑂", ""],
];
type Source = { name: string; file?: File; document?: RecordData };
export function ProjectImport(p: {
  w: Workspace;
  prepare: () => Promise<boolean>;
}) {
  const w = p.w,
    owner = w.project()!.id,
    route = w.projectPath();
  const mode = signal("openapi"),
    picked = signal<Source | null>(null),
    review = signal<RecordData | null>(null),
    scope = signal<any>(null),
    keys = signal<string[]>([]),
    fresh = signal(false),
    busy = signal(""),
    problem = signal(""),
    page = signal(0);
  let live = true,
    seq = 0,
    base: any,
    pending: any,
    diskVersion = "",
    previewButton: any;
  cleanup(() => {
    seq++;
    live = false;
    pending = null;
  });
  const own = (ticket: number) =>
    live &&
    seq === ticket &&
    w.project()?.id === owner &&
    w.pane() === "settings";
  const fingerprint = () =>
    JSON.stringify([
      w.project()?.configRevision ?? w.project()?.revision,
      w.project()?._diskFingerprint,
    ]);
  const projectReady = () =>
    !w.dirty() &&
    !w.saving() &&
    !w.running() &&
    !w.lifecycle() &&
    !Object.keys(w.graphqlDrafts()).length;
  const selected = () => sources.find((s) => s[0] === mode())!;
  function clearReview() {
    seq++;
    review.set(null);
    scope.set(null);
    pending = null;
    base = null;
    fresh.set(false);
    busy.set("");
    page.set(0);
  }
  function changeMode(name: string) {
    clearReview();
    mode.set(name);
    picked.set(null);
    problem.set("");
  }
  async function pick() {
    clearReview();
    const ticket = seq;
    busy.set("pick");
    problem.set("");
    try {
      let next: Source | null = null;
      if (mode() === "directory") {
        if (!w.desktop?.chooseImportDirectory)
          throw Error("当前宿主未提供本地目录选择器");
        next = await w.desktop.chooseImportDirectory();
      } else {
        const limit = ["openapi", "apipost"].includes(mode())
          ? 1024 * 1024
          : 12 * 1024 * 1024;
        const [chosen] = await Picker.pickFiles({
          multiple: false,
          maxSize: limit,
          filters: [
            { name: selected()[1], extensions: selected()[4].split(",") },
          ],
        });
        if (chosen && !chosen.file) throw Error("所选文件超过可导入大小");
        if (chosen?.file) next = { name: chosen.name, file: chosen.file };
      }
      if (own(ticket) && next) picked.set(next);
    } catch (e) {
      if (own(ticket)) problem.set((e as Error).message);
    } finally {
      if (own(ticket)) busy.set("");
    }
  }
  function assertCurrent(ticket: number) {
    if (!own(ticket) || fingerprint() !== diskVersion || !projectReady())
      throw Error("项目、文件或草稿已变化，请重新预览");
  }
  async function preview(subset = false) {
    const source = picked();
    if (!source?.file || busy()) return;
    const ticket = ++seq,
      apiPost = mode() === "apipost";
    pending = null;
    fresh.set(false);
    busy.set("preview");
    problem.set("");
    try {
      if (!subset) {
        if (!(await p.prepare()) || !own(ticket)) return;
        diskVersion = fingerprint();
        base = await readDefinitionFileReviewInput(source.file, mode());
      }
      assertCurrent(ticket);
      const chosen = keys().slice(),
        input = subset ? scopedOpenAPIInput(base, chosen) : base;
      const plan = await w.api(route + "/import-preview", "POST", input);
      assertCurrent(ticket);
      const excluded = subset
        ? assertOpenAPISubsetPlan(scope(), chosen, plan)
        : undefined;
      const allowed = assertOpenAPIReview(
        plan,
        w.project()?.configRevision ?? w.project()?.revision,
        excluded,
        apiPost,
      );
      if (!subset) {
        const inventory = apiPost
          ? apipostFileSelectionScope(plan, caption)
          : allowed
            ? openAPISelectionScope(input.document, plan)
            : null;
        scope.set(inventory);
        keys.set(
          inventory ? (Array.from(inventory.labels.keys()) as string[]) : [],
        );
      }
      review.set(plan);
      page.set(0);
      const complete =
        subset ||
        !scope() ||
        scope().selectedClosure(keys()).size === scope().inventory.size;
      if (allowed && complete) {
        pending = { input, plan };
        fresh.set(true);
      }
    } catch (e) {
      if (own(ticket)) {
        problem.set((e as Error).message);
      }
    } finally {
      if (own(ticket)) busy.set("");
    }
  }
  function toggle(next: string[]) {
    keys.set(next);
    pending = null;
    fresh.set(false);
    problem.set("");
  }
  function close() {
    clearReview();
    problem.set("");
    setTimeout(() => previewButton?.focus(), 0);
  }
  async function applyReview() {
    const ticket = seq,
      accept = pending;
    assertCurrent(ticket);
    if (!accept || accept.plan.expiresAt <= Date.now())
      throw Error("预览已失效，请重新预览");
    pending = null;
    fresh.set(false);
    busy.set("apply");
    try {
      const receipt = await w.api(route + "/import-apply", "POST", {
        input: accept.input,
        token: accept.plan.token,
      });
      assertOpenAPIApplyReceipt(receipt, accept.plan);
      assertCurrent(ticket);
      const latest = await w.api(route);
      assertCurrent(ticket);
      if (
        latest.id !== owner ||
        latest.configRevision !== receipt.configRevision ||
        latest.revision !== receipt.revision ||
        !Array.isArray(latest.requests) ||
        typeof latest._diskFingerprint !== "string"
      )
        throw Error("导入后的项目版本不匹配");
      w.project.set(latest);
      picked.set(null);
      w.say("已导入项目");
    } catch (e) {
      throw Error((e as Error).message + "。请重新读取项目核对导入结果。");
    } finally {
      if (own(ticket)) busy.set("");
    }
  }
  async function importFile() {
    const source = picked();
    if (!source || busy()) return;
    if (["openapi", "apipost"].includes(mode())) return preview();
    const ticket = ++seq;
    busy.set("import");
    problem.set("");
    try {
      const local = ["curl", "markdown"].includes(mode());
      if (!local && (!(await p.prepare()) || !own(ticket))) return;
      diskVersion = fingerprint();
      const content = source.file ? await source.file.text() : source.document;
      if (!own(ticket)) return;
      if (mode() === "curl") {
        if (
          typeof content !== "string" ||
          !/^curl(?:\s|$)/i.test(content.trim())
        )
          throw Error("请选择包含 cURL 命令的文本文件");
        await w.importText(content, "");
        return;
      }
      if (mode() === "markdown") {
        if (typeof content !== "string") throw Error("Markdown 内容无效");
        const doc = {
          id: crypto.randomUUID(),
          title: source.name.replace(/\.(md|markdown)$/i, ""),
          folder: "",
          content,
        };
        w.updateProject({
          documents: [...(w.project()?.documents || []), doc],
        });
        w.documentId.set(doc.id);
        w.pane.set("docs");
        return;
      }
      assertCurrent(ticket);
      const restore = mode() === "restore",
        document = restore ? JSON.parse(content as string) : content;
      // Consume a submitted source even if transport fails after the write.
      picked.set(null);
      const saved = await w.api(
        restore ? "/restore" : route + "/import",
        "POST",
        { document },
      );
      assertCurrent(ticket);
      if (
        !saved?.id ||
        !Array.isArray(saved.requests) ||
        (restore ? saved.id === owner : saved.id !== owner)
      )
        throw Error("导入返回的项目身份不匹配，请刷新核对");
      if (restore) {
        const list = await w.api("/projects");
        assertCurrent(ticket);
        if (!list.some((v: RecordData) => v.id === saved.id))
          throw Error("恢复回执不完整");
        w.projects.set(list);
        await w.choose(saved.id);
      } else {
        w.project.set(saved);
        w.say("已导入项目");
      }
    } catch (e) {
      if (own(ticket)) problem.set((e as Error).message);
    } finally {
      if (own(ticket)) busy.set("");
    }
  }
  const inventory = () => review()?.items || [];
  return (
    <View style={{ gap: 15 }}>
      <Label bold>{caption("数据来源")}</Label>
      <View style={{ ...row, flexWrap: "wrap", gap: 7 }}>
        <Each of={sources} key={(s) => s[0]}>
          {(s) => (
            <Button
              title={s()[1]}
              selected={mode() === s()[0]}
              outline
              disabled={!!busy()}
              style={{
                ...row,
                minWidth: 133,
                height: 58,
                gap: 8,
                justifyContent: "flex-start",
              }}
              onPress={() => changeMode(s()[0])}
            >
              <Glyph
                name={s()[3]}
                color={mode() === s()[0] ? colors().blue : colors().muted}
              />
              <View style={{ gap: 2 }}>
                <Label bold>{s()[1]}</Label>
                <Label size={11} color={colors().muted}>
                  {s()[2]}
                </Label>
              </View>
            </Button>
          )}
        </Each>
      </View>
      <View style={{ ...row, gap: 12 }}>
        <Label color={colors().muted}>导入位置</Label>
        <Label bold>
          {mode() === "restore"
            ? "恢复为新的项目副本"
            : mode() === "curl"
              ? "打开接口草稿"
              : mode() === "markdown"
                ? "打开 Markdown 草稿"
                : "导入当前项目"}
        </Label>
      </View>
      <Label bold>{caption("上传文件")}</Label>
      <Button
        id="manual-import-file"
        outline
        icon="upload-body"
        title="选择本地文件或目录"
        style={{ height: 85 }}
        disabled={!!busy()}
        onPress={() => void pick()}
      >
        <View style={{ gap: 3 }}>
          <Label bold>
            {mode() === "directory" ? "选择本地项目目录" : "选择本地文件"}
          </Label>
          <Label color={colors().muted} size={12}>
            {picked()?.name || "未选择文件"}
          </Label>
        </View>
      </Button>
      <Label size={12} color={colors().muted}>
        仅从本机选择内容，导入时不会发送其中的请求。
      </Label>
      <If when={problem() && !review()}>
        {() => (
          <Label wrap color={colors().red}>
            {problem()}
          </Label>
        )}
      </If>
      <Button
        id="manual-import-submit"
        primary
        label={["openapi", "apipost"].includes(mode()) ? "预览并导入" : "导入"}
        bind={(v) => {
          previewButton = v;
        }}
        style={{ alignSelf: "flex-end" }}
        disabled={!picked() || !!busy()}
        onPress={() => void importFile()}
      />
      <If when={review()}>
        {() => (
          <ProjectDialog
            title={"预览 " + selected()[1]}
            height={545}
            save={applyReview}
            close={close}
            canSave={fresh() && !busy()}
          >
            <Label bold wrap>
              {w.project()?.name + " · " + picked()?.name}
            </Label>
            <Label wrap>
              {["created", "reused", "updated", "skipped", "trashed"]
                .map(
                  (k, i) =>
                    ["新增", "复用", "更新", "跳过", "移除"][i] +
                    " " +
                    (review()?.counts?.[k] || 0),
                )
                .join("   ")}
            </Label>
            <Each
              of={[
                ...(review()?.blockers || []),
                ...(review()?.warnings || []),
              ]}
            >
              {(v) => (
                <Label wrap color={colors().amber}>
                  {typeof v() === "string" ? v() : v()?.message || v()?.code}
                </Label>
              )}
            </Each>
            <If when={scope()}>
              {() => (
                <View style={{ ...row, gap: 6, flexWrap: "wrap" }}>
                  <Button
                    label="全选"
                    disabled={!!busy()}
                    onPress={() => toggle(Array.from(scope().labels.keys()))}
                  />
                  <Button
                    label="清空"
                    disabled={!!busy()}
                    onPress={() => toggle([])}
                  />
                  <Button
                    label="更新所选范围预览"
                    outline
                    disabled={!keys().length || !!busy()}
                    onPress={() => void preview(true)}
                  />
                </View>
              )}
            </If>
            <Each
              of={inventory().slice(page() * 40, (page() + 1) * 40)}
              key={(i: RecordData) => i.key}
            >
              {(r: any) => (
                <View
                  style={{
                    ...row,
                    minHeight: 31,
                    gap: 7,
                    borderBottomWidth: 1,
                    borderColor: colors().line,
                  }}
                >
                  <If when={scope()?.labels.has(r().key)}>
                    {() => (
                      <Toggle
                        label={scope().labels.get(r().key)?.label || "选择资源"}
                        checked={keys().includes(r().key)}
                        disabled={!!busy()}
                        change={(on) =>
                          toggle(
                            on
                              ? [...keys(), r().key]
                              : keys().filter((v) => v !== r().key),
                          )
                        }
                      />
                    )}
                  </If>
                  <Label wrap style={{ flex: 1 }}>
                    {scope()?.labels.get(r().key)?.label ||
                      r().sourceName ||
                      (apipostImportKinds as RecordData)[r().kind] ||
                      r().kind}
                  </Label>
                  <Label color={colors().muted}>
                    {(actionLabels as RecordData)[r().action] || r().action}
                  </Label>
                </View>
              )}
            </Each>
            <If when={inventory().length > 40}>
              {() => (
                <View style={{ ...row, gap: 6 }}>
                  <Button
                    label="上一页"
                    disabled={!page()}
                    onPress={() => page.set(page() - 1)}
                  />
                  <Label>
                    {page() + 1 + " / " + Math.ceil(inventory().length / 40)}
                  </Label>
                  <Button
                    label="下一页"
                    disabled={(page() + 1) * 40 >= inventory().length}
                    onPress={() => page.set(page() + 1)}
                  />
                </View>
              )}
            </If>
            <If when={problem()}>
              {() => (
                <Label wrap color={colors().red}>
                  {problem()}
                </Label>
              )}
            </If>
          </ProjectDialog>
        )}
      </If>
    </View>
  );
}
