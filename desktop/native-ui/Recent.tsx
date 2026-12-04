import { View, cleanup, signal, windowSize } from "nsh";
import { AlertDialog, Checkbox } from "nsh/base";
import {
  Button,
  Choice,
  Field,
  Glyph,
  Label,
  caption,
  colors,
  options,
  row,
} from "./controls";
import {
  groupRecentHistory,
  matchesRecentHistoryName,
} from "../../public/recent-history-model.js";
import { validateSavedVersionSummary } from "../../public/recent-saved-versions.js";
import { recentSavedTrashAvailable } from "../../public/recent-saved-trash.js";
import {
  filterProtocolHistory,
  protocolRecordId,
  protocolStatus,
  storedProtocolRecord,
} from "../../public/protocol-history-model.js";
import { RecentPreview, type Preview } from "./RecentPreview";
import type { RecordData, Workspace } from "./workspace";

export function Recent(p: { w: Workspace; protocolBusy?: () => boolean }) {
  const w = p.w,
    owner = w.project()!.id,
    base = w.projectPath();
  const tab = signal<"saved" | "sent">("saved"),
    query = signal(""),
    status = signal(""),
    busy = signal(false);
  const saved = signal<RecordData | null>(null),
    sent = signal<RecordData[]>(w.project()!.history || []),
    protocols = signal<RecordData[]>(w.project()!.protocolRuns || []);
  const selection = signal<string[]>([]),
    folded = signal<string[]>([]),
    expanded = signal(false);
  const search = signal(""),
    type = signal(""),
    result = signal("");
  const preview = signal<Preview | null>(null);
  const buttons = new Map<string, any>();
  let generation = 0,
    previewTicket = 0,
    mounted = true,
    opener: any;
  cleanup(() => {
    mounted = false;
    generation++;
    previewTicket++;
  });
  const active = () =>
    mounted && w.project()?.id === owner && w.pane() === "recent";
  const small = () => windowSize().width <= 680;
  const toolbar = { ...row, flexWrap: "wrap", gap: 8 } as const;
  const panel = () => ({ id: owner, protocolRuns: protocols() });
  const canSelect = () =>
    !!saved() &&
    !p.protocolBusy?.() &&
    recentSavedTrashAvailable(w.project(), saved(), w.recentActivityState());
  const rows = () =>
    tab() === "saved"
      ? (saved()?.rows || []).map((e: RecordData) => ({
          ...e,
          id: e.requestId,
          createdAt: e.currentCreatedAt,
        }))
      : sent();
  const groups = () =>
    groupRecentHistory(
      rows().filter((e: RecordData) =>
        matchesRecentHistoryName(e.name, query()),
      ),
    ) as {
      label: string;
      rows: { record: RecordData; time: { label: string } | null }[];
    }[];
  const matching = () =>
    filterProtocolHistory(panel(), {
      query: search(),
      type: type(),
      status: result(),
    }).map((i: number) => protocols()[i]) as RecordData[];

  async function load() {
    const current = ++generation,
      mode = tab();
    status.set("");
    busy.set(true);
    selection.set([]);
    folded.set([]);
    try {
      if (mode === "saved") {
        const data = validateSavedVersionSummary(
          await w.api(base + "/recent-saved-definitions"),
          owner,
        );
        if (active() && current === generation) saved.set(data);
      } else {
        const data = await w.api(base);
        if (data.id !== owner || !Array.isArray(data.history))
          throw Error("当前项目记录无效");
        if (active() && current === generation) {
          sent.set(data.history);
          protocols.set(data.protocolRuns || []);
        }
      }
    } catch (e) {
      if (active() && current === generation) {
        status.set((e as Error).message);
        if (mode === "saved") saved.set(null);
      }
    } finally {
      if (active() && current === generation) busy.set(false);
    }
  }
  function select(mode: "sent" | "saved") {
    if (mode === tab()) return;
    ++previewTicket;
    preview.set(null);
    tab.set(mode);
    query.set("");
    expanded.set(false);
    search.set("");
    type.set("");
    result.set("");
    void load();
  }
  void load();
  function closePreview() {
    ++previewTicket;
    preview.set(null);
    const previous = opener;
    setTimeout(() => {
      if (active() && !preview()) previous?.focus();
    }, 0);
  }
  async function openRow(
    record: RecordData,
    kind: Preview["kind"],
    trigger: any,
  ) {
    opener = trigger;
    const ticket = ++previewTicket;
    if (kind === "protocol") {
      const data = storedProtocolRecord(
        panel(),
        owner,
        protocolRecordId(record),
      );
      if (data) preview.set({ kind, data });
    } else if (kind === "sent") preview.set({ kind, data: record });
    else {
      const receipt = saved();
      preview.set({ kind });
      try {
        const data = await w.api(
          base +
            "/definition-history/version?requestId=" +
            encodeURIComponent(record.requestId) +
            "&historyId=current",
        );
        if (!active() || ticket !== previewTicket) return;
        if (
          data.projectId !== owner ||
          data.configRevision !== receipt?.configRevision ||
          data.requestId !== record.requestId ||
          data.version !== record.version ||
          data.createdAt !== record.currentCreatedAt ||
          data.definition?.id !== record.requestId ||
          data.definition.deletedAt
        )
          throw Error("已保存版本已变化，请重新读取。");
        preview.set({ kind, data });
      } catch (e) {
        if (active() && ticket === previewTicket)
          preview.set({ kind, error: (e as Error).message });
      }
    }
  }
  async function exportRecord() {
    const item = preview(),
      data = item?.data,
      ticket = previewTicket;
    if (!item || !data || item.kind === "saved") return;
    if (item.kind === "protocol") {
      const answer = await AlertDialog.show({
        title: "导出协议记录",
        description: "文件包含当前预览的完整消息正文和原始记录。",
        actions: [
          { id: "cancel", label: "取消", role: "cancel" },
          { id: "export", label: "确认导出" },
        ],
      });
      if (answer.action !== "export" || !active() || ticket !== previewTicket)
        return;
      const records = await w.api(base + "/protocol-runs");
      const latest = storedProtocolRecord(
        { id: owner, protocolRuns: records },
        owner,
        protocolRecordId(data),
      );
      if (JSON.stringify(latest) !== JSON.stringify(data))
        throw Error("记录已变化，请重新预览后导出");
    }
    if (!active() || ticket !== previewTicket) return;
    if (!w.desktop?.saveFile) throw Error("桌面保存服务不可用");
    const path = await w.desktop.saveFile(
      item.kind === "sent" ? "request-history.json" : "protocol-record.json",
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    if (path && active()) w.say("记录已导出");
  }
  async function move() {
    const ids = selection(),
      receipt = saved(),
      sequence = generation;
    if (!ids.length || !receipt || !canSelect()) return;
    const answer = await AlertDialog.show({
      title: "将所选 " + ids.length + " 个接口移到回收站？",
      description: "修改将保留在项目草稿中，保存项目后生效。",
      actions: [
        { id: "cancel", label: "取消", role: "cancel" },
        { id: "move", label: "移到回收站", role: "destructive" },
      ],
    });
    if (answer.action !== "move") return;
    await w.moveRecentToTrash(
      ids,
      receipt,
      () =>
        active() &&
        generation === sequence &&
        selection() === ids &&
        canSelect(),
    );
    selection.set([]);
  }
  function searchName(v: string) {
    query.set(v);
    selection.set([]);
  }
  const protocolOptions = (all: string, list: string[]) => [
    { value: "", label: caption(all) },
    ...options([...new Set(list)]),
  ];
  return (
    <View
      style={{ gap: 16, minHeight: Math.max(0, windowSize().height - 102) }}
    >
      <View style={{ ...toolbar, justifyContent: "space-between" }}>
        <View
          testID="recent-tabs"
          role="tablist"
          accessibilityLabel={caption("最近活动")}
          style={{
            ...row,
            gap: 2,
            padding: 2,
            borderRadius: 6,
            backgroundColor: colors().panel,
          }}
          onKeyDown={(e) => {
            if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
              const dest =
                e.key === "Home"
                  ? "saved"
                  : e.key === "End"
                    ? "sent"
                    : tab() === "saved"
                      ? "sent"
                      : "saved";
              select(dest);
              buttons.get(dest)?.focus();
            }
          }}
        >
          <Each of={["saved", "sent"] as const}>
            {(k) => (
              <Button
                id={"recent-" + k() + "-tab"}
                role="tab"
                bind={(v) => buttons.set(k(), v)}
                label={caption(k() === "saved" ? "最近保存" : "历史发送记录")}
                selected={tab() === k()}
                color={tab() === k() ? colors().text : colors().muted}
                style={{ height: 28, paddingHorizontal: 13, borderRadius: 4 }}
                onPress={() => select(k())}
              />
            )}
          </Each>
        </View>
        <View
          style={{
            ...row,
            width: small() ? Math.min(310, windowSize().width - 82) : 310,
            gap: 5,
            height: 32,
            paddingHorizontal: 8,
            borderRadius: 5,
            borderWidth: 1,
            borderColor: colors().edge,
          }}
        >
          <Glyph name="search" size={14} />
          <Field
            id="recent-search"
            label={caption("按名称筛选")}
            placeholder={caption("请输入名称")}
            value={query()}
            change={searchName}
            style={{
              flex: 1,
              height: 30,
              paddingHorizontal: 0,
              borderWidth: 0,
            }}
          />
        </View>
      </View>
      <If when={busy() || status()}>
        {() => (
          <View style={toolbar}>
            <Label wrap color={colors().muted}>
              {status() || caption("正在读取…")}
            </Label>
            <If when={status()}>
              {() => (
                <Button label="重新读取" outline onPress={() => void load()} />
              )}
            </If>
          </View>
        )}
      </If>
      <If when={tab() === "saved" && saved()?.untracked}>
        {() => (
          <Label wrap color={colors().muted} size={12}>
            有 {saved()!.untracked} 个接口暂无保存版本
          </Label>
        )}
      </If>
      <If when={selection().length}>
        {() => (
          <View style={toolbar}>
            <Label>已选 {selection().length} 项</Label>
            <Button
              label="批量删除"
              color={colors().red}
              disabled={!canSelect()}
              onPress={() => w.act(move)}
            />
            <Button label="取消选择" onPress={() => selection.set([])} />
          </View>
        )}
      </If>
      <Each of={groups()} key={(g) => g.label}>
        {(g) => (
          <View style={{ gap: 11 }}>
            <Button
              label={caption(g().label)}
              icon={
                folded().includes(g().label) && !query()
                  ? "chevron-right"
                  : "chevron-down"
              }
              style={{
                justifyContent: "flex-start",
                height: 36,
                paddingHorizontal: 14,
                backgroundColor: colors().panel,
              }}
              onPress={() =>
                folded.set(
                  folded().includes(g().label)
                    ? folded().filter((x) => x !== g().label)
                    : [...folded(), g().label],
                )
              }
            />
            <If when={query() || !folded().includes(g().label)}>
              {() => (
                <Each of={g().rows} key={(r) => r.record.id}>
                  {(h) => {
                    let trigger: any;
                    const record = () => h().record;
                    const method = () =>
                      record().method || record().request?.method || "—";
                    const ink = () =>
                      method() === "POST"
                        ? colors().amber
                        : ["PUT", "PATCH"].includes(method())
                          ? colors().blue
                          : method() === "DELETE"
                            ? colors().red
                            : colors().green;
                    return (
                      <View
                        style={{
                          ...row,
                          flexWrap: small() ? "wrap" : "nowrap",
                          minHeight: 60,
                          paddingHorizontal: small() ? 4 : 16,
                          paddingVertical: 7,
                          gap: 12,
                          backgroundColor: selection().includes(record().id)
                            ? colors().soft
                            : colors().bg,
                          borderBottomWidth: 1,
                          borderColor: colors().line,
                        }}
                      >
                        <View
                          style={{
                            ...row,
                            width: small() ? "100%" : "46%",
                            minWidth: 0,
                            gap: 10,
                          }}
                        >
                          <If when={tab() === "saved" && canSelect()}>
                            {() => (
                              <Checkbox
                                accessibilityLabel={"选择 " + record().name}
                                checked={selection().includes(record().id)}
                                disabled={!canSelect()}
                                onChange={(e) =>
                                  selection.set(
                                    e.checked
                                      ? [...selection(), record().id]
                                      : selection().filter(
                                          (id) => id !== record().id,
                                        ),
                                  )
                                }
                                style={{
                                  width: 16,
                                  height: 28,
                                  alignItems: "center",
                                  justifyContent: "center",
                                  opacity: canSelect() ? 1 : 0.5,
                                }}
                                indicatorStyle={{
                                  width: 16,
                                  height: 16,
                                  borderRadius: 3,
                                  borderWidth: 1,
                                  borderColor: colors().edge,
                                  backgroundColor: selection().includes(
                                    record().id,
                                  )
                                    ? colors().blue
                                    : colors().bg,
                                }}
                                indicator={
                                  selection().includes(record().id) ? (
                                    <Label size={10} color="#ffffff">
                                      ✓
                                    </Label>
                                  ) : undefined
                                }
                              />
                            )}
                          </If>
                          <Button
                            title={"预览 " + record().name}
                            bind={(v) => {
                              trigger = v;
                            }}
                            style={{
                              flex: 1,
                              minWidth: 0,
                              height: 36,
                              justifyContent: "flex-start",
                              paddingHorizontal: 0,
                              gap: 10,
                            }}
                            onPress={() =>
                              void openRow(record(), tab(), trigger)
                            }
                          >
                            <View
                              style={{
                                width: 34,
                                height: 34,
                                borderRadius: 8,
                                alignItems: "center",
                                justifyContent: "center",
                                backgroundColor: colors().soft,
                              }}
                            >
                              <Glyph name="▤" color={colors().blue} size={18} />
                            </View>
                            <Label
                              size={10}
                              bold
                              color={ink()}
                              style={{ minWidth: 35 }}
                            >
                              {method()}
                            </Label>
                            <Label bold style={{ flexShrink: 1, minWidth: 0 }}>
                              {record().name}
                            </Label>
                          </Button>
                        </View>
                        <Label
                          size={12}
                          color={colors().muted}
                          style={{ flex: small() ? undefined : 1 }}
                        >
                          {h().time?.label || "未记录时间"}
                        </Label>
                        <Label
                          size={12}
                          color={
                            tab() === "saved"
                              ? colors().secondary
                              : record().response?.status &&
                                  record().response.status < 400
                                ? colors().green
                                : colors().red
                          }
                        >
                          {tab() === "saved"
                            ? record().version === 1
                              ? "起始版本（首次记录）"
                              : "已记录版本 " + record().version
                            : record().response?.status || "ERROR"}
                        </Label>
                      </View>
                    );
                  }}
                </Each>
              )}
            </If>
          </View>
        )}
      </Each>
      <If
        when={
          !busy() &&
          !status() &&
          !groups().length &&
          !(tab() === "sent" && protocols().length && !query())
        }
      >
        {() => (
          <View
            style={{
              alignItems: "center",
              justifyContent: "center",
              minHeight: 130,
              flexGrow: 1,
              gap: 8,
            }}
          >
            <Glyph name="body-empty" size={46} color={colors().edge} />
            <Label color={colors().muted}>
              {caption(
                query()
                  ? tab() === "saved"
                    ? "暂无符合名称的已保存版本"
                    : "暂无符合名称的发送记录"
                  : "暂无数据",
              )}
            </Label>
          </View>
        )}
      </If>
      <If when={tab() === "sent" && protocols().length && !query()}>
        {() => (
          <View style={{ gap: 8 }}>
            <Button
              id="recent-protocol-toggle"
              label="已保存协议记录"
              icon={expanded() ? "chevron-down" : "chevron-right"}
              style={{ alignSelf: "flex-start" }}
              onPress={() => expanded.set(!expanded())}
            />
            <If when={expanded()}>
              {() => (
                <View style={{ gap: 8 }}>
                  <View style={toolbar}>
                    <Choice
                      label="协议"
                      value={type()}
                      options={protocolOptions(
                        "全部协议",
                        protocols().map((r) => r.type || "未知协议"),
                      )}
                      change={type.set}
                    />
                    <Choice
                      label="记录状态"
                      value={result()}
                      options={protocolOptions(
                        "全部状态",
                        protocols().map((r) => String(protocolStatus(r))),
                      )}
                      change={result.set}
                    />
                    <Field
                      label="原始记录关键词"
                      placeholder="搜索原始记录"
                      value={search()}
                      change={search.set}
                      style={{ flex: 1, minWidth: 110 }}
                    />
                    <Button
                      label="清除筛选"
                      onPress={() => {
                        search.set("");
                        type.set("");
                        result.set("");
                      }}
                    />
                  </View>
                  <Label size={12} color={colors().muted}>
                    显示 {matching().length} / {protocols().length} 条已加载记录
                  </Label>
                  <Each of={matching()}>
                    {(r) => {
                      let trigger: any;
                      const id = () => protocolRecordId(r());
                      return (
                        <View
                          style={{
                            ...toolbar,
                            borderBottomWidth: 1,
                            borderColor: colors().line,
                            minHeight: 48,
                            paddingVertical: 6,
                          }}
                        >
                          <View style={{ flex: 1, minWidth: 140, gap: 3 }}>
                            <Label bold>
                              {r().definition?.name || r().type}　
                              {protocolStatus(r())}
                            </Label>
                            <Label wrap color={colors().muted} size={12}>
                              {r().type} · {r().createdAt}
                            </Label>
                          </View>
                          <Button
                            title={"查看完整记录 " + id()}
                            label="查看完整记录"
                            disabled={
                              !storedProtocolRecord(panel(), owner, id())
                            }
                            bind={(v) => {
                              trigger = v;
                            }}
                            onPress={() =>
                              void openRow(r(), "protocol", trigger)
                            }
                          />
                        </View>
                      );
                    }}
                  </Each>
                  <If when={!matching().length}>
                    {() => (
                      <Label color={colors().muted}>
                        暂无符合筛选的已保存协议记录
                      </Label>
                    )}
                  </If>
                </View>
              )}
            </If>
          </View>
        )}
      </If>
      <If when={preview()}>
        {() => (
          <RecentPreview
            w={w}
            preview={preview()!}
            close={closePreview}
            exportRecord={() => w.act(exportRecord)}
          />
        )}
      </If>
    </View>
  );
}
