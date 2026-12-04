import { View, signal, windowSize } from "nsh";
import { Button, Field, Label, colors, row } from "./controls";
import { Toggle } from "./SettingRow";
import type { ListenerRow } from "./socketio";
import { sameSocketIOListeners } from "../../public/socketio-listener-model.js";

export function SocketIOListeners(p: {
  rows: ListenerRow[];
  all: boolean;
  live?: string[] | null;
  locked: boolean;
  change: (rows: ListenerRow[], all: boolean, apply?: boolean) => void;
  apply: () => void;
}) {
  const narrow = () => windowSize().width < 740;
  const handles = new Map<number, any>();
  const target = signal(-1);
  let origin = 0;
  function edit(index: number, patch: Partial<ListenerRow>, apply = false) {
    const rows = p.rows.slice();
    rows[index] = {
      ...{ name: "", description: "", enabled: false },
      ...rows[index],
      ...patch,
    };
    p.change(rows, p.all, apply);
  }
  function move(from: number, to: number) {
    if (p.locked || from === to || to < 0 || to >= p.rows.length) return;
    const next = p.rows.slice();
    next.splice(to, 0, next.splice(from, 1)[0]);
    p.change(next, p.all);
    handles.get(to)?.focus();
  }
  const actual = () =>
    p.live === null
      ? "当前连接监听全部事件"
      : "当前连接监听 " + (p.live?.length || 0) + " 个事件";
  const indices = () =>
    Array.from({ length: Math.min(200, p.rows.length + 1) }, (_, i) => i);
  return (
    <View style={{ gap: 7 }}>
      <View style={{ ...row, flexWrap: "wrap", gap: 7 }}>
        <Toggle
          label="监听全部事件"
          checked={p.all}
          disabled={p.locked}
          change={(v) => p.change(p.rows, v, true)}
        />
        <Label>监听全部事件</Label>
        <If when={p.live !== undefined}>
          {() => <Label color={colors().muted}>{actual()}</Label>}
        </If>
        <If
          when={
            p.live !== undefined &&
            !sameSocketIOListeners(
              p.live,
              p.all
                ? null
                : p.rows
                    .filter((r) => r.enabled && r.name.trim())
                    .map((r) => r.name),
            )
          }
        >
          {() => (
            <Button
              label="应用到当前连接"
              disabled={p.locked}
              onPress={p.apply}
            />
          )}
        </If>
      </View>
      <If when={!narrow()}>
        {() => (
          <View
            style={{
              ...row,
              gap: 6,
              paddingHorizontal: 4,
              height: 27,
              borderBottomWidth: 1,
              borderColor: colors().line,
            }}
          >
            <View style={{ width: 22 }} />
            <Label color={colors().muted} style={{ flex: 1 }}>
              事件名
            </Label>
            <Label style={{ width: 44 }} color={colors().muted}>
              监听
            </Label>
            <Label style={{ flex: 1 }} color={colors().muted}>
              事件描述
            </Label>
            <View style={{ width: 26 }} />
          </View>
        )}
      </If>
      <Each of={indices()} key={(i) => i}>
        {(index) => {
          const i = () => index(),
            exists = () => i() < p.rows.length,
            item = () => p.rows[i()];
          const height = () => (narrow() ? 78 : 38);
          return (
            <View
              style={{
                gap: 3,
                paddingHorizontal: 4,
                justifyContent: "center",
                height: height(),
                backgroundColor:
                  target() === i() ? colors().soft : "transparent",
                borderBottomWidth: 1,
                borderColor: colors().line,
              }}
            >
              <View style={{ ...row, gap: 6 }}>
                <View
                  ref={(v) => {
                    if (v) handles.set(i(), v);
                  }}
                  role="button"
                  focusable={exists() && !p.locked}
                  accessibilityLabel={"移动事件 " + (i() + 1)}
                  tooltip="拖动行，或使用上下方向键"
                  style={{
                    ...row,
                    justifyContent: "center",
                    width: 22,
                    height: 28,
                    opacity: exists() ? 1 : 0,
                  }}
                  focusVisibleStyle={{
                    outlineWidth: 2,
                    outlineColor: colors().blue,
                    borderRadius: 4,
                  }}
                  captureKeys={["ArrowUp", "ArrowDown"]}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowUp" || e.key === "ArrowDown")
                      move(i(), i() + (e.key === "ArrowUp" ? -1 : 1));
                  }}
                  onStartShouldSetResponder={() => exists() && !p.locked}
                  onResponderGrant={(e) => {
                    origin = e.pageY;
                    target.set(i());
                  }}
                  onResponderMove={(e) =>
                    target.set(
                      Math.max(
                        0,
                        Math.min(
                          p.rows.length - 1,
                          i() + Math.round((e.pageY - origin) / height()),
                        ),
                      ),
                    )
                  }
                  onResponderRelease={() => {
                    move(i(), target());
                    target.set(-1);
                  }}
                  onResponderTerminate={() => target.set(-1)}
                >
                  <Label size={15} color={colors().muted}>
                    ⠿
                  </Label>
                </View>
                <Field
                  id={"socketio-listener-name-" + i()}
                  label={"事件名 " + (i() + 1)}
                  value={item()?.name || ""}
                  disabled={p.locked}
                  placeholder={narrow() ? "事件名" : ""}
                  change={(v) => edit(i(), { name: v })}
                  style={{ flex: 1, height: 28 }}
                />
                <Toggle
                  label={"监听事件 " + (i() + 1)}
                  checked={item()?.enabled === true}
                  disabled={p.locked || p.all || !item()?.name.trim()}
                  change={(v) => edit(i(), { enabled: v }, true)}
                />
                <If when={!narrow()}>
                  {() => (
                    <Field
                      label={"事件描述 " + (i() + 1)}
                      value={item()?.description || ""}
                      disabled={p.locked}
                      change={(v) => edit(i(), { description: v })}
                      style={{ flex: 1, height: 28 }}
                    />
                  )}
                </If>
                <View style={{ width: 26 }}>
                  <If when={exists()}>
                    {() => (
                      <Button
                        title={"移除事件 " + (i() + 1)}
                        icon="close"
                        disabled={p.locked}
                        onPress={() =>
                          p.change(
                            p.rows.filter((_, j) => j !== i()),
                            p.all,
                            true,
                          )
                        }
                        style={{ width: 26 }}
                      />
                    )}
                  </If>
                </View>
              </View>
              <If when={narrow()}>
                {() => (
                  <Field
                    label={"事件描述 " + (i() + 1)}
                    placeholder="事件描述"
                    value={item()?.description || ""}
                    disabled={p.locked}
                    change={(v) => edit(i(), { description: v })}
                    style={{ height: 28, marginLeft: 28 }}
                  />
                )}
              </If>
            </View>
          );
        }}
      </Each>
    </View>
  );
}
