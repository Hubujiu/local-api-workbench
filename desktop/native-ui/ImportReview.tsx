import { computed, signal, View, windowSize } from "nsh";
import {
  importReviewPresentation,
  actionLabels,
  kindLabels,
} from "../../public/import-review-model.js";
import { Button, Label, caption, colors, row } from "./controls";
import { ShareCheck } from "./SharePicker";
import { ProjectDialog } from "./ProjectDialog";
import type { RecordData } from "./workspace";

export function ImportReview(p: {
  plan: RecordData;
  document: string;
  format: string;
  owner: string;
  filename: string;
  scope: any;
  keys: string[];
  ready: boolean;
  busy: boolean;
  problem: string;
  change: (keys: string[]) => void;
  refresh: () => void;
  save: () => Promise<void>;
  close: () => void;
}) {
  const page = signal(0);
  const model = computed(() =>
    importReviewPresentation(
      p.plan,
      { format: p.format, document: p.document },
      p.scope,
      p.ready,
      caption,
    ),
  );
  const total = () => p.scope?.labels.size || 0;
  const all = () => total() > 0 && p.keys.length === total();
  const toggleAll = () =>
    p.change(all() ? [] : Array.from(p.scope.labels.keys()));
  const toggle = (key: string) =>
    p.change(
      p.keys.includes(key) ? p.keys.filter((v) => v !== key) : [...p.keys, key],
    );
  const summary = (kind: string) =>
    kind === "selected"
      ? caption("资源") + "（" + p.keys.length + "/" + total() + "）"
      : caption((kindLabels as RecordData)[kind]) +
        "（" +
        (p.scope && !model().apipost && kind === "api"
          ? p.keys.length + "/"
          : "") +
        model().count(kind) +
        "）";
  const action = (item: RecordData) =>
    caption(
      p.scope && !p.ready
        ? "待更新"
        : p.scope && item.action === "skip"
          ? "未选"
          : (actionLabels as RecordData)[item.action],
    );
  const note = () =>
    [
      caption(model().notice),
      caption("此预览不保存项目或发送请求。"),
      p.plan.warnings?.length
        ? caption("有 {count} 条警告。").replace(
            "{count}",
            String(p.plan.warnings.length),
          )
        : "",
      p.plan.blockers?.length
        ? caption("有 {count} 处阻止导入的冲突。").replace(
            "{count}",
            String(p.plan.blockers.length),
          )
        : "",
    ]
      .filter(Boolean)
      .join(" ");
  let heading: any;
  return (
    <ProjectDialog
      fileReview
      title={p.format === "apipost" ? "预览 Apipost" : "预览 Swagger / OpenAPI"}
      width={818}
      height={671}
      submitLabel="确认导入"
      canSave={p.ready && !p.busy}
      close={p.close}
      save={p.save}
      focus={() => heading?.focus()}
    >
      <View
        ref={(v) => (heading = v)}
        focusable
        accessibilityLabel={caption("文件导入计划")}
        testID="import-review-content"
        style={{ minHeight: Math.min(671, windowSize().height - 24) - 123 }}
      >
        <View
          style={{
            ...row,
            flexWrap: "wrap",
            gap: 18,
            paddingHorizontal: 8,
            paddingTop: 10,
            paddingBottom: 14,
            borderBottomWidth: 1,
            borderColor: colors().line,
          }}
        >
          <Each
            of={
              p.scope && model().apipost
                ? ["api", "model", "environment", "folder", "selected"]
                : ["api", "model", "environment", "folder"]
            }
            key={(v) => v}
          >
            {(kind, i) => (
              <Label color={i() === 0 ? colors().blue : colors().text}>
                {summary(kind())}
              </Label>
            )}
          </Each>
        </View>
        <Label wrap style={{ marginTop: 12, marginBottom: 4 }}>
          {caption("{file} · 导入到「{project}」").replace(
            /\{(file|project)\}/g,
            (_, key) => (key === "file" ? p.filename : p.owner),
          )}
        </Label>
        <If when={p.scope}>
          {() => (
            <View>
              <View
                style={{
                  ...row,
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 8,
                  paddingTop: 4,
                }}
              >
                <View style={{ ...row, gap: 3 }}>
                  <ShareCheck
                    size={16}
                    label={caption(model().apipost ? "全选资源" : "全选接口")}
                    on={all()}
                    mixed={p.keys.length > 0 && !all()}
                    disabled={p.busy}
                    change={toggleAll}
                  />
                  <View
                    onPress={() => {
                      if (!p.busy) toggleAll();
                    }}
                    style={{ cursor: "pointer" }}
                  >
                    <Label>
                      {caption(model().apipost ? "全选资源" : "全选接口")}
                    </Label>
                  </View>
                </View>
                <Button
                  id="import-review-refresh"
                  outline
                  label={caption("更新预览")}
                  disabled={p.busy || p.ready || !p.keys.length}
                  onPress={p.refresh}
                />
              </View>
              <If when={!p.ready}>
                {() => (
                  <Label
                    wrap
                    color={colors().muted}
                    style={{ marginVertical: 4 }}
                  >
                    {caption("请更新预览以核对实际导入的依赖。")}
                  </Label>
                )}
              </If>
            </View>
          )}
        </If>
        <View
          role="list"
          accessibilityLabel={caption("计划导入资源")}
          style={{ marginTop: 4, marginBottom: 20, paddingLeft: 14, gap: 1 }}
        >
          <Each
            of={model().rows.slice(page() * 40, (page() + 1) * 40)}
            key={(item: any) => item.row.key || item.name}
          >
            {(item: any) => (
              <View style={{ ...row, minHeight: 34, gap: 8 }}>
                <If when={item().choice}>
                  {() => (
                    <ShareCheck
                      size={16}
                      label={item().name}
                      on={p.keys.includes(item().row.key)}
                      disabled={p.busy}
                      change={() => toggle(item().row.key)}
                    />
                  )}
                </If>
                <View
                  style={{
                    ...row,
                    flex: 1,
                    minWidth: 0,
                    gap: 8,
                    cursor: item().choice ? "pointer" : "default",
                  }}
                  onPress={() => {
                    if (item().choice && !p.busy) toggle(item().row.key);
                  }}
                >
                  <If when={item().method}>
                    {() => (
                      <Label bold color={colors().green}>
                        {item().method}
                      </Label>
                    )}
                  </If>
                  <Label wrap style={{ flex: 1, minWidth: 0 }}>
                    {item().name}
                  </Label>
                </View>
                <Label
                  style={{
                    paddingHorizontal: 7,
                    paddingVertical: 4,
                    borderRadius: 4,
                    backgroundColor: colors().panel,
                  }}
                >
                  {action(item().row)}
                </Label>
              </View>
            )}
          </Each>
        </View>
        <If when={model().rows.length > 40}>
          {() => (
            <View style={{ ...row, gap: 6 }}>
              <Button
                label={caption("上一页")}
                disabled={!page()}
                onPress={() => page.set(page() - 1)}
              />
              <Label>
                {page() + 1 + " / " + Math.ceil(model().rows.length / 40)}
              </Label>
              <Button
                label={caption("下一页")}
                disabled={(page() + 1) * 40 >= model().rows.length}
                onPress={() => page.set(page() + 1)}
              />
            </View>
          )}
        </If>
        <View style={{ flexGrow: 1 }} />
        <Label wrap style={{ paddingVertical: 8 }}>
          {note()}
        </Label>
        <If when={p.problem}>
          {() => (
            <Label wrap color={colors().red}>
              {p.problem}
            </Label>
          )}
        </If>
      </View>
    </ProjectDialog>
  );
}
