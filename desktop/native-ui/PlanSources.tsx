import { View, Scroll, signal, effect, reduceMotion } from "nsh";
import { Popover } from "nsh/base";
import { authTypes } from "../../public/auth-model.js";
import { folderDisplayPath } from "../../public/folder-tree.js";
import { planPickerEntries } from "../../public/plan-picker-model.js";
import { Button, Field, Label, colors, row } from "./controls";
import { ShareCheck } from "./SharePicker";
import type { Workspace, RecordData } from "./workspace";
import type { NativePlans } from "./plan-state";

export function PlanPicker(p: { w: Workspace; s: NativePlans }) {
  const { w, s } = p;
  const open = signal(false),
    search = signal(""),
    ids = signal<string[]>([]),
    collapsed = signal<string[]>([]);
  let trigger: any, field: any;
  const width = signal(280);
  let owner = s.selected();
  effect(() => {
    const id = s.selected();
    if (owner !== id) {
      owner = id;
      open.set(false);
      ids.set([]);
      search.set("");
      collapsed.set([]);
    }
  });

  const matches = () =>
    w
      .requests()
      .filter((r) =>
        (
          r.name +
          " " +
          r.method +
          " " +
          folderDisplayPath(r.folder || "", w.project()?.settings)
        )
          .toLowerCase()
          .includes(search().trim().toLowerCase()),
      );
  const entries = () =>
    planPickerEntries(matches(), w.project()?.settings, true);
  const children = (node: RecordData): string[] =>
    node.request ? [node.request.id] : (node.children || []).flatMap(children);
  const toggle = (items: string[]) => {
    const set = new Set(ids()),
      remove = items.every((id) => set.has(id));
    for (const id of items) {
      if (remove) set.delete(id);
      else set.add(id);
    }
    ids.set([...set]);
  };
  const close = () => {
    open.set(false);
    setTimeout(() => trigger?.focus(), 0);
  };
  function lines(nodes: () => RecordData[], depth: number): any {
    return (
      <Each
        of={nodes()}
        key={(n) =>
          n.request ? "request:" + n.request.id : "folder:" + n.path
        }
      >
        {(n) => {
          const branch = () => n().path,
            selected = () => children(n());
          return (
            <If
              when={!!n().request}
              else={
                <View>
                  <View style={{ ...row, paddingLeft: depth * 14, gap: 4 }}>
                    <Button
                      icon={
                        collapsed().includes(branch()) && !search()
                          ? "chevron-right"
                          : "chevron-down"
                      }
                      title={
                        (collapsed().includes(branch())
                          ? "展开目录 "
                          : "折叠目录 ") + n().name
                      }
                      expanded={!!search() || !collapsed().includes(branch())}
                      style={{ width: 18, paddingHorizontal: 0 }}
                      onPress={() =>
                        collapsed.set(
                          collapsed().includes(branch())
                            ? collapsed().filter((k) => k !== branch())
                            : [...collapsed(), branch()],
                        )
                      }
                    />
                    <ShareCheck
                      label={"选择 " + n().name + " 中的全部接口"}
                      on={selected().every((id) => ids().includes(id))}
                      mixed={
                        selected().some((id) => ids().includes(id)) &&
                        !selected().every((id) => ids().includes(id))
                      }
                      change={() => toggle(selected())}
                    />
                    <Button
                      label={n().name}
                      icon="folder"
                      style={{
                        justifyContent: "flex-start",
                        paddingHorizontal: 0,
                      }}
                      onPress={() =>
                        collapsed.set(
                          collapsed().includes(branch())
                            ? collapsed().filter((k) => k !== branch())
                            : [...collapsed(), branch()],
                        )
                      }
                    />
                  </View>
                  <If when={!!search() || !collapsed().includes(branch())}>
                    {() => lines(() => n().children || [], depth + 1)}
                  </If>
                </View>
              }
            >
              {() => (
                <View style={{ ...row, paddingLeft: depth * 14, gap: 4 }}>
                  <ShareCheck
                    label={"选择接口 " + n().request.name}
                    on={ids().includes(n().request.id)}
                    change={() => toggle([n().request.id])}
                  />
                  <Button
                    label={n().request.method + " " + n().request.name}
                    onPress={() => toggle([n().request.id])}
                  />
                </View>
              )}
            </If>
          );
        }}
      </Each>
    );
  }
  return (
    <View
      style={{ ...row, gap: 8 }}
      onLayout={(e) => width.set(Math.max(115, e.bounds.size.width - 98))}
    >
      <Popover
        open={open()}
        style={{ flex: 1, minWidth: 0 }}
        placement="bottom"
        align="start"
        offset={4}
        closeOnEscape
        closeOnPressOutside
        onOpenChange={(e) => open.set(e.open)}
        onOpen={() =>
          setTimeout(() => {
            if (open()) field?.focus();
          }, 35)
        }
        popupStyle={{
          width: width(),
          padding: 5,
          gap: 4,
          borderWidth: 1,
          borderColor: colors().line,
          borderRadius: 4,
          backgroundColor: colors().bg,
          boxShadow: colors().shadow,
          transitionProperty: "opacity",
          transitionDuration: reduceMotion() ? 0 : 100,
        }}
        popupStartingStyle={{ opacity: 0 }}
        popupEndingStyle={{ opacity: 0 }}
        trigger={
          <Button
            id="plan-picker"
            bind={(v) => (trigger = v)}
            title="选择要执行的接口"
            expanded={open()}
            outline
            style={{
              width: "100%",
              justifyContent: "space-between",
              height: 32,
            }}
            onPress={() => open.set(!open())}
          >
            <Label color={colors().muted}>
              {ids().length
                ? "已选 " + ids().length + " 个接口"
                : "选择要执行的接口"}
            </Label>
            <Label color={colors().muted}>⌄</Label>
          </Button>
        }
      >
        <Field
          label="搜索计划接口"
          bind={(v) => (field = v)}
          placeholder="选择要执行的接口"
          value={search()}
          change={search.set}
        />
        <Scroll style={{ maxHeight: 197, minHeight: 32 }}>
          <If when={ids().length}>
            {() => (
              <View style={{ ...row, flexWrap: "wrap", gap: 3 }}>
                <Each of={ids()}>
                  {(id) => (
                    <Button
                      label={
                        (w.requests().find((r) => r.id === id())?.name ||
                          id()) + " ×"
                      }
                      title={
                        "移除已选 " +
                        (w.requests().find((r) => r.id === id())?.name || id())
                      }
                      onPress={() => toggle([id()])}
                    />
                  )}
                </Each>
              </View>
            )}
          </If>
          {lines(entries, 0)}
          <If when={!entries().length}>
            {() => <Label color={colors().muted}>没有匹配接口</Label>}
          </If>
        </Scroll>
      </Popover>
      <Button
        label="添加接口"
        style={{ width: 90, height: 32 }}
        disabled={!ids().length || s.pending() || !!s.activeRun()}
        outline
        onPress={() => {
          const selection = ids().slice(),
            id = s.selected();
          s.act(async () => {
            if (!id || id !== s.selected()) return;
            const draft = s.drafts()[id],
              stored = !draft || !!draft.base;
            s.add(selection);
            ids.set([]);
            close();
            if (stored) await s.save(id);
          });
        }}
      />
    </View>
  );
}

export function PlanInspection(p: {
  request?: RecordData;
  environment?: RecordData;
  project?: RecordData;
}) {
  const tab = signal(0);
  const req = p.request;
  const pairs = (data: RecordData[], empty: string) =>
    data.length
      ? data.map((v) => [
          v.key || "（未命名）",
          v.enabled === false ? "已禁用" : "值已隐藏",
        ])
      : [["暂无" + empty, ""]];
  function scopes(current: RecordData = {}, defined: RecordData = {}) {
    return [...new Set([...Object.keys(current), ...Object.keys(defined)])].map(
      (k) => [k, Object.hasOwn(current, k) ? "当前值已隐藏" : "仅有初始定义"],
    );
  }
  const env = p.environment || {},
    project = p.project || {},
    local = scopes(env.variables, env.variableDefinitions),
    global = scopes(project.globalVariables, project.globalVariableDefinitions);
  const tabs = req
    ? ["请求头", "Query 参数", "路径参数", "请求体", "认证", "Cookie", "脚本"]
    : ["环境变量(" + local.length + ")", "全局变量(" + global.length + ")"];
  const rows = (): string[][] => {
    if (!req) {
      if (tab() === 1) return global.length ? global : [["暂无变量", ""]];
      const services = (project.servers || []).map((v: RecordData) => [
        v.name,
        env.serverUrls?.[v.id] ? "地址已配置（已隐藏）" : "未配置地址",
      ]);
      return [
        ...(services.length ? services : [["暂无共享服务", ""]]),
        ...(local.length ? local : [["暂无变量", ""]]),
      ];
    }
    const script = (name: string) =>
      req[name + "Script"]?.trim() ||
      req[name === "before" ? "sharedBeforeScripts" : "sharedAfterScripts"]
        ?.length
        ? "已记录（源码已隐藏）"
        : "未记录源码";
    switch (tab()) {
      case 0:
        return pairs(req.headers || [], "请求头");
      case 1:
        return pairs(req.query || [], "Query 参数");
      case 2:
        return pairs(req.path || [], "路径参数");
      case 3:
        return [
          ["类型", req.bodyType || "none"],
          ["快照正文", req.body ? "已记录（内容已隐藏）" : "空"],
          ["表单字段", String(req.form?.length || 0)],
        ];
      case 4:
        return [
          [
            "快照认证类型",
            authTypes.includes(req.auth?.type) ? req.auth.type : "其他类型",
          ],
          ["凭据", "不显示"],
        ];
      case 5:
        return pairs(req.cookies || [], "Cookie");
      default:
        return [
          ["发送前", script("before")],
          ["发送后", script("after")],
        ];
    }
  };
  return (
    <View style={{ gap: 8 }}>
      <View role="tablist" style={{ ...row, flexWrap: "wrap", gap: 3 }}>
        <Each of={tabs}>
          {(k, i) => (
            <Button
              role="tab"
              label={k()}
              selected={i() === tab()}
              onPress={() => tab.set(i())}
            />
          )}
        </Each>
      </View>
      <Each of={rows()}>
        {(item) => (
          <View
            style={{
              ...row,
              padding: 6,
              gap: 9,
              borderBottomWidth: 1,
              borderColor: colors().line,
            }}
          >
            <Label wrap style={{ flex: 1 }}>
              {item()[0]}
            </Label>
            <Label wrap color={colors().muted} style={{ flex: 1 }}>
              {item()[1]}
            </Label>
          </View>
        )}
      </Each>
    </View>
  );
}
