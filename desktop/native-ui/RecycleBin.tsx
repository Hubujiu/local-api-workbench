import { Scroll, View, signal } from "nsh";
import { AlertDialog } from "nsh/base";
import {
  caption,
  Button,
  Choice,
  Field,
  Glyph,
  Label,
  colors,
  row,
} from "./controls";
import type { RecordData, Workspace } from "./workspace";

export function RecycleBin(p: { w: Workspace }) {
  const w = p.w,
    query = signal(""),
    number = signal(1),
    size = signal(10),
    selected = signal<string[]>([]),
    pending = signal(false);
  const key = (entry: RecordData) => entry.kind + ":" + entry.id;
  const matching = () =>
    w
      .trashEntries()
      .filter((e) =>
        e.name.toLowerCase().includes(query().trim().toLowerCase()),
      );
  const pages = () => Math.max(1, Math.ceil(matching().length / size()));
  const page = () => Math.min(pages(), number());
  const rows = () => matching().slice((page() - 1) * size(), page() * size());
  const chosen = () =>
    w.trashEntries().filter((e) => selected().includes(key(e)));
  const removable = (list: RecordData[]) =>
    list.filter((e) => e.kind !== "project");
  function selection(entries: RecordData[], on: boolean) {
    const ids = entries.map(key);
    selected.set(
      on
        ? [...new Set([...selected(), ...ids])]
        : selected().filter((id) => !ids.includes(id)),
    );
  }
  async function perform(action: "restore" | "purge", entries: RecordData[]) {
    const owner = w.project(),
      count = entries.length;
    if (!count || !owner || pending()) return;
    const restore = action === "restore",
      title = restore ? "恢复回收站资源" : "彻底删除回收站资源";
    pending.set(true);
    try {
      const answer = await AlertDialog.show({
        title,
        description:
          (restore ? "确认恢复" : "永久删除") +
          (count === 1
            ? "「" + entries[0].name + "」"
            : "所选 " + count + " 项资源") +
          (restore ? "？" : "？此操作无法撤销。"),
        actions: [
          { id: "cancel", label: "取消", role: "cancel" },
          {
            id: "ok",
            label: restore ? "确认恢复" : "彻底删除",
            role: restore ? "default" : "destructive",
          },
        ],
      });
      if (answer.action !== "ok") return;
      if (w.project() !== owner) throw Error("项目已变化，请重新确认");
      if (restore) {
        for (const entry of entries) {
          if (w.project()?.id !== owner.id) throw Error("项目已变化");
          await w.restoreEntry(entry);
          if (w.trashEntries().some((e) => key(e) === key(entry))) break;
        }
      } else await w.purgeEntries(entries);
      selected.set(chosen().map(key));
    } finally {
      pending.set(false);
    }
  }
  return (
    <If
      when={w.trashEntries().length}
      else={
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            paddingBottom: 28,
          }}
        >
          <Glyph name="body-empty" size={50} />
          <Label color={colors().muted}>
            {caption("暂无可在此恢复的接口或归档项目")}
          </Label>
        </View>
      }
    >
      {() => (
        <View style={{ flex: 1, minHeight: 0, gap: 8 }}>
          <View style={{ ...row, gap: 8, flexWrap: "wrap" }}>
            <Field
              label={caption("搜索回收站")}
              placeholder={caption("搜索目录或接口")}
              value={query()}
              change={(v) => {
                query.set(v);
                number.set(1);
              }}
              style={{ flex: 1, minWidth: 120 }}
            />
            <Button
              label={caption("全选本页")}
              selected={
                rows().length > 0 &&
                rows().every((e) => selected().includes(key(e)))
              }
              disabled={!rows().length}
              onPress={() =>
                selection(
                  rows(),
                  !rows().every((e) => selected().includes(key(e))),
                )
              }
            />
            <Label color={colors().muted}>已选 {chosen().length} 项</Label>
          </View>
          <Scroll style={{ flex: 1, minHeight: 0 }}>
            <Each of={rows()} key={key}>
              {(e) => (
                <View
                  style={{
                    ...row,
                    minHeight: 49,
                    gap: 8,
                    paddingHorizontal: 6,
                    borderBottomWidth: 1,
                    borderColor: colors().line,
                  }}
                >
                  <View
                    role="checkbox"
                    accessibilityLabel={"选择 " + e().name}
                    accessibilityState={{
                      checked: selected().includes(key(e())),
                    }}
                    focusable
                    style={{
                      width: 22,
                      height: 28,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                    onPress={() =>
                      selection([e()], !selected().includes(key(e())))
                    }
                  >
                    <Label
                      color={
                        selected().includes(key(e()))
                          ? colors().blue
                          : colors().muted
                      }
                    >
                      {selected().includes(key(e())) ? "☑" : "□"}
                    </Label>
                  </View>
                  <Glyph
                    name={e().kind === "request" ? "protocol-http" : "folder"}
                    size={19}
                  />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Label bold>{e().name}</Label>
                    <Label size={11} color={colors().muted}>
                      {e().detail}
                    </Label>
                  </View>
                  <Button
                    label={caption("恢复")}
                    disabled={pending()}
                    onPress={() => w.act(() => perform("restore", [e()]))}
                  />
                </View>
              )}
            </Each>
            <If when={!rows().length}>
              {() => (
                <Label color={colors().muted} style={{ padding: 12 }}>
                  {caption("没有符合搜索的资源")}
                </Label>
              )}
            </If>
          </Scroll>
          <View
            style={{
              ...row,
              gap: 4,
              flexWrap: "wrap",
              borderTopWidth: 1,
              borderColor: colors().line,
              paddingTop: 6,
            }}
          >
            <Label size={12} color={colors().muted}>
              共 {matching().length} 项 · {page()}/{pages()}
            </Label>
            <Button
              title={caption("上一页")}
              icon="chevron-left"
              disabled={page() <= 1}
              onPress={() => number.set(page() - 1)}
            />
            <Button
              title={caption("下一页")}
              icon="chevron-right"
              disabled={page() >= pages()}
              onPress={() => number.set(page() + 1)}
            />
            <Choice
              label={caption("每页条数")}
              value={String(size())}
              options={[10, 20, 50, 100].map((n) => ({
                value: String(n),
                label: n + " 条/页",
              }))}
              change={(v) => {
                size.set(Number(v));
                number.set(1);
              }}
              style={{ width: 86 }}
            />
            <View style={{ flex: 1 }} />
            <Button
              label={caption("清空回收站")}
              disabled={pending() || !removable(w.trashEntries()).length}
              onPress={() =>
                w.act(() => perform("purge", removable(w.trashEntries())))
              }
            />
            <Button
              label={caption("彻底删除")}
              color={colors().red}
              disabled={pending() || !removable(chosen()).length}
              onPress={() => w.act(() => perform("purge", removable(chosen())))}
            />
            <Button
              label={caption("恢复所选")}
              primary
              disabled={pending() || !chosen().length}
              onPress={() => w.act(() => perform("restore", chosen()))}
            />
          </View>
        </View>
      )}
    </If>
  );
}
