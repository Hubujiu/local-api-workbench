import {
  lifecycle as appLifecycle,
  Clipboard,
  View,
  cleanup,
  effect,
  signal,
} from "nsh";
import { Button, Choice, Label, caption, colors, row } from "./controls";
import { ProjectDialog } from "./ProjectDialog";
import { SettingRow, Toggle } from "./SettingRow";
import {
  clientConfiguration,
  mcpClients,
} from "../../public/mcp-client-config.js";
import type { RecordData, Workspace } from "./workspace";

export function ProjectMCP(p: { w: Workspace }) {
  const w = p.w,
    owner = w.project()!.id;
  const client = signal("Cursor"),
    shown = signal<RecordData | null>(null),
    config = signal<RecordData | null>(null),
    editing = signal(false),
    draft = signal<RecordData>({}),
    problem = signal(""),
    loading = signal(false);
  let live = true,
    seq = 0,
    opener: any,
    openedStamp = "";
  cleanup(() => {
    live = false;
    seq++;
    shown.set(null);
  });
  const active = () => live && w.project()?.id === owner;
  const safe = (detail: RecordData) => {
    const { token, ...status } = detail;
    return status;
  };
  function publish(data: RecordData) {
    if (typeof data?.enabled !== "boolean" || !Array.isArray(data.projects))
      throw Error("MCP 配置回执不完整");
    if (
      shown() &&
      (!data.enabled ||
        data.token !== shown()!.token ||
        data.endpoint !== shown()!.endpoint)
    )
      shown.set(null);
    config.set(safe(data));
    w.publishMcp(data);
  }
  const stamp = (v: RecordData) =>
    JSON.stringify([
      v.enabled,
      v.write,
      v.execute,
      v.remember,
      v.projects,
      v.endpoint,
      v.token,
    ]);
  async function read(action: "status" | "reveal" | "copy" | "edit") {
    const ticket = ++seq;
    problem.set("");
    loading.set(true);
    try {
      const data = await w.api("/mcp/config");
      if (!active() || ticket !== seq) return;
      const previous = shown();
      publish(data);
      if (action === "edit") {
        shown.set(null);
        openedStamp = stamp(data);
        draft.set({
          enabled: !!data.enabled,
          write: !!data.write,
          execute: !!data.execute,
          remember: !!data.remember,
          projects: [...data.projects],
          rotate: false,
        });
        editing.set(true);
      }
      if (action === "reveal" || action === "copy") {
        if (
          !data.enabled ||
          typeof data.token !== "string" ||
          !data.token ||
          typeof data.endpoint !== "string"
        )
          throw Error("本机 MCP 配置尚不可用");
        if (action === "copy") {
          if (
            !previous ||
            !shown() ||
            previous.token !== data.token ||
            previous.endpoint !== data.endpoint
          )
            throw Error("连接配置已变更，请重新查看");
          await Clipboard.write({ text: clientConfiguration(client(), data) });
          w.say("已复制配置");
        } else shown.set({ token: data.token, endpoint: data.endpoint });
      }
    } catch (e) {
      if (active() && ticket === seq) {
        shown.set(null);
        problem.set((e as Error).message);
      }
    } finally {
      if (active() && ticket === seq) loading.set(false);
    }
  }
  void read("status");
  effect(() => {
    const status = w.mcp();
    if (status) config.set(status);
    if (
      !status?.enabled ||
      w.mcpUnavailable() ||
      appLifecycle() === "background"
    )
      shown.set(null);
  });
  effect(() => {
    const visible = shown();
    if (!visible) return;
    let checking = false;
    const interval = setInterval(async () => {
      if (checking || shown() !== visible || !active()) return;
      checking = true;
      try {
        const latest = await w.api("/mcp/config");
        if (
          active() &&
          shown() === visible &&
          (!latest.enabled ||
            latest.token !== visible.token ||
            latest.endpoint !== visible.endpoint)
        )
          shown.set(null);
      } catch {
        if (active() && shown() === visible) shown.set(null);
      } finally {
        checking = false;
      }
    }, 3500);
    cleanup(() => clearInterval(interval));
  });
  const change = (key: string, value: any) =>
    draft.set({ ...draft(), [key]: value });
  const close = () => {
    editing.set(false);
    draft.set({});
    openedStamp = "";
    setTimeout(() => {
      if (active()) opener?.focus();
    }, 0);
  };
  async function save() {
    const data = await w.api("/mcp/config");
    if (!active() || !editing() || stamp(data) !== openedStamp)
      throw Error("MCP 授权已变化，请重新打开配置");
    const applied = await w.api("/mcp/config", "POST", draft());
    if (active()) {
      shown.set(null);
      publish(applied);
      w.say(applied.enabled ? "已保存 MCP 授权" : "MCP 已关闭，令牌已撤销");
    }
  }
  const card = () => ({
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: colors().line,
    borderRadius: 7,
  });
  return (
    <View style={{ gap: 15 }}>
      <Label color={colors().secondary} wrap>
        让本机 AI 工具读取已授权的项目与接口，权限由你独立控制。
      </Label>
      <View style={card()}>
        <View style={{ ...row, gap: 6, flexWrap: "wrap" }}>
          <Label bold size={16}>
            本机 MCP 服务
          </Label>
          <Label color={config()?.enabled ? colors().green : colors().muted}>
            {config() ? (config()!.enabled ? "已开启" : "已关闭") : "读取中…"}
          </Label>
        </View>
        <Label wrap color={colors().muted}>
          {config()?.projects?.length
            ? "已授权项目 · " +
              config()!
                .projects.map(
                  (id: string) =>
                    w.projects().find((p) => p.id === id)?.name || id,
                )
                .join("、")
            : "当前没有已授权的项目"}
        </Label>
        <Button
          label="配置授权"
          id="mcp-native-permissions"
          outline
          disabled={loading()}
          style={{ alignSelf: "flex-start" }}
          bind={(v) => {
            opener = v;
          }}
          onPress={() => void read("edit")}
        />
      </View>
      <View style={card()}>
        <Label bold size={16}>
          连接本机客户端
        </Label>
        <Choice
          label="MCP 客户端"
          value={client()}
          options={mcpClients.map((value) => ({ value, label: value }))}
          change={client.set}
          style={{ alignSelf: "flex-start" }}
        />
        <Label
          wrap
          style={{
            fontFamily: shown() ? "monospace" : "sans-serif",
            padding: 8,
            backgroundColor: colors().subtle,
          }}
        >
          {shown()
            ? clientConfiguration(client(), shown() as any)
            : "连接密钥默认隐藏。点击“查看本机配置”后才显示。"}
        </Label>
        <View style={{ ...row, flexWrap: "wrap", gap: 7 }}>
          <Button
            label={shown() ? "隐藏配置" : "查看本机配置"}
            outline
            disabled={!config()?.enabled || loading()}
            onPress={() => {
              if (shown()) {
                seq++;
                shown.set(null);
              } else void read("reveal");
            }}
          />
          <Button
            label="复制配置"
            outline
            disabled={!shown() || loading()}
            onPress={() => void read("copy")}
          />
        </View>
      </View>
      <View style={card()}>
        <Label bold>stdio 独立授权方式</Label>
        <Label wrap style={{ fontFamily: "monospace" }}>
          {"node src/mcp.mjs --project " + owner}
        </Label>
      </View>
      <If when={problem()}>
        {() => (
          <View style={{ gap: 4 }}>
            <Label color={colors().red} wrap>
              {problem()}
            </Label>
            <Button
              label="重新读取"
              outline
              onPress={() => void read("status")}
            />
          </View>
        )}
      </If>
      <If when={editing()}>
        {() => (
          <ProjectDialog
            title="配置 MCP 授权"
            save={save}
            close={close}
            height={495}
          >
            <Each
              of={[
                ["enabled", "开启本机 MCP 服务"],
                ["write", "允许写入项目"],
                ["execute", "允许执行请求"],
                ["remember", "记住本机授权"],
                ["rotate", "轮换连接密钥"],
              ]}
            >
              {(f) => (
                <SettingRow label={f()[1]}>
                  <Toggle
                    label={f()[1]}
                    checked={!!draft()[f()[0]]}
                    change={(v) => change(f()[0], v)}
                  />
                </SettingRow>
              )}
            </Each>
            <Label bold>{caption("授权项目")}</Label>
            <Each
              of={w.projects().filter((p) => !p.archived && !p.error)}
              key={(v) => v.id}
            >
              {(item) => (
                <SettingRow label={item().name}>
                  <Toggle
                    label={item().name}
                    checked={draft().projects?.includes(item().id)}
                    change={(v) =>
                      change(
                        "projects",
                        v
                          ? [...draft().projects, item().id]
                          : draft().projects.filter(
                              (id: string) => id !== item().id,
                            ),
                      )
                    }
                  />
                </SettingRow>
              )}
            </Each>
          </ProjectDialog>
        )}
      </If>
    </View>
  );
}
