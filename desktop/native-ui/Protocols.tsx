import { Scroll, View, cleanup, effect, signal, windowSize } from "nsh";
import {
  caption,
  Button,
  Choice,
  Field,
  Label,
  colors,
  options,
  row,
} from "./controls";
import {
  grpcSchemaServices,
  grpcSchemaSource,
} from "../../public/grpc-schema-model.js";
import type { RecordData, Workspace } from "./workspace";
import { openSavedShare } from "./share-data";
import { createNativeGrpcStream } from "./grpc-stream";
import { GrpcStream } from "./GrpcStream";
import { createNativeSocketIO } from "./socketio";
import { SocketIOEditor } from "./SocketIOEditor";
import { SSERequestEditor } from "./SSERequestEditor";
import { SSEResponse } from "./SSEResponse";
import { WebSocketWorkspace } from "./WebSocketWorkspace";
import { TCPSettings } from "./TCPSettings";
import { TCPMethod } from "./TCPMethod";
import {
  createSSERequest,
  sseDefinition,
  sseScripts,
  sseSessionInput,
} from "./sse-request";
import {
  createWebSocketRequest,
  websocketDefinition,
  websocketSessionInput,
} from "./websocket-request";
import {
  createTCPWorkspace,
  tcpDefinition,
  tcpScripts,
  type TCPMetadata,
  type TCPParentDraft,
} from "./tcp-workspace";

import { wireMessage, wireTabTitles } from "../../public/protocol-tab-model.js";
import { sameProjectData } from "../../public/project-data-copy.js";
import {
  directoryResourceList,
  protocolOrganization,
} from "../../public/protocol-organization.js";

export const protocolNames: Record<string, string> = {
  sse: "Event Stream Request",
  websocket: "WebSocket",
  tcp: "TCP客户端",
  socketio: "Socket.IO",
  grpc: "gRPC",
};
const typeOf = (name: string) =>
  Object.keys(protocolNames).find((k) => protocolNames[k] === name) || "";
export function createWireTab(
  project: string,
  kind: string,
  saved?: RecordData,
  folder = "",
  editor?: RecordData,
  tcpMetadata?: TCPMetadata,
  tcpParent?: TCPParentDraft,
) {
  const type = typeOf(kind),
    id = saved?.id || crypto.randomUUID();
  const original = saved ? { ...saved } : null;
  if (original && (type === "grpc" || type === "socketio"))
    delete original.type;
  const initialTCP = tcpParent?.definition();
  const def = signal<RecordData>(
    original || {
      id,
      name: (wireTabTitles as Record<string, string>)[tcpParent ? "tcp-method" : type] || kind,
      folder,
      ...(type === "grpc"
        ? { target: "", proto: "", service: "", method: "", timeoutMs: 5000 }
        : type === "socketio"
          ? {
              url: "",
              path: "/socket.io/",
              events: [],
              version: 4,
              transport: "websocket",
            }
          : {
              type,
              url: initialTCP?.url || "",
              ...(type === "tcp" ? {
                port: initialTCP?.port || 0,
                completion: initialTCP?.completion || "first-data",
                duration: initialTCP ? Number(tcpParent!.timeout()) * 1000 : 10000,
                ...(initialTCP?.delimiterHex === undefined ? {} : { delimiterHex: initialTCP.delimiterHex }),
                ...(initialTCP?.receiveEncoding === undefined ? {} : { receiveEncoding: initialTCP.receiveEncoding }),
              } : {}),
              ...(type === "sse" ? { method: "POST" } : {}),
            }),
    },
  );
  return {
    id,
    tabId: type + "/" + id,
    project,
    type,
    focusURL: !saved,
    def,
    sse: type === "sse" ? createSSERequest(def(), editor) : undefined,
    websocket: type === "websocket" ? createWebSocketRequest(def(), editor) : undefined,
    tcp: type === "tcp" ? createTCPWorkspace(def(), !!saved, tcpMetadata, tcpParent, editor) : undefined,
    stream: type === "grpc" ? createNativeGrpcStream(project, id) : undefined,
    socket:
      type === "socketio"
        ? createNativeSocketIO(project, def(), !!saved, editor)
        : undefined,
    streamMode: signal(false),
    inspectSession: signal(""),
    session: signal(""),
    text: signal(""),
    output: signal<RecordData | null>(null),
    pending: signal(false),
    dirty: signal(!saved),
    status: signal(""),
    services: signal<RecordData[]>([]),
  };
}
export type Wire = ReturnType<typeof createWireTab>;

async function persistWireEditor(
  w: Workspace,
  tab: Wire,
  definition: RecordData,
  owned: string[],
  apply: (own: RecordData) => void,
) {
  const matches = (item: RecordData) =>
    item.type === tab.type && item.id === tab.id;
  await w.commitProjectField(
    "wireTabEditors",
    "settings",
    (previous: RecordData | undefined) => {
      const editors = { ...previous };
      const own = { ...editors[tab.id] };
      apply(own);
      if (Object.keys(own).length) editors[tab.id] = own;
      else delete editors[tab.id];
      return editors;
    },
    (project, saved) => {
      const incoming = saved ? saved.protocols?.find(matches) : definition;
      if (
        !incoming || incoming.deletedAt ||
        owned.some((key) => !sameProjectData(incoming[key], definition[key]))
      )
        throw Error("定义保存回执不匹配");
      const protocols: RecordData[] = project.protocols || [];
      return {
        ...project,
        protocols: protocols.some(matches)
          ? protocols.map((entry) => matches(entry) ? incoming : entry)
          : [...protocols, incoming],
      };
    },
  );
  return w.project()?.protocols?.find(matches);
}

async function saveSSE(w: Workspace, tab: Wire, fields: RecordData) {
  const editor = tab.sse!;
  const current = tab.def(),
    authored = editor.draft(),
    examples = editor.examples();
  const definition = sseDefinition(fields, authored);
  definition.name = definition.name.trim() || wireTabTitles.sse;
  sseScripts(authored);
  const saved = await persistWireEditor(w, tab, definition, ["name", "url", "method", "bodyType", "body"], (own) => {
    for (const key of ["before", "after"] as const) {
      if (authored[key]) own[key] = authored[key];
      else delete own[key];
    }
    if (examples.length) own.examples = examples;
    else delete own.examples;
  });
  if (
    !saved || w.project()?.id !== tab.project ||
    tab.def() !== current || editor.draft() !== authored || editor.examples() !== examples
  )
    throw Error("协议草稿已经变化，请核对保存结果");
  tab.def.set({ ...saved, url: current.url });
  tab.dirty.set(false);
}

async function saveWebSocket(w: Workspace, tab: Wire, fields: RecordData) {
  const editor = tab.websocket!;
  const current = tab.def(),
    authored = editor.fields(),
    messages = editor.messages();
  const definition = websocketDefinition(fields, authored, messages);
  definition.name = definition.name.trim() || wireTabTitles.websocket;
  const saved = await persistWireEditor(w, tab, definition, ["name", "url", "message"], (own) => {
    if (messages.length > 1 || messages.some((entry) => entry.body)) own.messages = messages;
    else delete own.messages;
    if (authored.subprotocols.trim()) own.subprotocols = authored.subprotocols;
    else delete own.subprotocols;
  });
  if (!saved || w.project()?.id !== tab.project || tab.def() !== current ||
    editor.fields() !== authored || editor.messages() !== messages)
    throw Error("协议草稿已经变化，请核对保存结果");
  tab.def.set({ ...saved, url: current.url });
  tab.dirty.set(false);
}

async function saveTCP(w: Workspace, tab: Wire, fields: RecordData) {
  const editor = tab.tcp!;
  const current = tab.def();
  const parent = editor.parent;
  const parentDraft = parent?.definition();
  const definition = tcpDefinition(
    editor.parentId ? fields : { ...fields, folder: current.folder || "" },
    editor.timeout(), editor.method,
  );
  const message = editor.message(),
    after = editor.after(),
    examples = editor.examples();
  if (editor.method) {
    tcpScripts(editor.before, after);
    const payload = editor.payload();
    if (payload === undefined) delete definition.message;
    else definition.message = payload;
  }
  const match = (item: RecordData, id: string) =>
    item.type === "tcp" && !item.deletedAt && item.id === id;
  const ownFields = ["name", "url", "port", "folder", "duration", "completion", "delimiterHex", "receiveEncoding", "message"];
  let newParent: RecordData | undefined;
  let methodEditor: RecordData | undefined;
  await w.commitProjectField(
    "tcpWorkspaces",
    "settings",
    (previous: RecordData | undefined, snapshot) => {
      const references = { ...previous };
      if (editor.parentId) {
        const stored = snapshot.protocols?.find((item: RecordData) => match(item, editor.parentId));
        if (references[editor.parentId]?.parentId)
          throw Error("上级 TCP 客户端已变化，请重新打开方法");
        if (!stored) {
          if (!parent || !parentDraft || parent.persisted() || parent.busy() || parent.definition() !== parentDraft)
            throw Error("上级 TCP 客户端已变化，请重新打开方法");
          newParent = tcpDefinition(parentDraft, parent.timeout(), false);
          references[parent.id] = parent.details();
        }
        definition.folder = (stored || newParent).folder;
      }
      if (!editor.method || editor.parentId) references[tab.id] = editor.details();
      else delete references[tab.id];
      if (editor.method) {
        const own = { ...snapshot.settings?.wireTabEditors?.[tab.id] };
        if (after) own.after = after;
        else delete own.after;
        if (examples.length) own.examples = examples;
        else delete own.examples;
        if (message.format === "Text" || message.format === "JSON") own.messageFormat = message.format;
        else delete own.messageFormat;
        if (Object.keys(own).length) methodEditor = own;
      }
      return references;
    },
    (project, saved) => {
      const update = (before: RecordData[], candidate: RecordData) => {
        const matches = (item: RecordData) => match(item, candidate.id);
        const incoming = saved ? saved.protocols?.find(matches) : candidate;
        if (!incoming || ownFields.some((key) => !sameProjectData(incoming[key], candidate[key])))
          throw Error("TCP 保存回执不匹配");
        return before.some(matches)
          ? before.map((item) => matches(item) ? incoming : item)
          : [...before, incoming];
      };
      const before = project.protocols || [];
      const editors = project.settings?.wireTabEditors;
      if (editor.method && saved && !sameProjectData(saved.settings?.wireTabEditors?.[tab.id], methodEditor))
        throw Error("TCP 方法编辑器的保存回执不匹配");
      const nextEditors = { ...editors };
      if (methodEditor) nextEditors[tab.id] = methodEditor;
      else if (editor.method) delete nextEditors[tab.id];
      return {
        ...project,
        protocols: update(newParent ? update(before, newParent) : before, definition),
        ...(editor.method && (editors || methodEditor) ? {
          settings: { ...project.settings, wireTabEditors: nextEditors },
        } : {}),
      };
    },
  );
  const saved = w.project()?.protocols?.find((item: RecordData) => match(item, tab.id));
  if (!saved || w.project()?.id !== tab.project || tab.def() !== current ||
    editor.message() !== message || editor.after() !== after || editor.examples() !== examples)
    throw Error("协议草稿已经变化，请核对保存结果");
  if (newParent && parent && parentDraft) {
    const persistedParent = w.project()?.protocols?.find((item: RecordData) => match(item, parent.id));
    if (persistedParent) parent.accept(parentDraft, persistedParent);
  }
  tab.def.set(saved);
  editor.persisted.set(true);
  tab.dirty.set(false);
}

export async function saveWire(w: Workspace, t: Wire) {
  if (t.pending()) throw Error("请等待协议操作完成");
  const draft = t.def(),
    project = w.project();
  if (project?.id !== t.project) throw Error("协议项目已变化");
  const saved = directoryResourceList(project, t.type).find(
    (item: RecordData) => item.id === t.id && !item.deletedAt,
  );
  const { folder, statusId, tags, ...editable } = draft;
  const fields = {
    ...editable,
    ...protocolOrganization(saved || { folder, statusId, tags }),
  };
  t.pending.set(true);
  try {
    if (t.sse) return await saveSSE(w, t, fields);
    if (t.websocket) return await saveWebSocket(w, t, fields);
    if (t.tcp) return await saveTCP(w, t, fields);
    if (t.socket) {
      const editor = t.socket.editorData();
      await w.commitProjectField(
        "wireTabEditors",
        "settings",
        (previous) => ({ ...previous, [t.id]: editor }),
        (project, saved) => {
          const incoming = saved
            ? saved.settings?.socketioDefinitions?.find(
                (d: RecordData) => d.id === t.id,
              )
            : fields;
          if (!incoming) throw Error("定义保存回执不匹配");
          const list: RecordData[] =
            project.settings?.socketioDefinitions || [];
          return {
            ...project,
            settings: {
              ...project.settings,
              socketioDefinitions: list.some((d) => d.id === t.id)
                ? list.map((d) => (d.id === t.id ? incoming : d))
                : [...list, incoming],
            },
          };
        },
      );
      const saved = w
        .project()
        ?.settings?.socketioDefinitions?.find((d: RecordData) => d.id === t.id);
      if (w.project()?.id !== t.project || !saved || t.def() !== draft)
        throw Error("协议草稿已经变化，请核对保存结果");
      t.def.set(saved);
      t.socket.acceptSaved(saved);
      t.dirty.set(false);
      return;
    }
    if (w.dirty()) await w.save();
    if (w.dirty() || w.project()?.id !== t.project)
      throw Error("请先保存当前项目");
    if (t.type === "grpc") {
      const out = await w.api(
        w.projectPath() + "/" + t.type + "-definitions",
        "POST",
        fields,
      );
      if (w.project()?.id !== t.project) return;
      if (t.def() === draft) {
        t.def.set(out.definition || fields);
        t.dirty.set(false);
      }
      await w.refresh();
    } else {
      const list: RecordData[] = w.project()!.protocols || [];
      const matches = (item: RecordData) =>
        item.id === t.id && item.type === t.type;
      const next = list.some(matches)
        ? list.map((x) => (matches(x) ? fields : x))
        : [...list, fields];
      w.updateProject({ protocols: next });
      await w.save();
      if (w.project()?.id === t.project && t.def() === draft && !w.dirty()) {
        t.def.set(fields);
        t.dirty.set(false);
      }
    }
    w.say("已保存到本地");
  } finally {
    t.pending.set(false);
  }
}

export function ProtocolEditor(p: {
  w: Workspace;
  tab: Wire;
  register: (actions: { connect: () => void; save: () => void }) => void;
  tcpMethods: RecordData[];
  newTCPMethod: () => void;
  openTCP: (id: string) => void;
}) {
  const w = p.w,
    t = p.tab,
    def = t.def;
  if (t.socket)
    return (
      <SocketIOEditor
        w={w}
        tab={t}
        register={p.register}
        save={() => saveWire(w, t)}
      />
    );
  if (t.tcp?.method)
    return <TCPMethod w={w} tab={t} register={p.register} openTCP={p.openTCP} save={() => saveWire(w, t)} />;
  const root = "/projects/" + encodeURIComponent(t.project);
  const endpoint = "protocol-sessions";
  const httpWire = t.sse || t.websocket;
  const edit = (data: RecordData) => {
    def.set({ ...def(), ...data });
    t.dirty.set(true);
  };
  const methods = () =>
    (t.services().find((service) => service.name === def().service)?.methods ||
      []) as RecordData[];
  async function inspectProto() {
    const current = def();
    const result = await w.api(
      root + "/grpc-schema",
      "POST",
      grpcSchemaSource(current),
    );
    if (disposed || def() !== current) return;
    const services: RecordData[] = grpcSchemaServices(result);
    t.services.set(services);
    const service =
      services.find((s) => s.name === current.service) || services[0];
    const method =
      service.methods.find((m: RecordData) => m.name === current.method)
        ?.name ||
      service.methods[0]?.name ||
      "";
    if (service.name !== current.service || method !== current.method)
      edit({ service: service.name, method });
  }
  async function createExample() {
    const current = def(),
      previous = t.text();
    const { service, method } = current;
    const result = await w.api(root + "/grpc-request-example", "POST", {
      ...grpcSchemaSource(current),
      service,
      method,
    });
    if (disposed || def() !== current || t.text() !== previous) return;
    if (
      result.service !== service ||
      result.method !== method ||
      !result.example ||
      typeof result.example !== "object" ||
      Array.isArray(result.example)
    )
      throw Error("请求示例回执不匹配");
    t.text.set(JSON.stringify(result.example, null, 2));
  }
  const connectionSettings = signal(false), runtimeMetadata = signal("");
  const routes = (id = "") =>
    root + "/" + endpoint + (id ? "/" + encodeURIComponent(id) : "");
  let disposed = false;
  cleanup(() => {
    disposed = true;
  });
  effect(() => {
    const id = t.session();
    if (!id) return;
    let active = true,
      timer: ReturnType<typeof setTimeout> | undefined;
    async function poll() {
      try {
        const item = await w.api(routes(id));
        if (!active || disposed) return;
        if (httpWire && (item?.id !== id || (item.type && item.type !== t.type)))
          throw Error("协议连接回执不匹配");
        httpWire?.refreshError.set("");
        t.output.set(item);
        t.status.set(item.state || item.status || "");
        if (
          ["closed", "error", "completed", "failed", "stopped"].includes(
            item.state,
          )
        ) {
          t.session.set("");
          return;
        }
        timer = setTimeout(() => void poll(), 700);
      } catch (e) {
        if (active && !disposed) {
          t.status.set((e as Error).message);
          if (httpWire) {
            httpWire.refreshError.set((e as Error).message);
            timer = setTimeout(() => void poll(), 1400);
          }
        }
      }
    }
    void poll();
    cleanup(() => {
      active = false;
      if (timer) clearTimeout(timer);
    });
  });
  async function exclusive(action: () => Promise<void>) {
    if (t.pending()) return;
    t.pending.set(true);
    try {
      await action();
    } finally {
      t.pending.set(false);
    }
  }
  async function execute() {
    if (t.session()) {
      httpWire?.operation.set("stop");
      try {
        const id = t.session();
        const last = await w.api(routes(id) + "/stop", "POST", {});
        if (httpWire && (last?.id !== id || (last.type && last.type !== t.type)))
          throw Error("协议连接回执不匹配");
        httpWire?.refreshError.set("");
        t.session.set("");
        t.output.set(last);
        t.status.set(last.state || "已关闭");
        return;
      } finally {
        httpWire?.operation.set("");
      }
    }
    const fields = def();
    const saved = !t.dirty();
    if (httpWire) {
      const input = t.sse
        ? sseSessionInput(fields, t.sse.draft(), saved, w.environment())
        : websocketSessionInput(fields, t.websocket!.fields(), saved, w.environment());
      const stored: RecordData | undefined = saved
        ? w.project()?.protocols?.find((entry: RecordData) => entry.id === t.id && entry.type === t.type && !entry.deletedAt)
        : undefined;
      if (saved && !stored) throw Error("协议定义已变化，请刷新核对");
      httpWire.operation.set("start");
      try {
        const snapshot = await w.api(routes(), "POST", input);
        if (
          typeof snapshot?.id !== "string" || !snapshot.id ||
          (snapshot.type && snapshot.type !== t.type) ||
          (snapshot.projectId && snapshot.projectId !== t.project)
        )
          throw Error("协议连接回执不匹配");
        httpWire.actual.set(stored ? {
          type: t.type,
          url: stored.url,
          method: t.sse ? stored.method || "GET" : undefined,
          body: stored.body,
          bodyType: stored.bodyType,
          ...input,
        } : input);
        httpWire.response.set("result");
        t.sse?.selectedEvent.set("");
        t.sse?.aggregate.set(false);
        httpWire.refreshError.set("");
        t.session.set(snapshot.id);
        t.status.set(snapshot.state || "连接中");
        t.output.set(snapshot);
        return;
      } finally {
        httpWire.operation.set("");
      }
    }
    let snapshot;
    if (t.type === "grpc") {
      const msg = JSON.parse(t.text() || "{}");
      snapshot = await w.api(
        root + (saved ? "/grpc-run" : "/grpc-draft-run"),
        "POST",
        {
          ...(saved ? { definitionId: t.id } : { draft: fields }),
          ...(runtimeMetadata().trim()
            ? { metadata: JSON.parse(runtimeMetadata()) }
            : {}),
          service: fields.service,
          method: fields.method,
          timeoutMs: Number(fields.timeoutMs) || 5000,
          messages: Array.isArray(msg) ? msg : [msg],
          runId: crypto.randomUUID(),
        },
      );
      t.output.set(snapshot);
      t.status.set(String(snapshot.status?.code ?? ""));
      return;
    }
    let target: RecordData;
    if (saved) {
      target = { definitionId: t.id };
    } else {
      if (fields.handshake) throw Error("请先保存连接定义，以应用握手配置");
      target = { type: t.type, host: fields.url, port: Number(fields.port) };
      for (const key of [
        "templateMode",
        "receiveEncoding",
        "completion",
        "delimiterHex",
        "message",
      ])
        if (fields[key] !== undefined) target[key] = fields[key];
    }
    if (fields.templateMode === "variables")
      target.environmentId = w.environment();
    snapshot = await w.api(routes(), "POST", target);
    t.session.set(snapshot.id);
    t.status.set(snapshot.state || "连接中");
    t.output.set(snapshot);
  }
  async function transmit() {
    const id = t.session();
    if (!id || t.status() !== "open") return;
    const body = { message: t.websocket
      ? wireMessage(t.websocket.messages()[t.websocket.activeMessage()])
      : t.text() };
    const out = await w.api(routes(id) + "/send", "POST", body);
    if (id === t.session()) t.output.set(out);
  }
  const save = () => w.act(() => saveWire(w, t));
  let streamPrimary: (() => void) | undefined;
  const connect = () => w.act(() => exclusive(execute));
  p.register({
    save,
    connect: () =>
      t.streamMode() ? streamPrimary?.() : connect(),
  });
  const receiptStyle = () => ({
    borderTopWidth: 1,
    borderColor: colors().line,
    padding: 8,
  });
  const receipt = () => (
    <Label wrap style={{ fontFamily: "monospace", userSelect: "text" }}>
      {t.output() ? JSON.stringify(t.output(), null, 2) : ""}
    </Label>
  );
  if (t.sse) return (
    <Scroll
      testID="sse-workspace-scroll"
      style={{ flex: 1, minHeight: 0, padding: 13, backgroundColor: colors().bg }}
    >
      <View style={{ gap: 10 }}>
        <SSERequestEditor
          w={w}
          tab={t}
          current={() => !disposed}
          connect={connect}
          save={save}
        />
        <SSEResponse w={w} tab={t} />
      </View>
    </Scroll>
  );
  if (t.websocket) return (
    <WebSocketWorkspace
      w={w}
      tab={t}
      current={() => !disposed}
      connect={connect}
      send={() => w.act(() => exclusive(transmit))}
      save={save}
    />
  );
  const form = (short: boolean) => (
    <View style={{ ...(short ? {} : { flex: 1 }), minHeight: 0, gap: 10 }}>
      <If when={t.type === "grpc"}>
        {() => (
          <View style={{ gap: 7 }}>
            <Field
              label="Proto 定义"
              multiline
              value={def().proto || ""}
              change={(proto) => {
                t.services.set([]);
                edit({ proto, schema: undefined });
              }}
              style={{ height: 100, fontFamily: "monospace" }}
            />
            <View style={{ ...row, gap: 8 }}>
              <Button
                label={caption("解析 Proto")}
                outline
                disabled={t.pending()}
                onPress={() => w.act(() => exclusive(inspectProto))}
              />
              <Button
                label={caption("生成请求示例")}
                disabled={
                  t.pending() || !methods().some((m) => m.name === def().method)
                }
                onPress={() => w.act(() => exclusive(createExample))}
              />
              <View style={{ flex: 1 }} />
              <Field
                label="调用超时（毫秒）"
                value={String(def().timeoutMs)}
                change={(v) => edit({ timeoutMs: Number(v) })}
                style={{ width: 84 }}
              />
              <Label color={colors().muted} size={12}>
                ms
              </Label>
            </View>
            <If
              when={t.services().length}
              else={
                <View style={{ ...row, gap: 8 }}>
                  <Field
                    label={caption("服务")}
                    placeholder={caption("服务")}
                    value={def().service}
                    change={(service) => edit({ service })}
                    style={{ flex: 1 }}
                  />
                  <Field
                    label={caption("方法")}
                    placeholder={caption("方法")}
                    value={def().method}
                    change={(method) => edit({ method })}
                    style={{ flex: 1 }}
                  />
                </View>
              }
            >
              {() => (
                <View style={{ ...row, gap: 8 }}>
                  <Choice
                    label={caption("服务")}
                    value={def().service}
                    options={options(t.services().map((s) => s.name))}
                    change={(service) =>
                      edit({
                        service,
                        method:
                          t.services().find((s) => s.name === service)
                            ?.methods[0]?.name || "",
                      })
                    }
                    style={{
                      flex: 1,
                      borderWidth: 1,
                      borderColor: colors().edge,
                    }}
                  />
                  <Choice
                    label={caption("方法")}
                    value={def().method}
                    options={options(methods().map((m) => m.name))}
                    change={(method) => edit({ method })}
                    style={{
                      flex: 1,
                      borderWidth: 1,
                      borderColor: colors().edge,
                    }}
                  />
                </View>
              )}
            </If>
          </View>
        )}
      </If>
      <If when={t.tcp}>
        {() => (
          <TCPSettings w={w} tab={t} methods={p.tcpMethods} edit={edit} open={p.openTCP} />
        )}
      </If>
      <If when={t.type === "grpc"}>
        {() => (
          <View style={{ gap: 5 }}>
            <Button
              label={caption("连接设置")}
              icon={connectionSettings() ? "chevron-down" : "chevron-right"}
              style={{ alignSelf: "flex-start" }}
              onPress={() => connectionSettings.set(!connectionSettings())}
            />
            <If when={connectionSettings()}>
              {() => (
                <Field
                  label="临时 Metadata（JSON 数组）"
                  placeholder="Metadata  ·  []"
                  multiline
                  value={runtimeMetadata()}
                  change={runtimeMetadata.set}
                  style={{ fontFamily: "monospace", height: 55 }}
                />
              )}
            </If>
          </View>
        )}
      </If>
      <If when={t.type !== "sse"}>
        {() => (
          <View style={{ ...row, gap: 6 }}>
            <Field
              label={caption("消息")}
              multiline
              placeholder={t.type === "grpc" ? "JSON 请求消息" : "消息内容"}
              value={t.text()}
              change={t.text.set}
              style={{ flex: 1, height: 72, fontFamily: "monospace" }}
            />
            <If when={t.type !== "grpc"}>
              {() => (
                <Button
                  id="protocol-send"
                  label={caption("发送")}
                  outline
                  disabled={
                    !t.session() || t.status() !== "open" || t.pending()
                  }
                  onPress={() => w.act(() => exclusive(transmit))}
                />
              )}
            </If>
          </View>
        )}
      </If>
      <Label size={12} color={colors().muted}>
        {t.status() || "连接记录"}
      </Label>
      <If
        when={short}
        else={
          <Scroll style={{ flex: 1, ...receiptStyle() }}>{receipt()}</Scroll>
        }
      >
        {() => <View style={receiptStyle()}>{receipt()}</View>}
      </If>
    </View>
  );
  return (
    <View
      style={{ flex: 1, gap: 10, padding: 16, backgroundColor: colors().bg }}
    >
      <View style={{ ...row, gap: 8, flexWrap: t.tcp && windowSize().width <= 650 ? "wrap" : "nowrap" }}>
        <Label bold size={16}>
          {protocolNames[t.type]}
        </Label>
        <Field
          label="定义名称"
          disabled={t.pending()}
          value={def().name || ""}
          change={(name) => edit({ name })}
          maxLength={200}
          style={{ flex: 1, minWidth: t.tcp ? 112 : undefined }}
        />
        <If when={t.tcp}>
          {() => (
            <Button id="wire-new-method" label={caption("新建TCP方法")} outline disabled={t.pending()} onPress={p.newTCPMethod} />
          )}
        </If>
        <If
          when={(t.type === "grpc"
            ? w.project()?.settings?.grpcDefinitions
            : w.project()?.protocols
          )?.some((d: RecordData) => d.id === t.id && !d.deletedAt)}
        >
          {() => (
            <Button
              label={caption("分享")}
              disabled={t.pending()}
              onPress={() =>
                w.act(() => openSavedShare(w, t.type, t.id, () => !disposed))
              }
            />
          )}
        </If>
        <Button id="protocol-save" label={caption("保存")} disabled={t.pending()} onPress={save} />
      </View>
      <View style={{ ...row, gap: 7 }}>
        <Field
          id="protocol-url"
          disabled={t.pending() || !!t.session()}
          label={caption("连接地址")}
          placeholder={t.type === "grpc" ? "grpc://主机:端口" : "连接地址"}
          value={String(t.type === "grpc" ? def().target : def().url)}
          change={(v) => edit(t.type === "grpc" ? { target: v } : { url: v })}
          style={{ flex: 1 }}
        />
        <If when={t.type === "tcp"}>
          {() => (
            <Field
              label={caption("端口")}
              value={String(def().port || "")}
              change={(v) => edit({ port: Number(v) })}
              disabled={t.pending() || !!t.session()}
              style={{ width: 80 }}
            />
          )}
        </If>
        <If when={!t.streamMode()}>
          {() => (
            <Button
              id="protocol-connect"
              label={
                t.session() ? "关闭连接" : t.type === "grpc" ? "调用" : "连接"
              }
              primary
              disabled={t.pending()}
              onPress={() => w.act(() => exclusive(execute))}
            />
          )}
        </If>
      </View>
      <If when={t.stream}>
        {() => (
          <View
            style={{
              ...row,
              gap: 4,
              paddingBottom: 5,
              borderBottomWidth: 1,
              borderColor: colors().line,
            }}
          >
            <Button
              id="grpc-mode-call"
              label="调用配置"
              selected={!t.streamMode()}
              disabled={t.pending()}
              onPress={() => t.streamMode.set(false)}
            />
            <Button
              id="grpc-mode-stream"
              label="交互式流"
              selected={t.streamMode()}
              disabled={t.pending()}
              onPress={() => t.streamMode.set(true)}
            />
          </View>
        )}
      </If>
      <If
        when={t.streamMode()}
        else={
          <If
            when={t.tcp || windowSize().height < (t.type === "grpc" ? 735 : 535)}
            else={form(false)}
          >
            {() => (
              <Scroll
                testID="protocol-form-scroll"
                style={{ flex: 1, minHeight: 0 }}
              >
                {form(true)}
              </Scroll>
            )}
          </If>
        }
      >
        {() => (
          <GrpcStream
            w={w}
            tab={t}
            primary={(fn) => {
              streamPrimary = fn;
            }}
          />
        )}
      </If>
    </View>
  );
}
