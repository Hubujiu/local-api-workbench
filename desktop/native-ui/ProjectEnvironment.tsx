import { View, cleanup, signal } from "nsh";
import { AlertDialog } from "nsh/base";
import {
  variableRows,
  variableMapsFromRows,
} from "../../public/variable-definitions.js";
import { Button, Field, Label, caption, colors, row } from "./controls";
import { ProjectDialog } from "./ProjectDialog";
import { CookieLibrary } from "./CookieLibrary";
import { Toggle } from "./SettingRow";
import type { Workspace, RecordData } from "./workspace";

export function ProjectEnvironment(p: { w: Workspace }) {
  const w = p.w,
    owner = w.project()!.id;
  const cookieEnv = signal<string | null>(null),
    cookieButtons = new Map<string, any>();
  const kind = signal(""),
    id = signal(""),
    name = signal(""),
    source = signal(""),
    addresses = signal<Record<string, string>>({}),
    drafts = signal<RecordData[]>([]),
    page = signal(0);
  const envs = (): RecordData[] => w.project()?.environments || [],
    services = (): RecordData[] => w.project()?.servers || [];
  let snapshot = "",
    context: RecordData = {},
    generation = 0,
    alive = true,
    first: any,
    opener: any;
  cleanup(() => {
    alive = false;
    generation++;
  });
  const owns = () => alive && w.project()?.id === owner;
  const dataStamp = () =>
    JSON.stringify([
      envs(),
      services(),
      w.project()?.globalVariables,
      w.project()?.globalVariableDefinitions,
    ]);
  const variables = (e?: RecordData) =>
    e ? e.variables : w.project()?.globalVariables;
  const card = () => ({
    gap: 7,
    padding: 12,
    borderWidth: 1,
    borderRadius: 6,
    borderColor: colors().line,
  });
  const editRow = (i: number, k: string, v: any) =>
    drafts.set(drafts().map((r, n) => (n === i ? { ...r, [k]: v } : r)));
  async function open(mode: string, key = "", ref?: any) {
    const seq = ++generation;
    const env = envs().find((e) => e.id === key),
      server = services().find((s) => s.id === key);
    id.set(key);
    snapshot = dataStamp();
    opener = ref;
    first = null;
    page.set(0);
    if (mode === "runtime") {
      const answer = await w.api(
        w.projectPath() +
          "/debug-variables?environmentId=" +
          encodeURIComponent(key),
      );
      if (!owns() || seq !== generation || dataStamp() !== snapshot) return;
      context = answer;
      source.set(JSON.stringify(answer.variables, null, 2));
    } else if (mode === "service") {
      name.set(server?.name || "");
      addresses.set(
        Object.fromEntries(
          envs().map((e) => [e.id, e.serverUrls?.[key] || ""]),
        ),
      );
    } else if (mode === "definitions") {
      const defs = env
        ? env.variableDefinitions
        : w.project()?.globalVariableDefinitions;
      drafts.set(
        variableRows(variables(env), defs).map((r) => ({
          key: r.key,
          initial: JSON.stringify(r.initialValue),
          current: r.currentSet ? JSON.stringify(r.currentValue) : '""',
          currentSet: r.currentSet,
          description: r.description,
        })),
      );
    } else {
      name.set(env?.name || "");
      source.set(
        JSON.stringify(
          mode === "environment" && !env ? {} : variables(env) || {},
          null,
          2,
        ),
      );
    }
    kind.set(mode);
  }
  function close() {
    generation++;
    kind.set("");
    setTimeout(() => {
      if (owns()) opener?.focus();
    }, 0);
  }
  function check() {
    if (!owns() || dataStamp() !== snapshot || !kind())
      throw Error("项目内容已变化，请重新打开设置");
  }
  function parseObject() {
    const value = JSON.parse(source());
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw Error("变量须为 JSON 对象");
    variableRows(value, {});
    return value;
  }
  async function apply() {
    check();
    if (kind() === "runtime") {
      await w.api(w.projectPath() + "/debug-variables", "PUT", {
        ...context,
        variables: parseObject(),
      });
      return;
    }
    if (kind() === "service") {
      const serverId = id() || crypto.randomUUID(),
        title = name().trim();
      if (!title) throw Error("服务名称不能为空");
      const environments = envs().map((e) => {
        const raw = (addresses()[e.id] || "").trim();
        if (raw) {
          let url: URL;
          try {
            url = new URL(raw);
          } catch {
            throw Error("服务地址无效");
          }
          if (
            !["http:", "https:"].includes(url.protocol) ||
            url.username ||
            url.password
          )
            throw Error("服务地址须为不含凭据的 HTTP/HTTPS URL");
        }
        return {
          ...e,
          serverUrls: { ...e.serverUrls, [serverId]: raw.replace(/\/$/, "") },
        };
      });
      const servers = id()
        ? services().map((s) => (s.id === serverId ? { ...s, name: title } : s))
        : [...services(), { id: serverId, name: title }];
      w.updateProject({ environments, servers });
      return;
    }
    if (kind() === "definitions") {
      const entries = drafts().map((r) => ({
        key: r.key,
        initialValue: JSON.parse(r.initial),
        currentSet: r.currentSet,
        currentValue: r.currentSet ? JSON.parse(r.current) : undefined,
        description: r.description,
      }));
      const { values, definitions } = variableMapsFromRows(entries);
      w.updateProject(
        id()
          ? {
              environments: envs().map((e) =>
                e.id === id()
                  ? {
                      ...e,
                      variables: values,
                      variableDefinitions: definitions,
                    }
                  : e,
              ),
            }
          : { globalVariables: values, globalVariableDefinitions: definitions },
      );
      return;
    }
    const values = parseObject();
    if (kind() === "globals") w.updateProject({ globalVariables: values });
    else if (id())
      w.updateProject({
        environments: envs().map((e) =>
          e.id === id()
            ? { ...e, name: name().trim() || e.name, variables: values }
            : e,
        ),
      });
    else
      w.updateProject({
        environments: [
          ...envs(),
          {
            id: crypto.randomUUID(),
            name: name().trim() || "新环境",
            variables: values,
          },
        ],
      });
  }
  async function remove(key: string, service = false) {
    if (!service && envs().length < 2) throw Error("至少保留一个环境");
    const stamp = dataStamp();
    const reply = await AlertDialog.show({
      title: service ? "删除共享服务" : "删除环境",
      description: service
        ? "绑定该服务的接口需要重新配置。"
        : "使用此环境的计划将切换到第一个可用环境。",
      actions: [
        { id: "cancel", label: "取消", role: "cancel" },
        { id: "delete", label: "删除", role: "destructive" },
      ],
    });
    if (reply.action !== "delete" || !owns() || stamp !== dataStamp()) return;
    if (service) {
      w.updateProject({
        servers: services().filter((s) => s.id !== key),
        environments: envs().map((e) => {
          if (!e.serverUrls) return e;
          const urls = { ...e.serverUrls };
          delete urls[key];
          return { ...e, serverUrls: urls };
        }),
      });
      return;
    }
    const environments = envs().filter((e) => e.id !== key),
      replacement = environments[0].id;
    w.updateProject({
      environments,
      ...(w.project()?.currentEnvironmentId === key
        ? { currentEnvironmentId: replacement }
        : {}),
      plans: (w.project()?.plans || []).map((plan: RecordData) =>
        plan.environmentId === key
          ? { ...plan, environmentId: replacement }
          : plan,
      ),
    });
    if (w.environment() === key) w.chooseEnvironment(replacement);
  }
  function action(label: string, mode: string, key = "") {
    let ref: any;
    return (
      <Button
        label={caption(label)}
        outline
        bind={(v) => {
          ref = v;
        }}
        onPress={() => w.act(() => open(mode, key, ref))}
      />
    );
  }
  const header = () => ({
    ...row,
    gap: 6,
    flexWrap: "wrap" as const,
    justifyContent: "space-between" as const,
  });
  const title = () =>
    ({
      runtime: "调试运行时变量",
      environment: "环境设置",
      globals: "编辑全局变量",
      definitions: "初始值 / 当前值",
      service: "共享服务与环境地址",
    })[kind()] || "";
  return (
    <View style={{ gap: 15 }}>
      <View style={header()}>
        <Label bold size={16}>
          环境管理
        </Label>
        <View style={{ ...row, gap: 4, flexWrap: "wrap" }}>
          <Button
            label="清空调试临时变量"
            onPress={() =>
              w.act(async () => {
                await w.api(w.projectPath() + "/clear-session", "POST", {});
                if (owns()) w.say("临时变量已清空");
              })
            }
          />
          {action("＋ 新建环境", "environment")}
        </View>
      </View>
      <Each of={envs()} key={(e) => e.id}>
        {(env) => (
          <View style={card()}>
            <View style={header()}>
              <Label bold>{env().name}</Label>
              <View style={{ ...row, flexWrap: "wrap", gap: 5 }}>
                {action("运行时变量", "runtime", env().id)}
                {action("初始值 / 当前值", "definitions", env().id)}
                {action("编辑变量", "environment", env().id)}
                <Button
                  label="Cookie 管理器"
                  title={"管理 " + env().name + " 的 Cookie"}
                  outline
                  bind={(v) => cookieButtons.set(env().id, v)}
                  onPress={() => cookieEnv.set(env().id)}
                />

                <Button
                  label="删除"
                  color={colors().red}
                  onPress={() => w.act(() => remove(env().id))}
                />
              </View>
            </View>
            <Label wrap style={{ fontFamily: "monospace" }}>
              {JSON.stringify(env().variables || {}, null, 2)}
            </Label>
          </View>
        )}
      </Each>
      <View style={header()}>
        <Label bold size={16}>
          全局变量
        </Label>
        <View style={{ ...row, gap: 5, flexWrap: "wrap" }}>
          {action("初始值 / 当前值", "definitions")}
          {action("编辑全局变量", "globals")}
        </View>
      </View>
      <View style={card()}>
        <Label wrap color={colors().muted}>
          同名值优先级依次为全局、环境和本次调试运行时。
        </Label>
        <Label wrap style={{ fontFamily: "monospace" }}>
          {JSON.stringify(w.project()?.globalVariables || {}, null, 2)}
        </Label>
      </View>
      <View style={header()}>
        <Label bold size={16}>
          共享服务与环境地址
        </Label>
        {action("＋ 新建服务", "service")}
      </View>
      <Each of={services()} key={(s) => s.id}>
        {(s) => (
          <View style={{ ...header(), ...card() }}>
            <Label bold>{s().name}</Label>
            {action("编辑环境地址", "service", s().id)}
            <Button
              label="删除服务"
              color={colors().red}
              onPress={() => w.act(() => remove(s().id, true))}
            />
          </View>
        )}
      </Each>
      <If when={kind()}>
        {() => (
          <ProjectDialog
            title={title()}
            save={apply}
            close={close}
            focus={() => first?.focus()}
            height={kind() === "definitions" ? 525 : 425}
          >
            <If when={kind() === "environment" || kind() === "service"}>
              {() => (
                <>
                  <Label>
                    {kind() === "service" ? "服务名称" : "环境名称"}
                  </Label>
                  <Field
                    label={kind() === "service" ? "服务名称" : "环境名称"}
                    value={name()}
                    change={name.set}
                    bind={(v) => {
                      first = v;
                    }}
                  />
                </>
              )}
            </If>
            <If when={kind() === "service"}>
              {() => (
                <Each of={envs()} key={(e) => e.id}>
                  {(env) => (
                    <View style={{ gap: 3 }}>
                      <Label>{env().name + " 地址"}</Label>
                      <Field
                        label={env().name + " 地址"}
                        placeholder="https://api.example.com"
                        value={addresses()[env().id] || ""}
                        change={(v) =>
                          addresses.set({ ...addresses(), [env().id]: v })
                        }
                      />
                    </View>
                  )}
                </Each>
              )}
            </If>
            <If when={["globals", "environment", "runtime"].includes(kind())}>
              {() => (
                <>
                  <Label>
                    {kind() === "runtime"
                      ? "运行时变量（JSON）"
                      : "变量（JSON）"}
                  </Label>
                  <Field
                    id="environment-variables"
                    label="变量 JSON"
                    multiline
                    value={source()}
                    change={source.set}
                    bind={(v) => {
                      if (kind() !== "environment") first = v;
                    }}
                    style={{ height: 175, fontFamily: "monospace", padding: 8 }}
                  />
                </>
              )}
            </If>
            <If when={kind() === "definitions"}>
              {() => (
                <View style={{ gap: 8 }}>
                  <Button
                    label="新增变量"
                    icon="add"
                    outline
                    onPress={() => {
                      const i = drafts().length;
                      drafts.set([
                        ...drafts(),
                        {
                          key: "",
                          initial: '""',
                          current: '""',
                          currentSet: true,
                          description: "",
                        },
                      ]);
                      page.set(Math.floor(i / 30));
                    }}
                  />
                  <Each
                    of={Array.from(
                      {
                        length: Math.min(
                          30,
                          Math.max(0, drafts().length - page() * 30),
                        ),
                      },
                      (_, i) => page() * 30 + i,
                    )}
                    key={(i) => i}
                  >
                    {(idx) => (
                      <View style={card()}>
                        <Field
                          label="变量名"
                          placeholder="变量名"
                          value={drafts()[idx()].key}
                          change={(v) => editRow(idx(), "key", v)}
                        />
                        <Each
                          of={[
                            ["initial", "初始值 JSON"],
                            ["current", "当前值 JSON"],
                            ["description", "说明"],
                          ]}
                        >
                          {(f) => (
                            <View style={{ ...row, gap: 4 }}>
                              <Label style={{ width: 85 }}>{f()[1]}</Label>
                              <Field
                                label={f()[1]}
                                value={drafts()[idx()][f()[0]]}
                                disabled={
                                  f()[0] === "current" &&
                                  !drafts()[idx()].currentSet
                                }
                                change={(v) => editRow(idx(), f()[0], v)}
                                style={{ flex: 1 }}
                              />
                            </View>
                          )}
                        </Each>
                        <View style={header()}>
                          <Label>设置当前值</Label>
                          <Toggle
                            label="设置当前值"
                            checked={drafts()[idx()].currentSet}
                            change={(v) => editRow(idx(), "currentSet", v)}
                          />
                          <Button
                            label="删除"
                            onPress={() => {
                              drafts.set(
                                drafts().filter((_, i) => i !== idx()),
                              );
                              page.set(
                                Math.min(
                                  page(),
                                  Math.floor(
                                    Math.max(0, drafts().length - 1) / 30,
                                  ),
                                ),
                              );
                            }}
                          />
                        </View>
                      </View>
                    )}
                  </Each>
                  <If when={drafts().length > 30}>
                    {() => (
                      <View style={header()}>
                        <Button
                          label="上一页"
                          disabled={!page()}
                          onPress={() => page.set(page() - 1)}
                        />
                        <Label>
                          {page() + 1 + " / " + Math.ceil(drafts().length / 30)}
                        </Label>
                        <Button
                          label="下一页"
                          disabled={(page() + 1) * 30 >= drafts().length}
                          onPress={() => page.set(page() + 1)}
                        />
                      </View>
                    )}
                  </If>
                </View>
              )}
            </If>
          </ProjectDialog>
        )}
      </If>
      <If
        when={cookieEnv() !== null && envs().some((e) => e.id === cookieEnv())}
      >
        {() => {
          const key = cookieEnv()!;
          return (
            <CookieLibrary
              w={w}
              grouped
              environment={key}
              current={() =>
                owns() &&
                cookieEnv() === key &&
                w.pane() === "settings" &&
                w.settingsSection() === "env"
              }
              close={() => {
                cookieEnv.set(null);
                setTimeout(() => {
                  if (owns()) cookieButtons.get(key)?.focus();
                }, 0);
              }}
            />
          );
        }}
      </If>
    </View>
  );
}
