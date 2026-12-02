import { View } from "nsh";
import {
  canEditDebugURLQuery,
  changeDebugURLQueryValue,
  debugURLQueryBlankState,
  inspectDebugURLQuery,
  prepareLiteralQueryRows,
  projectedRows,
} from "../../public/debug-url-query-model.js";
import { literalQueryEffectiveURL } from "../../public/literal-query-rows.js";
import { debugPairSelection } from "../../public/debug-pair-model.js";
import { Button, Field, Label, colors, row } from "./controls";
import { ShareCheck } from "./SharePicker";
import type { RecordData, Workspace } from "./workspace";

export function LiteralQuery(p: { w: Workspace }) {
  const w = p.w,
    id = w.selected(),
    r = () => w.current()!,
    owner = () => w.project()!;
  const parsed = (): RecordData | null => projectedRows(owner(), r()) || null;
  const rows = (): RecordData[] => parsed()?.rows || [];
  const editable = () => canEditDebugURLQuery(owner(), r()),
    toggle = () => editable() && !owner().literalQueryEditorIssue;
  const equality = () =>
    debugURLQueryBlankState({ rows: rows().filter((item) => item.enabled) });
  const selection = () => debugPairSelection(rows());
  const field = (i: number) => "debug-literal/" + i;
  const pending = (i: number) => w.designInputs()[id]?.[field(i)];
  const error = "需输入有效的 URL 编码值，例如 %2B。";
  function write(list: RecordData[]) {
    const update = prepareLiteralQueryRows(
      owner(),
      r(),
      list.map(({ enabled, token }) => ({ enabled, token })),
    );
    if (!update) throw Error(error);
    w.edit(
      { url: update.url },
      update.editor ? { literalQueryEditor: update.editor } : {},
    );
  }
  function change(i: number, value: string) {
    if (!editable() || !rows()[i]?.enabled) return;
    const full = literalQueryEffectiveURL(r().url, rows(), true);
    const next = changeDebugURLQueryValue(full, i, value);
    if (!next) {
      w.pendingDesign(id, field(i), { text: value, error });
      return;
    }
    const token = inspectDebugURLQuery(next)!.tokens![i];
    if (rows()[i].token !== token)
      write(rows().map((v, n) => (n === i ? { ...v, token } : v)));
    w.pendingDesign(id, field(i));
  }
  function enabled(i: number, on: boolean) {
    if (!toggle()) return;
    const list = rows().map((v, n) =>
      n === i || i === -1 ? { ...v, enabled: on } : v,
    );
    write(list);
    list.forEach((v, n) => {
      if (!v.enabled) w.pendingDesign(id, field(n));
    });
  }
  function setEqual() {
    const equals = equality() !== "true";
    write(
      rows().map((v) =>
        v.enabled && !v.value
          ? { ...v, token: v.key + (equals ? "=" : "") }
          : v,
      ),
    );
  }
  const half = { flex: 1, minWidth: 0 };
  return (
    <If when={parsed() || owner().literalQueryEditorIssue}>
      {() => (
        <View style={{ gap: 5 }}>
          <If when={!!owner().literalQueryEditorIssue}>
            {() => (
              <Label wrap color={colors().muted}>
                本地保留的未启用查询项暂不可读；有效 URL 和普通参数仍可编辑。
              </Label>
            )}
          </If>
          <If when={parsed()?.opaque}>
            {() => (
              <Label wrap color={colors().muted}>
                此 URL 查询无法安全拆分，请直接编辑请求地址。
              </Label>
            )}
          </If>
          <If when={rows().length > 0}>
            {() => (
              <View style={{ gap: 5 }}>
                <View style={{ ...row, gap: 8, flexWrap: "wrap" }}>
                  <Label bold>URL 中的查询</Label>
                  <If when={editable() && equality() !== null}>
                    {() => (
                      <Button
                        label="URL 空值等号"
                        title={
                          equality() === "true"
                            ? "省略 URL 查询空值的等号"
                            : "保留 URL 查询空值的等号"
                        }
                        selected={equality() === "true"}
                        outline
                        onPress={() => w.act(setEqual)}
                      />
                    )}
                  </If>
                </View>
                <Label wrap color={colors().muted}>
                  {editable()
                    ? "未启用项保留在本地项目，但不进入实际 URL；不影响下方参数表。"
                    : "此 URL 查询仅供查看。原有定义及参数表不会改写。"}
                </Label>
                <View
                  style={{
                    borderWidth: 1,
                    borderColor: colors().line,
                    borderRadius: 4,
                  }}
                >
                  <View
                    style={{
                      ...row,
                      minHeight: 33,
                      paddingHorizontal: 6,
                      backgroundColor: colors().panel,
                    }}
                  >
                    <View style={{ ...row, ...half }}>
                      <If when={toggle()}>
                        {() => (
                          <ShareCheck
                            label="启用全部 URL 查询项"
                            on={selection().checked}
                            mixed={selection().indeterminate}
                            change={() =>
                              w.act(() => enabled(-1, !selection().checked))
                            }
                          />
                        )}
                      </If>
                      <Label bold>参数名</Label>
                    </View>
                    <Label bold style={half}>
                      编码值
                    </Label>
                  </View>
                  <Each of={rows().map((_, i) => i)} key={(i) => i}>
                    {(pos) => {
                      const item = () => rows()[pos()] || {};
                      return (
                        <View
                          style={{
                            ...row,
                            gap: 4,
                            paddingHorizontal: 6,
                            minHeight: 36,
                            borderTopWidth: 1,
                            borderColor: colors().line,
                          }}
                        >
                          <View style={{ ...row, ...half }}>
                            <If when={toggle()}>
                              {() => (
                                <ShareCheck
                                  label={
                                    "启用 URL 查询项 " +
                                    (pos() + 1) +
                                    "：" +
                                    item().key
                                  }
                                  on={item().enabled}
                                  change={() =>
                                    w.act(() => enabled(pos(), !item().enabled))
                                  }
                                />
                              )}
                            </If>
                            <Label wrap style={half}>
                              {item().key}
                            </Label>
                          </View>
                          <View style={{ ...row, ...half, gap: 3 }}>
                            <Field
                              id={"literal-value-" + pos()}
                              label={
                                "URL 查询值 " + (pos() + 1) + "：" + item().key
                              }
                              value={pending(pos())?.text ?? item().value ?? ""}
                              readonly={!editable() || !item().enabled}
                              change={(value) =>
                                w.act(() => change(pos(), value))
                              }
                              cancel={() => w.pendingDesign(id, field(pos()))}
                              style={{
                                ...half,
                                height: 28,
                                borderColor: pending(pos())
                                  ? colors().red
                                  : "transparent",
                              }}
                            />
                            <If when={!item().equals}>
                              {() => (
                                <Label size={11} color={colors().muted}>
                                  无等号
                                </Label>
                              )}
                            </If>
                          </View>
                        </View>
                      );
                    }}
                  </Each>
                </View>
                <If when={rows().some((_, i) => !!pending(i))}>
                  {() => (
                    <Label wrap color={colors().red}>
                      {error}
                    </Label>
                  )}
                </If>
              </View>
            )}
          </If>
          <If when={!!parsed()}>{() => <Label bold>另加的参数表</Label>}</If>
        </View>
      )}
    </If>
  );
}
