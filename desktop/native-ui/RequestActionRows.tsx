import { View, colorScheme, windowSize, type InputRef } from "nsh";
import { AlertDialog, Switch } from "nsh/base";
import {
  isHTTPPreWait,
  supportsHTTPPreWait,
  validateHTTPPreWaits,
} from "../../public/http-pre-wait-model.js";
import { checkEnabledDatabaseOperation } from "../../public/database-operation-model.js";
import { Button, Field, Label, colors, row } from "./controls";
import type { Phase } from "./RequestScript";
import type { Workspace, RecordData } from "./workspace";

export function RequestActionRows(p: {
  w: Workspace;
  phase: Phase;
  database: (i: number) => void;
  focusAdd: () => void;
  bindWait: (i: number, ref: InputRef) => void;
  collapsed: boolean;
  collapse: () => void;
}) {
  const w = p.w,
    id = w.selected(),
    owner = w.project()?.id,
    request = () => w.current()!,
    items = (): RecordData[] => request()?.[p.phase] || [];
  const narrow = () => windowSize().width <= 760,
    isWait = (item: RecordData) =>
      p.phase === "before" &&
      supportsHTTPPreWait(request()) &&
      isHTTPPreWait(item);
  const hasWait = () => items().some(isWait),
    small = { height: 25, paddingHorizontal: 5, borderRadius: 3 };
  const owns = () =>
    w.pane() === "apis" &&
    w.project()?.id === owner &&
    w.selected() === id &&
    w.mode() === "调试" &&
    w.parameter() === p.phase;
  const drafts = w.waitDrafts;
  function error(item: RecordData) {
    w.waitRevision();
    return drafts.read(item);
  }
  function editWait(index: number, text: string) {
    const r = request(),
      op = items()[index];
    if (!owns() || !op) return;
    const was = !!drafts.read(op);
    if (drafts.edit(r, op, text)) w.edit({ before: items().slice() });
    if (was || drafts.read(op)) w.waitInputChanged();
  }
  function toggle(index: number) {
    const r = request(),
      op = items()[index];
    if (!op || !owns()) return;
    if (isWait(op)) {
      drafts.toggle(r, op, !op.enabled);
      w.edit({ before: items().slice() });
      return;
    }
    if (op.type !== "database") return;
    if (op.enabled === false) checkEnabledDatabaseOperation(items(), index);
    w.edit({
      [p.phase]: items().map((v, i) =>
        i === index ? { ...v, enabled: op.enabled === false } : v,
      ),
    });
  }
  function write(next: RecordData[]) {
    if (p.phase === "before") validateHTTPPreWaits(request(), next);
    w.edit({ [p.phase]: next });
  }
  function move(index: number, delta: number) {
    if (!owns() || index + delta < 0 || index + delta >= items().length) return;
    const next = items().slice(),
      [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    write(next);
  }
  async function remove(index: number) {
    const item = items()[index];
    if (!item || !owns()) return;
    const result = await AlertDialog.show({
      title: isWait(item) ? "删除等待" : "移除此声明式操作",
      description: isWait(item)
        ? "删除此请求的前置等待？"
        : "移除当前请求中的这项操作？",
      actions: [
        { id: "cancel", label: "取消", role: "cancel" },
        { id: "remove", label: "移除", role: "destructive" },
      ],
    });
    if (result.action !== "remove" || !owns() || items()[index] !== item)
      return;
    write(items().filter((_, i) => i !== index));
    drafts.clear(item);
    p.focusAdd();
  }
  return (
    <View style={{ gap: 6, marginHorizontal: hasWait() ? 14 : 0 }}>
      <If when={!hasWait()}>
        {() => (
          <Button
            label={items().length + " 条声明式操作（先于本阶段 JavaScript）"}
            expanded={!p.collapsed}
            icon={p.collapsed ? "chevron-right" : "chevron-down"}
            style={{ alignSelf: "flex-start" }}
            onPress={p.collapse}
          />
        )}
      </If>
      <If when={hasWait() || !p.collapsed}>
        {() => (
          <Each of={items().map((_, i) => i)} key={(i) => i}>
            {(pos) => {
              const i = () => pos(),
                item = () => items()[i()] || {};
              const tools = () => (
                <View
                  style={{
                    ...row,
                    gap: 2,
                    justifyContent: "flex-end",
                    flexWrap: "wrap",
                  }}
                >
                  <Button
                    label="上移"
                    title={"上移操作 " + (i() + 1)}
                    size={12}
                    disabled={!i()}
                    style={small}
                    onPress={() => w.act(() => move(i(), -1))}
                  />
                  <Button
                    label="下移"
                    title={"下移操作 " + (i() + 1)}
                    size={12}
                    disabled={i() === items().length - 1}
                    style={small}
                    onPress={() => w.act(() => move(i(), 1))}
                  />
                  <Button
                    title={isWait(item()) ? "删除等待" : "移除操作"}
                    icon="close"
                    size={12}
                    style={small}
                    onPress={() => w.act(() => remove(i()))}
                  />
                </View>
              );
              return (
                <View
                  style={{
                    borderWidth: 1,
                    borderColor: colors().line,
                    borderRadius: 4,
                  }}
                >
                  <If
                    when={isWait(item())}
                    else={
                      <View style={{ padding: 8, gap: 5 }}>
                        <View style={{ ...row, gap: 5, flexWrap: "wrap" }}>
                          <Label bold style={{ flex: 1, minWidth: 90 }}>
                            {i() +
                              1 +
                              ". " +
                              (item().name || item().type) +
                              " · " +
                              (item().type === "database"
                                ? "数据库只读"
                                : item().type) +
                              (item().type === "database" &&
                              item().enabled === false
                                ? "（停用）"
                                : "")}
                          </Label>
                          <If when={item().type === "database"}>
                            {() => (
                              <>
                                <Button
                                  label="编辑 / 重新绑定"
                                  outline
                                  onPress={() => p.database(i())}
                                />
                                <Button
                                  label={
                                    item().enabled === false ? "启用" : "停用"
                                  }
                                  outline
                                  onPress={() => w.act(() => toggle(i()))}
                                />
                              </>
                            )}
                          </If>
                          {tools()}
                        </View>
                        <Label
                          wrap
                          size={12}
                          style={{
                            fontFamily: "monospace",
                            userSelect: "text",
                            backgroundColor: colors().panel,
                            padding: 6,
                          }}
                        >
                          {item().type === "database"
                            ? item().sql
                            : JSON.stringify(item())}
                        </Label>
                      </View>
                    }
                  >
                    {() => (
                      <View
                        style={{
                          gap: 4,
                          paddingHorizontal: 11,
                          paddingVertical: 5,
                        }}
                      >
                        <View
                          style={{
                            ...row,
                            minHeight: 29,
                            gap: 12,
                            flexWrap: narrow() ? "wrap" : "nowrap",
                          }}
                        >
                          <Switch
                            accessibilityLabel="启用等待"
                            checked={!!item().enabled}
                            hitSlop={4}
                            onChange={() => w.act(() => toggle(i()))}
                            style={{ width: 29, height: 16 }}
                            trackStyle={{
                              width: 29,
                              height: 16,
                              borderRadius: 8,
                              padding: 2,
                              backgroundColor: item().enabled
                                ? colors().blue
                                : colors().panel,
                              borderWidth: 1,
                              borderColor: item().enabled
                                ? colors().blue
                                : colors().line,
                            }}
                            thumbStyle={{
                              width: 10,
                              height: 10,
                              borderRadius: 5,
                              backgroundColor: colors().bg,
                            }}
                            focusVisibleStyle={{
                              outlineWidth: 2,
                              outlineColor: colors().blue,
                            }}
                          />
                          <Label
                            color={
                              colorScheme() === "dark" ? "#efb870" : "#995113"
                            }
                            style={{ width: 42 }}
                          >
                            等待
                          </Label>
                          <View
                            style={{
                              ...row,
                              width: narrow() ? 128 : 218,
                              minWidth: 0,
                              gap: 6,
                            }}
                          >
                            <Field
                              id={"wait-ms-" + i()}
                              label="等待时长（毫秒）"
                              bind={(v) => p.bindWait(i(), v)}
                              value={
                                error(item())?.raw ??
                                String(item().milliseconds)
                              }
                              change={(v) => editWait(i(), v)}
                              style={{
                                height: 28,
                                flex: 1,
                                borderColor: error(item())
                                  ? colors().red
                                  : colors().edge,
                              }}
                            />
                            <Label color={colors().muted}>ms</Label>
                          </View>
                          <View style={{ flex: 1, minWidth: 0 }} />
                          {tools()}
                        </View>
                        <If when={!!error(item())}>
                          {() => (
                            <Label wrap color={colors().red}>
                              {error(item()).message}
                            </Label>
                          )}
                        </If>
                      </View>
                    )}
                  </If>
                </View>
              );
            }}
          </Each>
        )}
      </If>
      <If when={hasWait()}>
        {() => (
          <Label
            size={12}
            wrap
            color={colors().muted}
            style={{ marginHorizontal: 5 }}
          >
            等待仅支持普通 HTTP 手动调试；计划、用例和压测不执行此定义。
          </Label>
        )}
      </If>
    </View>
  );
}
