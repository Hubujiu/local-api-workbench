import { signal, View } from "nsh";
import { ProjectDialog } from "./ProjectDialog";
import {
  directoryMoveChoices,
  directoryStructureIssue,
  directoryStructureScope,
  moveDirectorySelection,
  recycleDirectorySelection,
  type DirectoryStructureAction,
  type DirectoryStructureIntent,
} from "./directory-structure";
import type { DirectorySelection } from "./directory-batch";
import { Label, MenuChoice, caption, colors } from "./controls";
import type { Workspace } from "./workspace";

export type DirectoryResourceControls = {
  canChange: (items: DirectorySelection[]) => boolean;
  changed: (
    action: DirectoryStructureAction,
    items: DirectorySelection[],
  ) => void;
};

export function DirectoryStructureDialog(p: {
  w: Workspace;
  intent: DirectoryStructureIntent;
  current: () => boolean;
  controls: DirectoryResourceControls;
  applied: () => void;
  close: () => void;
}) {
  const { w, intent } = p;
  const trash = intent.action === "trash";
  const affected = directoryStructureScope(intent);
  const implicit = affected.length - intent.items.length;
  const issue = directoryStructureIssue(intent);
  const busy = () => !p.controls.canChange(affected);
  const folder = signal("");
  const destinations = (trash ? [] : directoryMoveChoices(intent)).map(
    ([value, label]) => ({
      value,
      label: value ? label : caption(label),
    }),
  );
  let target: any,
    pending = () => false;
  async function save() {
    if (issue) throw Error(issue);
    if (busy()) throw Error("请先保存协议草稿并结束相关连接");
    const current = () => p.current() && p.controls.canChange(affected);
    if (trash) await recycleDirectorySelection(w, intent, affected, current);
    else await moveDirectorySelection(w, intent, affected, folder(), current);
    p.controls.changed(intent.action, affected);
    w.say(caption(trash ? "已移到回收站" : "已移动接口"));
    p.applied();
  }
  const countLabel = caption("确定将选中的 {count} 个接口移到回收站？").replace(
    "{count}",
    String(intent.items.length),
  );
  return (
    <ProjectDialog
      title={trash ? "删除接口" : "移动"}
      width={520}
      height={implicit || issue || busy() ? 226 : 185}
      cancelFocus={trash || !!issue}
      focus={() => target?.focus()}
      canSave={p.current() && !issue && !busy()}
      close={p.close}
      bindPending={(active) => (pending = active)}
      save={save}
    >
      <View testID="directory-structure-dialog" style={{ gap: 8 }}>
        <If
          when={trash}
          else={
            <MenuChoice
              id="directory-move-destination"
              label={caption("目标目录")}
              options={destinations}
              value={folder()}
              change={folder.set}
              bind={(v) => (target = v)}
              disabled={!!issue || pending()}
              style={{
                height: 37,
                borderWidth: 1,
                borderColor: colors().line,
                backgroundColor: colors().bg,
                borderRadius: 5,
              }}
            />
          }
        >
          {() => <Label wrap>{countLabel}</Label>}
        </If>
        <If when={implicit > 0}>
          {() => (
            <Label wrap color={colors().muted}>
              {caption("所选 TCP 客户端包含 {count} 个关联方法。").replace(
                "{count}",
                String(implicit),
              )}
            </Label>
          )}
        </If>
        <If when={issue || busy()}>
          {() => (
            <Label wrap color={colors().muted}>
              {caption(issue || "请先保存协议草稿并结束相关连接")}
            </Label>
          )}
        </If>
      </View>
    </ProjectDialog>
  );
}
