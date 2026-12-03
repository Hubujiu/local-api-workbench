import { Picker, View, cleanup, signal, windowSize } from "nsh";
import { Button, Label, caption, colors, points, row } from "./controls";
import { ManualImportForm } from "./ManualImportForm";
import { ImportSources, ImportChooser } from "./ImportSources";
import { localImportFileModes } from "../../public/local-import-modes.js";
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
  const mode = signal("interfaces"),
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
    settingsPicker: any,
    settingsSubmit: any;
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
  const directory = () => mode() === "apipost-directory";
  const sourceMode = () =>
    localImportFileModes.find((item) => item.value === mode())!;
  const source = () => (directory() ? directorySource() : picked());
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
            : ["apipost-file", "curl-file", "markdown-file"].includes(mode())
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
              : {
                  name: sourceMode().title,
                  extensions: (sourceMode().accept || ".json")
                    .split(",")
                    .map((v) => v.slice(1)),
                },
          ],
        });
        if (chosen && !chosen.file) throw Error("所选文件超过可导入大小");
        if (chosen?.file) next = { name: chosen.name, file: chosen.file };
      }
      if (own(ticket) && next)
        (directory() ? directorySource : picked).set(next);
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
    else
      setTimeout(
        () =>
          (picked()
            ? format() === "apipost"
              ? settingsSubmit
              : previewButton
            : settingsPicker
          )?.focus(),
        0,
      );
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
    const inputSource = source();
    if (!inputSource && (!p.manual || directory() || !paste().trim())) {
      problem.set(
        directory()
          ? "请先选择项目目录"
          : p.manual
            ? "请选择本地文件或粘贴内容"
            : "请先选择导入文件",
      );
      return;
    }
    if (mode() === "apipost-file") return preview(false, "apipost");
    const ticket = ++seq,
      restore = mode() === "restore";
    let operation: ReturnType<typeof w.importGuard.begin> | undefined;
    let posted = false;
    busy.set("import");
    problem.set("");
    try {
      const local = ["curl-file", "markdown-file"].includes(mode());
      if (local && (!inputSource?.file || inputSource.file.size > 1024 * 1024))
        throw Error("请选择不超过 1 MiB 的本地文本文件");
      if (!local) {
        operation = w.importGuard.begin(
          owner,
          restore ? "restore" : "interfaces",
        );
        if (!(await operation.saveDraft(p.prepare)) || !own(ticket)) return;
      }
      diskVersion = fingerprint();
      const content = inputSource?.file
        ? await inputSource.file.text()
        : (inputSource?.document ?? paste());
      if (!own(ticket)) return;
      if (mode() === "curl-file") {
        if (
          typeof content !== "string" ||
          !/^curl(?:\s|$)/i.test(content.trim())
        )
          throw Error("请选择包含 cURL 命令的文本文件");
        await w.importText(content, "", () => own(ticket));
        return;
      }
      if (mode() === "markdown-file") {
        if (typeof content !== "string") throw Error("Markdown 内容无效");
        w.newDocument(
          "",
          inputSource!.name.replace(/\.(md|markdown)$/i, ""),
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
        const last = saved.requests
          .filter((r: RecordData) => !r.deletedAt)
          .at(-1);
        if (p.manual) {
          p.manual.close(false);
          if (last) p.manual.reveal(last.id);
        } else if (last) {
          w.select(last.id, !last.importNotes?.length);
          if (last.importNotes?.length) w.mode.set("设计");
        }
        w.say(
          last?.importNotes?.length ? "导入完成，请确认导入提示" : "导入完成",
        );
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
          <View testID="settings-file-import">
            <ImportSources
              items={localImportFileModes}
              mode={mode()}
              choose={changeMode}
              busy={inputLocked()}
              settings
            />
            <If when={!directory()}>
              {() => (
                <Label
                  style={{
                    marginTop: 4,
                    marginBottom: 12,
                    lineHeight: points(19),
                  }}
                >
                  {caption("上传文件")}
                </Label>
              )}
            </If>
            <ImportChooser
              label={
                directory()
                  ? "选择本地项目目录"
                  : sourceMode().fileLabel || "选择本地文件"
              }
              filename={source()?.name || ""}
              height={windowSize().width <= 640 ? 145 : 220}
              directory={directory()}
              busy={inputLocked()}
              pick={pick}
              bind={(v) => (settingsPicker = v)}
              settings
            />
            <If when={mode() === "interfaces" && picked()}>
              {() => (
                <Button
                  id="manual-preview-openapi"
                  outline
                  label={caption("预览 Swagger / OpenAPI")}
                  style={{ alignSelf: "flex-start", marginTop: 8, height: 32 }}
                  disabled={!!busy()}
                  bind={(v) => (previewButton = v)}
                  onPress={() => void preview(false, "openapi")}
                />
              )}
            </If>
            <Label
              wrap
              size={12}
              color={colors().muted}
              style={{ marginTop: 14, lineHeight: points(16) }}
            >
              {caption("仅从本机选择或粘贴内容，不发送其中的请求。")}
            </Label>
            <If when={problem() && !review()}>
              {() => (
                <View accessibilityLiveRegion="polite" style={{ marginTop: 6 }}>
                  <Label id="settings-import-error" wrap color={colors().red}>
                    {problem()}
                  </Label>
                </View>
              )}
            </If>
            <View
              style={{
                ...row,
                justifyContent: "flex-end",
                marginTop: 17,
                paddingTop: 12,
                borderTopWidth: 1,
                borderColor: colors().line,
              }}
            >
              <Button
                id="manual-import-submit"
                primary
                label={caption(
                  mode() === "apipost-file" ? "预览 Apipost" : "导入",
                )}
                bind={(v) => (settingsSubmit = v)}
                style={{ height: 35, minWidth: 52, paddingHorizontal: 13 }}
                disabled={!!busy()}
                onPress={() => void importFile()}
              />
            </View>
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
