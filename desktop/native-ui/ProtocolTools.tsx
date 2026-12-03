import { Scroll, View, cleanup, reduceMotion, signal, windowSize } from "nsh";
import { Menu, MenuItem } from "nsh/base";
import { protocolStatus } from "../../public/protocol-history-model.js";
import { wireHTTPHeaders } from "../../public/wire-http-model.js";
import {
  Button,
  Field,
  Glyph,
  Label,
  MenuChoice,
  caption,
  colors,
  row,
} from "./controls";
import { WireResponseCode } from "./WireResponseCode";
import { GlobalWireSessionResponse } from "./GlobalWireSessionResponse";
import { sseScripts } from "./sse-request";
import {
  ProtocolManagerSessions,
  type KnownProtocolSession,
} from "./ProtocolManagerSessions";
import type { NativeProtocolSession } from "./native-protocol-session";
import type { CaptureTarget, NativeProtocolCapture } from "./protocol-capture";
import type { RecordData, Workspace } from "./workspace";

export type ProtocolTool = "capture" | "socketio" | "grpc";
export function protocolCaptureDraft(initial?: RecordData) {
  return {
    source: signal(initial?.id || ""),
    type: signal(initial?.type || "sse"),
    address: signal(initial?.url || ""),
    port: signal(String(initial?.port || 8080)),
    duration: signal(String(initial?.duration || 3000)),
    message: signal(""),
    headers: signal(""),
  };
}
export type ProtocolCaptureDraft = ReturnType<typeof protocolCaptureDraft>;
const tools = [
  {
    key: "capture" as const,
    title: "单次采集与会话核对",
    icon: "helper-variable",
  },
  {
    key: "socketio" as const,
    title: "Socket.IO 会话管理",
    icon: "protocol-socketio",
  },
  { key: "grpc" as const, title: "gRPC 调用与会话管理", icon: "protocol-grpc" },
];
const types = [
  { value: "sse", label: "SSE" },
  { value: "websocket", label: "WebSocket" },
  { value: "tcp", label: "TCP" },
];
const stateNames: Record<string, string> = {
  running: "正在采集",
  stopping: "正在断开",
  unknown: "待核对",
  completed: "采集完成",
  partial: "保留部分响应",
  failed: "采集失败",
  cancelled: "已取消",
};
const sessionNames: Record<string, string> = {
  starting: "正在连接",
  sending: "正在发送",
  stopping: "正在断开",
  active: "已连接",
  closed: "已结束",
  idle: "未连接",
  "uncertain-start": "待核对",
  "uncertain-send": "待核对",
  "uncertain-stop": "待核对",
};

export function ProtocolToolsMenu(p: { select: (key: ProtocolTool) => void }) {
  const open = signal(false);
  let trigger: any;
  return (
    <Menu
      align="end"
      offset={5}
      margin={10}
      open={open()}
      onOpenChange={(event) => {
        open.set(event.open);
        if (!event.open && event.reason === "cancel")
          requestAnimationFrame(() => trigger?.focus());
      }}
      trigger={
        <View
          testID="protocol-tools-menu"
          role="button"
          focusable
          ref={(element) => (trigger = element)}
          accessibilityLabel={caption("协议工具")}
          accessibilityState={{ expanded: open(), hasPopup: true }}
          captureKeys={["ArrowDown"]}
          onKeyDown={() => open.set(true)}
          style={{
            width: 23,
            height: 26,
            borderRadius: 5,
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
          hoverStyle={{ backgroundColor: colors().soft }}
          focusVisibleStyle={{ outlineWidth: 2, outlineColor: colors().blue }}
        >
          <Glyph
            name="helper-variable"
            size={15}
            color={open() ? colors().blue : colors().muted}
          />
        </View>
      }
      popupStyle={{
        width: Math.min(236, windowSize().width - 24),
        backgroundColor: colors().surface,
        borderWidth: 1,
        borderColor: colors().line,
        borderRadius: 8,
        padding: 5,
        boxShadow: colors().shadow,
        transitionProperty: "opacity",
        transitionDuration: reduceMotion() ? 0 : 100,
      }}
      popupStartingStyle={{ opacity: 0 }}
      popupEndingStyle={{ opacity: 0 }}
    >
      <Each of={tools} key={(item) => item.key}>
        {(item) => (
          <MenuItem
            testID={"protocol-tool-" + item().key}
            accessibilityLabel={caption(item().title)}
            onSelect={() => p.select(item().key)}
            style={{
              ...row,
              minHeight: 32,
              paddingHorizontal: 8,
              gap: 8,
              borderRadius: 5,
            }}
            hoverStyle={{ backgroundColor: colors().hover }}
            focusVisibleStyle={{
              backgroundColor: colors().soft,
              outlineWidth: 1,
              outlineColor: colors().blue,
            }}
          >
            <Glyph name={item().icon} size={15} color={colors().blue} />
            <Label>{caption(item().title)}</Label>
          </MenuItem>
        )}
      </Each>
    </Menu>
  );
}

function card() {
  return {
    gap: 8,
    minWidth: 0,
    padding: 12,
    borderWidth: 1,
    borderColor: colors().line,
    backgroundColor: colors().surface,
    borderRadius: 7,
  };
}

function CaptureWorkbench(p: {
  w: Workspace;
  session: NativeProtocolSession;
  capture: NativeProtocolCapture;
  draft: ProtocolCaptureDraft;
  open: (type: string, definition?: RecordData) => void;
}) {
  const { w, session, capture } = p;
  const owner = w.project()!.id;
  const definitions = () =>
    (w.project()?.protocols || []).filter(
      (entry: RecordData) =>
        !entry.deletedAt && types.some(({ value }) => value === entry.type),
    );
  const { source, type, address, port, duration, message, headers } = p.draft;
  const showHeaders = signal(false);
  const stored = () =>
    definitions().find((entry: RecordData) => entry.id === source());
  const linked = () => {
    const item = stored();
    return item?.type === type() &&
      item?.url === address().trim() &&
      (type() !== "tcp" || item.port === Number(port()))
      ? item
      : undefined;
  };
  const cleanAddress = () =>
    type() === "tcp"
      ? address()
          .trim()
          .replace(/^\[|\]$/g, "")
      : address().trim();
  const target = (): CaptureTarget => ({
    project: owner,
    type: type(),
    address: cleanAddress(),
    ...(type() === "tcp" ? { port: Number(port()) } : {}),
    definitionId: linked()?.id,
  });
  const attempt = () => capture.current(target());
  const captureBusy = () =>
    !!capture.running() || !!capture.checking() || w.lifecycle();
  const snapshot = () => session.view()?.snapshot;
  const connected = () => ["open", "connecting"].includes(snapshot()?.state);
  const phase = () => session.view()?.phase || "idle";
  const status = () =>
    snapshot()?.state === "connecting" && phase() === "active"
      ? "正在连接"
      : sessionNames[phase()] || phase();
  const notice = () => {
    const state = session.view();
    const confirmed =
      state?.phase === "closed" &&
      snapshot()?.state === "closed" &&
      !state.uncertainDelivery;
    return (
      session.storageError() ||
      snapshot()?.error ||
      (confirmed ? "" : state?.warning)
    );
  };
  const wide = () => windowSize().width > 780;
  const control = () => ({
    borderWidth: 1,
    borderColor: colors().line,
    height: 36,
  });

  function choose(id: string) {
    source.set(id);
    headers.set("");
    const entry = stored();
    if (!entry) return;
    type.set(entry.type);
    address.set(entry.url);
    port.set(String(entry.port || 8080));
    duration.set(String(entry.duration || 3000));
    message.set("");
  }
  function edited(set: (value: string) => void, value: string) {
    source.set("");
    headers.set("");
    set(value);
  }
  function endpoint() {
    const entry = target();
    if (entry.type === "tcp") {
      if (
        !entry.address ||
        /[\s/]/.test(entry.address) ||
        !Number.isInteger(entry.port) ||
        entry.port! < 1 ||
        entry.port! > 65535
      )
        throw Error("TCP连接地址或端口无效");
      return { type: "tcp", host: entry.address, port: entry.port };
    }
    let parsed: URL;
    try {
      parsed = new URL(entry.address);
    } catch {
      throw Error("协议 URL 无效");
    }
    if (
      parsed.username ||
      parsed.password ||
      parsed.hash ||
      !(entry.type === "sse" ? ["http:", "https:"] : ["ws:", "wss:"]).includes(
        parsed.protocol,
      )
    )
      throw Error("协议 URL 无效");
    return { type: entry.type, url: entry.address };
  }
  function runtime(saved?: RecordData) {
    if (type() === "tcp") return {};
    const values = wireHTTPHeaders({ headers: headers() }, saved?.handshake);
    const script =
      type() === "sse" &&
      saved &&
      w.project()?.settings?.wireTabEditors?.[saved.id];
    const protocolScripts = script
      ? sseScripts({
          before: typeof script.before === "string" ? script.before : "",
          after: typeof script.after === "string" ? script.after : "",
        })
      : undefined;
    return {
      ...(Object.keys(values).length ? { headers: values } : {}),
      ...(protocolScripts ? { protocolScripts } : {}),
    };
  }
  async function runCapture() {
    const durationMs = Number(duration());
    if (!Number.isInteger(durationMs) || durationMs < 100 || durationMs > 30000)
      throw Error("采集时长须为 100 至 30000 毫秒");
    const entry = target();
    const request = endpoint();
    const saved = linked();
    if (saved) {
      await capture.capture(entry, {
        definitionId: saved.id,
        duration: durationMs,
        ...runtime(saved),
        ...(saved.templateMode === "variables"
          ? { environmentId: w.environment() }
          : {}),
        ...(saved.type !== "sse" && message() ? { message: message() } : {}),
      });
    } else {
      await capture.capture(entry, {
        ...request,
        duration: durationMs,
        ...runtime(),
        ...(entry.type === "sse" ? {} : { message: message() }),
      });
    }
  }
  function connect() {
    const saved = linked();
    if (saved?.templateMode === "variables")
      throw Error("此连接使用项目变量，请在接口标签执行");
    return session.connect({
      ...endpoint(),
      ...runtime(saved),
      ...(saved?.type === "sse"
        ? { method: saved.method, body: saved.body, bodyType: saved.bodyType }
        : {}),
      ...(saved?.type === "tcp" && saved.receiveEncoding
        ? { receiveEncoding: saved.receiveEncoding }
        : {}),
    });
  }
  async function exportEvents() {
    const evidence = session.evidence();
    if (!evidence?.connectionRecovery.intentId || !w.desktop?.saveFile) return;
    if (
      await w.desktop.saveFile(
        "protocol-session.json",
        new Blob([JSON.stringify(evidence, null, 2)], {
          type: "application/json",
        }),
      )
    )
      w.say("会话记录已导出");
  }
  return (
    <View style={{ gap: 12, minWidth: 0 }}>
      <View style={card()}>
        <View style={{ ...row, gap: 7, flexWrap: "wrap" }}>
          <Label bold>{caption("连接定义")}</Label>
          <MenuChoice
            id="capture-definition"
            label={caption("连接定义")}
            value={source()}
            options={[
              { value: "", label: caption("手动填写") },
              ...definitions().map((entry: RecordData) => ({
                value: entry.id,
                label: entry.name,
              })),
            ]}
            change={choose}
            disabled={captureBusy() || connected()}
            style={{ ...control(), flex: 1, minWidth: 135 }}
          />
          <If when={linked()}>
            {(entry) => (
              <Button
                label={caption("打开定义")}
                onPress={() => p.open(entry().type, entry())}
              />
            )}
          </If>
        </View>
        <View
          style={{ ...row, gap: 7, alignItems: "flex-start", flexWrap: "wrap" }}
        >
          <View style={{ flexGrow: 1, flexBasis: 105, gap: 4, minWidth: 105 }}>
            <Label color={colors().muted}>{caption("协议")}</Label>
            <MenuChoice
              id="capture-type"
              label={caption("协议")}
              value={type()}
              options={types}
              change={(value) => edited(type.set, value)}
              disabled={captureBusy() || connected()}
              style={control()}
            />
          </View>
          <View
            style={{
              flexGrow: 3,
              flexBasis: wide() ? 260 : 147,
              gap: 4,
              minWidth: wide() ? 260 : 147,
            }}
          >
            <Label color={colors().muted}>
              {type() === "tcp" ? caption("TCP 地址") : "URL"}
            </Label>
            <Field
              id="capture-address"
              revealStart
              label={caption(type() === "tcp" ? "TCP 地址" : "URL")}
              value={address()}
              placeholder={
                type() === "tcp"
                  ? "127.0.0.1"
                  : type() === "sse"
                    ? "https://"
                    : "wss://"
              }
              change={(value) => edited(address.set, value)}
              disabled={captureBusy() || connected()}
              style={control()}
            />
          </View>
          <If when={type() === "tcp"}>
            {() => (
              <View
                style={{ flexGrow: 1, flexBasis: 105, minWidth: 105, gap: 4 }}
              >
                <Label color={colors().muted}>{caption("TCP 端口")}</Label>
                <Field
                  id="capture-port"
                  label={caption("TCP 端口")}
                  value={port()}
                  change={(value) => edited(port.set, value)}
                  disabled={captureBusy() || connected()}
                  style={control()}
                />
              </View>
            )}
          </If>
          <View style={{ flexGrow: 1, flexBasis: 128, minWidth: 128, gap: 4 }}>
            <Label color={colors().muted}>{caption("采集时长（毫秒）")}</Label>
            <Field
              id="capture-duration"
              label={caption("采集时长（毫秒）")}
              value={duration()}
              change={duration.set}
              disabled={captureBusy()}
              style={control()}
            />
          </View>
        </View>
        <If when={type() !== "tcp"}>
          {() => (
            <View style={{ gap: 6, minWidth: 0 }}>
              <Button
                id="capture-runtime-headers"
                label={caption("请求头")}
                icon={showHeaders() ? "chevron-down" : "chevron-right"}
                expanded={showHeaders()}
                style={{ alignSelf: "flex-start" }}
                onPress={() => showHeaders.set(!showHeaders())}
              />
              <If when={showHeaders()}>
                {() => (
                  <Field
                    id="capture-header-values"
                    label={caption("请求头（每行名称: 值）")}
                    value={headers()}
                    multiline
                    change={headers.set}
                    disabled={captureBusy() || connected()}
                    style={{
                      ...control(),
                      height: 76,
                      fontFamily: "monospace",
                    }}
                  />
                )}
              </If>
            </View>
          )}
        </If>
        <If
          when={type() !== "sse" || (connected() && snapshot()?.type !== "sse")}
        >
          {() => (
            <Field
              id="capture-message"
              label={caption("发送消息")}
              value={message()}
              change={message.set}
              disabled={captureBusy()}
              placeholder={caption("发送消息")}
              multiline
              style={{ ...control(), height: 76, fontFamily: "monospace" }}
            />
          )}
        </If>
        <View style={{ ...row, gap: 7, flexWrap: "wrap" }}>
          <Button
            id="capture-run"
            label={caption("连接并采集")}
            primary
            gradient
            disabled={captureBusy() || attempt()?.phase === "unknown"}
            onPress={() => w.act(runCapture)}
          />
          <If
            when={
              attempt()?.phase === "running" || attempt()?.phase === "stopping"
            }
          >
            {() => (
              <Button
                id="capture-cancel"
                label={caption("取消采集")}
                outline
                disabled={attempt()?.phase === "stopping"}
                onPress={() => w.act(() => capture.cancel(target()))}
              />
            )}
          </If>
          <If when={attempt()?.phase === "unknown"}>
            {() => (
              <Button
                id="capture-check"
                label={caption("核对采集记录")}
                outline
                disabled={captureBusy()}
                onPress={() => w.act(() => capture.check(target()))}
              />
            )}
          </If>
          <If when={attempt()}>
            {(run) => (
              <Label
                id="capture-status"
                color={
                  run().phase === "unknown" ? colors().amber : colors().blue
                }
                bold
              >
                {caption(stateNames[run().phase])}
              </Label>
            )}
          </If>
        </View>
        <If when={attempt()?.notice}>
          {(notice) => (
            <Label color={colors().amber} wrap>
              {notice()}
            </Label>
          )}
        </If>
        <If when={attempt()?.result}>
          {(result) => (
            <WireResponseCode
              id="capture-result"
              label="采集结果"
              text={JSON.stringify(result(), null, 2)}
              json
              height={wide() ? 178 : 134}
            />
          )}
        </If>
      </View>
      <View style={card()}>
        <View
          style={{
            ...row,
            gap: 8,
            flexWrap: "wrap",
            justifyContent: "space-between",
          }}
        >
          <Label bold>{caption("当前全局会话")}</Label>
          <Label
            id="global-session-status"
            bold
            color={
              phase().startsWith("uncertain") ? colors().amber : colors().blue
            }
          >
            {caption(status())}
          </Label>
        </View>
        <View style={{ ...row, gap: 7, flexWrap: "wrap" }}>
          <Button
            id="global-session-connect"
            label={caption("建立交互会话")}
            primary
            gradient
            disabled={!session.canConnect()}
            onPress={() => w.act(connect)}
          />
          <Button
            id="global-session-send"
            label={caption("发送消息")}
            outline
            disabled={!session.canSend()}
            onPress={() => w.act(() => session.send(message()))}
          />
          <Button
            id="global-session-stop"
            label={caption("断开会话")}
            outline
            disabled={!session.canStop()}
            onPress={() => w.act(session.stop)}
          />
          <Button
            id="global-session-check"
            label={caption("核对会话")}
            disabled={session.busy() || !session.view()?.intentId}
            onPress={() => w.act(session.check)}
          />
          <Button
            id="global-session-export"
            label={caption("导出消息")}
            disabled={!session.view()?.intentId || !w.desktop?.saveFile}
            onPress={() => w.act(exportEvents)}
          />
        </View>
        <If when={notice()}>
          {(message) => (
            <Label color={colors().amber} wrap>
              {message()}
            </Label>
          )}
        </If>
        <If
          when={snapshot()}
          else={<Label color={colors().muted}>{caption("暂无会话消息")}</Label>}
        >
          {(data) => <GlobalWireSessionResponse snapshot={data()} />}
        </If>
      </View>
    </View>
  );
}

function ProtocolCatalog(p: {
  w: Workspace;
  kind: "socketio" | "grpc";
  known: KnownProtocolSession[];
  open: (type: string, definition?: RecordData, session?: string) => void;
}) {
  const settingsKey = () =>
    p.kind === "grpc" ? "grpcDefinitions" : "socketioDefinitions";
  const definitions = () =>
    (p.w.project()?.settings?.[settingsKey()] || []).filter(
      (entry: RecordData) => !entry.deletedAt,
    );
  const owner = p.w.project()!.id;
  const fresh = signal<RecordData[] | undefined>(undefined),
    reading = signal(false),
    error = signal("");
  let disposed = false;
  cleanup(() => (disposed = true));
  const current = () => !disposed && p.w.project()?.id === owner;
  const records = () =>
    (fresh() || p.w.project()?.protocolRuns || [])
      .filter((entry: RecordData) => entry.type === p.kind)
      .slice(-10)
      .reverse();
  const name = () => (p.kind === "grpc" ? "gRPC" : "Socket.IO");
  async function refreshRecords() {
    if (reading() || !current()) return;
    reading.set(true);
    error.set("");
    try {
      const items = await p.w.api(
        "/projects/" + encodeURIComponent(owner) + "/" + p.kind + "-runs",
      );
      if (!current()) return;
      if (
        !Array.isArray(items) ||
        items.some(
          (entry) =>
            entry?.type !== p.kind || typeof entry.id !== "string" || !entry.id,
        )
      )
        throw Error("运行记录回执不匹配");
      fresh.set(items);
    } catch (cause) {
      if (current()) error.set((cause as Error).message);
    } finally {
      if (current()) reading.set(false);
    }
  }
  return (
    <View style={{ gap: 12 }}>
      <View style={card()}>
        <View
          style={{
            ...row,
            gap: 7,
            flexWrap: "wrap",
            justifyContent: "space-between",
          }}
        >
          <Label bold>{caption("连接定义")}</Label>
          <Button
            id="protocol-catalog-create"
            label={caption("新建") + " " + name()}
            primary
            gradient
            onPress={() => p.open(p.kind)}
          />
        </View>
        <If when={!definitions().length}>
          {() => (
            <Label color={colors().muted}>{caption("暂无保存的定义")}</Label>
          )}
        </If>
        <Each of={definitions()} key={(entry: RecordData) => entry.id}>
          {(entry) => (
            <Button
              id={"protocol-catalog-" + entry().id}
              label={entry().name}
              icon={"protocol-" + p.kind}
              outline
              onPress={() => p.open(p.kind, entry())}
              style={{ justifyContent: "flex-start", minHeight: 34 }}
            />
          )}
        </Each>
      </View>
      <ProtocolManagerSessions
        w={p.w}
        kind={p.kind}
        known={p.known}
        definitions={definitions()}
        open={p.open}
      />
      <View style={card()}>
        <View
          style={{
            ...row,
            gap: 7,
            flexWrap: "wrap",
            justifyContent: "space-between",
          }}
        >
          <Label bold>{caption("最近运行记录")}</Label>
          <View style={{ ...row, gap: 4, flexWrap: "wrap" }}>
            <Button
              id="manager-refresh-runs"
              label={caption("刷新记录")}
              disabled={reading()}
              onPress={refreshRecords}
            />
            <Button
              label={caption("查看运行记录")}
              onPress={() => p.w.pane.set("recent")}
            />
          </View>
        </View>
        <If when={error()}>
          {(message) => (
            <Label wrap color={colors().amber}>
              {message()}
            </Label>
          )}
        </If>
        <If when={!records().length}>
          {() => (
            <Label color={colors().muted}>{caption("暂无运行记录")}</Label>
          )}
        </If>
        <Each of={records()} key={(record: RecordData) => record.id}>
          {(record) => (
            <Label wrap color={colors().secondary}>
              {[
                record().definition?.name,
                record().createdAt,
                protocolStatus(record()),
              ]
                .filter(Boolean)
                .join(" · ")}
            </Label>
          )}
        </Each>
      </View>
    </View>
  );
}

export function ProtocolTools(p: {
  w: Workspace;
  tool: ProtocolTool;
  draft: () => ProtocolCaptureDraft;
  session: NativeProtocolSession;
  capture: NativeProtocolCapture;
  known: KnownProtocolSession[];
  close: () => void;
  open: (type: string, definition?: RecordData, session?: string) => void;
}) {
  return (
    <Scroll
      testID="protocol-tools"
      style={{
        flex: 1,
        minHeight: 0,
        padding: windowSize().width <= 650 ? 12 : 18,
        backgroundColor: colors().bg,
      }}
    >
      <View style={{ gap: 12, minWidth: 0 }}>
        <View
          style={{
            ...row,
            flexWrap: "wrap",
            justifyContent: "space-between",
            gap: 7,
          }}
        >
          <Label size={18} bold wrap>
            {caption(tools.find(({ key }) => key === p.tool)!.title)}
          </Label>
          <Button
            id="protocol-tools-back"
            icon="chevron-left"
            label={caption("返回接口")}
            onPress={p.close}
          />
        </View>
        <If
          when={p.tool === "capture"}
          else={
            <ProtocolCatalog
              w={p.w}
              kind={p.tool as "grpc" | "socketio"}
              known={p.known}
              open={p.open}
            />
          }
        >
          {() => (
            <CaptureWorkbench
              w={p.w}
              session={p.session}
              capture={p.capture}
              draft={p.draft()}
              open={p.open}
            />
          )}
        </If>
      </View>
    </Scroll>
  );
}
