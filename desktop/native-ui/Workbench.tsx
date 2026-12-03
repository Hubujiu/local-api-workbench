import { wireTabBadges } from "../../public/protocol-tab-model.js";
import {
  Clipboard,
  Picker,
  Scroll,
  View,
  cleanup,
  effect,
  keymap,
  platform,
  reduceMotion,
  setColorScheme,
  signal,
  windowSize,
} from "nsh";
import { AlertDialog, TextView } from "nsh/base";
import { createWorkspace, type Pane, type RecordData } from "./workspace";
import {
  Button,
  Choice,
  Field,
  Glyph,
  Label,
  caption,
  colors,
  locale,
  row,
  textScale,
} from "./controls";
import { createPlanState, copyPlanData, type NativePlans } from "./plan-state";
import { Plans } from "./Plans";
import {
  ProjectDialog,
  blurredDialogs,
  projectFormDepth,
} from "./ProjectDialog";
import { ShareEditor } from "./ShareEditor";
import { Appearance } from "./Appearance";
import { RequestEditor } from "./RequestEditor";
import {
  ProtocolEditor,
  createWireTab,
  protocolNames,
  saveWire,
  type Wire,
} from "./Protocols";
import { mcpTopStatus } from "../../public/mcp-activity-model.js";
import { ProjectSettings } from "./ProjectSettings";
import { Resources } from "./Resources";
import { RecycleBin } from "./RecycleBin";
import {
  activeFolderPaths,
  allocateFolderPath,
  folderDisplayName,
  reservedFolderPaths,
  setFolderDisplayName,
} from "../../public/folder-tree.js";

const pages: [Pane, string, string][] = [
  ["recent", "最近", "◷"],
  ["apis", "APIs", "▤"],
  ["docs", "文档", "▧"],
  ["dictionary", "字典", "♧"],
  ["settings", "配置", "⚙"],
  ["git", "Git", "⑂"],
  ["trash", "回收站", "♲"],
];
const createItems = [
  ["HTTP", "protocol-http"],
  ["Event Stream Request", "protocol-sse"],
  ["WebSocket", "protocol-ws"],
  ["Socket.IO", "protocol-socketio"],
  ["gRPC", "protocol-grpc"],
  ["GraphQL", "protocol-graphql"],
  ["TCP客户端", "protocol-tcp"],
  ["Markdown", "protocol-markdown"],
  ["目录", "folder-add"],
];
function CreateTile(p: {
  name: string;
  icon: string;
  wide?: boolean;
  import?: boolean;
  bind?: (ref: any) => void;
  onPress: () => void;
}) {
  const hue = () =>
    p.name === "Event Stream Request"
      ? colors().bg === "#ffffff"
        ? "#0891b2"
        : "#22d3ee"
      : ["WebSocket", "目录"].includes(p.name)
        ? colors().amber
        : ["Socket.IO", "TCP客户端"].includes(p.name)
          ? colors().green
          : ["gRPC", "GraphQL"].includes(p.name)
            ? colors().bg === "#ffffff"
              ? "#7846cb"
              : "#bba0ff"
            : colors().blue;
  return (
    <Button
      id={p.name === "HTTP" ? "new-request" : undefined}
      title={p.name}
      outline
      bind={p.bind}
      style={{
        width: p.wide ? "100%" : "49%",
        height: 40,
        justifyContent: "flex-start",
        paddingHorizontal: 9,
        gap: 9,
        backgroundColor: p.import ? colors().subtle : colors().bg,
      }}
      onPress={p.onPress}
    >
      <View
        style={{
          width: 24,
          height: 24,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 6,
          backgroundColor: hue() + "20",
        }}
      >
        <Glyph name={p.icon} size={15} color={hue()} />
      </View>
      <Label>{p.name}</Label>
    </Button>
  );
}
export function Workbench(p: { session?: string; desktop?: any } = {}) {
  const w = createWorkspace(
    p.session || globalThis.process?.env?.LOCAL_API_NATIVE_SESSION || "",
    p.desktop,
  );
  const planWorkspaces = new Map<string, NativePlans>();
  const planSeed = signal<RecordData | null>(null),
    seedName = signal("业务流程验证");
  function plans() {
    const owner = w.project()!.id;
    let state = planWorkspaces.get(owner);
    if (!state) {
      state = createPlanState(w, owner);
      planWorkspaces.set(owner, state);
    }
    return state;
  }
  function createRequestPlan() {
    dismiss();
    const request = w.current();
    if (request && w.project()) {
      seedName.set("业务流程验证");
      planSeed.set({
        project: w.project()!.id,
        request: copyPlanData(request),
      });
    }
  }
  const planState = () => planWorkspaces.get(w.project()?.id);
  const width = () => windowSize().width,
    expanded = signal(false),
    split = signal(false),
    compact = signal(false);
  const popup = signal(""),
    search = signal(""),
    projectSearch = signal(""),
    filter = signal("全部"),
    input = signal("");
  const curlCode = signal(""),
    curlError = signal(""),
    menuRequest = signal(""),
    tabScroll = signal({ x: 0, width: 0, total: 0 });
  const closed = signal<string[]>([]),
    hover = signal(""),
    folderTarget = signal(""),
    side = signal(0),
    menuAnchor = signal<{ x: number; y: number; pointer?: number } | null>(
      null,
    );
  const createHeight = signal(412);
  const folderOpeners = new Map<string, any>();
  let createOpener: any,
    createFirst: any,
    sidebarNew: any,
    placeBesideFolder = false;
  const protocol = signal(""),
    wires = signal<Wire[]>([]);
  const activeWire = () =>
    w.pane() === "apis"
      ? wires().find(
          (t) => t.id === protocol() && t.project === w.project()?.id,
        )
      : undefined;
  let wireActions: { connect: () => void; save: () => void } | undefined;
  let drag = 0,
    startWidth = 0,
    originalSide = 0,
    refProject: any,
    refAdd: any,
    refSearch: any,
    refStrip: any,
    refSeparator: any,
    refList: any,
    refTabAdd: any,
    refTabActions: any,
    refTrash: any,
    refAppearance: any,
    refPanelClose: any,
    panelSequence = 0;
  const narrowDocument = () => w.pane() === "docs" && width() <= 680;
  const railWidth = () => (narrowDocument() ? 44 : 50);
  const visibleSide = () => width() >= 610 || w.pane() === "docs";
  const narrowChrome = () => width() < (610 * textScale()) / 100;
  const sideLimit = () =>
    Math.min(370, Math.max(124, Math.floor(width() * 0.42)));
  const boundedSide = (n: number) =>
    Math.round(Math.max(124, Math.min(sideLimit(), n)));
  const sideWidth = () =>
    boundedSide(
      side() ||
        (width() <= 650
          ? 155
          : width() <= 900
            ? 210
            : width() >= 1240 &&
                (w.pane() === "docs" ||
                  (w.pane() === "apis" &&
                    !activeWire() &&
                    w.mode() === "调试" &&
                    !split()))
              ? 305
              : activeWire() || w.pane() === "docs"
                ? 286
                : 263),
    );
  const storeSide = (n: number) => {
    side.set(boundedSide(n));
    w.act(() => w.prefer("api-sidebar-width", String(side())));
  };
  const current = () => w.current();
  const folders = () =>
    w.project()
      ? [
          "",
          ...Array.from(
            activeFolderPaths({
              ...w.project(),
              documents: w.visibleDocuments(),
            }) as Set<string>,
          ).filter((f) => !closed().some((c) => c && f.startsWith(c + "/"))),
        ]
      : [];
  const matches = (r: RecordData) =>
    (filter() === "全部" || r.method === filter()) &&
    (r.name + " " + r.url).toLowerCase().includes(search().toLowerCase());
  const show = (name: string, anchor?: any, offline = false) => {
    const seq = ++panelSequence;
    if (name === "share" && !offline) {
      const req = w.current(),
        owner = w.project()?.id;
      if (!req || !owner) return;
      w.act(async () => {
        const disk = await w.api(w.projectPath());
        if (
          seq !== panelSequence ||
          w.project()?.id !== owner ||
          w.current()?.id !== req.id
        )
          return;
        if (
          !disk.requests?.some(
            (r: RecordData) => r.id === req.id && !r.deletedAt,
          )
        ) {
          show(name, anchor, true);
          return;
        }
        const savedRequest = disk.requests.find(
          (r: RecordData) => r.id === req.id,
        );
        const kind =
          savedRequest.graphqlEditorVersion === 1 ? "graphql" : "http";
        popup.set("");
        w.shareEditor.set({
          project: owner,
          kind,
          ref: kind + ":" + req.id,
          name: savedRequest.name,
        });
      });
      return;
    }
    menuAnchor.set(null);
    input.set("");
    projectSearch.set("");
    popup.set(name);
    if (name === "trash")
      setTimeout(() => {
        if (popup() === "trash") refPanelClose?.focus();
      }, 0);
    if (anchor)
      void anchor.measure().then((m: any) => {
        if (!m || seq !== panelSequence) return;
        const panelWidth = popupWidth();
        menuAnchor.set({
          x: Math.min(
            width() - panelWidth - 12,
            Math.max(10, m.pagePosition.x + m.bounds.size.width - panelWidth),
          ),
          y: m.pagePosition.y + m.bounds.size.height + 5,
        });
      });
    if (name === "projects")
      setTimeout(() => {
        if (popup() === name) refSearch?.focus();
      }, 0);
    if (name === "curl-preview") {
      const request = current(),
        env = w.environment(),
        id = w.project()?.id;
      curlCode.set("");
      curlError.set("");
      if (request)
        void w
          .api(w.projectPath() + "/curl", "POST", {
            request,
            environmentId: env,
          })
          .then(
            (out) => {
              if (
                seq === panelSequence &&
                id === w.project()?.id &&
                current() === request &&
                w.environment() === env
              )
                curlCode.set(out.curl);
            },
            (e) => {
              if (seq === panelSequence) curlError.set(e.message);
            },
          );
    }
  };
  const dismiss = () => {
    const name = popup();
    if (name === "trash" && w.lifecycle()) return;
    ++panelSequence;
    popup.set("");
    if (name === "projects") refProject?.focus();
    if (name === "create") createOpener?.focus();
    if (name === "trash") refTrash?.focus();
    if (name === "appearance") refAppearance?.focus();
    if (name === "tabs") refList?.focus();
    if (name === "tab-actions") refTabActions?.focus();
  };
  const settingsPage = w.settingsSection;
  function enterPage(page: Pane, section = "basic") {
    if (page === "git") {
      w.act(() => w.openLocation(true));
      return;
    }
    if (page === "settings") settingsPage.set(section);
    if (page === "trash") {
      show("trash");
      return;
    }
    protocol.set("");
    popup.set("");
    expanded.set(false);
    w.pane.set(page === "docs" ? "shares" : page);
  }
  function chooseRequest(id: string) {
    protocol.set("");
    expanded.set(false);
    w.select(id);
  }
  const requestRail = (page: Pane) =>
    (["docs", "directory"].includes(w.pane())
      ? "apis"
      : w.pane() === "shares"
        ? "docs"
        : w.pane()) === page;
  const activeHttp = (id: string) =>
    w.selected() === id && !activeWire() && w.pane() === "apis";
  function toggleFolder(path: string) {
    closed.set(
      closed().includes(path)
        ? closed().filter((f) => f !== path)
        : [...closed(), path],
    );
  }
  function openFolder(path: string) {
    protocol.set("");
    expanded.set(false);
    w.openFolder(path);
  }
  function pressFolder(path: string) {
    const behavior = w.defaults().folderClick;
    if (behavior !== "open") toggleFolder(path);
    if (behavior !== "expand") openFolder(path);
  }
  function openCreate(folder = "", anchor = refAdd, beside = false) {
    createOpener = anchor;
    placeBesideFolder = beside;
    folderTarget.set(folder);
    show("create");
    setTimeout(() => {
      if (popup() === "create") createFirst?.focus();
    }, 0);
  }
  const popupWidth = () =>
    Math.min(
      popup() === "trash"
        ? 800
        : popup() === "create"
          ? 446
          : ["tabs", "tab-actions"].includes(popup())
            ? 238
            : 390,
      width() - 24,
    );
  const panelTop = () =>
    menuAnchor()?.y ??
    (popup() === "trash"
      ? Math.max(12, (windowSize().height - 459) / 2)
      : popup() === "create"
        ? 100
        : 44);
  const panelLeft = () =>
    menuAnchor()?.x ??
    (popup() === "create"
      ? visibleSide()
        ? 61
        : 10
      : Math.max(8, (width() - popupWidth()) / 2));
  effect(() => {
    if (popup() !== "create" || !createOpener) return;
    const trigger = createOpener,
      seq = panelSequence,
      beside = placeBesideFolder;
    const viewport = windowSize(),
      panelWidth = popupWidth(),
      panelHeight = createHeight();
    const sidebarRight = railWidth() + sideWidth();
    void trigger.measure().then((bounds: any) => {
      if (!bounds || seq !== panelSequence || popup() !== "create") return;
      const center = bounds.pagePosition.x + bounds.bounds.size.width / 2;
      const x = Math.max(
        12,
        Math.min(
          beside ? sidebarRight - 3 : center - panelWidth / 2,
          viewport.width - panelWidth - 12,
        ),
      );
      const y = beside
        ? Math.max(
            12,
            Math.min(
              bounds.pagePosition.y +
                (bounds.bounds.size.height - panelHeight) / 2,
              viewport.height - panelHeight - 12,
            ),
          )
        : bounds.pagePosition.y + bounds.bounds.size.height + 12;
      menuAnchor.set({ x, y, ...(beside ? {} : { pointer: center - x }) });
    });
  });
  function openProtocol(name: string, saved?: RecordData) {
    const owner = w.project()?.id;
    if (!owner) return;
    const tab =
      wires().find((t) => t.project === owner && t.id === saved?.id) ||
      createWireTab(
        owner,
        name,
        saved,
        folderTarget(),
        saved && w.project()?.settings?.wireTabEditors?.[saved.id],
      );
    if (!wires().includes(tab)) wires.set([...wires(), tab]);
    protocol.set(tab.id);
    w.pane.set("apis");
  }
  function make(name: string) {
    dismiss();
    if (name === "HTTP" || name === "GraphQL") {
      protocol.set("");
      w.newRequest(folderTarget(), name);
      w.parameter.set(name === "GraphQL" ? "graphql" : "body");
      return;
    }
    if (name === "Markdown") {
      protocol.set("");
      expanded.set(false);
      w.newDocument(folderTarget());
      return;
    }
    if (name === "目录") {
      show("folder");
      return;
    }
    openProtocol(name);
  }
  function escape() {
    if (popup()) dismiss();
    else if (expanded()) expanded.set(false);
  }
  effect(() => {
    if (popup() || expanded())
      cleanup(
        keymap.bind(
          { escape: escape },
          { when: "always", scope: "app", overFocused: true },
        ),
      );
    if (!popup() && !projectFormDepth()) {
      cleanup(
        keymap.bind(
          {
            "mod+s": () =>
              w.pane() === "plans" && plans().current()
                ? plans().act(() => plans().save())
                : activeWire()
                  ? wireActions?.save()
                  : w.act(w.save),
          },
          { when: "always", scope: "app", overFocused: true },
        ),
      );
      if (w.pane() === "apis" && (activeWire() || w.mode() === "调试"))
        cleanup(
          keymap.bind(
            {
              "mod+enter": () =>
                activeWire() ? wireActions?.connect() : w.act(w.send),
            },
            { when: "always", scope: "app", overFocused: true },
          ),
        );
    }
  });
  effect(() => {
    setColorScheme(w.theme());
  });
  effect(() => {
    const prefs = w.preferences();
    const scale = Number(prefs["appearance-font-scale"]);
    textScale.set([80, 90, 100, 110, 120].includes(scale) ? scale : 100);
    locale.set(prefs["workbench-language"] === "en" ? "en" : "zh-CN");
    split.set(prefs["response-layout"] === "split");
    compact.set(prefs["compact-ui"] === "true");
    const saved = Number(prefs["api-sidebar-width"]);
    if (saved >= 124 && saved <= 420) side.set(Math.min(370, saved));
  });
  const changeSplit = (value: boolean) =>
    w.act(() => w.prefer("response-layout", value ? "split" : "stacked"));
  const changeCompact = () =>
    w.act(() => w.prefer("compact-ui", String(!compact())));
  const projectWires = () =>
    wires().filter((t) => t.project === w.project()?.id);
  const unsaved = () =>
    w.dirty() ||
    !!planState()?.changed() ||
    !!w.modelState.draft()?.changed ||
    Boolean(Object.keys(w.graphqlDrafts()).length) ||
    Boolean(Object.keys(w.schemaInputs()).length) ||
    Boolean(Object.keys(w.designInputs()).length) ||
    projectWires().some((t) => t.dirty());
  async function saveAll() {
    const id = w.project()?.id;
    if (w.modelState.draft()?.changed) w.modelState.apply(w);
    await w.save();
    for (const t of projectWires())
      if (t.dirty() && id === w.project()?.id) await saveWire(w, t);
    const state = planState();
    if (state)
      for (const [key, d] of Object.entries(state.drafts()))
        if (d.base || d.data.name || d.data.description || d.data.steps.length)
          await state.save(key);
    if (id !== w.project()?.id || unsaved()) throw Error("仍有未保存的修改");
  }
  async function closeTabs(
    ids: string[],
    tabs: Wire[],
    force = false,
    folders: string[] = [],
    docs: string[] = [],
  ) {
    const owner = w.project()?.id;
    if (docs.length && w.saving()) throw Error("请等待当前保存完成");
    if (tabs.some((t) => t.pending())) throw Error("请等待协议操作完成");
    await Promise.all(tabs.map((t) => (t.stream || t.socket)?.initialize(w)));
    const changes = tabs.filter((t) => t.dirty()),
      sessions = tabs.filter(
        (t) => t.session() || (t.stream || t.socket)?.needsClosure(),
      );
    const discardDocuments =
      !force && docs.some((id) => w.unlistedDocuments().includes(id));
    if (changes.length || sessions.length || discardDocuments) {
      const choice = await AlertDialog.show({
        title: "关闭标签",
        description: [
          changes.length ? "选中的标签有未保存的协议修改。" : "",
          discardDocuments ? "关闭并丢弃选中的 Markdown 文档草稿？" : "",
          sessions.length ? "关闭标签将断开正在使用的连接。" : "",
        ].join(""),
        actions: [
          { id: "cancel", label: "取消", role: "cancel" },
          ...(changes.length && !force
            ? [{ id: "save", label: "保存并关闭" }]
            : []),
          {
            id: "close",
            label:
              changes.length || discardDocuments ? "放弃并关闭" : "关闭连接",
            role: "destructive",
          },
        ],
      });
      if (
        !choice.action ||
        choice.action === "cancel" ||
        w.project()?.id !== owner
      )
        return;
      if (choice.action === "save")
        for (const t of changes) await saveWire(w, t);
    }
    await disconnect(sessions);
    if (owner !== w.project()?.id) return;
    for (const id of docs) {
      tabNodes.delete("doc/" + id);
      w.closeDocument(id, docs.length > 1 || force);
    }
    for (const id of ids) {
      tabNodes.delete("http/" + id);
      w.closeTab(id);
    }
    for (const t of tabs) tabNodes.delete("wire/" + t.id);
    for (const folder of folders) {
      tabNodes.delete("folder/" + folder);
      w.closeFolder(folder);
    }
    wires.set(wires().filter((t) => !tabs.includes(t)));
    if (!activeWire()) protocol.set("");
  }
  async function disconnect(sessions: Wire[]) {
    for (const t of sessions) {
      const managed = t.stream || t.socket;
      if (managed) {
        await managed.close(w);
        continue;
      }
      const url =
        "/projects/" +
        encodeURIComponent(t.project) +
        "/protocol-sessions/" +
        encodeURIComponent(t.session()) +
        "/stop";
      await w.api(url, "POST", {});
      t.session.set("");
    }
  }
  const tabNodes = new Map<string, any>();
  const selectedTabKey = () =>
    w.pane() === "docs"
      ? "doc/" + w.documentId()
      : w.pane() === "directory"
        ? "folder/" + w.activeFolder()
        : w.pane() === "apis"
          ? activeWire()
            ? "wire/" + activeWire()!.id
            : "http/" + w.selected()
          : "";
  let revealTimer: ReturnType<typeof setTimeout> | undefined;
  function revealTab() {
    if (revealTimer) clearTimeout(revealTimer);
    revealTimer = setTimeout(
      () =>
        tabNodes.get(selectedTabKey())?.reveal({
          horizontal: "nearest",
          vertical: "nearest",
          animated: !reduceMotion(),
        }),
      0,
    );
  }
  effect(() => {
    void selectedTabKey();
    void width();
    void sideWidth();
    revealTab();
  });
  cleanup(() => {
    if (revealTimer) clearTimeout(revealTimer);
    tabNodes.clear();
  });
  function bindTab(key: string, node: any) {
    if (!node) {
      tabNodes.delete(key);
      return;
    }
    tabNodes.set(key, node);
    if (key === selectedTabKey()) revealTab();
  }
  const scrollTabs = (direction: number) => {
    const pos = tabScroll();
    refStrip?.scrollTo({
      x: Math.max(0, pos.x + direction * Math.max(100, pos.width * 0.7)),
      animated: !reduceMotion(),
    });
  };
  async function prepareImport() {
    if (
      w.lifecycle() ||
      w.running() ||
      w.saving() ||
      projectWires().some((t) => t.pending())
    )
      throw Error("请等待当前项目操作完成");
    if (!unsaved()) return true;
    const id = w.project()?.id;
    const reply = await AlertDialog.show({
      title: "保存当前修改",
      description: "先保存当前项目和协议草稿，再导入？",
      actions: [
        { id: "cancel", label: "取消", role: "cancel" },
        { id: "save", label: "保存并继续" },
      ],
    });
    if (reply.action !== "save" || id !== w.project()?.id) return false;
    await saveAll();
    return true;
  }
  async function archive() {
    const owner = w.project()?.id,
      tabs = projectWires();
    if (
      !owner ||
      w.lifecycle() ||
      w.running() ||
      w.saving() ||
      tabs.some((t) => t.pending())
    )
      throw Error("请等待当前项目操作完成");
    await Promise.all(tabs.map((t) => (t.stream || t.socket)?.initialize(w)));
    const sessions = tabs.filter(
      (t) => t.session() || (t.stream || t.socket)?.needsClosure(),
    );
    const reply = await AlertDialog.show({
      title: "归档项目",
      description: [
        w.project()?.name,
        "文件和历史会保留，可在回收站恢复。",
        unsaved() ? "将先保存当前项目和协议草稿。" : "",
        sessions.length ? "将关闭此项目正在使用的连接。" : "",
      ]
        .filter(Boolean)
        .join("\n"),
      actions: [
        { id: "cancel", label: "取消", role: "cancel" },
        { id: "archive", label: "归档项目", role: "destructive" },
      ],
    });
    if (reply.action !== "archive" || owner !== w.project()?.id) return;
    if (unsaved()) await saveAll();
    await disconnect(sessions);
    const ready = () =>
      owner === w.project()?.id &&
      !unsaved() &&
      !projectWires().some(
        (t) =>
          t.pending() || t.session() || (t.stream || t.socket)?.needsClosure(),
      );
    await w.archiveProject(ready);
    wires.set(wires().filter((t) => t.project !== owner));
    protocol.set("");
  }
  async function allowLeave() {
    if (planState()?.activeRun() || planState()?.pending())
      throw Error("请先结束计划操作");
    if (w.lifecycle()) throw Error("请等待当前项目操作完成");
    if (unsaved()) {
      const decision = await AlertDialog.show({
        title: "切换项目",
        description: "当前项目有未保存的修改。",
        actions: [
          { id: "cancel", label: "取消", role: "cancel" },
          { id: "save", label: "保存并切换" },
          { id: "discard", label: "放弃修改", role: "destructive" },
        ],
      });
      if (decision.action === "cancel" || !decision.action) return false;
      if (decision.action === "save") await saveAll();
      else {
        const drafts = projectWires().filter((t) => t.dirty());
        if (
          drafts.some(
            (t) =>
              t.pending() ||
              t.session() ||
              (t.stream || t.socket)?.needsClosure(),
          )
        )
          throw Error("请先断开正在使用的协议连接");
        planState()?.discard();
        w.modelState.draft.set(null);
        wires.set(wires().filter((t) => !drafts.includes(t)));
      }
    }
    return true;
  }
  async function switchProject(id: string) {
    if (await allowLeave()) {
      await w.choose(id);
      protocol.set("");
      dismiss();
    }
  }
  async function createNamed() {
    const name = input().trim();
    if (popup() === "newProject") {
      if (!(await allowLeave())) return;
      await w.newProject(name);
      protocol.set("");
    } else {
      const owner = w.project();
      if (!owner) return;
      const path = allocateFolderPath(
        reservedFolderPaths(owner),
        folderTarget(),
        name,
      );
      const settings = {
        ...owner.settings,
        folderDisplayNames: { ...owner.settings?.folderDisplayNames },
      };
      setFolderDisplayName(settings, path, name);
      w.updateProject({ folders: [...(owner.folders || []), path], settings });
      closed.set(closed().filter((f) => f !== folderTarget()));
    }
    dismiss();
  }
  w.desktop?.onCloseRequested?.(async ({ quit = false } = {}) => {
    if (
      !unsaved() &&
      (quit || w.preferences()["desktop-close-remember"] === "true")
    ) {
      const action = quit ? "quit" : w.preferences()["desktop-close-mode"];
      if (action === "quit" || action === "tray") {
        await w.desktop.completeClose(action, false, "zh");
        return;
      }
    }
    const choice = await AlertDialog.show({
      title: "关闭工作台",
      description: unsaved()
        ? "当前项目有未保存的修改。"
        : "选择关闭窗口后的操作。",
      actions: unsaved()
        ? [
            { id: "cancel", label: "取消", role: "cancel" },
            { id: "save", label: "保存并退出" },
            { id: "quit", label: "放弃并退出", role: "destructive" },
          ]
        : [
            { id: "cancel", label: "取消", role: "cancel" },
            { id: "tray", label: "最小化到托盘" },
            { id: "quit", label: "退出应用" },
          ],
    });
    try {
      if (choice.action === "save") await saveAll();
      await w.desktop.completeClose(
        choice.action === "save" ? "quit" : choice.action || "cancel",
        choice.action === "quit",
        "zh",
      );
    } catch (e) {
      w.say((e as Error).message);
      await w.desktop.completeClose("cancel", false, "zh");
    }
  });
  function folderRows(folder: string) {
    return w
      .requests()
      .filter((r) => (r.folder || "") === folder && matches(r));
  }
  function chooseDocument(id: string) {
    protocol.set("");
    expanded.set(false);
    w.act(() => w.openDocument(id));
  }
  const documentRows = (folder: string) =>
    w.visibleDocuments().filter(
      (d) =>
        (filter() === "全部" || filter() === "文档") &&
        (d.folder || "") === folder &&
        String(d.title || "")
          .toLowerCase()
          .includes(search().toLowerCase()),
    );
  const activeDocument = (id: string) =>
    w.pane() === "docs" && w.documentId() === id;
  const docTitle = (id: string) => w.documentById(id)?.title || "未命名文档";
  function tabTools() {
    return (
      <View
        style={{
          ...row,
          height: 27,
          backgroundColor: colors().bg,
          borderWidth: 1,
          borderColor: colors().line,
          borderRadius: 5,
        }}
      >
        <Button
          id="tab-list"
          title={caption("已打开的标签")}
          icon="chevron-down"
          size={11}
          style={{ width: 23, height: 24, paddingHorizontal: 0 }}
          bind={(v) => {
            refList = v;
          }}
          onPress={() => show("tabs", refList)}
        />
        <Button
          title={caption("新建接口标签页")}
          icon="add"
          size={13}
          style={{ width: 24, height: 24, paddingHorizontal: 0 }}
          bind={(v) => {
            refTabAdd = v;
          }}
          onPress={() => openCreate("", refTabAdd)}
        />
        <Button
          title={caption("标签操作")}
          icon="more"
          size={13}
          style={{ width: 24, height: 24, paddingHorizontal: 0 }}
          bind={(v) => {
            refTabActions = v;
          }}
          onPress={() => show("tab-actions", refTabActions)}
        />
        <If when={width() >= 960}>
          {() => (
            <View style={row}>
              <Button
                title={caption("向左滚动标签")}
                label="‹"
                disabled={tabScroll().x <= 1}
                style={{
                  width: 23,
                  height: 24,
                  paddingHorizontal: 0,
                }}
                onPress={() => scrollTabs(-1)}
              />
              <Button
                title={caption("向右滚动标签")}
                label="›"
                disabled={
                  tabScroll().x + tabScroll().width >= tabScroll().total - 1
                }
                style={{
                  width: 23,
                  height: 24,
                  paddingHorizontal: 0,
                }}
                onPress={() => scrollTabs(1)}
              />
              <Button
                title={caption("精简模式")}
                icon="▤"
                size={12}
                style={{
                  width: 24,
                  height: 24,
                  paddingHorizontal: 0,
                }}
                onPress={changeCompact}
              />
            </View>
          )}
        </If>
        <If when={w.project()?.environments?.length}>
          {() => (
            <Choice
              id="environment"
              label="环境"
              value={w.environment()}
              options={w.project()!.environments.map((e: any) => ({
                label: e.name,
                value: e.id,
              }))}
              change={w.chooseEnvironment}
              style={{ width: 121, height: 24 }}
            />
          )}
        </If>
        <Button
          icon="env-settings"
          title={caption("环境管理")}
          size={14}
          style={{ width: 24, height: 24, paddingHorizontal: 0 }}
          onPress={() => enterPage("settings", "env")}
        />
      </View>
    );
  }
  const popupTitle = () =>
    (
      ({
        newProject: "新建项目",
        folder: "新建目录",
        share: "分享接口",
        trash: "回收站",
        "design-preview": "接口预览",
        send: "发送选项",
        save: "保存选项",
        "curl-preview": "生成 cURL",
        row: "接口操作",
        tabs: "已打开的标签",
        "tab-actions": "标签操作",
        env: "环境管理",
        status: "本地 MCP",
        curl: "从 cURL 导入接口",
        paste: "粘贴接口 / 文本",
        file: "其他文件导入",
        export: "导出项目",
        helpers: "参数助手",
      }) as Record<string, string>
    )[popup()] || popup();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors().bg,
        // GTK paints overlays in a separate layer and supports filters on their source.
        filter:
          platform.os === "linux" && blurredDialogs() ? "blur(3px)" : undefined,
      }}
    >
      <View
        style={{
          ...row,
          height: 44,
          borderBottomWidth: 1,
          borderColor: colors().line,
          backgroundImage: colors().topGradient,
          paddingHorizontal: 14,
        }}
      >
        <View
          style={{
            ...row,
            ...(narrowChrome() ? { flexShrink: 0 } : { flex: 1 }),
            minWidth: 0,
            gap: 8,
          }}
        >
          <View
            style={{
              width: 27,
              height: 27,
              borderRadius: 8,
              alignItems: "center",
              justifyContent: "center",
              backgroundImage: "linear-gradient(145deg,#6380ff,#3b5bdb)",
              boxShadow: "0 2px 6px rgba(59,91,219,0.3)",
            }}
          >
            <Glyph name="brand" size={19} color="#ffffff" />
          </View>
          <If when={!narrowChrome()}>
            {() => (
              <Label size={16} bold>
                Local API
              </Label>
            )}
          </If>
          <If when={width() >= 830}>
            {() => (
              <View
                style={{
                  backgroundColor: colors().soft,
                  paddingHorizontal: 7,
                  borderRadius: 10,
                }}
              >
                <Label color={colors().blue} size={11} bold>
                  {caption("单机版")}
                </Label>
              </View>
            )}
          </If>
          <Button
            id="new-project"
            title={caption("新建/导入项目")}
            label={width() >= 970 ? "＋ 新建/导入项目" : "＋"}
            onPress={() => show("newProject")}
          />
        </View>
        <View
          style={{
            ...row,
            gap: narrowChrome() ? 3 : 8,
            ...(narrowChrome() ? { flex: 1, minWidth: 0 } : {}),
          }}
        >
          <Button
            id="project-search-trigger"
            title={caption("选择项目")}
            icon="folder"
            style={
              narrowChrome()
                ? { flex: 1, minWidth: 0 }
                : { maxWidth: Math.min(228, width() * 0.22) }
            }
            bind={(v) => {
              refProject = v;
            }}
            onPress={() => show("projects")}
          >
            <Label
              color={colors().secondary}
              style={{ flexShrink: 1, minWidth: 0 }}
            >
              {w.project()?.name || "选择项目"}
            </Label>
            <Glyph name="chevron-down" size={12} />
          </Button>
          <If when={width() >= 840}>
            {() => (
              <Button
                label={caption("打开位置")}
                style={{ width: 78 }}
                onPress={() => w.act(() => w.openLocation())}
              />
            )}
          </If>
          <Button
            title="重新加载项目"
            icon="restart"
            onPress={() => w.act(() => switchProject(w.project()!.id))}
          />
          <Button
            id="save-project"
            title={caption("保存项目")}
            label={narrowChrome() ? undefined : caption("保存项目")}
            icon={narrowChrome() ? "save" : undefined}
            style={{ width: narrowChrome() ? 32 : 78 }}
            onPress={() => w.act(saveAll)}
          />
        </View>
        <View
          style={{
            ...row,
            ...(narrowChrome() ? { flexShrink: 0 } : { flex: 1 }),
            justifyContent: "flex-end",
            gap: 5,
          }}
        >
          <Button
            id="top-plans"
            title={caption("AI执行计划")}
            label={width() >= 1000 ? caption("AI执行计划") : undefined}
            icon="plan-play"
            size={width() >= 1000 ? 12 : 15}
            selected={w.pane() === "plans"}
            style={
              width() < 1000 ? { width: 28, paddingHorizontal: 0 } : undefined
            }
            onPress={() => enterPage("plans")}
          />
          <If when={width() >= 860}>
            {() => (
              <Button
                id="mcp-status"
                title={caption("打开 MCP 连接设置")}
                label={caption(mcpTopStatus(w.mcp(), w.mcpUnavailable()).text)}
                size={12}
                onPress={() => enterPage("settings", "mcp")}
              />
            )}
          </If>
          <Button
            id="theme"
            title={caption("切换主题")}
            icon={w.theme() === "dark" ? "theme-sun" : "theme-moon"}
            onPress={() => w.act(w.setTheme)}
          />
        </View>
      </View>
      <View style={{ ...row, alignItems: "stretch", flex: 1, minHeight: 0 }}>
        <View
          style={{
            width: railWidth(),
            alignItems: "center",
            paddingVertical: 8,
            borderRightWidth: 1,
            borderColor: colors().line,
            backgroundImage: colors().rail,
          }}
        >
          <Each of={pages} key={(v) => v[0]}>
            {(page) => (
              <View
                style={{
                  marginTop: page()[0] === "trash" ? "auto" : 0,
                  marginBottom:
                    page()[0] === "trash"
                      ? 0
                      : windowSize().height >= 580
                        ? 16
                        : 1,
                }}
              >
                <Button
                  id={"page-" + page()[0]}
                  bind={
                    page()[0] === "trash"
                      ? (v) => {
                          refTrash = v;
                        }
                      : undefined
                  }
                  title={caption(page()[1])}
                  selected={requestRail(page()[0])}
                  style={{
                    width: railWidth() - 4,
                    height: windowSize().height >= 580 ? 48 : 43,
                    flexDirection: "column",
                    paddingHorizontal: 0,
                    gap: 2,
                  }}
                  onPress={() => enterPage(page()[0])}
                >
                  <Glyph
                    name={page()[2]}
                    size={18}
                    color={
                      requestRail(page()[0]) ? colors().blue : colors().muted
                    }
                  />
                  <Label
                    size={12}
                    bold={requestRail(page()[0])}
                    color={
                      requestRail(page()[0]) ? colors().blue : colors().muted
                    }
                  >
                    {caption(page()[1])}
                  </Label>
                </Button>
                <If when={requestRail(page()[0])}>
                  {() => (
                    <View
                      style={{
                        position: "absolute",
                        left: -1,
                        top: 10,
                        bottom: 10,
                        width: 3,
                        borderRadius: 2,
                        backgroundColor: colors().blue,
                        pointerEvents: "none",
                      }}
                    />
                  )}
                </If>
              </View>
            )}
          </Each>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View
            style={{ ...row, alignItems: "stretch", flex: 1, minHeight: 0 }}
          >
            <If
              when={
                visibleSide() &&
                !compact() &&
                ![
                  "recent",
                  "settings",
                  "shares",
                  "plans",
                  "dictionary",
                ].includes(w.pane())
              }
            >
              {() => (
                <View
                  style={{
                    width: sideWidth(),
                    backgroundColor: colors().panel,
                    borderRightWidth: 1,
                    borderColor: colors().line,
                  }}
                >
                  <View
                    style={{
                      ...row,
                      height: 58,
                      paddingHorizontal: 12,
                      paddingBottom: 2,
                      gap: 4,
                    }}
                  >
                    <View
                      style={{
                        ...row,
                        flex: 1,
                        minWidth: 0,
                        height: 32,
                        borderWidth: 1,
                        borderColor: colors().edge,
                        borderRadius: 6,
                        backgroundColor: colors().bg,
                        paddingLeft: 8,
                      }}
                    >
                      <Glyph name="search" size={14} />
                      <Field
                        label={caption("搜索接口")}
                        placeholder={caption("关键字 / URL")}
                        value={search()}
                        change={search.set}
                        style={{
                          flex: 1,
                          paddingHorizontal: 4,
                          borderWidth: 0,
                          backgroundColor: "transparent",
                          height: 30,
                          fontSize: 12,
                        }}
                      />
                      <Choice
                        label="筛选接口"
                        value={filter()}
                        options={[
                          "全部",
                          "GET",
                          "POST",
                          "PUT",
                          "PATCH",
                          "DELETE",
                          "文档",
                        ].map((x) => ({ value: x, label: x }))}
                        change={filter.set}
                        style={{ width: 58 }}
                      />
                    </View>
                    <Button
                      id="add-request"
                      title={caption("新建接口")}
                      label="＋"
                      primary
                      bind={(v) => {
                        refAdd = v;
                      }}
                      onPress={() => openCreate()}
                      style={{ width: 32, height: 32, paddingHorizontal: 0 }}
                    />
                  </View>
                  <View style={{ ...row, paddingHorizontal: 14, height: 28 }}>
                    <Label size={12} color={colors().muted}>
                      {caption("全部接口")}
                    </Label>
                    <View style={{ flex: 1 }} />
                    <Button
                      icon="search"
                      title={caption("定位当前接口")}
                      size={14}
                      style={{ width: 22, paddingHorizontal: 0 }}
                      onPress={() => {
                        const f = current()?.folder;
                        search.set("");
                        filter.set("全部");
                        closed.set(closed().filter((v) => v !== f));
                        if (w.selected()) chooseRequest(w.selected());
                      }}
                    />
                    <Button
                      icon="arrow-up"
                      title={caption("导入项目")}
                      size={13}
                      style={{ width: 24, paddingHorizontal: 0 }}
                      onPress={() => show("file")}
                    />
                    <Button
                      icon="arrow-down"
                      title={caption("导出项目")}
                      size={13}
                      style={{ width: 24, paddingHorizontal: 0 }}
                      onPress={() => show("export")}
                    />
                  </View>
                  <Scroll style={{ flex: 1, paddingHorizontal: 12 }}>
                    <Each of={folders()} key={(f) => f}>
                      {(folder) => (
                        <View>
                          <If when={folder() !== ""}>
                            {() => (
                              <View
                                onMouseEnter={() => hover.set(folder())}
                                onMouseLeave={() => hover.set("")}
                                style={{ ...row, height: 30, gap: 2 }}
                              >
                                <Button
                                  title={
                                    caption("折叠或展开目录") + " " + folder()
                                  }
                                  style={{
                                    height: 30,
                                    paddingHorizontal: 0,
                                    paddingLeft:
                                      6 +
                                      Math.min(
                                        4,
                                        folder().split("/").length - 1,
                                      ) *
                                        12,
                                  }}
                                  onPress={() => toggleFolder(folder())}
                                >
                                  <Glyph
                                    name={
                                      closed().includes(folder())
                                        ? "helper-pane-right"
                                        : "chevron-down"
                                    }
                                    size={12}
                                  />
                                </Button>
                                <Button
                                  title={folder()}
                                  style={{
                                    height: 30,
                                    paddingHorizontal: 6,
                                    gap: 8,
                                  }}
                                  onPress={() => pressFolder(folder())}
                                >
                                  <Glyph
                                    name="folder"
                                    color={colors().blue}
                                    size={16}
                                  />
                                  <Label size={14}>
                                    {folderDisplayName(
                                      folder(),
                                      w.project()?.settings,
                                    )}
                                  </Label>
                                </Button>
                                <Label color={colors().muted} size={11}>
                                  {"(" +
                                    (folderRows(folder()).length +
                                      documentRows(folder()).length) +
                                    ")"}
                                </Label>
                                <View style={{ flex: 1 }} />
                                <Button
                                  title={"在 " + folder() + " 中新建"}
                                  icon="add-circle"
                                  size={14}
                                  style={{
                                    opacity: hover() === folder() ? 1 : 0,
                                    paddingHorizontal: 2,
                                  }}
                                  bind={(v) => {
                                    if (v) folderOpeners.set(folder(), v);
                                    else folderOpeners.delete(folder());
                                  }}
                                  onPress={() =>
                                    openCreate(
                                      folder(),
                                      folderOpeners.get(folder()),
                                      true,
                                    )
                                  }
                                />
                              </View>
                            )}
                          </If>
                          <If when={!closed().includes(folder())}>
                            {() => (
                              <Each
                                of={documentRows(folder())}
                                key={(d) => d.id}
                              >
                                {(d) => (
                                  <Button
                                    id={"sidebar-document-" + d().id}
                                    title={d().title || "未命名文档"}
                                    selected={activeDocument(d().id)}
                                    style={{
                                      justifyContent: "flex-start",
                                      height: 30,
                                      paddingHorizontal: 8,
                                      gap: 8,
                                    }}
                                    onPress={() => chooseDocument(d().id)}
                                  >
                                    <View
                                      style={{
                                        width: 38,
                                        alignItems: "center",
                                        borderRadius: 4,
                                        backgroundColor: colors().soft,
                                      }}
                                    >
                                      <Label
                                        size={11}
                                        color={colors().blue}
                                        bold
                                      >
                                        MD
                                      </Label>
                                    </View>
                                    <Label size={13} style={{ flexShrink: 1 }}>
                                      {d().title || "未命名文档"}
                                    </Label>
                                  </Button>
                                )}
                              </Each>
                            )}
                          </If>
                          <If when={!closed().includes(folder())}>
                            {() => (
                              <Each of={folderRows(folder())} key={(r) => r.id}>
                                {(item) => (
                                  <View
                                    style={{
                                      ...row,
                                      height: 30,
                                      borderRadius: 5,
                                      backgroundColor: activeHttp(item().id)
                                        ? colors().soft
                                        : "transparent",
                                    }}
                                    onMouseEnter={() => hover.set(item().id)}
                                    onMouseLeave={() => hover.set("")}
                                  >
                                    <Button
                                      title={item().name}
                                      style={{
                                        flex: 1,
                                        minWidth: 0,
                                        height: 30,
                                        paddingLeft: folder() ? 52 : 8,
                                        justifyContent: "flex-start",
                                        gap: 4,
                                      }}
                                      onPress={() => chooseRequest(item().id)}
                                    >
                                      <View
                                        style={{
                                          paddingHorizontal: 5,
                                          borderRadius: 4,
                                          backgroundColor:
                                            (item().method === "POST"
                                              ? colors().amber
                                              : colors().green) + "20",
                                        }}
                                      >
                                        <Label
                                          size={11}
                                          color={
                                            item().method === "POST"
                                              ? colors().amber
                                              : colors().green
                                          }
                                          bold
                                        >
                                          {item().method}
                                        </Label>
                                      </View>
                                      <Label size={13}>{item().name}</Label>
                                    </Button>
                                    <Button
                                      title={"操作 " + item().name}
                                      icon="more"
                                      size={14}
                                      style={{
                                        width: 28,
                                        paddingHorizontal: 0,
                                        opacity:
                                          hover() === item().id ||
                                          w.selected() === item().id
                                            ? 1
                                            : 0,
                                      }}
                                      onPress={() => {
                                        menuRequest.set(item().id);
                                        show("row");
                                      }}
                                    />
                                  </View>
                                )}
                              </Each>
                            )}
                          </If>
                        </View>
                      )}
                    </Each>
                    <Each
                      of={(
                        [
                          ...(w.project()?.protocols || []),
                          ...(w.project()?.settings?.grpcDefinitions || []).map(
                            (d: any) => ({ ...d, type: "grpc" }),
                          ),
                          ...(
                            w.project()?.settings?.socketioDefinitions || []
                          ).map((d: any) => ({ ...d, type: "socketio" })),
                        ] as RecordData[]
                      ).filter(
                        (d) =>
                          !d.deletedAt &&
                          filter() === "全部" &&
                          String(d.name)
                            .toLowerCase()
                            .includes(search().toLowerCase()),
                      )}
                      key={(d) => d.id}
                    >
                      {(d) => (
                        <Button
                          label={d().name}
                          icon={"protocol-" + d().type}
                          style={{ justifyContent: "flex-start" }}
                          onPress={() =>
                            openProtocol(protocolNames[d().type], d())
                          }
                        />
                      )}
                    </Each>
                    <Button
                      id="sidebar-new"
                      label={caption("＋ 新建")}
                      outline
                      style={{
                        height: 32,
                        marginTop: 3,
                        borderStyle: "dashed",
                        borderColor: colors().line,
                      }}
                      bind={(v) => {
                        sidebarNew = v;
                      }}
                      onPress={() => openCreate("", sidebarNew, true)}
                    />
                  </Scroll>
                  <View
                    role="adjustable"
                    focusable
                    ref={(v) => {
                      refSeparator = v;
                    }}
                    testID="resize-sidebar"
                    onPress={() => refSeparator?.focus()}
                    accessibilityLabel="调整侧栏宽度"
                    accessibilityValue={{
                      min: 124,
                      max: sideLimit(),
                      now: sideWidth(),
                      text: sideWidth() + " 像素",
                    }}
                    style={{
                      position: "absolute",
                      right: -2,
                      top: 0,
                      bottom: 0,
                      width: 5,
                      cursor: "col-resize",
                    }}
                    focusVisibleStyle={{ backgroundColor: colors().blue }}
                    captureKeys={["ArrowLeft", "ArrowRight", "Home", "End"]}
                    onKeyDown={(e) => {
                      const step = e.modifiers.shift ? 36 : 12;
                      const next: Record<string, number> = {
                        ArrowLeft: sideWidth() - step,
                        ArrowRight: sideWidth() + step,
                        Home: 124,
                        End: sideLimit(),
                      };
                      if (e.key in next) storeSide(next[e.key]);
                    }}
                    onStartShouldSetResponder={() => true}
                    onResponderGrant={(e) => {
                      refSeparator?.focus();
                      drag = e.pageX;
                      startWidth = sideWidth();
                      originalSide = side();
                    }}
                    onResponderMove={(e) =>
                      side.set(boundedSide(startWidth + e.pageX - drag))
                    }
                    onResponderRelease={(e) => {
                      if (e.pageX !== drag)
                        storeSide(startWidth + e.pageX - drag);
                      else side.set(originalSide);
                    }}
                    onResponderTerminate={() => side.set(originalSide)}
                  />
                </View>
              )}
            </If>
            <View
              style={{ flex: 1, minWidth: 0, backgroundColor: colors().bg }}
            >
              <View
                style={{
                  ...row,
                  display: [
                    "recent",
                    "settings",
                    "shares",
                    "plans",
                    "dictionary",
                  ].includes(w.pane())
                    ? "none"
                    : "flex",
                  height: activeWire() || w.pane() === "docs" ? 43 : 38,
                  paddingRight: narrowDocument() ? 8 : 16,
                  backgroundColor: colors().panel,
                  borderBottomWidth: 1,
                  borderColor: colors().line,
                }}
              >
                <Scroll
                  testID="workspace-tab-strip"
                  onLayout={revealTab}
                  horizontal
                  ref={(s) => {
                    refStrip = s;
                  }}
                  onScroll={(e) =>
                    tabScroll.set({
                      x: e.offset.x,
                      width: e.size.width,
                      total: e.contentSize.width,
                    })
                  }
                  scrollbar={false}
                  style={{ flex: 1, minWidth: 0 }}
                >
                  <View
                    style={{
                      ...row,
                      height: activeWire() || w.pane() === "docs" ? 42 : 37,
                      alignItems: "flex-end",
                      gap: 2,
                    }}
                  >
                    <Each of={w.tabs()} key={(id) => id}>
                      {(id) => (
                        <View
                          ref={(v) => bindTab("http/" + id(), v)}
                          style={{
                            ...row,
                            height: 32,
                            borderWidth: 1,
                            borderTopWidth: 2,
                            borderBottomWidth: 0,
                            borderTopColor: activeHttp(id())
                              ? colors().blue
                              : colors().line,
                            borderColor: colors().line,
                            backgroundColor: activeHttp(id())
                              ? colors().bg
                              : colors().panel,
                            borderTopLeftRadius: 6,
                            borderTopRightRadius: 6,
                          }}
                        >
                          <Button
                            style={{ height: 29, paddingHorizontal: 12 }}
                            onPress={() => chooseRequest(id())}
                          >
                            <Label
                              color={
                                w.requests().find((r) => r.id === id())
                                  ?.method === "POST"
                                  ? colors().amber
                                  : colors().green
                              }
                              size={10}
                              bold
                            >
                              {w.requests().find((r) => r.id === id())?.method}
                            </Label>
                            <Label size={13} bold>
                              {w.requests().find((r) => r.id === id())?.name}
                            </Label>
                          </Button>
                          <Button
                            title="关闭标签"
                            icon="close"
                            size={11}
                            style={{
                              height: 24,
                              width: 24,
                              paddingHorizontal: 0,
                            }}
                            onPress={() => w.closeTab(id())}
                          />
                        </View>
                      )}
                    </Each>
                    <Each of={w.documentTabs()} key={(id) => id}>
                      {(id) => (
                        <View
                          ref={(v) => bindTab("doc/" + id(), v)}
                          style={{
                            ...row,
                            height: 32,
                            minWidth: 0,
                            maxWidth: 234,
                            borderWidth: 1,
                            borderTopWidth: 2,
                            borderBottomWidth: 0,
                            borderColor: colors().line,
                            borderTopColor: activeDocument(id())
                              ? colors().blue
                              : colors().line,
                            borderTopLeftRadius: 6,
                            borderTopRightRadius: 6,
                            backgroundColor: activeDocument(id())
                              ? colors().bg
                              : colors().panel,
                          }}
                        >
                          <Button
                            id={"document-tab-" + id()}
                            title={docTitle(id())}
                            role="tab"
                            selected={activeDocument(id())}
                            style={{
                              height: 29,
                              minWidth: 0,
                              flexShrink: 1,
                              paddingHorizontal: 9,
                              backgroundColor: "transparent",
                            }}
                            onPress={() => chooseDocument(id())}
                          >
                            <Label size={10} bold color={colors().green}>
                              MD
                            </Label>
                            <Label size={13} style={{ flexShrink: 1 }}>
                              {docTitle(id())}
                            </Label>
                          </Button>
                          <Button
                            title={"关闭 " + docTitle(id())}
                            icon="close"
                            size={11}
                            style={{
                              width: 23,
                              height: 28,
                              paddingHorizontal: 0,
                            }}
                            onPress={() =>
                              w.act(() => closeTabs([], [], false, [], [id()]))
                            }
                          />
                        </View>
                      )}
                    </Each>
                    <Each of={projectWires()} key={(t) => t.id}>
                      {(tab) => {
                        const active = () =>
                          w.pane() === "apis" && activeWire() === tab();
                        return (
                          <View
                            testID={"wire-tab-" + tab().id}
                            ref={(v) => bindTab("wire/" + tab().id, v)}
                            style={{
                              ...row,
                              height: 32,
                              borderWidth: 1,
                              borderTopWidth: 2,
                              borderBottomWidth: 0,
                              borderColor: colors().line,
                              borderTopColor: active()
                                ? colors().blue
                                : colors().line,
                              backgroundColor: active()
                                ? colors().bg
                                : colors().panel,
                              borderTopLeftRadius: 6,
                              borderTopRightRadius: 6,
                            }}
                          >
                            <Button
                              role="tab"
                              title={tab().def().name}
                              selected={active()}
                              style={{
                                height: 29,
                                paddingHorizontal: 10,
                                backgroundColor: "transparent",
                              }}
                              onPress={() => {
                                protocol.set(tab().id);
                                w.pane.set("apis");
                              }}
                            >
                              <Label bold size={10} color={colors().green}>
                                {
                                  (wireTabBadges as Record<string, string>)[
                                    tab().type
                                  ]
                                }
                              </Label>
                              <Label
                                bold={active()}
                                color={
                                  active() ? colors().text : colors().secondary
                                }
                              >
                                {tab().def().name}
                              </Label>
                            </Button>
                            <Button
                              title="关闭协议标签"
                              size={11}
                              style={{ width: 24, paddingHorizontal: 0 }}
                              onPress={() =>
                                w.act(() => closeTabs([], [tab()]))
                              }
                            >
                              <If
                                when={tab().dirty()}
                                else={<Glyph name="close" size={11} />}
                              >
                                {() => (
                                  <View
                                    style={{
                                      width: 5,
                                      height: 5,
                                      borderRadius: 3,
                                      backgroundColor: colors().red,
                                    }}
                                  />
                                )}
                              </If>
                            </Button>
                          </View>
                        );
                      }}
                    </Each>
                    <Each of={w.folderTabs()} key={(folder) => folder}>
                      {(folder) => (
                        <View
                          ref={(v) => bindTab("folder/" + folder(), v)}
                          style={{
                            ...row,
                            height: 32,
                            borderWidth: 1,
                            borderBottomWidth: 0,
                            borderTopWidth: 2,
                            borderColor: colors().line,
                            borderTopColor:
                              w.pane() === "directory" &&
                              w.activeFolder() === folder()
                                ? colors().blue
                                : colors().line,
                            borderTopLeftRadius: 6,
                            borderTopRightRadius: 6,
                            backgroundColor:
                              w.pane() === "directory" &&
                              w.activeFolder() === folder()
                                ? colors().bg
                                : colors().panel,
                          }}
                        >
                          <Button
                            id={"folder-tab-" + folder()}
                            icon="folder"
                            label={folderDisplayName(
                              folder(),
                              w.project()?.settings,
                            )}
                            onPress={() => openFolder(folder())}
                          />
                          <Button
                            icon="close"
                            title={caption("关闭目录标签")}
                            size={11}
                            style={{ width: 22, paddingHorizontal: 0 }}
                            onPress={() => w.closeFolder(folder())}
                          />
                        </View>
                      )}
                    </Each>
                  </View>
                </Scroll>
                <If when={narrowDocument()} else={tabTools()}>
                  {() => (
                    <Scroll
                      horizontal
                      scrollbar={false}
                      accessibilityLabel="标签工具"
                      style={{
                        width: "35%",
                        height: 27,
                        flexGrow: 0,
                        flexShrink: 0,
                      }}
                    >
                      {tabTools()}
                    </Scroll>
                  )}
                </If>
              </View>
              <If
                when={w.pane() === "apis"}
                else={
                  <If
                    when={w.pane() === "settings"}
                    else={
                      <If
                        when={w.pane() === "plans"}
                        else={
                          <Resources
                            w={w}
                            openProtocol={(kind, item) => {
                              const owner = w.project()!;
                              const pool =
                                kind === "grpc"
                                  ? owner.settings?.grpcDefinitions
                                  : kind === "socketio"
                                    ? owner.settings?.socketioDefinitions
                                    : owner.protocols;
                              const saved = pool?.find(
                                (entry: RecordData) =>
                                  entry.id === item.id && !entry.deletedAt,
                              );
                              if (saved && protocolNames[kind])
                                openProtocol(protocolNames[kind], saved);
                            }}
                            protocolBusy={() =>
                              projectWires().some((t) => t.pending())
                            }
                          />
                        }
                      >
                        {() => (
                          <Each
                            of={w.project() ? [w.project()!.id] : []}
                            key={(id) => id}
                          >
                            {() => <Plans w={w} s={plans()} />}
                          </Each>
                        )}
                      </If>
                    }
                  >
                    {() => (
                      <Each
                        of={w.project() ? [w.project()!.id] : []}
                        key={(id) => id}
                      >
                        {() => (
                          <ProjectSettings
                            w={w}
                            section={settingsPage}
                            archive={archive}
                            exportProject={() => show("export")}
                            prepareImport={prepareImport}
                          />
                        )}
                      </Each>
                    )}
                  </If>
                }
              >
                {() => (
                  <If
                    when={activeWire()?.id}
                    else={
                      <If
                        when={current()}
                        else={
                          <View
                            style={{
                              flex: 1,
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 12,
                            }}
                          >
                            <Label color={colors().muted}>
                              {w.problem() ||
                                (w.project()
                                  ? "选择或新建接口"
                                  : "打开本地项目")}
                            </Label>
                            <Button
                              label={w.problem() ? "重试" : "＋ 新建"}
                              onPress={() =>
                                w.problem()
                                  ? void w.start()
                                  : w.project()
                                    ? openCreate()
                                    : show("newProject")
                              }
                            />
                          </View>
                        }
                      >
                        {() => (
                          <RequestEditor
                            createPlan={createRequestPlan}
                            w={w}
                            expanded={expanded()}
                            expand={expanded.set}
                            split={split()}
                            changeSplit={changeSplit}
                            popup={show}
                          />
                        )}
                      </If>
                    }
                  >
                    {() => (
                      <Each of={[activeWire()!]} key={(t) => t.id}>
                        {(tab) => (
                          <ProtocolEditor
                            w={w}
                            tab={tab()}
                            register={(a) => {
                              wireActions = a;
                            }}
                          />
                        )}
                      </Each>
                    )}
                  </If>
                )}
              </If>
            </View>
          </View>
          <View
            style={{
              ...row,
              height: 26,
              paddingHorizontal: 8,
              borderTopWidth: 1,
              borderColor: colors().line,
              backgroundColor: colors().panel,
            }}
          >
            <If when={visibleSide()}>
              {() => (
                <Button
                  label={compact() ? "完整模式" : "‹ 精简模式"}
                  size={10}
                  style={{ height: 22 }}
                  onPress={changeCompact}
                />
              )}
            </If>
            <If when={!narrowChrome()}>
              {() => (
                <Label
                  size={10}
                  color={colors().muted}
                  style={{
                    minWidth: 0,
                    flexShrink: 1,
                    maxWidth: width() * 0.35,
                  }}
                >
                  ◈ 本地工作空间　/　{w.project()?.name}　
                </Label>
              )}
            </If>
            <Label
              size={10}
              color={unsaved() ? colors().amber : colors().green}
            >
              {unsaved() ? "● 有未保存修改" : "✓ 已保存"}
            </Label>
            <View style={{ flex: 1 }} />
            <If
              when={
                ![
                  "recent",
                  "settings",
                  "shares",
                  "plans",
                  "dictionary",
                ].includes(w.pane())
              }
            >
              {() => (
                <Button
                  label={split() ? "上下布局" : "左右布局"}
                  size={10}
                  onPress={() => changeSplit(!split())}
                />
              )}
            </If>
            <If when={!narrowChrome()}>
              {() => (
                <Label size={10} color={colors().muted}>
                  Local API {w.version()}
                </Label>
              )}
            </If>
            <Button
              id="appearance-settings"
              label={caption("设置")}
              icon="appearance"
              size={10}
              bind={(v) => {
                refAppearance = v;
              }}
              onPress={() => show("appearance")}
            />
          </View>
        </View>
      </View>
      <If when={popup() === "appearance"}>
        {() => <Appearance w={w} close={dismiss} />}
      </If>
      <If when={popup() && popup() !== "appearance"}>
        {() => (
          <View
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
            }}
          >
            <View
              style={{
                position: "absolute",
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                backgroundColor:
                  popup() === "trash" ? "rgba(0,0,0,0.44)" : "transparent",
              }}
              onPress={dismiss}
            />
            <View
              testID={
                popup() === "create"
                  ? "api-create-menu"
                  : popup() === "projects"
                    ? "project-search-popup"
                    : "native-panel"
              }
              onLayout={(e) => {
                if (popup() === "create")
                  createHeight.set(e.bounds.size.height);
              }}
              style={{
                position: "absolute",
                top: panelTop(),
                left: panelLeft(),
                width: popupWidth(),
                maxHeight: Math.min(580, windowSize().height - panelTop() - 12),
                height:
                  popup() === "trash"
                    ? Math.min(459, windowSize().height - 24)
                    : undefined,
                padding: popup() === "trash" ? 0 : 12,
                paddingHorizontal: popup() === "trash" ? 20 : 12,
                paddingBottom: popup() === "trash" ? 12 : undefined,
                gap: 8,
                backgroundColor: colors().surface,
                borderWidth: popup() === "trash" ? 0 : 1,
                borderColor: colors().edge,
                borderRadius: popup() === "create" ? 6 : 7,
                boxShadow: colors().shadow,
              }}
            >
              <If
                when={
                  popup() === "create" && menuAnchor()?.pointer !== undefined
                }
              >
                {() => (
                  <View
                    style={{
                      position: "absolute",
                      left: (menuAnchor()?.pointer || 0) - 5,
                      top: -5,
                      width: 8,
                      height: 8,
                      rotate: "45deg",
                      borderLeftWidth: 1,
                      borderTopWidth: 1,
                      borderColor: colors().edge,
                      backgroundColor: colors().surface,
                      pointerEvents: "none",
                    }}
                  />
                )}
              </If>
              <If
                when={popup() === "create"}
                else={
                  <If
                    when={popup() === "projects"}
                    else={
                      <View
                        style={{
                          gap: popup() === "trash" ? 0 : 9,
                          flex: popup() === "trash" ? 1 : undefined,
                          minHeight: 0,
                        }}
                      >
                        <View
                          style={{
                            ...row,
                            justifyContent: "space-between",
                            height: popup() === "trash" ? 54 : undefined,
                          }}
                        >
                          <Label bold size={popup() === "trash" ? 16 : 13}>
                            {popupTitle()}
                          </Label>
                          <Button
                            title={caption("关闭")}
                            icon="close"
                            bind={(v) => {
                              refPanelClose = v;
                            }}
                            onPress={dismiss}
                          />
                        </View>
                        <If when={popup() === "trash"}>
                          {() => <RecycleBin w={w} />}
                        </If>
                        <If when={popup() === "design-preview"}>
                          {() => (
                            <Scroll style={{ maxHeight: 350 }}>
                              <View style={{ gap: 10 }}>
                                <Label size={17} bold>
                                  {current()?.name}
                                </Label>
                                <Label
                                  wrap
                                  style={{
                                    fontFamily: "monospace",
                                    userSelect: "text",
                                  }}
                                >
                                  {current()?.method} {current()?.url}
                                </Label>
                                <TextView
                                  markdown={
                                    current()?.description || "暂无详细说明"
                                  }
                                  options={{ html: false }}
                                  selectable
                                />
                                <Each
                                  of={
                                    (current()?.examples || []) as RecordData[]
                                  }
                                >
                                  {(ex) => (
                                    <View style={{ gap: 5 }}>
                                      <Label bold>{ex().name}</Label>
                                      <Label
                                        wrap
                                        style={{
                                          fontFamily: "monospace",
                                          userSelect: "text",
                                        }}
                                      >
                                        {ex().body}
                                      </Label>
                                    </View>
                                  )}
                                </Each>
                              </View>
                            </Scroll>
                          )}
                        </If>
                        <If when={["newProject", "folder"].includes(popup())}>
                          {() => (
                            <View style={{ gap: 8 }}>
                              <Field
                                label={caption("名称")}
                                placeholder={caption("名称")}
                                value={input()}
                                change={input.set}
                              />
                              <Button
                                label="创建"
                                primary
                                disabled={!input().trim()}
                                onPress={() => w.act(createNamed)}
                              />
                            </View>
                          )}
                        </If>
                        <If when={popup() === "share"}>
                          {() => (
                            <View style={{ gap: 7 }}>
                              <Label wrap color={colors().muted}>
                                离线文档包含接口参数和响应示例。
                              </Label>
                              <Each of={["HTML", "Markdown"]}>
                                {(fmt) => (
                                  <Button
                                    label={"导出 " + fmt() + " 文档"}
                                    outline
                                    onPress={() =>
                                      w.act(async () => {
                                        if (
                                          await w.desktop?.exportDocument(
                                            w.project()?.id,
                                            current(),
                                            fmt() === "HTML"
                                              ? "html"
                                              : "markdown",
                                          )
                                        ) {
                                          dismiss();
                                          w.say("文档已导出");
                                        }
                                      })
                                    }
                                  />
                                )}
                              </Each>
                              <Button
                                label="复制接口 URL"
                                onPress={() =>
                                  w.act(async () => {
                                    await Clipboard.write({
                                      text: current()?.url || "",
                                    });
                                    dismiss();
                                    w.say("已复制");
                                  })
                                }
                              />
                            </View>
                          )}
                        </If>
                        <If when={popup() === "save" || popup() === "row"}>
                          {() => (
                            <View style={{ gap: 5 }}>
                              <Button
                                label={caption("创建接口副本")}
                                onPress={() =>
                                  w.act(() => {
                                    w.clone(
                                      popup() === "row"
                                        ? menuRequest()
                                        : w.selected(),
                                    );
                                    dismiss();
                                  })
                                }
                              />
                              <If
                                when={popup() === "row"}
                                else={
                                  <Button
                                    label={caption("保存整个项目")}
                                    onPress={() =>
                                      w.act(async () => {
                                        await saveAll();
                                        dismiss();
                                      })
                                    }
                                  />
                                }
                              >
                                {() => (
                                  <Button
                                    label="移到回收站"
                                    color={colors().red}
                                    onPress={() => {
                                      dismiss();
                                      w.act(() => w.recycle(menuRequest()));
                                    }}
                                  />
                                )}
                              </If>
                            </View>
                          )}
                        </If>
                        <If when={popup() === "send"}>
                          {() => (
                            <View>
                              <Button
                                label={caption("生成 cURL")}
                                onPress={() => show("curl-preview")}
                              />
                              <Button
                                label={caption("创建执行计划")}
                                onPress={createRequestPlan}
                              />
                            </View>
                          )}
                        </If>
                        <If when={popup() === "curl-preview"}>
                          {() => (
                            <View style={{ gap: 10 }}>
                              <Scroll style={{ height: 140, padding: 6 }}>
                                <Label
                                  wrap
                                  style={{
                                    fontFamily: "monospace",
                                    userSelect: "text",
                                  }}
                                >
                                  {curlError() || curlCode() || "正在生成…"}
                                </Label>
                              </Scroll>
                              <Button
                                label="复制 cURL"
                                disabled={!curlCode()}
                                onPress={() =>
                                  w.act(async () => {
                                    await Clipboard.write({ text: curlCode() });
                                    dismiss();
                                    w.say("已复制 cURL");
                                  })
                                }
                              />
                            </View>
                          )}
                        </If>
                        <If when={popup() === "export"}>
                          {() => (
                            <Each
                              of={[
                                ["backup", "项目备份"],
                                ["openapi", "OpenAPI"],
                                ["apipost", "Apipost"],
                              ]}
                            >
                              {(fmt) => (
                                <Button
                                  label={fmt()[1]}
                                  outline
                                  onPress={() =>
                                    w.act(async () => {
                                      if (w.dirty()) await w.save();
                                      const id = w.project()?.id;
                                      const out = await w.api(
                                        w.projectPath() +
                                          "/export?format=" +
                                          fmt()[0],
                                      );
                                      if (
                                        id === w.project()?.id &&
                                        (await w.desktop?.saveFile(
                                          w.project()?.name +
                                            "-" +
                                            fmt()[0] +
                                            ".json",
                                          new Blob(
                                            [JSON.stringify(out, null, 2)],
                                            { type: "application/json" },
                                          ),
                                        ))
                                      ) {
                                        dismiss();
                                        w.say("项目已导出");
                                      }
                                    })
                                  }
                                />
                              )}
                            </Each>
                          )}
                        </If>
                        <If when={popup() === "tabs"}>
                          {() => (
                            <Scroll style={{ maxHeight: 260 }}>
                              <Each of={w.folderTabs()} key={(f) => f}>
                                {(folder) => (
                                  <Button
                                    icon="folder"
                                    label={folderDisplayName(
                                      folder(),
                                      w.project()?.settings,
                                    )}
                                    selected={
                                      w.pane() === "directory" &&
                                      w.activeFolder() === folder()
                                    }
                                    onPress={() => {
                                      openFolder(folder());
                                      dismiss();
                                    }}
                                  />
                                )}
                              </Each>
                              <Each of={w.documentTabs()} key={(id) => id}>
                                {(id) => (
                                  <Button
                                    icon="protocol-markdown"
                                    label={docTitle(id())}
                                    selected={activeDocument(id())}
                                    onPress={() => {
                                      chooseDocument(id());
                                      dismiss();
                                    }}
                                  />
                                )}
                              </Each>
                              <Each of={w.tabs()} key={(id) => id}>
                                {(id) => (
                                  <Button
                                    label={
                                      w.requests().find((r) => r.id === id())
                                        ?.name
                                    }
                                    selected={activeHttp(id())}
                                    onPress={() => {
                                      chooseRequest(id());
                                      dismiss();
                                    }}
                                  />
                                )}
                              </Each>
                              <Each of={projectWires()} key={(t) => t.id}>
                                {(t) => (
                                  <Button
                                    label={t().def().name}
                                    selected={activeWire() === t()}
                                    onPress={() => {
                                      protocol.set(t().id);
                                      w.pane.set("apis");
                                      dismiss();
                                    }}
                                  />
                                )}
                              </Each>
                            </Scroll>
                          )}
                        </If>
                        <If when={popup() === "tab-actions"}>
                          {() => (
                            <Each
                              of={[
                                "关闭所有标签",
                                "强制关闭所有标签",
                                "关闭其他标签",
                                "强制关闭其他所有标签",
                                "保存所有标签",
                              ]}
                            >
                              {(action) => (
                                <Button
                                  label={action()}
                                  onPress={() =>
                                    w.act(async () => {
                                      dismiss();
                                      if (action() === "保存所有标签") {
                                        await saveAll();
                                        return;
                                      }
                                      const others = action().includes("其他");
                                      await closeTabs(
                                        w
                                          .tabs()
                                          .filter(
                                            (id) =>
                                              !others ||
                                              activeWire() ||
                                              w.pane() !== "apis" ||
                                              id !== w.selected(),
                                          ),
                                        projectWires().filter(
                                          (t) => !others || t !== activeWire(),
                                        ),
                                        action().startsWith("强制"),
                                        w
                                          .folderTabs()
                                          .filter(
                                            (f) =>
                                              !others ||
                                              w.pane() !== "directory" ||
                                              f !== w.activeFolder(),
                                          ),
                                        w
                                          .documentTabs()
                                          .filter(
                                            (id) =>
                                              !others || !activeDocument(id),
                                          ),
                                      );
                                    })
                                  }
                                />
                              )}
                            </Each>
                          )}
                        </If>
                        <If when={popup() === "curl" || popup() === "paste"}>
                          {() => (
                            <View style={{ gap: 8 }}>
                              <Field
                                label="导入内容"
                                placeholder={
                                  popup() === "curl"
                                    ? "curl …"
                                    : "粘贴接口或 URL"
                                }
                                multiline
                                value={input()}
                                change={input.set}
                                style={{ height: 145, fontFamily: "monospace" }}
                              />
                              <Button
                                label={caption("导入")}
                                primary
                                disabled={!input().trim()}
                                onPress={() =>
                                  w.act(async () => {
                                    await w.importText(input(), folderTarget());
                                    dismiss();
                                  })
                                }
                              />
                            </View>
                          )}
                        </If>
                        <If when={popup() === "file"}>
                          {() => (
                            <Button
                              label="选择本地文件"
                              outline
                              onPress={() =>
                                w.act(async () => {
                                  const id = w.project()?.id;
                                  const [picked] = await Picker.pickFiles({
                                    multiple: false,
                                    maxSize: 12 * 1024 * 1024,
                                  });
                                  if (!picked) return;
                                  if (!picked.file)
                                    throw Error("文件超过可导入大小");
                                  const content = await picked.file.text();
                                  if (
                                    id !== w.project()?.id ||
                                    popup() !== "file"
                                  )
                                    return;
                                  if (/^curl\s/i.test(content.trim())) {
                                    await w.importText(content, folderTarget());
                                    dismiss();
                                    return;
                                  }
                                  if (w.dirty()) await w.save();
                                  if (w.dirty() || id !== w.project()?.id)
                                    return;
                                  await w.api(
                                    w.projectPath() + "/import",
                                    "POST",
                                    { document: content },
                                  );
                                  await w.refresh();
                                  dismiss();
                                  w.say("已导入项目");
                                })
                              }
                            />
                          )}
                        </If>
                      </View>
                    }
                  >
                    {() => (
                      <View style={{ gap: 7 }}>
                        <Field
                          id="project-name-search"
                          label={caption("搜索项目")}
                          placeholder={caption("搜索项目")}
                          value={projectSearch()}
                          change={projectSearch.set}
                          bind={(v) => {
                            refSearch = v;
                          }}
                        />
                        <Each
                          of={w
                            .projects()
                            .filter(
                              (x) =>
                                !x.archived &&
                                x.name
                                  .toLowerCase()
                                  .includes(projectSearch().toLowerCase()),
                            )}
                          key={(x) => x.id}
                        >
                          {(item) => (
                            <Button
                              label={item().name}
                              icon="folder"
                              selected={w.project()?.id === item().id}
                              onPress={() =>
                                w.act(() => switchProject(item().id))
                              }
                              style={{ justifyContent: "flex-start" }}
                            />
                          )}
                        </Each>
                      </View>
                    )}
                  </If>
                }
              >
                {() => (
                  <Scroll
                    scrollbar={false}
                    style={{
                      maxHeight: Math.max(
                        120,
                        windowSize().height - panelTop() - 38,
                      ),
                    }}
                  >
                    <View style={{ gap: 8 }}>
                      <Label
                        bold
                        size={12}
                        color={colors().muted}
                        style={{ lineHeight: 20 }}
                      >
                        {caption("新建")}
                      </Label>
                      <View
                        style={{
                          flexDirection: "row",
                          flexWrap: "wrap",
                          justifyContent: "space-between",
                          rowGap: 8,
                        }}
                      >
                        <Each of={createItems} key={(x) => x[0]}>
                          {(item) => (
                            <CreateTile
                              name={item()[0]}
                              icon={item()[1]}
                              bind={
                                item()[0] === "HTTP"
                                  ? (v) => {
                                      createFirst = v;
                                    }
                                  : undefined
                              }
                              wide={item()[0] === "目录"}
                              onPress={() => make(item()[0])}
                            />
                          )}
                        </Each>
                      </View>
                      <Label
                        bold
                        size={12}
                        color={colors().muted}
                        style={{ lineHeight: 20, marginTop: 4 }}
                      >
                        {caption("导入")}
                      </Label>
                      <View style={{ ...row, flexWrap: "wrap", gap: 8 }}>
                        <CreateTile
                          name="cURL导入"
                          icon="import-curl"
                          import
                          onPress={() => show("curl")}
                        />
                        <CreateTile
                          name="粘贴接口/文本"
                          icon="import-paste"
                          import
                          onPress={() => {
                            show("paste");
                            w.act(async () => {
                              const text = await Clipboard.readText();
                              if (popup() === "paste" && !input())
                                input.set(text || "");
                            });
                          }}
                        />
                        <CreateTile
                          name="其他文件导入"
                          icon="import-file"
                          import
                          wide
                          onPress={() => show("file")}
                        />
                      </View>
                    </View>
                  </Scroll>
                )}
              </If>
            </View>
          </View>
        )}
      </If>
      <If when={planSeed()?.project === w.project()?.id && !!planSeed()}>
        {() => (
          <ProjectDialog
            title="新建执行计划"
            close={() => planSeed.set(null)}
            canSave={!!seedName().trim()}
            save={async () => {
              const seed = planSeed();
              if (!seed || w.project()?.id !== seed.project)
                throw Error("项目已变化");
              const state = plans();
              if (!seed.planId) {
                state.create(seed.request);
                seed.planId = state.selected();
              }
              state.select(seed.planId);
              state.edit({ name: seedName().trim() });
              await state.save();
              enterPage("plans");
            }}
          >
            <Label>计划名称</Label>
            <Field label="计划名称" value={seedName()} change={seedName.set} />
            <Label color={colors().muted} wrap>
              保存当前接口快照，后续接口变更不会影响计划。
            </Label>
          </ProjectDialog>
        )}
      </If>
      <If
        when={w.shareEditor() && w.shareEditor()?.project === w.project()?.id}
      >
        {() => (
          <ShareEditor
            w={w}
            seed={w.shareEditor()!}
            close={() => {
              const restore = w.shareEditor()?.restore;
              w.shareEditor.set(null);
              restore?.();
            }}
          />
        )}
      </If>
      <If when={w.notice()}>
        {() => (
          <View
            accessibilityLiveRegion="polite"
            style={{
              position: "absolute",
              bottom: 42,
              alignSelf: "center",
              paddingHorizontal: 14,
              paddingVertical: 8,
              backgroundColor: colors().surface,
              borderWidth: 1,
              borderColor: colors().line,
              borderRadius: 6,
              boxShadow: colors().shadow,
            }}
          >
            <Label>{w.notice()}</Label>
          </View>
        )}
      </If>
    </View>
  );
}
