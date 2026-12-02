import { cleanup, Scroll, signal, View, windowSize, type JSX } from "nsh";
import { AlertDialog } from "nsh/base";
import {
  caseFolderPath,
  orderedCaseEntries,
  removeEmptyCaseFolder,
} from "../../public/case-folder-model.js";
import { deleteSelectedCases } from "../../public/case-selection.js";
import { sameProjectData } from "../../public/project-data-copy.js";
import { Button, Glyph, Label, caption, colors, points, row } from "./controls";
import { CaseDialog, type CaseForm } from "./CaseDialog";
import { createCaseActions } from "./case-actions";
import { ShareCheck } from "./SharePicker";
import type { RecordData, Workspace } from "./workspace";

export function CaseWorkspace(p: { w: Workspace; createPlan: () => void }) {
  const w = p.w,
    owner = w.project()!.id,
    source = w.selected();
  let mounted = true,
    focusTarget: any,
    add: any;
  cleanup(() => {
    mounted = false;
  });
  const owns = () =>
    mounted &&
    w.project()?.id === owner &&
    w.selected() === source &&
    w.pane() === "apis" &&
    w.mode() === "接口用例";
  const a = createCaseActions(w, owner, source, owns),
    session = a.state,
    busy = a.locked,
    folders = () =>
      ((w.project()?.caseFolders || []) as RecordData[]).filter(
        (v) => v.sourceRequestId === source,
      ),
    cases = () =>
      ((w.project()?.cases || []) as RecordData[]).filter(
        (v) => v.sourceRequestId === source,
      );
  const form = signal<CaseForm | null>(null),
    help = signal(false),
    closed = signal<string[]>([]),
    urls = signal<string[]>([]),
    compact = () => windowSize().width <= 700,
    empty = () => !cases().length && !folders().length;
  const selected = () =>
      cases().filter((v) => session.selection().includes(v.id)),
    active = () => w.caseRun()?.key === a.key;
  function open(formState: CaseForm, button?: any) {
    if (!busy()) {
      focusTarget = button || add;
      form.set(formState);
    }
  }
  function close() {
    form.set(null);
    setTimeout(() => {
      if (owns()) (focusTarget || add)?.focus();
    }, 0);
  }
  function toggle(list: string[], id: string) {
    return list.includes(id) ? list.filter((v) => v !== id) : [...list, id];
  }
  async function remove(items: RecordData[]) {
    if (!owns() || busy() || !items.length) return;
    const { action } = await AlertDialog.show({
      title: "删除接口用例",
      description:
        items.length === 1
          ? "删除用例「" + items[0].name + "」？历史执行记录仍保留。"
          : "删除选中的 " +
            items.length +
            " 个接口用例？历史执行记录及分组仍保留。",
      actions: [
        { id: "cancel", label: "取消", role: "cancel" },
        { id: "delete", label: "删除", role: "destructive" },
      ],
    });
    if (!owns() || action !== "delete" || busy()) return;
    const ids = items.map((v) => v.id);
    await a.changeList("cases", (project) => {
      if (
        items.some(
          (v) =>
            !sameProjectData(
              project.cases.find((item: RecordData) => item.id === v.id),
              v,
            ),
        )
      )
        throw Error("选中用例已更新");
      deleteSelectedCases(project, source, ids);
    });
    session.selection.set(
      session.selection().filter((id) => !ids.includes(id)),
    );
  }
  async function removeFolder(folder: RecordData) {
    const { action } = await AlertDialog.show({
      title: "删除空用例分组",
      description: "删除空分组「" + folder.name + "」？",
      actions: [
        { id: "cancel", label: "取消", role: "cancel" },
        { id: "delete", label: "删除", role: "destructive" },
      ],
    });
    if (action !== "delete" || !owns() || busy()) return;
    await a.changeList("caseFolders", (project) => {
      if (
        !sameProjectData(
          project.caseFolders.find((v: RecordData) => v.id === folder.id),
          folder,
        )
      )
        throw Error("分组已变化");
      removeEmptyCaseFolder(project, folder.id);
    });
  }
  const small = { height: 26, paddingHorizontal: 7, borderRadius: 4 };
  function group(parent: string, depth = 0): JSX.Element {
    const direct = () =>
        orderedCaseEntries(
          cases().filter((v) => (v.folderId || "") === parent),
        ) as RecordData[],
      children = () =>
        orderedCaseEntries(
          folders().filter((v) => (v.parentId || "") === parent),
        ) as RecordData[];
    return (
      <View style={{ gap: 8, minWidth: 0 }}>
        <Each of={direct()} key={(v) => v.id}>
          {(item) => {
            let edit: any;
            const chosen = () => session.selection().includes(item().id),
              evidence = () => session.evidence()[item().id],
              method = () => String(item().request.method || "GET"),
              showURL = () => urls().includes(item().id);
            function flip() {
              session.selection.set(toggle(session.selection(), item().id));
            }
            return (
              <View
                style={{
                  gap: 4,
                  minWidth: 0,
                  padding: 7,
                  borderWidth: 1,
                  borderRadius: 4,
                  borderColor: chosen() ? colors().blue : colors().line,
                  backgroundColor: chosen() ? colors().hover : colors().subtle,
                }}
              >
                <View style={{ ...row, gap: 6, flexWrap: "wrap" }}>
                  <ShareCheck
                    label={"选择用例 " + item().name}
                    on={chosen()}
                    disabled={busy()}
                    change={flip}
                  />
                  <Label
                    bold
                    size={12}
                    color={
                      method() === "GET"
                        ? colors().green
                        : method() === "DELETE"
                          ? colors().red
                          : method() === "POST"
                            ? colors().amber
                            : colors().blue
                    }
                  >
                    {method()}
                  </Label>
                  <Label wrap bold style={{ minWidth: 72, flexGrow: 1 }}>
                    {item().name}
                  </Label>
                  <View style={{ ...row, gap: 5, flexWrap: "wrap" }}>
                    <Button
                      label="地址"
                      title={item().name + " 的快照地址"}
                      size={12}
                      style={small}
                      expanded={showURL()}
                      onPress={() => urls.set(toggle(urls(), item().id))}
                    />
                    <Button
                      label="运行用例"
                      id={"run-case-" + item().id}
                      size={12}
                      outline
                      disabled={busy()}
                      style={small}
                      onPress={() => w.act(() => a.run([item().id], true))}
                    />
                    <Button
                      label="编辑快照"
                      bind={(v) => (edit = v)}
                      id={"edit-case-" + item().id}
                      size={12}
                      outline
                      disabled={busy()}
                      style={small}
                      onPress={() => open({ kind: "case", item: item() }, edit)}
                    />
                    <Button
                      label="删除"
                      id={"delete-case-" + item().id}
                      size={12}
                      outline
                      color={colors().red}
                      disabled={busy()}
                      style={small}
                      onPress={() => w.act(() => remove([item()]))}
                    />
                  </View>
                </View>
                <If when={showURL()}>
                  {() => (
                    <Label
                      wrap
                      size={12}
                      style={{
                        padding: 6,
                        fontFamily: "monospace",
                        userSelect: "text",
                      }}
                    >
                      {item().request.url}
                    </Label>
                  )}
                </If>
                <If when={evidence()}>
                  {() => {
                    const data = () => evidence()!.data,
                      text = () =>
                        (data().outcome === "passed"
                          ? "通过"
                          : data().outcome === "not-run"
                            ? "本批次未运行"
                            : data().outcome === "error"
                              ? "调用错误"
                              : "未通过") +
                        " · " +
                        (data().status != null
                          ? "HTTP " + data().status
                          : data().outcome === "not-run"
                            ? "未发送"
                            : "未取得HTTP响应") +
                        (data().evidenceTruncated ? " · 摘要" : "");
                    return (
                      <View style={{ paddingHorizontal: 8, gap: 4 }}>
                        <Button
                          id={"case-result-" + item().id}
                          expanded={evidence()!.open}
                          label={text()}
                          icon={
                            evidence()!.open ? "chevron-down" : "chevron-right"
                          }
                          style={{ alignSelf: "flex-start" }}
                          onPress={() => {
                            session.evidence.set({
                              ...session.evidence(),
                              [item().id]: {
                                data: data(),
                                open: !evidence()!.open,
                              },
                            });
                          }}
                        />
                        <If when={evidence()!.open}>
                          {() => (
                            <Label
                              wrap
                              size={12}
                              style={{
                                fontFamily: "monospace",
                                lineHeight: points(19),
                                userSelect: "text",
                              }}
                            >
                              {JSON.stringify(data(), null, 2)}
                            </Label>
                          )}
                        </If>
                      </View>
                    );
                  }}
                </If>
              </View>
            );
          }}
        </Each>
        <Each of={children()} key={(v) => v.id}>
          {(folder) => {
            let edit: any;
            const openFolder = () => !closed().includes(folder().id),
              occupied = () =>
                cases().some((v) => v.folderId === folder().id) ||
                folders().some((v) => v.parentId === folder().id);
            return (
              <View
                style={{
                  borderWidth: 1,
                  borderRadius: 4,
                  borderColor: colors().line,
                  minWidth: 0,
                }}
              >
                <View style={{ ...row, gap: 5, flexWrap: "wrap", padding: 5 }}>
                  <Button
                    title={caseFolderPath(folders(), folder().id)}
                    label={folder().name}
                    icon={openFolder() ? "chevron-down" : "chevron-right"}
                    expanded={openFolder()}
                    style={{ flexGrow: 1, justifyContent: "flex-start" }}
                    onPress={() => closed.set(toggle(closed(), folder().id))}
                  />
                  <Button
                    label="编辑分组"
                    bind={(v) => (edit = v)}
                    size={12}
                    outline
                    disabled={busy()}
                    style={small}
                    onPress={() =>
                      open({ kind: "folder", item: folder() }, edit)
                    }
                  />
                  <Button
                    label="删除空分组"
                    size={12}
                    outline
                    disabled={busy() || occupied()}
                    style={small}
                    onPress={() => w.act(() => removeFolder(folder()))}
                  />
                </View>
                <If when={openFolder()}>
                  {() => (
                    <View style={{ padding: depth > 2 ? 3 : 8 }}>
                      <If
                        when={occupied()}
                        else={<Label color={colors().muted}>空用例分组</Label>}
                      >
                        {() => group(folder().id, depth + 1)}
                      </If>
                    </View>
                  )}
                </If>
              </View>
            );
          }}
        </Each>
      </View>
    );
  }
  const menu = () => (
    <View style={{ padding: 8, gap: 4, minWidth: 0 }}>
      <View style={{ ...row, minHeight: 32, paddingHorizontal: 16, gap: 6 }}>
        <Glyph name="☷" size={14} />
        <Label>接口用例</Label>
      </View>
      <View
        style={{
          minHeight: 32,
          borderRadius: 3,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors().hover,
        }}
      >
        <Label>请求快照</Label>
      </View>
      <Button
        label="创建执行计划"
        icon="⑂"
        style={{
          justifyContent: "flex-start",
          paddingHorizontal: 16,
          height: 32,
        }}
        disabled={busy()}
        onPress={p.createPlan}
      />
      <Button
        id="case-help"
        label="用例说明"
        icon={help() ? "chevron-down" : "chevron-right"}
        size={12}
        color={colors().muted}
        expanded={help()}
        style={{ justifyContent: "flex-start" }}
        onPress={() => help.set(!help())}
      />
      <If when={help()}>
        {() => (
          <View style={{ paddingHorizontal: 8, gap: 6 }}>
            <Label wrap size={12} color={colors().muted}>
              每个用例保存独立请求快照，可覆盖参数、断言和脚本。原接口修改不会自动覆盖用例。分组仅组织用例，不改变请求快照。
            </Label>
            <If when={!empty()}>
              {() => (
                <Label wrap size={12} color={colors().muted}>
                  单次最多 100 个、请求快照总量 4
                  MiB，按列表顺序串行运行。用例未通过会继续，调用错误会停止。取消会停止后续用例。
                </Label>
              )}
            </If>
          </View>
        )}
      </If>
    </View>
  );
  function tile(
    label: string,
    kind: "case" | "folder",
    icon: string,
    tint: string,
  ) {
    let ref: any;
    return (
      <Button
        id={"new-" + kind + "-tile"}
        title={label}
        outline
        disabled={busy()}
        bind={(v) => {
          ref = v;
          if (kind === "case") add = v;
        }}
        style={{
          flexDirection: "column",
          width: compact()
            ? Math.min(150, (windowSize().width - 100) / 2)
            : 160,
          height: compact() ? 126 : 160,
          gap: 20,
          backgroundColor: colors().panel,
          borderColor: colors().line,
          borderRadius: 4,
        }}
        onPress={() => open({ kind }, ref)}
      >
        <View
          style={{
            height: 34,
            width: 34,
            borderRadius: 6,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: tint,
          }}
        >
          <Glyph name={icon} size={24} color="#ffffff" />
        </View>
        <Label bold size={14}>
          {label}
        </Label>
      </Button>
    );
  }
  return (
    <View
      style={{
        flex: 1,
        minHeight: 0,
        paddingHorizontal: 16,
        flexDirection: compact() ? "column" : "row",
        gap: empty() ? 0 : 12,
      }}
    >
      <Scroll
        style={{
          width: compact() ? undefined : windowSize().width >= 1240 ? 195 : 169,
          maxHeight: compact() ? (help() ? 190 : 152) : undefined,
          flexShrink: 0,
          backgroundColor: colors().panel,
          borderRadius: 4,
        }}
      >
        {menu()}
      </Scroll>
      <If
        when={empty()}
        else={
          <Scroll style={{ flex: 1, minWidth: 0, paddingBottom: 16 }}>
            <View style={{ gap: 10 }}>
              <View
                style={{
                  ...row,
                  gap: 6,
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                }}
              >
                <View
                  style={{ ...row, gap: 4, flexWrap: "wrap", minWidth: 70 }}
                >
                  <ShareCheck
                    label="全选用例"
                    on={
                      !!cases().length && selected().length === cases().length
                    }
                    mixed={
                      selected().length > 0 &&
                      selected().length < cases().length
                    }
                    disabled={busy() || !cases().length}
                    change={() =>
                      session.selection.set(
                        selected().length === cases().length
                          ? []
                          : cases().map((v) => v.id),
                      )
                    }
                  />
                  <Label size={12}>全选</Label>
                  <If when={selected().length > 0}>
                    {() => (
                      <View style={{ ...row, gap: 4, flexWrap: "wrap" }}>
                        <Label size={12} color={colors().muted}>
                          已选 {selected().length} 项
                        </Label>
                        <Button
                          label="运行所选"
                          outline
                          size={12}
                          disabled={busy()}
                          style={small}
                          onPress={() =>
                            w.act(() => a.run(selected().map((v) => v.id)))
                          }
                        />
                        <Button
                          label="移动所选"
                          outline
                          size={12}
                          disabled={busy()}
                          style={small}
                          onPress={() =>
                            open({ kind: "move", cases: selected() })
                          }
                        />
                        <Button
                          label="删除所选"
                          outline
                          size={12}
                          disabled={busy()}
                          color={colors().red}
                          style={small}
                          onPress={() => w.act(() => remove(selected()))}
                        />
                      </View>
                    )}
                  </If>
                </View>
                <View style={{ ...row, gap: 5, flexWrap: "wrap" }}>
                  <Button
                    label="添加分组"
                    outline
                    size={12}
                    disabled={busy()}
                    style={small}
                    onPress={() => open({ kind: "folder" })}
                  />
                  <Button
                    label="添加用例"
                    bind={(v) => (add = v)}
                    outline
                    size={12}
                    disabled={busy()}
                    style={small}
                    onPress={() => open({ kind: "case" }, add)}
                  />
                  <Button
                    label="全部运行"
                    id="run-all-cases"
                    primary
                    size={12}
                    disabled={busy() || !cases().length}
                    style={small}
                    onPress={() =>
                      w.act(() => a.run(a.rows().map((v) => v.id)))
                    }
                  />
                  <If when={active()}>
                    {() => (
                      <Button
                        label="取消运行"
                        outline
                        size={12}
                        style={small}
                        onPress={() => w.act(w.cancelRun)}
                      />
                    )}
                  </If>
                </View>
              </View>
              <If when={session.batch()}>
                {() => (
                  <Label id="case-batch-status" wrap>
                    {session.batch()!.running
                      ? "运行中"
                      : session.batch()!.cancelled
                        ? "已取消"
                        : session.batch()!.stoppedOnError
                          ? "已停止（调用错误）"
                          : "已完成"}{" "}
                    {session.batch()!.completed} / {session.batch()!.total} ·
                    通过 {session.batch()!.passed} · 未通过{" "}
                    {session.batch()!.failed}{" "}
                    {session.batch()!.currentName || ""}
                  </Label>
                )}
              </If>
              {group("")}
            </View>
          </Scroll>
        }
      >
        {() => (
          <Scroll style={{ flex: 1, minWidth: 0 }}>
            <View
              style={{
                minHeight: Math.max(
                  compact() ? 180 : 215,
                  windowSize().height -
                    (compact() ? (help() ? 411 : 372) : 164),
                ),
                alignItems: "center",
                justifyContent: "center",
                paddingLeft: windowSize().width >= 1000 ? 12 : 0,
                paddingTop: windowSize().width >= 1000 ? 22 : 0,
              }}
            >
              <View
                style={{
                  ...row,
                  gap: 18,
                  justifyContent: "center",
                  flexWrap: "wrap",
                  padding: 8,
                }}
              >
                {tile(caption("添加用例"), "case", "☷", "#5284ff")}
                {tile(caption("添加分组"), "folder", "folder-add", "#aa7aec")}
              </View>
            </View>
          </Scroll>
        )}
      </If>
      <If when={form()}>
        {() => {
          const opened = form()!;
          return (
            <CaseDialog
              w={w}
              actions={a}
              form={opened}
              live={() => owns() && form() === opened}
              close={close}
            />
          );
        }}
      </If>
    </View>
  );
}
