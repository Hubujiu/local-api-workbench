import { cleanup, signal, Storage } from "nsh";
import { AlertDialog } from "nsh/base";
import { addWelcomeRequest, createRequest } from "./request-data";
import { newGraphQLEditorRequest } from "../../public/graphql-editor.js";
import { readWorkbenchSettings } from "../../public/workbench-preference-model.js";
import { nativeRequestLifecycleOperation } from "../../public/native-request-lifecycle.js";
import { localSession, serviceFetch } from "./session.js";
export type RecordData = Record<string, any>;
export type Pane =
  | "apis"
  | "recent"
  | "docs"
  | "dictionary"
  | "settings"
  | "git"
  | "trash";
export function createWorkspace(session: string, desktop?: any) {
  const project = signal<RecordData | null>(null);
  const projects = signal<RecordData[]>([]);
  const selected = signal("");
  const tabs = signal<string[]>([]);
  const documentId = signal("");
  const pane = signal<Pane>("apis");
  const parameter = signal("body"),
    responseTab = signal("实时响应"),
    mode = signal("调试");
  const dirty = signal(false),
    saving = signal(false),
    running = signal("");
  const environment = signal(""),
    results = signal<Record<string, RecordData>>({});
  const theme = signal<"dark" | "light">("light");
  const mcp = signal<RecordData | null>(null);
  const notice = signal(""),
    problem = signal(""),
    version = signal("");
  const preferences = signal<RecordData>({});
  const graphqlDrafts = signal<
    Record<string, { field: string; text: string; error: string }>
  >({});
  const lifecycle = signal(false);
  let saveInProgress: Promise<void> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let change = 0,
    generation = 0,
    disposed = false;
  let origin = "";
  let transport: ReturnType<typeof serviceFetch>, token: string;
  cleanup(() => {
    disposed = true;
    ++generation;
    if (timer) clearTimeout(timer);
  });
  function say(message: string) {
    if (disposed) return;
    if (timer) clearTimeout(timer);
    notice.set(message);
    timer = setTimeout(() => notice.set(""), 3200);
  }
  async function api(path: string, method = "GET", data?: unknown) {
    const reply = await transport("/api" + path, {
      method,
      headers: { "x-local-token": token, "content-type": "application/json" },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    });
    const value = await reply.json();
    if (!reply.ok)
      throw Error(
        typeof value.error === "string"
          ? value.error
          : "本地服务请求失败 (" + reply.status + ")",
      );
    return value;
  }
  const projectPath = () => "/projects/" + encodeURIComponent(project()!.id);
  const requests = () =>
    (project()?.requests || []).filter(
      (r: RecordData) => !r.deletedAt,
    ) as RecordData[];
  const current = () => requests().find((r) => r.id === selected());
  const activeResult = () => results()[selected()];
  function checkDraft(id?: string) {
    if (id ? graphqlDrafts()[id] : Object.keys(graphqlDrafts()).length)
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
  function select(id: string) {
    const request = requests().find((r) => r.id === id);
    if (!request) return;
    if (request.graphqlEditorVersion === 1 && parameter() === "body")
      parameter.set("graphql");
    if (request.graphqlEditorVersion !== 1 && parameter() === "graphql")
      parameter.set("body");
    selected.set(id);
    if (!tabs().includes(id)) tabs.set([...tabs(), id]);
    pane.set("apis");
    if (project())
      void Storage.setItem("native.request." + project()!.id, id).catch(
        () => {},
      );
  }
  function closeTab(id: string) {
    const list = tabs(),
      index = list.indexOf(id);
    const next = list.filter((key) => key !== id);
    tabs.set(next);
    if (selected() === id) {
      const adjacent = next[Math.min(index, next.length - 1)];
      if (adjacent) select(adjacent);
      else selected.set("");
    }
  }
  function updateProject(patch: RecordData) {
    if (!project()) return;
    project.set({ ...project(), ...patch });
    change++;
    dirty.set(true);
  }
  function edit(patch: RecordData) {
    const p = project(),
      target = current();
    if (p && target)
      updateProject({
        requests: p.requests.map((r: RecordData) =>
          r.id === target.id ? { ...r, ...patch } : r,
        ),
      });
  }
  async function choose(id: string) {
    const epoch = ++generation;
    const [data, lastRequest, lastEnv] = await Promise.all([
      api("/projects/" + encodeURIComponent(id)),
      Storage.getItem("native.request." + id),
      Storage.getItem("native.env." + id),
    ]);
    if (disposed || epoch !== generation) return;
    change = 0;
    dirty.set(false);
    project.set(data);
    tabs.set([]);
    results.set({});
    selected.set("");
    documentId.set("");
    running.set("");
    problem.set("");
    graphqlDrafts.set({});
    parameter.set("body");
    environment.set(
      data.environments?.find((e: RecordData) => e.id === lastEnv)?.id ||
        data.environments?.[0]?.id ||
        "",
    );
    const first = requests().find((r) => r.id === lastRequest) || requests()[0];
    if (first) select(first.id);
    await Storage.setItem("native.project", id);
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
        desktop?.readWorkbenchPreferences?.() || Promise.resolve({}),
      ]);
      if (disposed) return;
      if (!Array.isArray(list)) throw Error("项目列表无效");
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
        void api("/mcp/config")
          .then((value) => {
            if (!disposed) mcp.set(value);
          })
          .catch(() => {});
      }
    } catch (error) {
      if (!disposed) problem.set(String((error as Error).message || error));
    }
  }
  async function setTheme() {
    const next = theme() === "dark" ? "light" : "dark";
    theme.set(next);
    await Storage.setItem("native.theme", next);
    await desktop?.writeWorkbenchPreference?.("theme", next);
  }
  async function prefer(key: string, value: string) {
    preferences.set({ ...preferences(), [key]: value });
    await desktop?.writeWorkbenchPreference?.(key, value);
  }
  function chooseEnvironment(id: string) {
    if (!project()?.environments?.some((e: RecordData) => e.id === id)) return;
    environment.set(id);
    void Storage.setItem("native.env." + project()!.id, id).catch(() => {});
  }
  function newDocument(folder = "") {
    if (!project()) return;
    const doc = {
      id: crypto.randomUUID(),
      title: "未命名文档",
      content: "",
      folder,
    };
    updateProject({ documents: [...(project()!.documents || []), doc] });
    documentId.set(doc.id);
    pane.set("docs");
  }
  async function save() {
    checkDraft();
    if (saveInProgress) {
      const owner = generation;
      await saveInProgress;
      if (owner === generation && dirty()) await save();
      return;
    }
    saveInProgress = persist().finally(() => {
      saveInProgress = undefined;
    });
    return saveInProgress;
  }
  async function persist() {
    const p = project();
    if (!p) return;
    const epoch = generation,
      revision = change,
      payload = { ...p, history: [], runs: [] };
    saving.set(true);
    try {
      const data = await api(projectPath(), "PUT", payload);
      if (data.id !== p.id || !Array.isArray(data.requests))
        throw Error("服务没有确认项目保存");
      if (epoch !== generation || disposed) return;
      if (revision === change) {
        project.set(data);
        dirty.set(false);
      } else
        project.set({
          ...project(),
          revision: data.revision,
          configRevision: data.configRevision,
          _diskFingerprint: data._diskFingerprint,
          updatedAt: data.updatedAt,
        });
      say("已保存到本地");
    } finally {
      saving.set(false);
    }
  }
  async function send() {
    const target = current(),
      p = project();
    if (!p || !target || running()) return;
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
    running.set(runId);
    try {
      const reply = await api(path + "/execute", "POST", {
        request: target,
        runId,
        environmentId: environment(),
        recognizeMock: preferences()["send-recognize-mock"] !== "off",
      });
      if (disposed || epoch !== generation) return;
      results.set({ ...results(), [id]: reply });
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
    } catch (error) {
      if (!disposed && epoch === generation)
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
    const r = createRequest(
      protocol === "GraphQL" ? "未命名 GraphQL 查询" : "未命名接口",
      folder,
    );
    if (protocol === "GraphQL") Object.assign(r, newGraphQLEditorRequest());
    const id = r.id;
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
    if (
      readWorkbenchSettings({ getItem: (key: string) => preferences()[key] })
        .openClone
    )
      select(copy.id);
    say("已创建接口副本");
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
    const intent = owner.settings?.nativeInheritance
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
          await save();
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
      } else {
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
  async function importText(text: string, folder: string) {
    const value = text.trim(),
      target = project(),
      epoch = generation;
    if (!target || !value) return;
    if (/^curl(?:\s|$)/i.test(value)) {
      const draft = await api(projectPath() + "/curl-draft", "POST", {
        document: value,
      });
      if (epoch === generation && target === project()) addDraft(draft, folder);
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
      epoch = generation;
    if (!draft) return;
    const data = await api(projectPath() + "/sample", "POST", {
      schema: draft.schema || {},
    });
    if (generation === epoch && current() === draft)
      edit({ bodyType: "json", body: JSON.stringify(data.sample, null, 2) });
  }
  async function newProject(name: string) {
    const added = await api("/projects", "POST", { name: name.trim() });
    projects.set(await api("/projects"));
    await choose(added.id);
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
    project,
    projects,
    selected,
    tabs,
    pane,
    parameter,
    responseTab,
    mode,
    dirty,
    saving,
    running,
    environment,
    current,
    requests,
    activeResult,
    theme,
    notice,
    problem,
    version,
    preferences,
    prefer,
    say,
    act,
    setTheme,
    newProject,
    choose,
    select,
    closeTab,
    updateProject,
    edit,
    save,
    send,
    newRequest,
    api,
    projectPath,
    desktop,
    start,
    generateBody,
    refresh,
    importText,
    mcp,
    clone,
    recycle,
    graphqlDrafts,
    pendingGraphql,
    documentId,
    newDocument,
    chooseEnvironment,
    origin: () => origin,
  };
}
export type Workspace = ReturnType<typeof createWorkspace>;
