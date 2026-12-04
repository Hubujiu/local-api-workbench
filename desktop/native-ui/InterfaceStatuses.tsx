import { View, signal } from "nsh";
import { AlertDialog } from "nsh/base";
import {
  interfaceStatuses,
  interfaceDefaultStatus,
} from "../../public/interface-status-model.js";
import { Button, Field, Label, caption, colors, row } from "./controls";
import type { RecordData, Workspace } from "./workspace";

function replaceStatus(
  project: RecordData,
  removed: string,
  replacement: string,
) {
  const assign = (items: RecordData[]) =>
    items?.map((item) =>
      !item.deletedAt && item.statusId === removed
        ? { ...item, statusId: replacement }
        : item,
    );
  const next: RecordData = { ...project, settings: { ...project.settings } };
  for (const field of ["requests", "documents", "protocols"])
    if (project[field]) next[field] = assign(project[field]);
  for (const field of ["grpcDefinitions", "socketioDefinitions"])
    if (next.settings[field])
      next.settings[field] = assign(next.settings[field]);
  return next;
}
export function InterfaceStatuses(p: { w: Workspace }) {
  const w = p.w,
    owner = w.project()!.id,
    adding = signal(false),
    name = signal(""),
    color = signal("#e87b28"),
    problem = signal("");
  let addButton: any, nameInput: any;
  const rows = (): RecordData[] => interfaceStatuses(w.project()?.settings);
  const currentDefault = () => interfaceDefaultStatus(rows() as any)?.id;
  function finish() {
    adding.set(false);
    problem.set("");
    setTimeout(() => addButton?.focus(), 0);
  }
  async function change(action: "add" | "default" | "remove", id: string) {
    const stamp = JSON.stringify(rows()),
      replacement = currentDefault() || "";
    if (action === "remove") {
      if (id === replacement) return;
      const decision = await AlertDialog.show({
        title: "删除接口状态",
        description: "使用此状态的接口将切换到默认状态。",
        actions: [
          { id: "cancel", label: "取消", role: "cancel" },
          { id: "delete", label: "删除", role: "destructive" },
        ],
      });
      if (decision.action !== "delete") return;
    }
    if (w.project()?.id !== owner) return;
    await w.commitProjectField(
      "statuses",
      "settings",
      (_previous, snapshot) => {
        const statuses: RecordData[] = interfaceStatuses(snapshot.settings);
        if (
          JSON.stringify(statuses) !== stamp ||
          JSON.stringify(rows()) !== stamp
        )
          throw Error("状态已变化，请重新选择");
        if (action === "default")
          return statuses.map(({ isDefault, ...item }) =>
            item.id === id ? { ...item, isDefault: true } : item,
          );
        if (action === "remove") return statuses.filter((s) => s.id !== id);
        if (
          statuses.length >= 100 ||
          !name().trim() ||
          !/^#[0-9a-f]{6}$/i.test(color())
        )
          throw Error(
            "请输入状态名称和六位十六进制颜色，最多可保存 100 个状态",
          );
        return [
          ...statuses,
          {
            id,
            name: name().trim(),
            color: color(),
            ...(statuses.length ? {} : { isDefault: true }),
          },
        ];
      },
      action === "remove"
        ? (next) => replaceStatus(next, id, replacement)
        : undefined,
    );
    finish();
  }
  return (
    <View style={{ gap: 16 }}>
      <View style={{ ...row, justifyContent: "space-between" }}>
        <Label bold size={20}>
          {caption("接口状态")}
        </Label>
        <Button
          id="new-interface-status"
          label={caption("新建")}
          primary
          bind={(v) => {
            addButton = v;
          }}
          onPress={() => {
            adding.set(true);
            name.set("");
            color.set("#e87b28");
            problem.set("");
            setTimeout(() => nameInput?.focus(), 0);
          }}
        />
      </View>
      <View
        style={{
          gap: 4,
          padding: 12,
          borderRadius: 6,
          backgroundColor: colors().subtle,
        }}
      >
        <Each
          of={[
            "新建接口会使用默认状态。",
            "默认状态不能删除。",
            "删除其他状态后，使用该状态的接口会切换到默认状态。",
          ]}
        >
          {(line, i) => (
            <Label wrap color={colors().secondary}>
              {i() + 1 + ". " + caption(line())}
            </Label>
          )}
        </Each>
      </View>
      <View
        style={{
          borderRadius: 8,
          borderWidth: 1,
          borderColor: colors().line,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            ...row,
            paddingHorizontal: 14,
            height: 36,
            backgroundColor: colors().subtle,
          }}
        >
          <Label bold style={{ flex: 1 }}>
            {caption("接口状态")}
          </Label>
          <Label bold>{caption("操作")}</Label>
        </View>
        <Each of={rows()} key={(s) => s.id}>
          {(s) => (
            <View
              style={{
                ...row,
                paddingHorizontal: 12,
                gap: 8,
                minHeight: 42,
                borderTopWidth: 1,
                borderColor: colors().line,
              }}
            >
              <View
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: 5,
                  backgroundColor: s().color,
                }}
              />
              <Label style={{ flexShrink: 1 }}>{s().name}</Label>
              <If
                when={s().id === currentDefault()}
                else={
                  <Button
                    label={caption("默认")}
                    title={"将 " + s().name + " 设为默认状态"}
                    onPress={() => w.act(() => change("default", s().id))}
                  />
                }
              >
                {() => (
                  <Label
                    size={12}
                    color={colors().blue}
                    style={{
                      paddingHorizontal: 6,
                      backgroundColor: colors().soft,
                    }}
                  >
                    {caption("默认")}
                  </Label>
                )}
              </If>
              <View style={{ flex: 1 }} />
              <Button
                title={"删除 " + s().name}
                icon="♲"
                disabled={s().id === currentDefault()}
                onPress={() => w.act(() => change("remove", s().id))}
              />
            </View>
          )}
        </Each>
        <If when={adding()}>
          {() => (
            <View
              style={{
                gap: 5,
                padding: 10,
                borderTopWidth: 1,
                borderColor: colors().line,
              }}
            >
              <View style={{ ...row, gap: 6, flexWrap: "wrap" }}>
                <View
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 3,
                    backgroundColor: /^#[a-f\d]{6}$/i.test(color())
                      ? color()
                      : colors().muted,
                  }}
                />
                <Field
                  label="状态颜色"
                  value={color()}
                  change={color.set}
                  style={{ width: 82 }}
                />
                <Field
                  id="interface-status-name"
                  label="状态名称"
                  value={name()}
                  placeholder="请输入状态名称"
                  change={name.set}
                  bind={(v) => {
                    nameInput = v;
                  }}
                  style={{ flex: 1, minWidth: 90 }}
                />
                <Button
                  label="保存"
                  disabled={!name().trim() || w.lifecycle()}
                  onPress={() =>
                    void change("add", crypto.randomUUID()).catch((e) =>
                      problem.set(e.message),
                    )
                  }
                />
                <Button title="取消新建状态" icon="close" onPress={finish} />
              </View>
              <If when={problem()}>
                {() => (
                  <Label wrap color={colors().red}>
                    {problem()}
                  </Label>
                )}
              </If>
            </View>
          )}
        </If>
      </View>
    </View>
  );
}
