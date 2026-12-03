import { Picker, View, cleanup, signal } from "nsh";
import { Button, Glyph, Label, caption, colors, row } from "./controls";
import { ManualImportForm } from "./ManualImportForm";
import { ImportReview } from "./ImportReview";
import {
  assertOpenAPIReview,
  assertOpenAPIApplyReceipt,
  readDefinitionFileReviewInput,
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
  manual?: {
    active: () => boolean;
    close: (restore?: boolean) => void;
    reveal: (id: string) => void;
  };
}) {
  const w = p.w,
    owner = w.project()!.id,
    route = w.projectPath();
  const mode = signal(p.manual ? "interfaces" : "openapi"),
    paste = signal(""),
    directorySource = signal<Source | null>(null),
    format = signal("openapi"),
    picked = signal<Source | null>(null),
    review = signal<RecordData | null>(null),
    scope = signal<any>(null),
    keys = signal<string[]>([]),
    fresh = signal(false),
    busy = signal(""),
    problem = signal("");
  let live = true,
    seq = 0,
    base: any,
    pending: any,
    diskVersion = "",
    previewButton: any,
    settingsPicker: any;
  cleanup(() => {
    seq++;
    live = false;
    pending = null;
  });
  const own = (ticket: number) =>
    live &&
    seq === ticket &&
    w.project()?.id === owner &&
    (p.manual ? p.manual.active() : w.pane() === "settings");
  const fingerprint = () =>
    JSON.stringify([
      ...w.importVersion(),
      w.project()?.configRevision ?? w.project()?.revision,
      w.project()?._diskFingerprint,
    ]);
  const projectReady = () =>
    !w.dirty() &&
    !w.saving() &&
    !w.running() &&
    !w.lifecycle() &&
    !Object.keys(w.graphqlDrafts()).length;
  const inputLocked = () => !!busy() && busy() !== "preview";
  const directory = () => ["directory", "apipost-directory"].includes(mode());
  const selected = () => sources.find((s) => s[0] === mode())!;
  function clearReview() {
    seq++;
    review.set(null);
    scope.set(null);
    pending = null;
    base = null;
    fresh.set(false);
    busy.set("");
  }
  function changeMode(name: string) {
    if (inputLocked() || mode() === name) return;
    clearReview();
    mode.set(name);
    if (!p.manual) picked.set(null);
    problem.set("");
  }
  function editPaste(text: string) {
    if (inputLocked() || paste() === text) return;
    clearReview();
    problem.set("");
    paste.set(text);
  }
  async function pick() {
    if (inputLocked()) return;
    clearReview();
    const ticket = seq;
    busy.set("pick");
    problem.set("");
    try {
      let next: Source | null = null;
      if (directory()) {
        if (!w.desktop?.chooseImportDirectory)
          throw Error("当前宿主未提供本地目录选择器");
        next = await w.desktop.chooseImportDirectory();
      } else {
        const limit =
          (mode() === "restore"
            ? 64
            : ["openapi", "apipost", "curl", "markdown"].includes(mode())
              ? 1
              : 12) *
          1024 *
          1024;
        const [chosen] = await Picker.pickFiles({
          multiple: false,
          maxSize: limit,
          filters: [
            p.manual
              ? {
                  name:
                    mode() === "restore" ? "Workbench 备份" : "本地定义文件",
                  extensions:
                    mode() === "restore"
                      ? ["json"]
                      : ["json", "yaml", "yml", "txt"],
                }
              : { name: selected()[1], extensions: selected()[4].split(",") },
          ],
        });
        if (chosen && !chosen.file) throw Error("所选文件超过可导入大小");
        if (chosen?.file) next = { name: chosen.name, file: chosen.file };
      }
      if (own(ticket) && next)
        (p.manual && directory() ? directorySource : picked).set(next);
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
  async function preview(subset = false, kind = subset ? format() : mode()) {
    const source = picked();
    if (!source?.file || busy()) return;
    const ticket = ++seq,
      apiPost = kind === "apipost";
    format.set(kind);
    pending = null;
    fresh.set(false);
    busy.set("preview");
    problem.set("");
    try {
      w.importGuard.assertCanStart(owner, "interfaces");
      if (!subset) {
        if (!(await p.prepare()) || !own(ticket)) return;
        const version = fingerprint();
        const definition = await readDefinitionFileReviewInput(
          source.file,
          kind,
        );
        if (!own(ticket)) return;
        diskVersion = version;
        assertCurrent(ticket);
        base = definition;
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
    if (p.manual) p.manual.close();
    else setTimeout(() => previewButton?.focus(), 0);
  }
  async function applyReview() {
    const ticket = seq,
      accept = pending;
    assertCurrent(ticket);
    if (!accept || accept.plan.expiresAt <= Date.now())
      throw Error("预览已失效，请重新预览");
    pending = null;
    fresh.set(false);
    const operation = w.importGuard.begin(owner, "interfaces");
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
      if (p.manual && w.pane() === "apis" && !w.current()) {
        const first = latest.requests.find(
          (item: RecordData) => !item.deletedAt,
        );
        if (first) {
          p.manual.close(false);
          p.manual.reveal(first.id);
        }
      }
      w.say("已导入项目");
    } catch (e) {
      if ((e as { importRejected?: boolean }).importRejected) throw e;
      operation.requireReconciliation();
      throw Error((e as Error).message + "。请重新读取项目核对导入结果。");
    } finally {
      operation.finish();
      if (own(ticket)) busy.set("");
    }
  }
  async function importFile() {
    if (busy()) return;
    const source = p.manual && directory() ? directorySource() : picked();
    if (!source && (!p.manual || directory() || !paste().trim())) {
      problem.set(
        directory() ? "请选择本地项目目录" : "请选择本地文件或粘贴内容",
      );
      return;
    }
    if (["openapi", "apipost"].includes(mode())) return preview();
    const ticket = ++seq,
      restore = mode() === "restore";
    let operation: ReturnType<typeof w.importGuard.begin> | undefined;
    let posted = false;
    busy.set("import");
    problem.set("");
    try {
      const local = ["curl", "markdown"].includes(mode());
      if (!local) {
        operation = w.importGuard.begin(
          owner,
          restore ? "restore" : "interfaces",
        );
        if (!(await operation.saveDraft(p.prepare)) || !own(ticket)) return;
      }
      diskVersion = fingerprint();
      const content = source?.file
        ? await source.file.text()
        : (source?.document ?? paste());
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
        w.newDocument(
          "",
          source!.name.replace(/\.(md|markdown)$/i, ""),
          content,
        );
        return;
      }
      assertCurrent(ticket);
      const document =
        restore && typeof content === "string" ? JSON.parse(content) : content;
      posted = true;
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
        throw Error("导入返回的项目身份不匹配");
      if (restore) {
        const list = await w.api("/projects");
        assertCurrent(ticket);
        if (
          !Array.isArray(list) ||
          !list.some((v: RecordData) => v.id === saved.id)
        )
          throw Error("恢复回执不完整");
        operation!.finish();
        w.projects.set(list);
        await w.choose(saved.id);
        p.manual?.close(false);
        w.say("恢复完成");
      } else {
        w.project.set(saved);
        picked.set(null);
        if (p.manual) {
          const last = saved.requests
            .filter((r: RecordData) => !r.deletedAt)
            .at(-1);
          p.manual.close(false);
          if (last) p.manual.reveal(last.id);
        }
        w.say("导入完成");
      }
    } catch (e) {
      let message = (e as Error).message;
      if (posted && !(e as { importRejected?: boolean }).importRejected) {
        operation?.requireReconciliation();
        message += restore
          ? "。恢复可能已创建副本，请重启后核对项目列表。"
          : "。导入可能已写入原项目，请重新加载核对后再导入。";
      }
      if (own(ticket)) problem.set(message);
      else if (posted) w.say(message);
    } finally {
      operation?.finish();
      if (own(ticket)) busy.set("");
    }
  }
  return (
    <>
      <If
        when={!!p.manual}
        else={
          <View style={{ gap: 15 }}>
            <Label bold>{caption("数据来源")}</Label>
            <View style={{ ...row, flexWrap: "wrap", gap: 7 }}>
              <Each of={sources} key={(s) => s[0]}>
                {(s) => (
                  <Button
                    title={s()[1]}
                    selected={mode() === s()[0]}
                    outline
                    disabled={inputLocked()}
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
              disabled={inputLocked()}
              bind={(v) => (settingsPicker = v)}
              onPress={async () => {
                await pick();
                setTimeout(() => {
                  if (live) settingsPicker?.focus();
                }, 0);
              }}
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
              label={
                ["openapi", "apipost"].includes(mode()) ? "预览并导入" : "导入"
              }
              bind={(v) => {
                previewButton = v;
              }}
              style={{ alignSelf: "flex-end" }}
              disabled={!picked() || !!busy()}
              onPress={() => void importFile()}
            />
          </View>
        }
      >
        {() => (
          <If when={!review()}>
            {() => (
              <ManualImportForm
                mode={mode()}
                chooseMode={changeMode}
                file={picked()?.name || ""}
                directory={directorySource()?.name || ""}
                pick={pick}
                paste={paste()}
                edit={editPaste}
                busy={inputLocked()}
                previewing={busy() === "preview"}
                error={problem()}
                preview={(kind) => void preview(false, kind)}
                close={() => p.manual!.close()}
                submit={() => void importFile()}
              />
            )}
          </If>
        )}
      </If>
      <If when={review()}>
        {() => (
          <ImportReview
            plan={review()!}
            document={base?.document || ""}
            format={format()}
            owner={w.project()?.name || ""}
            filename={picked()?.name || ""}
            scope={scope()}
            keys={keys()}
            ready={fresh()}
            busy={!!busy()}
            problem={problem()}
            change={toggle}
            refresh={() => void preview(true)}
            close={close}
            save={applyReview}
          />
        )}
      </If>
    </>
  );
}
