import { signal, View, windowSize } from "nsh";
import {
  caseFolderPath,
  saveCaseFolder,
} from "../../public/case-folder-model.js";
import { moveSelectedCases } from "../../public/case-selection.js";
import { sameProjectData } from "../../public/project-data-copy.js";
import { Choice, Field, Label, colors, row } from "./controls";
import { ShareWindow } from "./ShareWindow";
import type { CaseActions } from "./case-actions";
import type { Workspace, RecordData } from "./workspace";

export type CaseForm = {
  kind: "case" | "folder" | "move";
  item?: RecordData;
  cases?: RecordData[];
};
export function CaseDialog(p: {
  w: Workspace;
  actions: CaseActions;
  form: CaseForm;
  live: () => boolean;
  close: () => void;
}) {
  const w = p.w,
    a = p.actions,
    form = p.form,
    previous = form.item,
    source = w.selected(),
    id = previous?.id || crypto.randomUUID(),
    owner = w.project()!.id,
    name = signal(previous?.name || (form.kind === "case" ? "新用例" : "")),
    family = signal(
      String(
        (form.kind === "folder" ? previous?.parentId : previous?.folderId) ||
          "",
      ),
    ),
    raw = signal(
      form.kind === "case"
        ? JSON.stringify(previous?.request || w.current(), null, 2)
        : "",
    ),
    writing = signal(false),
    error = signal(""),
    reconcile = signal(false),
    folders = () => (w.project()?.caseFolders || []) as RecordData[];
  const choices = () => [
    { value: "", label: "根目录" },
    ...folders()
      .filter((v) => v.sourceRequestId === source && v.id !== previous?.id)
      .map((v) => ({
        value: String(v.id),
        label: caseFolderPath(folders(), v.id),
      })),
  ];
  let first: any;
  async function save() {
    if (writing() || reconcile() || !p.live()) return;
    writing.set(true);
    error.set("");
    let posted = false;
    try {
      if (form.kind === "case") {
        const n = name().trim(),
          folder = family(),
          text = raw(),
          request = JSON.parse(text);
        if (!n || n.length > 200) throw Error("用例名称须为 1 至 200 个字符");
        if (!request || typeof request !== "object" || Array.isArray(request))
          throw Error("独立请求快照须为 JSON 对象");
        const currentForm = () =>
          p.live() &&
          w.project()?.id === owner &&
          name().trim() === n &&
          family() === folder &&
          raw() === text;
        await a.prepare(true);
        if (!currentForm()) throw Error("用例草稿已变化，请重新确认");
        await w.saveCase(
          {
            id,
            name: n,
            folderId: folder,
            request,
            sourceRequestId: source,
            functions: previous?.functions,
            createdAt: previous?.createdAt,
          },
          previous || null,
          currentForm,
          () => {
            posted = true;
          },
        );
      } else if (form.kind === "folder") {
        await a.changeList("caseFolders", (project) => {
          if (
            !sameProjectData(
              project.caseFolders?.find((v: RecordData) => v.id === id) || null,
              previous || null,
            )
          )
            throw Error("分组已变化，请重新打开");
          saveCaseFolder(
            project,
            previous?.id,
            { name: name(), sourceRequestId: source, parentId: family() },
            id,
          );
        });
      } else {
        await a.changeList("cases", (project) => {
          const chosen = form.cases!;
          if (
            chosen.some(
              (v) =>
                !sameProjectData(
                  project.cases.find((entry: RecordData) => entry.id === v.id),
                  v,
                ),
            )
          )
            throw Error("选中用例已变化，请重新选择");
          moveSelectedCases(
            project,
            source,
            chosen.map((v) => v.id),
            family(),
          );
        });
      }
      if (p.live()) p.close();
    } catch (e) {
      if (p.live()) {
        reconcile.set(posted);
        error.set(
          (e as Error).message +
            (posted ? "。请读取本地项目核对保存结果。" : ""),
        );
      }
    } finally {
      writing.set(false);
    }
  }
  async function read() {
    if (writing()) return;
    writing.set(true);
    try {
      const latest = await w.api(w.projectPath());
      if (!p.live() || latest.id !== owner) return;
      const saved = latest.cases.find((v: RecordData) => v.id === id);
      if (!w.dirty()) await w.refresh();
      if (!p.live()) return;
      if (!sameProjectData(saved || null, previous || null)) {
        error.set("本地项目中已有该用例的新版本，请关闭后重新打开核对。");
      } else {
        reconcile.set(false);
        error.set("已读取本地项目，可继续编辑。");
      }
    } catch (e) {
      if (p.live()) error.set((e as Error).message);
    } finally {
      writing.set(false);
    }
  }
  const title =
    form.kind === "move"
      ? "批量移动用例"
      : form.kind === "folder"
        ? previous
          ? "编辑用例分组"
          : "新建用例分组"
        : previous
          ? "编辑接口用例"
          : "新建接口用例";
  return (
    <ShareWindow
      title={title}
      width={form.kind === "case" ? 720 : 525}
      height={form.kind === "case" ? 600 : 328}
      form
      drawer={form.kind === "case"}
      notice={
        form.kind === "case" && error() ? (
          <View
            style={{
              paddingVertical: 8,
              paddingHorizontal: 16,
              borderTopWidth: 1,
              borderColor: colors().line,
              backgroundColor: colors().panel,
            }}
          >
            <Label wrap color={colors().red}>
              {error()}
            </Label>
          </View>
        ) : undefined
      }
      locked={writing()}
      close={p.close}
      focus={form.kind === "move" ? undefined : () => first?.focus()}
      action={
        reconcile() ? "读取本地项目" : form.kind === "case" ? "保存" : "确定"
      }
      submit={() => {
        void (reconcile() ? read() : save());
      }}
    >
      <View
        style={{
          ...row,
          alignItems: windowSize().width <= 460 ? "stretch" : "flex-end",
          flexDirection: windowSize().width <= 460 ? "column" : "row",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <If when={form.kind !== "move"}>
          {() => (
            <View
              style={{
                flexGrow: 1,
                flexBasis: windowSize().width <= 460 ? "auto" : 0,
                minWidth: 140,
                gap: 5,
              }}
            >
              <Label>{form.kind === "case" ? "用例名称" : "名称"}</Label>
              <Field
                id="case-name"
                style={{ height: 37 }}
                label={form.kind === "case" ? "用例名称" : "分组名称"}
                value={name()}
                change={name.set}
                disabled={writing() || reconcile()}
                bind={(v) => (first = v)}
              />
            </View>
          )}
        </If>
        <View
          style={{
            flexGrow: 1,
            flexBasis: windowSize().width <= 460 ? "auto" : 0,
            minWidth: 135,
            gap: 5,
          }}
        >
          <Label>
            {form.kind === "move"
              ? "目标分组"
              : form.kind === "folder"
                ? "父分组"
                : "分组"}
          </Label>
          <Choice
            id="case-folder"
            label={form.kind === "folder" ? "父分组" : "目标分组"}
            value={family()}
            change={family.set}
            options={choices()}
            disabled={writing() || reconcile()}
            style={{
              height: 37,
              borderWidth: 1,
              borderColor: colors().edge,
              borderRadius: 5,
            }}
          />
        </View>
      </View>
      <If
        when={form.kind === "case"}
        else={
          <Label wrap color={colors().muted}>
            {form.kind === "move"
              ? "移动 " + form.cases!.length + " 个用例，不改变请求快照。"
              : "仅组织用例，不改变请求快照。只能删除空分组。"}
          </Label>
        }
      >
        {() => (
          <View style={{ gap: 5 }}>
            <Label>独立请求快照</Label>
            <Field
              id="case-snapshot"
              label="独立请求快照"
              multiline
              value={raw()}
              change={raw.set}
              disabled={writing() || reconcile()}
              style={{
                height: Math.min(
                  440,
                  Math.max(170, windowSize().height * 0.42),
                ),
                fontFamily: "monospace",
                padding: 10,
              }}
            />
          </View>
        )}
      </If>
      <If when={form.kind !== "case" && !!error()}>
        {() => (
          <Label wrap color={colors().red}>
            {error()}
          </Label>
        )}
      </If>
    </ShareWindow>
  );
}
