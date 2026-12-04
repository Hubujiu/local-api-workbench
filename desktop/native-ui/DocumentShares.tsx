import { View, Scroll, cleanup, reduceMotion, signal, windowSize } from "nsh";
import { AlertDialog } from "nsh/base";
import { DocumentationPreview } from "./DocumentationPreview";
import {
  documentShareTypes,
  sharePeriodLabel,
  readDocumentShares,
  documentShareConfigured,
} from "../../public/document-share-model.js";
import {
  Button,
  Choice,
  Field,
  Glyph,
  Label,
  colors,
  options,
  row,
} from "./controls";
import { ShareCheck } from "./SharePicker";
import { ShareWindow } from "./ShareWindow";
import { exportDocs, visitShare } from "./share-data";
import type { RecordData, Workspace } from "./workspace";

export function DocumentShares(p: { w: Workspace }) {
  const w = p.w,
    owner = w.project()!.id,
    query = signal(""),
    kind = signal("all"),
    selected = signal<string[]>([]),
    dialog = signal(""),
    format = signal("HTML");
  const fields = signal<string[]>([]),
    preview = signal<RecordData | null>(null),
    error = signal(""),
    pending = signal(false);
  let mounted = true;
  const tabs = new Map<string, any>();
  let addButton: any, previewButton: any;
  const focusSoon = (button: any) =>
    setTimeout(() => {
      if (mounted) button?.focus();
    }, 0);
  cleanup(() => {
    mounted = false;
  });
  const rows = (): RecordData[] =>
    readDocumentShares(w.project() || {}).filter(
      (r) =>
        (kind() === "all" || r.kind === kind()) &&
        r.name.toLowerCase().includes(query().trim().toLowerCase()),
    );
  const checked = (id: string) => selected().includes(id);
  const toggle = (ids: string[]) => {
    const set = new Set(selected()),
      all = ids.every((id) => set.has(id));
    for (const id of ids)
      if (all) set.delete(id);
      else set.add(id);
    selected.set([...set]);
  };
  const add = () =>
    w.shareEditor.set({ project: owner, restore: () => focusSoon(addButton) });
  async function remove(items: RecordData[]) {
    if (!items.length || pending()) return;
    const previous = new Map(items.map((r) => [r.id, JSON.stringify(r)]));
    const result = await AlertDialog.show({
      title: "删除文档分享",
      description:
        "删除选中的 " + items.length + " 条分享？原链接将停止提供文档。",
      actions: [
        { id: "cancel", label: "取消", role: "cancel" },
        { id: "remove", label: "删除", role: "destructive" },
      ],
    });
    if (result.action !== "remove" || !mounted || w.project()?.id !== owner)
      return;
    pending.set(true);
    try {
      await w.commitProjectField("documentShares", "settings", (raw) => {
        const current: RecordData[] = raw || [];
        if (
          items.some(
            (r) =>
              JSON.stringify(current.find((v) => v.id === r.id)) !==
              previous.get(r.id),
          )
        )
          throw Error("分享已变化，请重新选择");
        return current.filter((r) => !previous.has(r.id));
      });
      selected.set(selected().filter((id) => !previous.has(id)));
    } finally {
      pending.set(false);
    }
  }
  async function showPreview() {
    const source = await w.api("/projects/" + encodeURIComponent(owner));
    if (mounted && source.id === owner && w.project()?.id === owner) {
      preview.set(source);
      dialog.set("");
    }
  }
  async function saveExport() {
    pending.set(true);
    error.set("");
    try {
      await exportDocs(
        w,
        owner,
        format() === "HTML" ? "html" : "markdown",
        undefined,
        fields(),
      );
      if (mounted) dialog.set("");
    } catch (e) {
      error.set((e as Error).message);
    } finally {
      pending.set(false);
    }
  }
  const typeName = (k: string) =>
    documentShareTypes.find(([id]) => id === k)?.[1] || k;
  const small = () => windowSize().width <= 670;
  const chooseKind = (id: string) => {
    kind.set(id);
    selected.set([]);
  };
  const openExport = () => {
    fields.set([]);
    error.set("");
    dialog.set("export");
  };
  function batch() {
    return (
      <View
        style={{
          ...row,
          gap: 8,
          minHeight: 44,
          paddingHorizontal: 12,
          borderBottomWidth: 1,
          borderColor: colors().line,
        }}
      >
        <ShareCheck
          label="全选当前分享"
          on={rows().length > 0 && rows().every((r) => checked(r.id))}
          mixed={
            rows().some((r) => checked(r.id)) &&
            !rows().every((r) => checked(r.id))
          }
          change={() => toggle(rows().map((r) => r.id))}
        />
        <Label>{"已选择 " + selected().length + " 项"}</Label>
        <Button
          label="批量删除"
          color={colors().red}
          disabled={pending()}
          onPress={() =>
            w.act(() => remove(rows().filter((r) => checked(r.id))))
          }
        />
        <Button
          label="取消"
          onPress={() => {
            selected.set([]);
            focusSoon(tabs.get(kind()));
          }}
        />
      </View>
    );
  }
  function listItem(item: () => RecordData) {
    const hovering = signal(false),
      focusing = signal(false);
    const selected = () => checked(item().id);
    const actions = () => hovering() || focusing() || selected() || small();
    const password = () => item().access === "password";
    const hue = () => (password() ? colors().amber : colors().green);
    const icon = () =>
      (
        ({
          custom: "share",
          document: "protocol-markdown",
          folder: "folder",
          websocket: "protocol-ws",
        }) as Record<string, string>
      )[item().kind] || "protocol-" + item().kind;
    let editButton: any;
    const edit = () =>
      w.shareEditor.set({
        project: owner,
        id: item().id,
        restore: () => focusSoon(editButton),
      });
    const buttons = () => (
      <View
        style={{
          ...row,
          gap: 2,
          justifyContent: "flex-end",
          width: 148,
          opacity: actions() ? 1 : 0,
          transitionProperty: "opacity",
          transitionDuration: reduceMotion() ? 0 : 100,
        }}
      >
        <If when={documentShareConfigured(item())}>
          {() => (
            <Button
              title={"打开 " + item().name + " 的链接"}
              icon="↗"
              style={{ width: 28, height: 28, paddingHorizontal: 0 }}
              onPress={() => w.act(() => visitShare(w, owner, item()))}
            />
          )}
        </If>
        <Button
          title={"导出 " + item().name}
          icon="arrow-down"
          style={{ width: 28, height: 28, paddingHorizontal: 0 }}
          onPress={() => w.act(() => exportDocs(w, owner, "html", item()))}
        />
        <Button
          title={"复制 " + item().name + " 的链接"}
          icon="copy-request"
          style={{ width: 28, height: 28, paddingHorizontal: 0 }}
          disabled={!documentShareConfigured(item())}
          onPress={() => w.act(() => visitShare(w, owner, item(), true))}
        />
        <Button
          title={"编辑 " + item().name}
          icon="protocol-markdown"
          style={{ width: 28, height: 28, paddingHorizontal: 0 }}
          onPress={edit}
        />
        <Button
          title={"删除 " + item().name}
          icon="♲"
          color={colors().red}
          style={{ width: 28, height: 28, paddingHorizontal: 0 }}
          disabled={pending()}
          onPress={() => w.act(() => remove([item()]))}
        />
      </View>
    );
    const updated = () => {
      const date = new Date(item().updatedAt),
        pad = (v: number) => String(v).padStart(2, "0");
      return (
        date.getFullYear() +
        "/" +
        (date.getMonth() + 1) +
        "/" +
        date.getDate() +
        " " +
        pad(date.getHours()) +
        ":" +
        pad(date.getMinutes()) +
        ":" +
        pad(date.getSeconds())
      );
    };
    return (
      <View
        onMouseEnter={() => hovering.set(true)}
        onMouseLeave={() => hovering.set(false)}
        onFocusIn={() => focusing.set(true)}
        onFocusOut={() => focusing.set(false)}
        style={{
          justifyContent: "center",
          minHeight: 58,
          paddingVertical: 7,
          paddingHorizontal: small() ? 6 : 10,
          borderRadius: 8,
          gap: 4,
          borderWidth: 1,
          borderColor: selected()
            ? colors().soft
            : hovering() || focusing()
              ? colors().line
              : "transparent",
          backgroundColor: selected()
            ? colors().blue + "0f"
            : hovering() || focusing()
              ? colors().subtle
              : "transparent",
        }}
      >
        <View style={{ ...row, gap: small() ? 4 : 9 }}>
          <ShareCheck
            label={"选择 " + item().name}
            on={selected()}
            change={() => toggle([item().id])}
          />
          <View
            style={{
              alignItems: "center",
              justifyContent: "center",
              width: small() ? 29 : 34,
              height: 34,
              borderRadius: 8,
              backgroundColor: colors().soft,
            }}
          >
            <Glyph name={icon()} size={19} color={colors().blue} />
          </View>
          <View style={{ ...row, flex: 1.2, minWidth: 0, gap: 6 }}>
            <Label
              color={hue()}
              size={11}
              style={{
                backgroundColor: hue() + "20",
                paddingVertical: 2,
                paddingHorizontal: 6,
                borderRadius: 4,
              }}
            >
              {password() ? "密码" : "公开"}
            </Label>
            <Label
              color={colors().secondary}
              size={11}
              style={{
                backgroundColor: colors().panel,
                paddingVertical: 2,
                paddingHorizontal: 6,
                borderRadius: 4,
              }}
            >
              {typeName(item().kind)}
            </Label>
            <Button
              bind={(v) => (editButton = v)}
              label={item().name}
              onPress={edit}
              style={{ flexShrink: 1, minWidth: 0, paddingHorizontal: 4 }}
            />
          </View>
          <If when={windowSize().width > 1040}>
            {() => (
              <View style={{ ...row, flex: 1.2, minWidth: 0, gap: 6 }}>
                <View
                  style={{
                    alignItems: "center",
                    justifyContent: "center",
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    backgroundColor: colors().panel,
                  }}
                >
                  <Glyph name="brand" size={16} />
                </View>
                <Label color={colors().muted} style={{ flex: 1 }}>
                  {"最后更新于 " + updated()}
                </Label>
              </View>
            )}
          </If>
          <If when={!small()}>
            {() => (
              <View style={{ ...row, flex: 0.6, minWidth: 64 }}>
                <Label color={colors().muted}>{sharePeriodLabel(item())}</Label>
              </View>
            )}
          </If>
          <If when={!small()}>{buttons}</If>
        </View>
        <If when={small()}>
          {() => (
            <View
              style={{
                ...row,
                paddingLeft: 28,
                justifyContent: "space-between",
              }}
            >
              <Label size={11} color={colors().muted}>
                {sharePeriodLabel(item())}
              </Label>
              {buttons()}
            </View>
          )}
        </If>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <If
        when={preview()}
        else={
          <View
            style={{
              flex: 1,
              minHeight: 0,
              paddingTop: 16,
              paddingHorizontal: small() ? 9 : 16,
              backgroundColor: colors().bg,
            }}
          >
            <View
              style={{
                ...row,
                marginHorizontal: small() ? 0 : 16,
                marginBottom: 12,
                height: 34,
                width: Math.min(310, windowSize().width - 100),
                borderWidth: 1,
                borderColor: colors().line,
                borderRadius: 6,
                paddingLeft: 9,
                backgroundColor: colors().subtle,
              }}
            >
              <Glyph name="search" size={15} />
              <Field
                label="搜索分享名称"
                placeholder="请输入名称"
                value={query()}
                change={(v) => {
                  query.set(v);
                  selected.set([]);
                }}
                style={{
                  height: 32,
                  flex: 1,
                  borderWidth: 0,
                  backgroundColor: "transparent",
                }}
              />
            </View>
            <If when={!selected().length} else={batch()}>
              {() => (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    borderBottomWidth: 1,
                    borderColor: colors().line,
                  }}
                >
                  <Scroll
                    horizontal
                    scrollbar={false}
                    style={{ flex: 1, minWidth: 0, height: 44 }}
                  >
                    <View
                      role="tablist"
                      accessibilityLabel="分享类型"
                      style={{ ...row, gap: 0, minHeight: 44 }}
                      onKeyDown={(e) => {
                        const ids = documentShareTypes.map(([id]) => id),
                          index = ids.indexOf(kind());
                        const keys: Record<string, number> = {
                          Home: 0,
                          End: ids.length - 1,
                          ArrowLeft: (index - 1 + ids.length) % ids.length,
                          ArrowRight: (index + 1) % ids.length,
                        };
                        if (Object.hasOwn(keys, e.key)) {
                          const next = ids[keys[e.key]];
                          chooseKind(next);
                          const button = tabs.get(next);
                          button?.focus();
                          button?.reveal();
                        }
                      }}
                    >
                      <Each of={documentShareTypes} key={(r) => r[0]}>
                        {(t) => (
                          <Button
                            bind={(v) => tabs.set(t()[0], v)}
                            role="tab"
                            title={"分享类型 " + t()[1]}
                            label={t()[1]}
                            selected={t()[0] === kind()}
                            onPress={() => {
                              chooseKind(t()[0]);
                            }}
                            style={{
                              height: 44,
                              paddingHorizontal: 12,
                              backgroundColor: "transparent",
                              borderRadius: 0,
                              borderColor: colors().blue,
                              borderBottomWidth: t()[0] === kind() ? 2 : 0,
                            }}
                          />
                        )}
                      </Each>
                    </View>
                  </Scroll>
                  <View
                    style={{
                      ...row,
                      gap: 5,
                      justifyContent: "flex-end",
                      paddingVertical: 3,
                    }}
                  >
                    <Button
                      bind={(v) => (previewButton = v)}
                      title="预览项目文档"
                      icon="▧"
                      onPress={() => w.act(showPreview)}
                    />
                    <Button
                      title="导出文档"
                      label={small() ? undefined : "导出文档"}
                      icon="arrow-down"
                      onPress={openExport}
                    />
                    <Button
                      bind={(v) => (addButton = v)}
                      id="share-new"
                      label="新建分享"
                      icon="add"
                      primary
                      style={{ height: 35, paddingHorizontal: 12 }}
                      onPress={add}
                    />
                  </View>
                </View>
              )}
            </If>
            <If
              when={rows().length}
              else={
                <View
                  style={{
                    flex: 1,
                    justifyContent: "center",
                    alignItems: "center",
                    gap: 10,
                    paddingTop: 10,
                  }}
                >
                  <View
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: 16,
                      backgroundImage:
                        "linear-gradient(150deg," +
                        colors().soft +
                        "," +
                        colors().subtle +
                        ")",
                      borderColor: colors().line,
                      borderWidth: 1,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Glyph name="body-empty" size={25} color={colors().blue} />
                  </View>
                  <Label color={colors().muted}>
                    {query() ? "无匹配数据" : "暂无数据"}
                  </Label>
                </View>
              }
            >
              {() => (
                <Scroll style={{ flex: 1, minHeight: 0, paddingTop: 10 }}>
                  <Each of={rows()} key={(r) => r.id}>
                    {(r) => listItem(r)}
                  </Each>
                </Scroll>
              )}
            </If>
          </View>
        }
      >
        {() => (
          <DocumentationPreview
            w={w}
            project={preview()!}
            close={() => {
              preview.set(null);
              focusSoon(previewButton);
            }}
            exportDocs={openExport}
          />
        )}
      </If>
      <If when={!!dialog()}>
        {() => (
          <ShareWindow
            title="导出文档"
            height={360}
            locked={pending()}
            close={() => dialog.set("")}
            action="导出"
            submit={() => void saveExport()}
          >
            <View style={{ gap: 8 }}>
              <Label>导出格式</Label>
              <Choice
                label="导出格式"
                value={format()}
                options={options(["HTML", "Markdown"])}
                change={format.set}
              />
              <Label>字段展示控制</Label>
              <Each
                of={(w.project()?.settings?.attributes || []) as RecordData[]}
                key={(a) => a.key}
              >
                {(a) => (
                  <View style={row}>
                    <ShareCheck
                      label={a().label || a().key}
                      on={fields().includes(a().key)}
                      change={() =>
                        fields.set(
                          fields().includes(a().key)
                            ? fields().filter((k) => k !== a().key)
                            : [...fields(), a().key],
                        )
                      }
                    />
                    <Label>{a().label || a().key}</Label>
                  </View>
                )}
              </Each>
              <If when={!!error()}>
                {() => (
                  <Label color={colors().red} wrap>
                    {error()}
                  </Label>
                )}
              </If>
            </View>
          </ShareWindow>
        )}
      </If>
    </View>
  );
}
