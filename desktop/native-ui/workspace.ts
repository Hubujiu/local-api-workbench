import { createProjectImportGuard } from "../../public/project-import-guard.js";
import { workspaceDocumentById } from "../../public/workspace-document-model.js";
import {
  createHTTPPreWaitDrafts,
  waitDraftError,
} from "../../public/http-pre-wait-model.js";
import {
  provisionalQueryDefaults,
  changedProvisionalQuery,
} from "../../public/design-query-model.js";
import {
  usesDesignPathDraft,
  syncDesignPathRows,
} from "../../public/design-path-model.js";
import { expireLiteralURLQueryRows } from "../../public/debug-url-query-model.js";
import { createCaseSession } from "./case-session";
import { adoptVariableWrites } from "../../public/variable-write-receipt.js";
import { mockDebugTarget } from "../../public/mock-target.js";
import { sameProjectData } from "../../public/project-data-copy.js";
import {
  lifecycle as appLifecycle,
  Clipboard,
  computed,
  cleanup,
  effect,
  signal,
  Storage,
} from "nsh";
import { AlertDialog } from "nsh/base";
import { isMCPActivityReceipt } from "../../public/mcp-activity-model.js";
import { interfaceDefaultStatus } from "../../public/interface-status-model.js";
import { addWelcomeRequest, createRequest } from "./request-data";
import { newGraphQLEditorRequest } from "../../public/graphql-editor.js";
import { activeGraphQLRequest } from "../../public/graphql-named-queries.js";
import type { DirectoryListState } from "./directory-list-state";
import {
  directoryScopeBasis,
  type DirectoryScopeDraft,
} from "./directory-scopes";
import type { readLocalGraphQLSchema } from "../../public/graphql-schema-model.js";
import { readWorkbenchSettings } from "../../public/workbench-preference-model.js";
import {
  captureAfterSendExample,
  createDebugExampleDrafts,
} from "../../public/http-debug-example-model.js";
import { nativeRequestLifecycleOperation } from "../../public/native-request-lifecycle.js";
import { recycleBinEntries } from "../../public/recycle-bin-model.js";
import { activeFolderPaths } from "../../public/folder-tree.js";
import { recentSavedTrashTargets } from "../../public/recent-saved-trash.js";
import { localSession, serviceFetch } from "./session.js";
import { createModelState } from "./model-state";
export type RecordData = Record<string, any>;
type ProjectSaveStage = {
  apply: (project: RecordData) => RecordData;
  verify: (saved: RecordData) => boolean;
  error?: string;
  submitting?: () => void;
};
export type Pane =
  | "apis"
  | "directory"
  | "recent"
  | "protocols"
  | "plans"
  | "shares"
  | "docs"
  | "dictionary"
  | "settings"
  | "git"
  | "trash";
export function createWorkspace(session: string, desktop?: any) {
  const importGuard = createProjectImportGuard();
  const project = signal<RecordData | null>(null);
  const modelState = createModelState();
  const projects = signal<RecordData[]>([]);
  const selected = signal("");
  const tabs = signal<string[]>([]);
  const unlistedRequests = signal<string[]>([]);
  const directoryLists = new Map<string, DirectoryListState>();
  const directoryScopeDrafts = signal<Record<string, DirectoryScopeDraft>>({});
  const savingDirectoryScopes = signal(false);
  function editDirectoryScope(
    path: string,
    patch: Partial<DirectoryScopeDraft>,
  ) {
    if (
      !project() ||
      savingDirectoryScopes() ||
      (!directoryScopeDrafts()[path]?.creating &&
        !activeFolderPaths(project()).has(path))
    )
      return;
    directoryScopeDrafts.set({
      ...directoryScopeDrafts(),
      [path]: {
        ...(directoryScopeDrafts()[path] || {
          parameters: {},
          basis: directoryScopeBasis(project()!, path),
        }),
        ...patch,
      },
    });
  }
  function clearDirectoryScope(
    path: string,
    draft = directoryScopeDrafts()[path],
  ) {
    if (!draft || directoryScopeDrafts()[path] !== draft) return;
    const next = { ...directoryScopeDrafts() };
    delete next[path];
    directoryScopeDrafts.set(next);
  }
  const folderTabs = signal<string[]>([]),
    activeFolder = signal("");
  const shareEditor = signal<RecordData | null>(null);
  const dictionaryCaptures = signal<Record<string, RecordData[]>>({});
  function rememberParameter(entry: RecordData) {
    const p = project();
    if (!p || !entry.key || !entry.description) return;
    const list = dictionaryCaptures()[p.id] || [];
    if (
      [...list, ...(p.parameterDictionary || [])].some(
        (v) => v.key === entry.key && v.type === entry.type,
      )
    )
      return;
    dictionaryCaptures.set({
      ...dictionaryCaptures(),
      [p.id]: [...list, entry],
    });
  }
  const documentId = signal(""),
    documentTabs = signal<string[]>([]),
    unlistedDocuments = signal<string[]>([]);
  const documentViews = new Map<
    string,
    {
      editing?: boolean;
      focusSource?: boolean;
      linked?: boolean;
      sourceTop?: number;
      previewTop?: number;
      start?: number;
      end?: number;
    }
  >();
  const documentById = (id: string): RecordData | null =>
    workspaceDocumentById(project(), id);
  const visibleDocuments = (): RecordData[] =>
    (project()?.documents || []).filter(
      (d: RecordData) => !d.deletedAt && !unlistedDocuments().includes(d.id),
    );
  const pane = signal<Pane>("apis");
  const parameter = signal("body"),
    responseTab = signal("实时响应"),
    mode = signal("调试");
  const projectEdited = signal(false),
    saving = signal(false),
    running = signal("");
  const environment = signal(""),
    results = signal<Record<string, RecordData>>({});
  const responseFormats = signal<Record<string, string>>({});
  const theme = signal<"dark" | "light">("light");
  const mcp = signal<RecordData | null>(null),
    mcpUnavailable = signal(false);
  let mcpPoll = 0;
  let mcpTimer: ReturnType<typeof setTimeout> | undefined;
  function publishMcp(data: RecordData) {
    ++mcpPoll;
    const { token, ...status } = data;
    mcp.set(status);
    mcpUnavailable.set(!isMCPActivityReceipt(data));
  }
  async function readMcpActivity() {
    const ticket = ++mcpPoll;
    try {
      if (appLifecycle() === "background") return;
      const data = await api("/mcp/config");
      if (!isMCPActivityReceipt(data)) throw Error("状态不可用");
      if (!disposed && ticket === mcpPoll) publishMcp(data);
    } catch {
      if (!disposed && ticket === mcpPoll) mcpUnavailable.set(true);
    } finally {
      if (!disposed) {
        if (mcpTimer) clearTimeout(mcpTimer);
        mcpTimer = setTimeout(() => void readMcpActivity(), 3500);
      }
    }
  }
  const notice = signal(""),
    problem = signal(""),
    version = signal("");
  const preferences = signal<RecordData>({});
  const serviceInstance = signal("");
  const defaults = () =>
    readWorkbenchSettings({ getItem: (key: string) => preferences()[key] });
  let responseView = 0;
  effect(() => {
    void selected();
    void pane();
    void mode();
    void responseTab();
    responseView++;
  });
  const schemaInputs = signal<Record<string, { text: string; error: string }>>(
    {},
  );
  function pendingSchema(id: string, value?: { text: string; error: string }) {
    const next = { ...schemaInputs() };
    if (value) next[id] = value;
    else if (Object.hasOwn(next, id)) delete next[id];
    else return;
    schemaInputs.set(next);
  }
  type DesignInput = { text: string; error: string; data?: RecordData };
  const designInputs = signal<Record<string, Record<string, DesignInput>>>({});
  function pendingDesign(id: string, field: string, value?: DesignInput) {
    const all = { ...designInputs() },
      fields = { ...all[id] };
    if (value) fields[field] = value;
    else if (Object.hasOwn(fields, field)) delete fields[field];
    else return;
    if (Object.keys(fields).length) all[id] = fields;
    else delete all[id];
    designInputs.set(all);
  }
  const graphqlDrafts = signal<
    Record<string, { field: string; text: string; error: string }>
  >({});
  const lifecycle = signal(false);
  const unsentSections = new Map<string, string>();
  const responseEncodings = new Map<string, string>();
  const exampleSelections = new Map<string, string>();
  const exampleDrafts = createDebugExampleDrafts();
  const exampleRevision = signal(0);
  const waitDrafts = createHTTPPreWaitDrafts(),
    waitRevision = signal(0);
  const scriptViews = new Map<
    string,
    { scriptOpen?: boolean; advanced?: boolean; folded?: boolean }
  >();
  function waitInputChanged() {
    change++;
    waitRevision.set(waitRevision() + 1);
  }
  const dirty = computed(
    () =>
      projectEdited() ||
      (exampleRevision() > 0 &&
        exampleDrafts.pending(project()?.requests || [])) ||
      (waitRevision() > 0 && waitDrafts.pending(project()?.requests || [])),
  );
  function exampleInputChanged() {
    change++;
    exampleRevision.set(exampleRevision() + 1);
  }
  function retractExampleBody(row: RecordData) {
    if (exampleDrafts.clear(row)) exampleInputChanged();
  }
  const inactiveAuth = new Map<string, Map<string, RecordData>>();
  const designResponseViews = new Map<string, RecordData>();
  const caseSessions = new Map<string, ReturnType<typeof createCaseSession>>();
  const caseRun = signal<{ key: string; stop: () => Promise<void> } | null>(
    null,
  );
  function caseSession(key: string) {
    if (!caseSessions.has(key)) caseSessions.set(key, createCaseSession());
    return caseSessions.get(key)!;
  }
  async function cancelRun() {
    if (caseRun()) return caseRun()!.stop();
    const id = running();
    if (!id) return;
    const load = loadRun();
    if (load?.id === id && load.running) {
      if (load.stopping) return;
      loadRun.set({ ...load, stopping: true });
    }
    try {
      await api("/cancel", "POST", { id });
    } catch (error) {
      const pending = loadRun();
      if (pending?.id === id && pending.running)
        loadRun.set({ ...pending, stopping: false });
      throw error;
    }
  }
  const loadOptions = new Map<
    string,
    {
      mode: string;
      duration: string;
      count: string;
      concurrency: string;
      csv: string;
      file: string;
    }
  >();
  const loadRun = signal<{
    owner: string;
    id: string;
    running: boolean;
    stopping: boolean;
    result?: RecordData;
    error?: string;
  } | null>(null);
  const designParameter = signal("headers");
  const settingsSection = signal("basic");
  const descriptionViews = new Map<
    string,
    { open: boolean; linked: boolean; sourceTop: number; previewTop: number }
  >();
  const localGraphQLSchemas = new Map<
    string,
    ReturnType<typeof readLocalGraphQLSchema>
  >();
  let saveInProgress: Promise<void> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let change = 0,
    generation = 0,
    disposed = false;
  let origin = "";
  let transport: ReturnType<typeof serviceFetch>, token: string;
  cleanup(() => {
    disposed = true;
    if (mcpTimer) clearTimeout(mcpTimer);
    ++generation;
    if (timer) clearTimeout(timer);
  });
  function say(message: string) {
    if (disposed) return;
    if (timer) clearTimeout(timer);
    notice.set(message);
    timer = setTimeout(() => notice.set(""), 3200);
  }
  async function api(
    path: string,
    method = "GET",
    data?: unknown,
    signal?: AbortSignal,
    expectedStatus?: number,
    protocolReceiptRunId?: string,
  ) {
    const reply = await transport("/api" + path, {
      method,
      ...(signal ? { signal } : {}),
      headers: { "x-local-token": token, "content-type": "application/json" },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    });
    const value = await reply.json();
    if (!reply.ok) {
      if (
        reply.status === 400 && protocolReceiptRunId &&
        value?.runId === protocolReceiptRunId && typeof value.recordSaved === "boolean"
      ) return value;
      throw Object.assign(
        Error(
          typeof value.error === "string"
            ? value.error
            : "本地服务请求失败 (" + reply.status + ")",
        ),
        {
          importRejected: value.import_rejected === true,
          rejectedBeforeCommit:
            reply.status === 400 &&
            value.commit_outcome === undefined &&
            value.code !== "PROJECT_RECOVERY_REQUIRED",
          projectCommit:
            value.commit_outcome === "not_committed"
              ? value.project_id
              : undefined,
        },
      );
    }
    if (expectedStatus !== undefined && reply.status !== expectedStatus)
      throw Error("本地服务返回的状态与操作不匹配");
    return value;
  }
  const projectPath = () => "/projects/" + encodeURIComponent(project()!.id);
  async function projectDirectory() {
    const id = project()?.id;
    if (!id) throw Error("请选择项目");
    const location = await api(
      "/projects/" + encodeURIComponent(id) + "/location",
    );
    const directory = location.directory || location.path;
    if (typeof directory !== "string" || !directory)
      throw Error("未读取到项目存储位置");
    return directory;
  }
  async function openLocation(terminal = false) {
    const id = project()?.id;
    if (!id) return;
    const open = terminal
      ? desktop?.openProjectTerminal
      : desktop?.openProjectLocation;
    if (open) {
      await open(id);
      return;
    }
    const path = await projectDirectory();
    if (project()?.id !== id) return;
    const decision = await AlertDialog.show({
      title: "本地项目位置",
      description: path,
      actions: [
        { id: "close", label: "关闭", role: "cancel" },
        { id: "copy", label: "复制路径" },
      ],
    });
    if (decision.action === "copy" && project()?.id === id)
      await Clipboard.write({ text: path });
  }
  const localOrigin = () => origin;
  const requests = () =>
    (project()?.requests || []).filter(
      (r: RecordData) => !r.deletedAt,
    ) as RecordData[];
  const current = () => requests().find((r) => r.id === selected());
  const listedRequests = () =>
    requests().filter((r) => !unlistedRequests().includes(r.id));
  const queryOptions = signal<{
    type: string;
    enabled: boolean;
    required: boolean;
  }>({ ...provisionalQueryDefaults });
  let queryOwner = "";
  effect(() => {
    const target = current();
    const owner =
      target && !target.query?.length && pane() === "apis" && mode() === "设计"
        ? project()!.id + "/" + target.id
        : "";
    if (owner !== queryOwner) {
      queryOwner = owner;
      queryOptions.set({ ...provisionalQueryDefaults });
    }
  });
  const provisionalQueryChanged = () =>
    !!queryOwner && changedProvisionalQuery(queryOptions());
  const activeResult = () => results()[selected()];
  const resultVersions = new Map<string, number>();
  function clearResult(id: string) {
    resultVersions.set(id, (resultVersions.get(id) || 0) + 1);
    const next = { ...results() };
    delete next[id];
    results.set(next);
  }
  function checkDraft(id?: string, ignoreGraphql = false) {
    if (
      waitDrafts.pending(
        (project()?.requests || []).filter(
          (v: RecordData) => !id || v.id === id,
        ),
      )
    )
      throw Error(waitDraftError);
    if (
      exampleDrafts.pending(
        (project()?.requests || []).filter(
          (v: RecordData) => !id || v.id === id,
        ),
      )
    )
      throw Error("请返回响应示例，修正或撤回无效正文");
    if ((!id || id === selected()) && provisionalQueryChanged())
      throw Error(
        "待命名 Query 参数选项未保存，请返回设计 Query 填写参数名，或重置待命名选项。",
      );
    const issues = id
      ? Object.values(designInputs()[id] || {})
      : Object.values(designInputs()).flatMap(Object.values);
    if (issues.length) throw Error(issues[0].error);
    if (id ? schemaInputs()[id] : Object.keys(schemaInputs()).length)
      throw Error("请先修正或撤回请求 JSON Schema");
    if (
      !ignoreGraphql &&
      (id ? graphqlDrafts()[id] : Object.keys(graphqlDrafts()).length)
    )
      throw Error("请先修正或撤回 GraphQL 草稿中的编辑错误");
  }
  function pendingGraphql(
    id: string,
    value?: { field: string; text: string; error: string },
  ) {
    const drafts = { ...graphqlDrafts() };
    if (value) drafts[id] = value;
    else delete drafts[id];
    graphqlDrafts.set(drafts);
  }
  function select(id: string, keepPane = false) {
    const request = requests().find((r) => r.id === id);
    if (!request) return;
    if (request.graphqlEditorVersion === 1 && parameter() === "body")
      parameter.set("graphql");
    if (request.graphqlEditorVersion !== 1 && parameter() === "graphql")
      parameter.set("body");
    selected.set(id);
    if (!tabs().includes(id)) {
      tabs.set([...tabs(), id]);
      mode.set(
        !request.graphqlEditorVersion && defaults().requestMode === "design"
          ? "设计"
          : "调试",
      );
    }
    if (!keepPane) pane.set("apis");
    if (project())
      void Storage.setItem("native.request." + project()!.id, id).catch(
        () => {},
      );
  }
  function closeTab(id: string, discard = false, force = false) {
    if (force) pendingGraphql(id);
    if (discard && unlistedRequests().includes(id)) {
      unlistedRequests.set(unlistedRequests().filter((key) => key !== id));
      const schemas = { ...schemaInputs() },
        designs = { ...designInputs() };
      delete schemas[id];
      delete designs[id];
      schemaInputs.set(schemas);
      designInputs.set(designs);
      pendingGraphql(id);
      clearResult(id);
      updateProject({
        requests: project()!.requests.filter((r: RecordData) => r.id !== id),
      });
    }
    localGraphQLSchemas.delete(id);
    const list = tabs(),
      index = list.indexOf(id);
    const next = list.filter((key) => key !== id);
    tabs.set(next);
    if (selected() === id && pane() === "apis") {
      const adjacent = next[Math.min(index, next.length - 1)];
      if (adjacent) select(adjacent);
      else selected.set("");
    } else if (selected() === id)
      selected.set(next[Math.min(index, next.length - 1)] || "");
  }
  function openFolder(path: string) {
    const owner = project();
    if (
      !owner ||
      !path ||
      (!directoryScopeDrafts()[path]?.creating && !activeFolderPaths(owner).has(path))
    )
      return;
    if (!folderTabs().includes(path)) folderTabs.set([...folderTabs(), path]);
    activeFolder.set(path);
    pane.set("directory");
  }
  function newFolder(parent: string, name: string) {
    const owner = project();
    if (!owner || savingDirectoryScopes() || saving() || lifecycle()) return;
    if (parent && !activeFolderPaths(owner).has(parent))
      throw Error("上级目录已变化，请重新选择");
    const path = "./" + crypto.randomUUID();
    const draft: DirectoryScopeDraft = {
      creating: true,
      details: { name, parent, serviceId: "", description: "" },
      parameters: {},
    };
    directoryScopeDrafts.set({ ...directoryScopeDrafts(), [path]: draft });
    openFolder(path);
  }
  function closeFolder(path: string) {
    directoryLists.delete(path);
    clearDirectoryScope(path);
    const rest = folderTabs().filter((entry) => entry !== path);
    folderTabs.set(rest);
    if (activeFolder() !== path) return;
    activeFolder.set(rest.at(-1) || "");
    if (!rest.length && pane() === "directory") pane.set("apis");
  }
  function updateProject(patch: RecordData) {
    if (!project()) return;
    project.set({ ...project(), ...patch });
    change++;
    projectEdited.set(true);
  }
  const pathOwners = new Map<
    string,
    { revision: unknown; rows: Map<RecordData, string> }
  >();
  function linkedPath(r: RecordData, entry: RecordData) {
    const previous = pathOwners.get(r.id);
    return (
      !!previous &&
      previous.revision ===
        (project()?.configRevision ?? project()?.revision) &&
      previous.rows.has(entry) &&
      previous.rows.get(entry) === entry.key
    );
  }
  function replacePair(group: string, index: number, replacement: RecordData) {
    const r = current();
    if (!r || !r[group]?.[index]) return;
    const original = r[group][index];
    if (group === "path" && linkedPath(r, original)) {
      const owned = pathOwners.get(r.id)!.rows;
      owned.delete(original);
      if (replacement.key === original.key)
        owned.set(replacement, original.key);
    }
    edit({
      [group]: r[group].map((item: RecordData, i: number) =>
        i === index ? replacement : item,
      ),
    });
  }
  function editURL(url: string) {
    const p = project(),
      target = current();
    if (!p || !target) return;
    if (url !== target.url)
      for (const name of Object.keys(designInputs()[target.id] || {}))
        if (name.startsWith("debug-literal/")) pendingDesign(target.id, name);
    if (!usesDesignPathDraft(p, target)) {
      edit({ url });
      return;
    }
    const revision = p.configRevision ?? p.revision,
      previous = pathOwners.get(target.id);
    const { path, keep } = syncDesignPathRows(
      target.path,
      url,
      previous && previous.revision === revision ? previous.rows : new Map(),
    );
    pathOwners.set(target.id, { revision, rows: keep });
    edit({ url, path });
  }
  function edit(patch: RecordData, projectPatch: RecordData = {}) {
    const owner = project(),
      request = current();
    if (!owner || !request) return;
    const next = { ...request, ...patch };
    const changes = {
      ...projectPatch,
      requests: owner.requests.map((r: RecordData) =>
        r.id === request.id ? next : r,
      ),
    };
    if (
      owner.literalQueryEditor &&
      !Object.hasOwn(projectPatch, "literalQueryEditor")
    ) {
      const projected = { ...owner };
      if (expireLiteralURLQueryRows(projected, next))
        Object.assign(changes, {
          literalQueryEditor: projected.literalQueryEditor,
        });
    }
    updateProject(changes);
  }
  function editExampleBody(
    row: RecordData | undefined,
    key: string,
    body: string,
  ): string | undefined {
    const owner = project(),
      request = current();
    if (
      !owner ||
      !request ||
      pane() !== "apis" ||
      mode() !== "调试" ||
      responseTab() !== "响应示例"
    )
      return;
    const draft = { ...request, examples: [...(request.examples || [])] };
    if (row && !draft.examples.includes(row))
      throw Error("示例已变化，请重新选择");
    if (row) {
      const hadInvalid = !!exampleDrafts.read(row);
      const only = exampleDrafts.soleImplicitEdit(
        owner.id,
        row,
        change,
        dirty(),
      );
      const restored = exampleDrafts.returnToPreset(draft, row, body);
      if (restored) {
        if (hadInvalid) exampleInputChanged();
        edit({ examples: draft.examples });
        if (only) projectEdited.set(false);
        return restored;
      }
    }
    const item = row || exampleDrafts.materializePreset(draft, key, body);
    if (!item) return;
    const only = exampleDrafts.soleImplicitEdit(
      owner.id,
      item,
      change,
      dirty(),
    );
    const previous = item.body,
      wasInvalid = !!exampleDrafts.read(item);
    exampleDrafts.edit(draft, item, body);
    if (wasInvalid || exampleDrafts.read(item)) exampleInputChanged();
    if (!row || item.body !== previous) {
      edit({ examples: draft.examples });
      if (only) exampleDrafts.rememberSoleEdit(owner.id, item, change);
    }
    return String(draft.examples.indexOf(item));
  }
  async function choose(
    id: string,
    creation?: { current: () => boolean; registry: RecordData[] },
  ) {
    if (creation && !creation.current()) return false;
    const checkpoint = importGuard.reloadCheckpoint();
    const epoch = ++generation,
      version = change;
    const [data, lastRequest, lastEnv] = await Promise.all([
      api("/projects/" + encodeURIComponent(id)),
      Storage.getItem("native.request." + id),
      Storage.getItem("native.env." + id),
    ]);
    if (disposed || epoch !== generation || (creation && !creation.current()))
      return false;
    if (version !== change && dirty())
      throw Error("切换期间草稿已变化，请重新确认");
    if (data?.id !== id || !Array.isArray(data.requests))
      throw Error("载入的项目身份不匹配");
    importGuard.acknowledgeReload(id, checkpoint);
    if (creation) projects.set(creation.registry);
    change = 0;
    exampleRevision.set(0);
    projectEdited.set(false);
    project.set(data);
    tabs.set([]);
    unlistedRequests.set([]);
    folderTabs.set([]);
    directoryLists.clear();
    directoryScopeDrafts.set({});
    activeFolder.set("");
    pane.set("apis");
    results.set({});
    responseFormats.set({});
    resultVersions.clear();
    localGraphQLSchemas.clear();
    selected.set("");
    documentId.set("");
    documentTabs.set([]);
    unlistedDocuments.set([]);
    documentViews.clear();
    running.set("");
    problem.set("");
    graphqlDrafts.set({});
    schemaInputs.set({});
    designInputs.set({});
    descriptionViews.clear();
    pathOwners.clear();
    designParameter.set("headers");
    inactiveAuth.clear();
    exampleSelections.clear();
    scriptViews.clear();
    unsentSections.clear();
    responseEncodings.clear();
    designResponseViews.clear();
    parameter.set("body");
    environment.set(
      data.environments?.find((e: RecordData) => e.id === lastEnv)?.id ||
        data.environments?.[0]?.id ||
        "",
    );
    const first = requests().find((r) => r.id === lastRequest) || requests()[0];
    if (first) select(first.id);
    await Storage.setItem("native.project", id);
    return true;
  }
  async function start() {
    try {
      const address = localSession(session);
      origin = address.url.origin;
      token = address.token!;
      transport = serviceFetch(address.url.origin, globalThis.fetch);
      const [info, list, prefs] = await Promise.all([
        api("/session"),
        api("/projects"),
        desktop?.readWorkbenchPreferences?.() ||
          Storage.getItem("native.preferences").then((value) => {
            try {
              return JSON.parse(value || "{}");
            } catch {
              return {};
            }
          }),
      ]);
      if (disposed) return;
      if (!Array.isArray(list)) throw Error("项目列表无效");
      serviceInstance.set(info.instanceId || "");
      preferences.set(prefs || {});
      projects.set(list);
      const remembered =
        prefs?.theme || (await Storage.getItem("native.theme"));
      theme.set(remembered === "dark" ? "dark" : "light");
      version.set((await desktop?.appVersion?.()) || info.version || "");
      const last = await Storage.getItem("native.project");
      const available = list.filter(
        (entry: RecordData) => !entry.archived && !entry.error,
      );
      let first =
        available.find((entry: RecordData) => entry.id === last) ||
        available[0];
      if (!first) {
        first = await api("/projects", "POST", { name: "默认项目" });
        addWelcomeRequest(first, address.url.origin);
        await api("/projects/" + encodeURIComponent(first.id), "PUT", first);
        projects.set(await api("/projects"));
      }
      if (!disposed) {
        await choose(first.id);
        void readMcpActivity();
      }
    } catch (error) {
      if (!disposed) problem.set(String((error as Error).message || error));
    }
  }
  async function setTheme(
    next: "dark" | "light" = theme() === "dark" ? "light" : "dark",
  ) {
    theme.set(next);
    await Storage.setItem("native.theme", next);
    await prefer("theme", next);
  }
  let writingPreference = Promise.resolve();
  async function prefer(key: string, value: string | null) {
    const before = preferences()[key];
    const next = { ...preferences() };
    if (value === null) delete next[key];
    else next[key] = value;
    preferences.set(next);
    writingPreference = writingPreference
      .catch(() => {})
      .then(async () => {
        if (desktop?.writeWorkbenchPreference)
          await desktop.writeWorkbenchPreference(key, value);
        else await Storage.setItem("native.preferences", JSON.stringify(next));
      });
    try {
      await writingPreference;
    } catch (error) {
      if (!disposed && preferences()[key] === next[key]) {
        const reverted = { ...preferences() };
        if (before === undefined) delete reverted[key];
        else reverted[key] = before;
        preferences.set(reverted);
      }
      throw error;
    }
  }
  function chooseEnvironment(id: string) {
    if (!project()?.environments?.some((e: RecordData) => e.id === id)) return;
    environment.set(id);
    void Storage.setItem("native.env." + project()!.id, id).catch(() => {});
  }
  function openDocument(id: string) {
    const doc = documentById(id);
    if (!doc || doc.deletedAt)
      throw Error("文档标识不存在或重复，请从文档总览查看");
    if (!documentTabs().includes(id)) documentTabs.set([...documentTabs(), id]);
    documentId.set(id);
    pane.set("docs");
  }
  function newDocument(
    folder = "",
    title = "未命名Markdown文档",
    content = "",
  ) {
    if (!project()) return;
    const doc = { id: crypto.randomUUID(), title, content, folder };
    unlistedDocuments.set([...unlistedDocuments(), doc.id]);
    documentViews.set(doc.id, { editing: true, focusSource: true });
    updateProject({ documents: [...(project()!.documents || []), doc] });
    openDocument(doc.id);
  }
  function editDocument(before: RecordData, patch: RecordData) {
    if (
      pane() !== "docs" ||
      before.id !== documentId() ||
      documentById(before.id) !== before
    )
      throw Error("项目或文档草稿已变化，请重新打开文档");
    const next = { ...before, ...patch };
    updateProject({
      documents: project()!.documents.map((doc: RecordData) =>
        doc === before ? next : doc,
      ),
    });
  }
  function closeDocument(id: string, resetView = false) {
    if (!documentTabs().includes(id)) return;
    const rest = documentTabs().filter((value) => value !== id);
    if (unlistedDocuments().includes(id)) {
      unlistedDocuments.set(
        unlistedDocuments().filter((value) => value !== id),
      );
      updateProject({
        documents: project()!.documents.filter((d: RecordData) => d.id !== id),
      });
      resetView = true;
    }
    if (resetView) documentViews.delete(id);
    documentTabs.set(rest);
    if (documentId() !== id) return;
    documentId.set(rest.at(-1) || "");
    if (!rest.length && pane() === "docs") pane.set("apis");
  }
  async function save(duringLifecycle = false) {
    importGuard.assertCanSave(project()?.id);
    if (lifecycle() && !duringLifecycle) throw Error("请等待当前项目操作完成");
    checkDraft();
    if (saveInProgress) {
      const owner = generation;
      await saveInProgress;
      if (owner === generation && dirty()) await save(duringLifecycle);
      return;
    }
    saveInProgress = persist().finally(() => {
      saveInProgress = undefined;
    });
    return saveInProgress;
  }
  async function persist(stage?: ProjectSaveStage) {
    const p = project();
    if (!p) return;
    importGuard.assertCanSave(p.id);
    const epoch = generation,
      revision = change,
      patch = stage?.apply || ((live: RecordData) => live),
      payload: RecordData = { ...patch(p), history: [], runs: [] };
    const savedDrafts = new Set(
      unlistedDocuments().filter((id) => workspaceDocumentById(payload, id)),
    );
    const savedRequests = new Set(
      unlistedRequests().filter((id) =>
        payload.requests.some((r: RecordData) => r.id === id && !r.deletedAt),
      ),
    );
    const examples = exampleDrafts.pinSave(p, payload);
    saving.set(true);
    try {
      stage?.submitting?.();
      const data = await api(projectPath(), "PUT", payload);
      if (data.id !== p.id || !Array.isArray(data.requests))
        throw Error("服务没有确认项目保存");
      if (stage) {
        checkReceipt(data, p);
        if (!stage.verify(data))
          throw Error(stage.error || "目录保存回执不完整，请刷新项目核对");
      }
      for (const id of savedRequests) {
        if (
          data.requests.filter((r: RecordData) => r.id === id && !r.deletedAt)
            .length !== 1
        )
          throw Error("服务没有确认接口草稿已保存");
      }
      for (const id of savedDrafts) {
        if (!workspaceDocumentById(data, id))
          throw Error("服务没有确认文档草稿已保存");
      }
      examples.confirm(data);
      if (epoch !== generation || disposed) return;
      if (savedRequests.size)
        unlistedRequests.set(
          unlistedRequests().filter((id) => !savedRequests.has(id)),
        );
      if (savedDrafts.size)
        unlistedDocuments.set(
          unlistedDocuments().filter((id) => !savedDrafts.has(id)),
        );
      if (revision === change) {
        project.set(data);
        projectEdited.set(false);
      } else
        project.set({
          ...patch(project()!),
          revision: data.revision,
          configRevision: data.configRevision,
          _diskFingerprint: data._diskFingerprint,
          updatedAt: data.updatedAt,
        });
      say("已保存到本地");
    } catch (error) {
      examples.reject();
      throw error;
    } finally {
      saving.set(false);
    }
  }
  async function saveDirectoryProject(
    owner: RecordData,
    stage: ProjectSaveStage,
  ) {
    if (owner !== project() || lifecycle() || saving() || running())
      throw Error("请等待当前项目操作完成");
    checkDraft();
    const operation = importGuard.begin(owner.id, "save");
    let submitted = false;
    lifecycle.set(true);
    try {
      await operation.saveDraft(() =>
        persist({
          ...stage,
          submitting: () => {
            submitted = true;
          },
        }),
      );
    } catch (error) {
      verifyDirectoryFailure(
        owner.id,
        error,
        submitted,
        operation.requireReconciliation,
      );
    } finally {
      lifecycle.set(false);
      operation.finish();
    }
  }
  async function saveMockRules(request: RecordData, rules: RecordData[]) {
    if (
      request.id !== current()?.id ||
      pane() !== "apis" ||
      mode() !== "Mock" ||
      !sameProjectData(request.mockRules, current()?.mockRules)
    )
      throw Error("条件响应规则已变化，请重新打开");
    if (saving() || running() || lifecycle())
      throw Error("请等待当前项目操作完成");
    checkDraft();
    lifecycle.set(true);
    try {
      await persist({
        apply: (live) => ({
          ...live,
          requests: live.requests.map((item: RecordData) =>
            item.id === request.id &&
            sameProjectData(item.mockRules, request.mockRules)
              ? { ...item, mockRules: rules }
              : item,
          ),
        }),
        verify: (saved) =>
          sameProjectData(
            saved.requests.find((item: RecordData) => item.id === request.id)
              ?.mockRules,
            rules,
          ),
        error: "条件响应规则的保存回执不完整，请重新读取项目",
      });
    } finally {
      lifecycle.set(false);
    }
  }
  async function useMock(index?: number) {
    const r = current(),
      owner = project(),
      view = responseView,
      epoch = generation;
    if (!owner || !r || pane() !== "apis" || mode() !== "Mock") return;
    if (saving() || lifecycle() || running())
      throw Error("请等待当前项目操作完成");
    checkDraft();
    const target = mockDebugTarget(origin, owner.id, r, index);
    if (dirty()) await save();
    const live = current();
    if (
      !live ||
      live.id !== r.id ||
      epoch !== generation ||
      view !== responseView ||
      dirty() ||
      !sameProjectData(
        target,
        mockDebugTarget(origin, owner.id, live, index),
      ) ||
      (index !== undefined &&
        !sameProjectData(r.examples[index], live.examples?.[index]))
    )
      throw Error("接口或示例已变化，请确认后再切换 Mock 地址");
    edit(target);
    mode.set("调试");
  }
  async function send() {
    const target = current(),
      p = project();
    if (!p || !target || running() || lifecycle()) return;
    checkDraft(target.id);
    if (!target.url?.trim()) {
      say("请先输入 URL");
      return;
    }
    const path = projectPath(),
      epoch = generation,
      revision = change,
      id = target.id;
    const runId = crypto.randomUUID();
    const resultVersion = resultVersions.get(id);
    const view = responseView,
      policy = preferences()["after-send-example"];
    const previousExamples = JSON.stringify(target.examples || []);
    running.set(runId);
    try {
      const reply = await api(path + "/execute", "POST", {
        request: activeGraphQLRequest(target),
        runId,
        environmentId: environment(),
        recognizeMock: preferences()["send-recognize-mock"] !== "off",
      });
      if (disposed || epoch !== generation) return;
      if (resultVersions.get(id) === resultVersion) {
        results.set({ ...results(), [id]: reply });
        if (preferences()["after-send-pretty-response"] === "on")
          responseFormats.set({ ...responseFormats(), [id]: "pretty" });
        if (
          view === responseView &&
          selected() === id &&
          pane() === "apis" &&
          !reply.error &&
          (preferences()["after-send-open-response"] === "on" ||
            preferences()["after-send-show-assertions"] === "on")
        )
          responseTab.set("实时响应");
      }
      const latest = await api(path);
      if (disposed || epoch !== generation) return;
      if (change === revision && !dirty()) project.set(latest);
      else if (project()?.configRevision === latest.configRevision)
        project.set({
          ...project(),
          history: latest.history,
          revision: latest.revision,
          _diskFingerprint: latest._diskFingerprint,
        });
      const draft = requests().find((r) => r.id === id);
      if (
        policy &&
        draft &&
        resultVersions.get(id) === resultVersion &&
        !exampleDrafts.pending([draft]) &&
        !waitDrafts.pending([draft]) &&
        JSON.stringify(draft.examples || []) === previousExamples
      ) {
        const next = { ...draft, examples: JSON.parse(previousExamples) };
        try {
          if (captureAfterSendExample(next, policy, reply))
            updateProject({
              requests: project()!.requests.map((r: RecordData) =>
                r.id === id ? next : r,
              ),
            });
        } catch (error) {
          say((error as Error).message);
        }
      }
    } catch (error) {
      if (
        !disposed &&
        epoch === generation &&
        resultVersions.get(id) === resultVersion
      )
        results.set({
          ...results(),
          [id]: { error: (error as Error).message },
        });
    } finally {
      if (running() === runId) running.set("");
    }
  }
  function newRequest(folder: string, protocol = "HTTP") {
    const p = project();
    if (!p) return;
    const r: RecordData = createRequest(
      protocol === "GraphQL" ? "未命名 GraphQL 查询" : "未命名接口",
      folder,
    );
    const prefs = defaults();
    if (protocol === "GraphQL") Object.assign(r, newGraphQLEditorRequest());
    else {
      r.method = prefs.requestMethod;
      r.bodyType = prefs.requestBody;
      const maxHops = Number(preferences()["new-http-redirect"]);
      if (Number.isInteger(maxHops) && maxHops >= 1 && maxHops <= 5)
        r.redirect = { mode: "same-origin", maxHops };
    }
    const timeout = Number(preferences()["new-http-request-timeout-ms"]);
    r.timeout =
      Number.isInteger(timeout) && timeout >= 100 && timeout <= 60000
        ? timeout
        : 10000;
    r.cookieEncoding = prefs.cookieEncoding;
    r.queryAddEqual = prefs.queryAddEqual;
    r.statusId = interfaceDefaultStatus(p.settings?.statuses || [])?.id || "";
    const id = r.id;
    unlistedRequests.set([...unlistedRequests(), id]);
    updateProject({ requests: [...(p.requests || []), r] });
    select(id);
  }
  function addDraft(request: RecordData, folder = "") {
    const p = project();
    if (!p) return;
    const value: RecordData = {
      ...createRequest("未命名接口", folder),
      ...request,
      id: crypto.randomUUID(),
      folder,
    };
    unlistedRequests.set([...unlistedRequests(), value.id]);
    updateProject({ requests: [...p.requests, value] });
    select(value.id);
    parameter.set(value.graphqlEditorVersion === 1 ? "graphql" : "body");
  }
  function clone(id = selected()) {
    checkDraft(id);
    const owner = project(),
      source = requests().find((r) => r.id === id);
    if (!source || !owner) return;
    const copy = {
      ...JSON.parse(JSON.stringify(source)),
      id: crypto.randomUUID(),
      name: source.name + " 副本",
    };
    updateProject({ requests: [...owner.requests, copy] });
    if (defaults().openClone) select(copy.id);
    say("已创建接口副本");
  }
  const trashEntries = (): RecordData[] =>
    project() ? recycleBinEntries(project(), projects()) : [];
  const configVersion = (data: RecordData) =>
    data.configRevision ?? data.revision ?? 0;
  function recentActivityState() {
    return {
      dirty:
        dirty() ||
        !!Object.keys(graphqlDrafts()).length ||
        !!Object.keys(schemaInputs()).length ||
        !!Object.keys(designInputs()).length,
      busy: !!running() || lifecycle(),
      saving: saving(),
    };
  }
  async function moveRecentToTrash(
    ids: string[],
    receipt: RecordData,
    stillSelected: () => boolean,
  ) {
    const owner = project(),
      epoch = generation,
      version = change;
    if (!owner || !stillSelected()) return;
    const latest = await api(projectPath() + "/recent-saved-definitions");
    if (epoch !== generation || version !== change || !stillSelected())
      throw Error("项目或所选版本已变化，请重新读取");
    const targets = new Set(
      recentSavedTrashTargets(
        owner,
        ids,
        receipt,
        latest,
        recentActivityState(),
      ).map((r: RecordData) => r.id),
    );
    const deletedAt = new Date().toISOString();
    updateProject({
      requests: owner.requests.map((r: RecordData) =>
        targets.has(r.id) ? { ...r, deletedAt } : r,
      ),
    });
    tabs.set(tabs().filter((id) => !targets.has(id)));
    if (targets.has(selected())) selected.set(tabs()[0] || "");
    say("已移到回收站，请保存项目");
  }
  function checkReceipt(saved: RecordData, snapshot: RecordData) {
    if (
      saved?.id !== snapshot.id ||
      saved.configRevision !== configVersion(snapshot) + 1 ||
      typeof saved._diskFingerprint !== "string" ||
      !Array.isArray(saved.requests)
    )
      throw Error("项目保存回执不完整，请刷新项目核对");
  }
  function verifyDirectoryFailure(
    projectId: string,
    error: unknown,
    submitted: boolean,
    requireReconciliation: () => void,
  ): never {
    const result = error as {
      projectCommit?: string;
      rejectedBeforeCommit?: boolean;
    };
    if (
      submitted &&
      result.projectCommit !== projectId &&
      !result.rejectedBeforeCommit
    ) {
      requireReconciliation();
      throw Error(
        "目录操作结果未确认，请重新加载原项目核对。 " +
          (error as Error).message,
      );
    }
    throw error;
  }
  async function commitDirectoryOperation(
    owner: RecordData,
    ready: () => boolean,
    submit: (path: string, snapshot: RecordData) => Promise<RecordData> | null,
    verify: (saved: RecordData, snapshot: RecordData) => boolean,
    adopt?: (live: RecordData, saved: RecordData) => RecordData,
  ) {
    const epoch = generation,
      version = change;
    const current = () =>
      owner === project() &&
      epoch === generation &&
      version === change &&
      !disposed &&
      (adopt !== undefined || !dirty()) &&
      ready();
    if (lifecycle() || saving() || running() || !current())
      throw Error("请先保存当前项目草稿，并等待其他操作完成");
    if (!adopt) checkDraft();
    const operation = importGuard.beginSave(owner.id),
      path = projectPath();
    let submitted = false;
    lifecycle.set(true);
    try {
      const snapshot = await api(path);
      if (
        !current() ||
        snapshot.id !== owner.id ||
        snapshot.archived ||
        configVersion(snapshot) !== configVersion(owner) ||
        snapshot._diskFingerprint !== owner._diskFingerprint
      )
        throw Error("项目已变化，请刷新后重新选择目录");
      const pending = submit(path, snapshot);
      if (!pending) {
        if (adopt) project.set(adopt(owner, snapshot));
        return snapshot;
      }
      submitted = true;
      const saved = await pending;
      checkReceipt(saved, snapshot);
      if (!current() || !verify(saved, snapshot))
        throw Error("未收到所选目录的完整回执");
      project.set(adopt ? adopt(owner, saved) : saved);
      return saved;
    } catch (error) {
      verifyDirectoryFailure(
        owner.id,
        error,
        submitted,
        operation.requireReconciliation,
      );
    } finally {
      lifecycle.set(false);
      operation.finish();
    }
  }
  function syncDirectoryTabs(
    root: string,
    destination: string | null,
    onlyUngroup = false,
  ) {
    const scope = (value: string) =>
      value === root || value.startsWith(root + "/");
    const rename = (value: string) => {
      return scope(value)
        ? destination === null
          ? ""
          : destination + value.slice(root.length)
        : value;
    };
    directoryScopeDrafts.set(
      Object.fromEntries(
        Object.entries(directoryScopeDrafts())
          .map(([path, draft]) => [
            rename(path),
            destination !== null &&
            draft.details?.parent &&
            scope(draft.details.parent)
              ? {
                  ...draft,
                  details: {
                    ...draft.details,
                    parent: rename(draft.details.parent),
                  },
                }
              : draft,
          ])
          .filter(([key]) => !!key),
      ),
    );
    const views = [...directoryLists].filter(([path]) => scope(path));
    for (const [path] of views) directoryLists.delete(path);
    for (const [path, view] of views) {
      const key = rename(path);
      if (key) directoryLists.set(key, view);
    }
    const next = folderTabs().map(rename).filter(Boolean);
    folderTabs.set([...new Set(next)]);
    if (scope(activeFolder())) {
      activeFolder.set(rename(activeFolder()) || next.at(-1) || "");
      if (!activeFolder() && pane() === "directory") pane.set("apis");
    }
    if (destination !== null || onlyUngroup) return;
    const requests = new Set(listedRequests().map((r) => r.id));
    const documents = new Set(visibleDocuments().map((d) => d.id));
    tabs.set(tabs().filter((id) => requests.has(id)));
    documentTabs.set(documentTabs().filter((id) => documents.has(id)));
    if (!requests.has(selected())) {
      const id = tabs().at(-1) || "";
      if (id) select(id, true);
      else selected.set("");
    }
    if (!documents.has(documentId())) {
      documentId.set(documentTabs().at(-1) || "");
      if (!documentId() && pane() === "docs") pane.set("apis");
    }
  }
  async function commitProjectField(
    field: string,
    scope: "project" | "settings",
    nextValue: (previous: any, snapshot: RecordData) => any,
    updateReferences?: (project: RecordData, saved?: RecordData) => RecordData,
  ) {
    const owner = project(),
      epoch = generation,
      version = change;
    if (!owner || lifecycle() || running() || saving())
      throw Error("请等待当前项目操作完成");
    const read = (p: RecordData) =>
      (scope === "settings" ? p.settings : p)?.[field];
    const patch = (
      p: RecordData,
      value: any,
      saved?: RecordData,
    ): RecordData => {
      const updated =
        scope === "project"
          ? { ...p, [field]: value }
          : { ...p, settings: { ...p.settings, [field]: value } };
      return updateReferences ? updateReferences(updated, saved) : updated;
    };
    const path = projectPath();
    lifecycle.set(true);
    try {
      const snapshot = await api(path);
      if (
        generation !== epoch ||
        change !== version ||
        snapshot.id !== owner.id ||
        configVersion(snapshot) !== configVersion(owner) ||
        snapshot._diskFingerprint !== owner._diskFingerprint
      )
        throw Error("项目已变化，请重新读取设置");
      const value = nextValue(read(snapshot), snapshot);
      const saved = await api(path, "PUT", {
        ...patch(snapshot, value),
        history: [],
        runs: [],
      });
      checkReceipt(saved, snapshot);
      if (generation !== epoch || !sameProjectData(read(saved), value))
        throw Error("项目设置的保存回执不完整，请刷新核对");
      const live = project()!;
      const adopted = sameProjectData(read(live), read(owner))
        ? patch(live, read(saved), saved)
        : live;
      project.set({
        ...adopted,
        revision: saved.revision,
        configRevision: saved.configRevision,
        _diskFingerprint: saved._diskFingerprint,
        updatedAt: saved.updatedAt,
        history: saved.history,
        runs: saved.runs,
      });
      projects.set(
        projects().map((item) =>
          item.id === saved.id
            ? { ...item, name: saved.name, updatedAt: saved.updatedAt }
            : item,
        ),
      );
      say("项目设置已保存");
    } finally {
      lifecycle.set(false);
    }
  }
  function adoptPlanExecution(
    before: RecordData,
    after: RecordData,
    runId: string,
    recordId: string,
  ) {
    const live = project();
    if (!live || running() !== runId || live.id !== before.id) return;
    if (
      after?.id !== before.id ||
      typeof after._diskFingerprint !== "string" ||
      live._diskFingerprint !== before._diskFingerprint ||
      !Number.isSafeInteger(after.revision) ||
      after.revision < before.revision ||
      configVersion(after) < configVersion(before) ||
      !Array.isArray(after.runs) ||
      !after.runs.some((r: RecordData) => r.id === recordId)
    )
      throw Error("已保存的项目和执行记录不匹配");
    const managed = new Set([
      "revision",
      "configRevision",
      "_diskFingerprint",
      "updatedAt",
      "runs",
      "history",
    ]);
    const next = { ...live };
    for (const key of new Set([
      ...Object.keys(before),
      ...Object.keys(after),
    ])) {
      const old = JSON.stringify(before[key]),
        latest = JSON.stringify(after[key]);
      if (old === latest) continue;
      const local = JSON.stringify(live[key]);
      if (!managed.has(key) && local !== old && local !== latest)
        throw Error("项目字段「" + key + "」已有本地修改，请先核对草稿");
      if (Object.hasOwn(after, key)) next[key] = after[key];
      else delete next[key];
    }
    project.set(next);
  }
  async function saveCase(
    candidate: RecordData,
    previous: RecordData | null,
    currentForm: () => boolean,
    posted: () => void,
  ) {
    const owner = project(),
      epoch = generation,
      version = change,
      path = projectPath();
    if (
      !owner ||
      dirty() ||
      saving() ||
      running() ||
      lifecycle() ||
      !currentForm()
    )
      throw Error("项目或用例草稿已变化");
    lifecycle.set(true);
    try {
      const disk = await api(path);
      if (
        generation !== epoch ||
        change !== version ||
        disk.id !== owner.id ||
        !currentForm() ||
        configVersion(disk) !== configVersion(owner) ||
        disk._diskFingerprint !== owner._diskFingerprint ||
        !sameProjectData(
          disk.cases?.find((v: RecordData) => v.id === candidate.id) || null,
          previous,
        )
      )
        throw Error("项目或用例已更新，请重新读取");
      posted();
      const { item, project: saved } = await api(
        path + "/cases",
        "POST",
        candidate,
      );
      checkReceipt(saved, disk);
      if (
        item?.id !== candidate.id ||
        item.sourceRequestId !== candidate.sourceRequestId ||
        !sameProjectData(
          saved.cases?.find((v: RecordData) => v.id === item.id),
          item,
        )
      )
        throw Error("用例保存回执不完整");
      if (disposed || epoch !== generation) return;
      const live = project()!;
      if (change === version) project.set(saved);
      else if (sameProjectData(live.cases, disk.cases))
        project.set({
          ...live,
          cases: saved.cases,
          revision: saved.revision,
          configRevision: saved.configRevision,
          _diskFingerprint: saved._diskFingerprint,
          updatedAt: saved.updatedAt,
        });
      else throw Error("用例已有新的本地修改");
      say("用例已保存");
    } finally {
      lifecycle.set(false);
    }
  }
  async function refreshCaseRun(owner: string, receipt: RecordData) {
    const epoch = generation;
    if (project()?.id !== owner) return;
    const latest = await api(projectPath()),
      live = project();
    if (epoch !== generation || live?.id !== owner || !live) return;
    if (latest.id !== owner || !Array.isArray(latest.history))
      throw Error("请求历史回执不完整");
    if (!dirty()) {
      project.set(latest);
      return;
    }
    const next = {
      ...live,
      globalVariables: { ...live.globalVariables },
      environments: live.environments.map((entry: RecordData) => ({
        ...entry,
        variables: { ...entry.variables },
      })),
      history: latest.history,
    };
    const adoption = adoptVariableWrites(next, latest, receipt.variableWrites);
    if (
      adoption === "conflict" ||
      (adoption === "none" && configVersion(live) !== configVersion(latest))
    ) {
      project.set({ ...live, history: latest.history });
      throw Error("项目变量和本地草稿已变化，请核对后继续");
    }
    project.set({
      ...next,
      revision: latest.revision,
      configRevision: latest.configRevision,
      _diskFingerprint: latest._diskFingerprint,
      updatedAt: latest.updatedAt,
    });
  }
  async function savePlan(candidate: RecordData, before: RecordData | null) {
    const owner = project(),
      epoch = generation;
    if (!owner || lifecycle() || running() || saving())
      throw Error("请等待当前项目操作完成");
    const path = projectPath(),
      id = candidate.id;
    lifecycle.set(true);
    try {
      const disk = await api(path);
      if (
        generation !== epoch ||
        disk.id !== owner.id ||
        configVersion(disk) !== configVersion(owner) ||
        disk._diskFingerprint !== owner._diskFingerprint ||
        JSON.stringify(
          disk.plans.find((p: RecordData) => p.id === id) || null,
        ) !== JSON.stringify(before)
      ) {
        throw Error("项目或计划已更新，请先核对已保存的计划");
      }
      const receipt = await api(path + "/plans", "POST", {
        ...candidate,
        projectConfigRevision: configVersion(disk),
      });
      const {
        projectRevision,
        projectConfigRevision,
        projectFingerprint,
        ...saved
      } = receipt;
      if (
        generation !== epoch ||
        saved.id !== id ||
        !Array.isArray(saved.steps) ||
        projectConfigRevision !== configVersion(disk) + 1 ||
        !Number.isSafeInteger(projectRevision) ||
        typeof projectFingerprint !== "string"
      )
        throw Error("计划保存回执不匹配，请刷新核对");
      const live = project()!;
      const plans = live.plans || [];
      project.set({
        ...live,
        plans: plans.some((v: RecordData) => v.id === id)
          ? plans.map((v: RecordData) => (v.id === id ? saved : v))
          : [...plans, saved],
        revision: projectRevision,
        configRevision: projectConfigRevision,
        _diskFingerprint: projectFingerprint,
      });
      return saved;
    } finally {
      lifecycle.set(false);
    }
  }
  async function saveMetadata(field: "name" | "description", value: string) {
    const next = field === "name" ? value.trim() : value;
    if (field === "name" && (!next || next.length > 100))
      throw Error("项目名称须为 1 至 100 个字符");
    if (field === "description" && next.length > 2000)
      throw Error("项目描述最多 2000 个字符");
    if ((project()?.[field] || "") !== next)
      await commitProjectField(field, "project", () => next);
  }
  async function archiveProject(ready: () => boolean) {
    const owner = project(),
      epoch = generation;
    if (!owner || lifecycle() || saving() || running() || dirty() || !ready())
      throw Error("请等待当前项目操作完成");
    const path = projectPath();
    let nextId: string;
    lifecycle.set(true);
    try {
      const snapshot = await api(path);
      if (
        epoch !== generation ||
        snapshot.id !== owner.id ||
        snapshot.archived ||
        configVersion(snapshot) !== configVersion(owner) ||
        snapshot._diskFingerprint !== owner._diskFingerprint ||
        dirty() ||
        !ready()
      )
        throw Error("项目已变化，请重新确认归档");
      const saved = await api(path, "PUT", {
        ...snapshot,
        archived: true,
        history: [],
        runs: [],
      });
      checkReceipt(saved, snapshot);
      if (saved.archived !== true)
        throw Error("归档结果未确认，请刷新项目核对");
      if (epoch === generation) {
        project.set({
          ...project(),
          archived: true,
          revision: saved.revision,
          configRevision: saved.configRevision,
          _diskFingerprint: saved._diskFingerprint,
          updatedAt: saved.updatedAt,
          history: saved.history,
          runs: saved.runs,
        });
      }
      let list = await api("/projects");
      if (
        epoch !== generation ||
        !Array.isArray(list) ||
        !list.some((item) => item.id === owner.id && item.archived)
      )
        throw Error("请刷新项目列表核对归档结果");
      let next = list.find((item) => !item.archived && !item.error);
      if (!next) {
        next = await api("/projects", "POST", { name: "默认项目" });
        list = await api("/projects");
      }
      projects.set(list);
      nextId = next.id;
    } finally {
      lifecycle.set(false);
    }
    if (epoch === generation) {
      if (!ready() || dirty())
        throw Error("项目已归档，归档期间编辑的草稿仍在当前窗口");
      await choose(nextId);
      say("项目已归档");
    }
  }
  async function restoreStoredRequest(
    owner: RecordData,
    item: RecordData,
    epoch: number,
    version: number,
  ) {
    const path = projectPath();
    const snapshot = await api(path);
    if (
      generation !== epoch ||
      change !== version ||
      configVersion(snapshot) !== configVersion(owner) ||
      snapshot._diskFingerprint !== owner._diskFingerprint
    )
      throw Error("项目已有其他修改，请刷新后重新恢复");
    const row = snapshot.requests.find((r: RecordData) => r.id === item.id);
    if (!row?.deletedAt) return false;
    if (row.deletedAt !== item.deletedAt)
      throw Error("接口回收状态已变化，请刷新后核对");
    delete row.deletedAt;
    const saved = await api(path, "PUT", {
      ...snapshot,
      history: [],
      runs: [],
    });
    checkReceipt(saved, snapshot);
    const confirmed = saved.requests.find((r: RecordData) => r.id === item.id);
    const live = project();
    if (
      !live ||
      generation !== epoch ||
      !confirmed ||
      confirmed.deletedAt ||
      live.requests.find((r: RecordData) => r.id === item.id)?.deletedAt !==
        item.deletedAt
    )
      throw Error("请重新加载以核对恢复状态");
    project.set({
      ...live,
      requests: live.requests.map((r: RecordData) => {
        if (r.id !== item.id) return r;
        const updated = { ...r };
        delete updated.deletedAt;
        return updated;
      }),
      revision: saved.revision,
      configRevision: saved.configRevision,
      _diskFingerprint: saved._diskFingerprint,
      updatedAt: saved.updatedAt,
      history: saved.history,
      runs: saved.runs,
    });
    return true;
  }
  async function recycle(id: string, restore = false) {
    const owner = project(),
      item = owner?.requests?.find((r: RecordData) => r.id === id);
    if (
      !owner ||
      !item ||
      Boolean(item.deletedAt) !== restore ||
      lifecycle() ||
      running() ||
      saving()
    )
      return;
    checkDraft(id);
    const epoch = generation,
      version = change;
    const intent =
      owner.settings?.nativeInheritance && item.nativeInheritance
        ? nativeRequestLifecycleOperation(owner, id, restore)
        : null;
    const confirm = intent
      ? intent.confirmation
      : restore
        ? null
        : "确定将 " + item.name + " 移到回收站？";
    lifecycle.set(true);
    try {
      if (confirm) {
        const answer = await AlertDialog.show({
          title: restore ? "恢复接口" : "移到回收站",
          description: confirm,
          actions: [
            { id: "cancel", label: "取消", role: "cancel" },
            {
              id: "ok",
              label: restore ? "恢复" : "确定",
              role: restore ? "default" : "destructive",
            },
          ],
        });
        if (answer.action !== "ok") return;
      }
      if (epoch !== generation || change !== version)
        throw Error("项目已变化，请重新确认");
      if (intent) {
        if (dirty()) {
          const answer = await AlertDialog.show({
            title: "保存当前修改",
            description: "先保存当前修改，再执行回收或恢复？",
            actions: [
              { id: "cancel", label: "取消", role: "cancel" },
              { id: "save", label: "保存并继续" },
            ],
          });
          if (
            answer.action !== "save" ||
            generation !== epoch ||
            change !== version
          )
            return;
          await save(true);
        }
        if (epoch !== generation || change !== version || dirty()) return;
        const current = project()!;
        if (
          JSON.stringify(
            nativeRequestLifecycleOperation(current, id, restore),
          ) !== JSON.stringify(intent)
        )
          throw Error("回收范围已变化，请重新确认");
        const data = await api(
          projectPath() + "/native-inheritance-edit",
          "POST",
          {
            configRevision: current.configRevision,
            operation: intent.operation,
          },
        );
        if (epoch !== generation || change !== version || data.id !== owner.id)
          throw Error("请重新加载以核对回收状态");
        project.set(data);
      } else if (
        !restore ||
        !(await restoreStoredRequest(owner, item, epoch, version))
      ) {
        const updated = { ...item };
        if (restore) delete updated.deletedAt;
        else updated.deletedAt = new Date().toISOString();
        updateProject({
          requests: owner.requests.map((r: RecordData) =>
            r.id === id ? updated : r,
          ),
        });
      }
      if (!restore) {
        closeTab(id);
        if (!selected() && requests()[0]) select(requests()[0].id);
      }
      say(restore ? "已恢复接口" : "已移到回收站");
    } finally {
      lifecycle.set(false);
    }
  }
  async function restoreEntry(entry: RecordData) {
    if (entry.kind === "request") return recycle(entry.id, true);
    if (lifecycle() || running() || saving()) throw Error("请等待当前操作完成");
    const epoch = generation,
      owner = project();
    if (
      !owner ||
      !trashEntries().some((x) => x.kind === entry.kind && x.id === entry.id)
    )
      throw Error("回收站内容已变化");
    lifecycle.set(true);
    try {
      if (entry.kind === "project") {
        const path = "/projects/" + encodeURIComponent(entry.id);
        const snapshot = await api(path);
        if (!snapshot.archived) throw Error("项目已恢复，请重新加载项目列表");
        const saved = await api(path, "PUT", {
          ...snapshot,
          archived: false,
          history: [],
          runs: [],
        });
        checkReceipt(saved, snapshot);
        if (saved.archived) throw Error("项目恢复未确认");
        projects.set(await api("/projects"));
        say("项目已恢复");
        return;
      }
      if (entry.kind !== "batch") throw Error("未知回收站项目");
      const version = change;
      if (dirty()) {
        const choice = await AlertDialog.show({
          title: "保存当前修改",
          description: "先保存当前项目修改，再恢复整批资源？",
          actions: [
            { id: "cancel", label: "取消", role: "cancel" },
            { id: "save", label: "保存并继续" },
          ],
        });
        if (
          choice.action !== "save" ||
          generation !== epoch ||
          change !== version
        )
          return;
        await save(true);
      }
      if (generation !== epoch || change !== version || dirty())
        throw Error("项目已变化，请重新确认恢复");
      const current = project()!,
        native = Boolean(current.settings?.nativeInheritance);
      const prior = owner.apiResourceTrash?.batches.find(
        (b: RecordData) => b.id === entry.id,
      );
      const batch = current.apiResourceTrash?.batches.find(
        (b: RecordData) => b.id === entry.id,
      );
      if (
        !batch ||
        batch.restoredAt ||
        JSON.stringify(batch) !== JSON.stringify(prior)
      )
        throw Error("回收范围已变化，请重新确认");
      const saved = await api(
        projectPath() +
          (native ? "/native-inheritance-edit" : "/api-resource-restore"),
        "POST",
        {
          configRevision: configVersion(current),
          ...(native
            ? { operation: { type: "restore-folder", batchId: entry.id } }
            : { batchId: entry.id }),
        },
      );
      checkReceipt(saved, current);
      const restored = native
        ? saved.settings?.nativeInheritance?.folderLifecycle?.records.some(
            (r: RecordData) => r.batchId === entry.id && r.state === "restored",
          )
        : saved.apiResourceTrash?.batches.some(
            (b: RecordData) => b.id === entry.id && b.restoredAt,
          );
      if (!restored || generation !== epoch || change !== version)
        throw Error("请重新加载以核对批次恢复结果");
      project.set(saved);
      say("已恢复到 APIs");
    } finally {
      lifecycle.set(false);
    }
  }
  async function purgeEntries(entries: RecordData[]) {
    if (
      !entries.length ||
      entries.some((e) => e.kind !== "request" && e.kind !== "batch")
    )
      throw Error("请选择可彻底删除的回收资源");
    if (lifecycle() || saving() || running()) throw Error("请等待当前操作完成");
    const owner = project()!,
      epoch = generation,
      version = change;
    const targets = entries.map(({ kind, id }) => ({ kind, id }));
    if (
      !targets.every((t) =>
        trashEntries().some((e) => e.kind === t.kind && e.id === t.id),
      )
    )
      throw Error("回收站内容已变化");
    lifecycle.set(true);
    try {
      const saved = await api(projectPath() + "/api-resource-purge", "POST", {
        configRevision: configVersion(owner),
        fingerprint: owner._diskFingerprint,
        targets,
      });
      checkReceipt(saved, owner);
      const remaining = new Set(saved.requests.map((r: RecordData) => r.id));
      if (
        generation !== epoch ||
        change !== version ||
        (owner.apiResourceTrash &&
          !Array.isArray(saved.apiResourceTrash?.batches)) ||
        targets.some((t) =>
          t.kind === "batch"
            ? saved.apiResourceTrash?.batches.some(
                (b: RecordData) => b.id === t.id,
              )
            : remaining.has(t.id),
        )
      )
        throw Error("删除结果待核对，请重新加载项目");
      const next: RecordData = {
        ...owner,
        requests: owner.requests.filter(
          (r: RecordData) => !r.deletedAt || remaining.has(r.id),
        ),
        revision: saved.revision,
        configRevision: saved.configRevision,
        _diskFingerprint: saved._diskFingerprint,
        updatedAt: saved.updatedAt,
        history: saved.history,
        runs: saved.runs,
      };
      for (const key of ["apiResourceTrash", "requestDefinitionHistory"])
        if (saved[key]) next[key] = saved[key];
      if (owner.settings?.nativeInheritance) {
        const graph = owner.settings.nativeInheritance,
          updated = saved.settings.nativeInheritance;
        const folders = new Set(
          updated.folders.map((f: RecordData) => f.sourceId),
        );
        next.settings = {
          ...owner.settings,
          nativeInheritance: {
            ...graph,
            folders: graph.folders.filter((f: RecordData) =>
              folders.has(f.sourceId),
            ),
            bindings: graph.bindings.filter((b: RecordData) =>
              remaining.has(b.requestId),
            ),
            folderLifecycle: updated.folderLifecycle,
          },
        };
      }
      project.set(next);
      say("已彻底删除所选资源");
    } finally {
      lifecycle.set(false);
    }
  }
  async function importText(text: string, folder: string, owns = () => true) {
    const value = text.trim(),
      target = project(),
      epoch = generation;
    if (!target || !value) return;
    if (/^curl(?:\s|$)/i.test(value)) {
      const draft = await api(projectPath() + "/curl-draft", "POST", {
        document: value,
      });
      if (epoch === generation && target === project() && owns())
        addDraft(draft, folder);
      return;
    }
    if (/^https?:\/\//i.test(value)) {
      addDraft({ url: value }, folder);
      return;
    }
    const parsed = JSON.parse(value);
    if (typeof parsed?.url === "string") {
      addDraft(parsed, folder);
      return;
    }
    throw Error("请输入 cURL、HTTP URL 或单个接口的 JSON");
  }
  async function refresh() {
    const id = project()?.id,
      epoch = generation,
      edit = change;
    if (!id || dirty()) return;
    const next = await api(projectPath());
    if (!disposed && generation === epoch && change === edit && !dirty())
      project.set(next);
  }
  async function generateBody() {
    const draft = current(),
      epoch = generation,
      version = change,
      page = pane(),
      activeMode = mode();
    if (
      !draft ||
      draft.bodyType === "binary" ||
      draft.graphqlEditorVersion === 1
    )
      return;
    checkDraft(draft.id);
    const data = await api(projectPath() + "/sample", "POST", {
      schema: draft.schema ?? {},
    });
    if (
      generation !== epoch ||
      current() !== draft ||
      change !== version ||
      pane() !== page ||
      mode() !== activeMode
    )
      throw Error("接口、项目或草稿已变化，请重新生成正文");
    checkDraft(draft.id);
    edit({ bodyType: "json", body: JSON.stringify(data.sample, null, 2) });
  }
  function act(fn: () => unknown) {
    try {
      Promise.resolve(fn()).catch((e: Error) => say(e.message));
    } catch (e) {
      say((e as Error).message);
    }
  }
  void start();
  return {
    importGuard,
    importVersion: () => [generation, change],
    project,
    projects,
    selected,
    tabs,
    directoryLists,
    directoryScopeDrafts,
    editDirectoryScope,
    clearDirectoryScope,
    savingDirectoryScopes,
    folderTabs,
    activeFolder,
    openFolder,
    newFolder,
    closeFolder,
    pane,
    parameter,
    responseTab,
    responseFormats,
    mode,
    dirty,
    saving,
    running,
    environment,
    current,
    requests,
    activeResult,
    clearResult,
    localGraphQLSchemas,
    theme,
    notice,
    problem,
    version,
    serviceInstance,
    preferences,
    defaults,
    prefer,
    say,
    act,
    setTheme,
    choose,
    select,
    closeTab,
    updateProject,
    edit,
    save,
    send,
    saveMockRules,
    useMock,
    checkDraft,
    caseSession,
    caseRun,
    cancelRun,
    saveCase,
    refreshCaseRun,
    loadOptions,
    loadRun,
    newRequest,
    listedRequests,
    unlistedRequests,
    api,
    projectPath,
    projectDirectory,
    openLocation,
    saveMetadata,
    commitProjectField,
    commitDirectoryOperation,
    saveDirectoryProject,
    syncDirectoryTabs,
    savePlan,
    adoptPlanExecution,
    archiveProject,
    localOrigin,
    recentActivityState,
    moveRecentToTrash,
    desktop,
    start,
    generateBody,
    refresh,
    importText,
    mcp,
    mcpUnavailable,
    publishMcp,
    clone,
    recycle,
    restoreEntry,
    trashEntries,
    purgeEntries,
    lifecycle,
    graphqlDrafts,
    pendingGraphql,
    schemaInputs,
    designInputs,
    pendingDesign,
    descriptionViews,
    designParameter,
    queryOptions,
    provisionalQueryChanged,
    unsentSections,
    responseEncodings,
    exampleSelections,
    exampleDrafts,
    waitDrafts,
    waitRevision,
    waitInputChanged,
    scriptViews,
    editExampleBody,
    retractExampleBody,
    inactiveAuth,
    designResponseViews,
    replacePair,
    settingsSection,
    linkedPath,
    editURL,
    pendingSchema,
    shareEditor,
    modelState,
    dictionaryCaptures,
    rememberParameter,
    documentId,
    documentById,
    documentTabs,
    documentViews,
    unlistedDocuments,
    visibleDocuments,
    openDocument,
    closeDocument,
    editDocument,
    newDocument,
    chooseEnvironment,
    origin: () => origin,
  };
}
export type Workspace = ReturnType<typeof createWorkspace>;
