import { Clipboard, View, cleanup, signal } from "nsh";
import {
  Button,
  Field,
  Label,
  MenuChoice,
  caption,
  colors,
  row,
} from "./controls";
import { WireResponseCode } from "./WireResponseCode";
import type { RecordData, Workspace } from "./workspace";

export type ManagedProtocol = "grpc" | "socketio";
export type KnownProtocolSession = {
  id: string;
  definitionId: string;
  label: string;
};
const sessionIdPattern = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
const sessionLabels: Record<string, string> = {
  connecting: "正在连接",
  open: "已连接",
  error: "连接错误",
  closed: "已结束",
  active: "流式调用中",
  terminal: "已结束",
};

export function ProtocolManagerSessions(p: {
  w: Workspace;
  kind: ManagedProtocol;
  definitions: RecordData[];
  known: KnownProtocolSession[];
  open: (kind: string, definition?: RecordData, session?: string) => void;
}) {
  const { w } = p;
  const owner = w.project()!.id;
  const path =
    "/projects/" + encodeURIComponent(owner) + "/" + p.kind + "-sessions";
  const list = signal<RecordData[] | null>(null),
    selected = signal(""),
    snapshot = signal<RecordData | null>(null),
    waiting = signal(false),
    notice = signal("");
  let disposed = false;
  cleanup(() => (disposed = true));
  const current = () => !disposed && w.project()?.id === owner;
  const definitionOf = (entry: RecordData) =>
    p.kind === "grpc" ? entry.definitionId : entry.definition?.id;
  const definition = () =>
    p.definitions.find((entry) => entry.id === definitionOf(snapshot() || {}));
  const statusOf = (entry: RecordData) =>
    sessionLabels[p.kind === "grpc" ? entry.lifecycle : entry.state] ||
    "待核对";
  const validId = (value: unknown) =>
    typeof value === "string" && sessionIdPattern.test(value);
  const control = () => ({
    borderWidth: 1,
    borderColor: colors().line,
    height: 34,
    minWidth: 160,
  });

  function verify(entry: RecordData, expected?: string) {
    if (
      !validId(entry?.id) ||
      (expected && entry.id !== expected) ||
      entry.type !== p.kind ||
      (entry.projectId !== undefined && entry.projectId !== owner) ||
      typeof definitionOf(entry) !== "string" ||
      !definitionOf(entry) ||
      (p.kind === "grpc"
        ? entry.projectId !== owner ||
          !["active", "terminal"].includes(entry.lifecycle) ||
          !Array.isArray(entry.messages)
        : !["connecting", "open", "error", "closed"].includes(entry.state) ||
          !Array.isArray(entry.events))
    )
      throw Error("会话回执与当前项目或选择不匹配");
    return entry;
  }
  async function read(action: () => Promise<void>) {
    if (waiting() || !current()) return;
    waiting.set(true);
    notice.set("");
    try {
      await action();
    } catch (error) {
      if (current()) notice.set((error as Error).message);
    } finally {
      if (current()) waiting.set(false);
    }
  }
  function choose(id: string) {
    if (waiting()) return;
    selected.set(id);
    if (snapshot()?.id !== id) snapshot.set(null);
    notice.set("");
  }
  function refreshList() {
    return read(async () => {
      const items = await w.api(path);
      if (!current()) return;
      if (!Array.isArray(items)) throw Error("会话列表回执无效");
      const results = items.map((entry) => verify(entry));
      if (new Set(results.map((entry) => entry.id)).size !== results.length)
        throw Error("会话列表包含重复标识");
      list.set(results);
    });
  }
  function check() {
    const id = selected().trim();
    const known =
      p.known.find((item) => item.id === id) ||
      list()?.find((item) => item.id === id);
    return read(async () => {
      if (!validId(id)) throw Error("请输入有效的会话 ID");
      const result = verify(
        await w.api(path + "/" + encodeURIComponent(id)),
        id,
      );
      if (!current() || selected().trim() !== id) return;
      if (
        known &&
        (known.definitionId || definitionOf(known)) !== definitionOf(result)
      )
        throw Error("会话定义已变化，请重新选择");
      snapshot.set(result);
    });
  }
  const options = () =>
    p.kind === "grpc"
      ? p.known.map((entry) => ({ value: entry.id, label: entry.label }))
      : (list() || []).map((entry) => ({
          value: entry.id,
          label:
            (entry.definition?.name || entry.id) +
            " · " +
            caption(statusOf(entry)),
        }));

  return (
    <View
      testID="protocol-manager-sessions"
      style={{
        gap: 8,
        minWidth: 0,
        padding: 12,
        borderWidth: 1,
        borderColor: colors().line,
        backgroundColor: colors().surface,
        borderRadius: 7,
      }}
    >
      <View
        style={{
          ...row,
          gap: 7,
          flexWrap: "wrap",
          justifyContent: "space-between",
        }}
      >
        <Label bold>{caption("会话核对")}</Label>
        <If when={p.kind === "socketio"}>
          {() => (
            <Button
              id="manager-session-list"
              label={caption("列出已有会话")}
              outline
              disabled={waiting()}
              onPress={refreshList}
            />
          )}
        </If>
      </View>
      <If when={options().length}>
        {() => (
          <MenuChoice
            id="manager-session-select"
            label={caption("选择已有会话")}
            value={selected()}
            disabled={waiting()}
            change={choose}
            options={[
              { value: "", label: caption("选择已有会话") },
              ...options(),
            ]}
            style={control()}
          />
        )}
      </If>
      <If when={p.kind === "socketio" && list() && !list()!.length}>
        {() => (
          <Label color={colors().muted}>{caption("当前项目暂无会话")}</Label>
        )}
      </If>
      <View style={{ ...row, gap: 7, flexWrap: "wrap" }}>
        <Field
          id="manager-session-id"
          revealStart
          label={caption("会话 ID")}
          placeholder={caption("输入会话 ID")}
          value={selected()}
          change={choose}
          disabled={waiting()}
          style={{ ...control(), flex: 1, fontFamily: "monospace" }}
        />
        <Button
          id="manager-session-check"
          label={caption("刷新会话")}
          outline
          disabled={waiting() || !selected().trim()}
          onPress={check}
        />
      </View>
      <If when={notice()}>
        {(error) => (
          <Label color={colors().amber} wrap>
            {error()}
          </Label>
        )}
      </If>
      <If when={snapshot()}>
        {(entry) => (
          <View style={{ gap: 7, minWidth: 0 }}>
            <View style={{ ...row, gap: 6, flexWrap: "wrap" }}>
              <Label
                id="manager-session-status"
                bold
                color={entry().state === "error" ? colors().red : colors().blue}
              >
                {caption(statusOf(entry()))}
              </Label>
              <Label color={colors().muted} wrap>
                {definition()?.name || entry().definition?.name || entry().id}
              </Label>
              <View style={{ flex: 1 }} />
              <Button
                label={caption("复制会话 ID")}
                disabled={waiting()}
                onPress={() =>
                  w.act(() => Clipboard.write({ text: entry().id }))
                }
              />
              <If when={definition()}>
                {(saved) => (
                  <Button
                    id="manager-session-open"
                    label={caption("在定义中核对")}
                    outline
                    disabled={waiting()}
                    onPress={() => p.open(p.kind, saved(), entry().id)}
                  />
                )}
              </If>
            </View>
            <WireResponseCode
              id="manager-session-receipt"
              label="会话回执"
              text={JSON.stringify(entry(), null, 2)}
              json
              height={158}
            />
          </View>
        )}
      </If>
    </View>
  );
}
