import { View, cleanup, effect, lifecycle, signal, windowSize } from "nsh";
import {
  documentSharePeriods,
  documentShareTypes,
  documentShareConfigured,
  readDocumentShares,
} from "../../public/document-share-model.js";
import { Button, Choice, Field, Glyph, Label, colors, row } from "./controls";
import { ShareWindow } from "./ShareWindow";
import { ShareCheck, SharePicker } from "./SharePicker";
import { exportDocs, saveShare, shareAddress, visitShare } from "./share-data";
import type { RecordData, Workspace } from "./workspace";

export function ShareEditor(p: {
  w: Workspace;
  seed: RecordData;
  close: () => void;
}) {
  const { w, seed } = p,
    owner = seed.project;
  const initialRefs: string[] = Array.isArray(seed.refs)
    ? [...seed.refs]
    : seed.ref
      ? [seed.ref]
      : [];
  const source = signal<RecordData | null>(null),
    stored = signal<RecordData | null>(null);
  const draft = signal<RecordData>({
    id: crypto.randomUUID(),
    name: seed.name || "",
    kind: seed.kind || "custom",
    refs: initialRefs,
    attributes: [],
    access: "public",
    period: "permanent",
    updatedAt: Date.now(),
    expiresAt: null,
  });
  const password = signal(""),
    passwordChanged = signal(false),
    revealed = signal(false),
    fields = signal(false),
    picker = signal(false),
    chosen = signal<string[]>([]);
  const busy = signal(false),
    failed = signal(""),
    ready = signal(false);
  let mounted = true,
    sequence = 0,
    writing: Promise<boolean> | undefined;
  const owns = () => mounted && owner === w.project()?.id;
  const current = () => draft(),
    update = (v: RecordData) => {
      draft.set({ ...current(), ...v });
      failed.set("");
    };
  const title = () =>
    current().kind === "custom"
      ? "自定义分享"
      : current().kind === "folder"
        ? "分享目录"
        : current().kind === "document"
          ? "分享文档"
          : "分享接口";
  let pickButton: any;
  const hidePicker = () => {
    picker.set(false);
    setTimeout(() => {
      if (owns() && !picker()) pickButton?.focus();
    }, 0);
  };
  async function close() {
    if (busy()) return;
    const item = current();
    if (
      ready() &&
      item.refs.length &&
      !failed() &&
      (item.access !== "password" || password() || stored()?.credential) &&
      !(await write())
    )
      return;
    if (owns()) p.close();
  }
  cleanup(() => {
    mounted = false;
    sequence++;
    password.set("");
  });
  effect(() => {
    if (lifecycle() === "background") {
      sequence++;
      revealed.set(false);
      password.set("");
      passwordChanged.set(false);
    }
  });
  function fail(e: unknown) {
    if (owns()) failed.set((e as Error).message);
  }
  async function write(refs = current().refs): Promise<boolean> {
    if (writing) return writing;
    const work = async () => {
      if (!ready() || !owns()) return false;
      const before = stored(),
        item = current(),
        now = Date.now();
      if (!refs.length) {
        if (before) failed.set("至少选择一项内容");
        return !before;
      }
      const next = {
        ...item,
        refs,
        name: item.name.trim() || "自定义分享",
      } as RecordData;
      const usePassword =
        next.access === "password" &&
        (passwordChanged() || !before?.credential);
      if (usePassword && !password()) {
        failed.set("请输入访问密码，或使用随机密码");
        return false;
      }
      if (!before || before.period !== next.period)
        next.expiresAt = ["7", "30"].includes(next.period)
          ? now + Number(next.period) * 86400000
          : null;
      if (next.access === "public") delete next.credential;
      if (
        before &&
        !usePassword &&
        JSON.stringify(next) === JSON.stringify(before)
      )
        return true;
      busy.set(true);
      failed.set("");
      try {
        if (usePassword) {
          const value = password(),
            ticket = sequence;
          const credential = await w.api(
            "/projects/" +
              encodeURIComponent(owner) +
              "/document-share-password/" +
              next.id,
            "POST",
            { password: value },
          );
          if (!owns() || ticket !== sequence || current() !== item)
            return false;
          next.credential = credential;
        }
        next.updatedAt = now;
        await saveShare(w, owner, before, next, !!seed.refs?.length && !before);
        if (!owns()) return false;
        stored.set(next);
        if (current() === item) {
          draft.set(next);
          passwordChanged.set(false);
        }
        return true;
      } catch (e) {
        fail(e);
        return false;
      } finally {
        busy.set(false);
      }
    };
    const op = work();
    writing = op;
    try {
      return await op;
    } finally {
      if (writing === op) writing = undefined;
    }
  }
  function commitChange(patch: RecordData) {
    update(patch);
    void write();
  }
  void (async () => {
    try {
      const disk = await w.api("/projects/" + encodeURIComponent(owner));
      if (!owns() || disk.id !== owner) return;
      source.set(disk);
      const records = readDocumentShares(disk);
      const existing = seed.id
        ? records.find((r) => r.id === seed.id)
        : seed.ref
          ? records.find(
              (r) =>
                r.kind === seed.kind &&
                r.refs.length === 1 &&
                r.refs[0] === seed.ref,
            )
          : null;
      if (seed.id && !existing) throw Error("分享已删除");
      if (existing) {
        stored.set(existing);
        draft.set({ ...existing });
      }
      ready.set(true);
      if (initialRefs.length && !existing) await write();
    } catch (e) {
      fail(e);
    }
  })();
  function randomizePassword() {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    password.set(
      Array.from(
        crypto.getRandomValues(new Uint8Array(6)),
        (b) => alphabet[b & 31],
      ).join(""),
    );
    passwordChanged.set(true);
  }
  async function showPassword() {
    if (revealed()) {
      revealed.set(false);
      return;
    }
    if (!passwordChanged() && !password() && stored()?.credential) {
      const ticket = ++sequence,
        original = stored();
      try {
        const result = await w.api(
          "/projects/" +
            encodeURIComponent(owner) +
            "/document-share-password/" +
            original!.id,
        );
        if (
          !owns() ||
          lifecycle() === "background" ||
          sequence !== ticket ||
          stored() !== original ||
          passwordChanged() ||
          current().access !== "password"
        )
          return;
        if (typeof result.password !== "string")
          throw Error("无法读取原密码，可以设置新密码");
        password.set(result.password);
      } catch (e) {
        fail(e);
        return;
      }
    }
    revealed.set(true);
  }
  async function confirmPicker() {
    if (ready() && !busy()) {
      if ((await write(chosen())) && owns()) hidePicker();
    }
  }
  const typeName = () =>
    documentShareTypes.find(([k]) => k === current().kind)?.[1] || "自定义";
  const canDeliver = () =>
    !!stored() &&
    !busy() &&
    current().access === stored()?.access &&
    current().period === stored()?.period &&
    !passwordChanged() &&
    documentShareConfigured(stored());
  const delivery = () =>
    canDeliver()
      ? shareAddress(w, owner, stored()!)
      : busy()
        ? "正在更新分享"
        : "分享尚未保存";
  const options = (pairs: string[][]) =>
    pairs.map(([value, label]) => ({ value, label }));
  const box = () => ({
    height: 36,
    borderColor: colors().line,
    borderWidth: 1,
    borderRadius: 5,
  });
  return (
    <ShareWindow
      title={picker() ? "自定义选择" : title()}
      height={picker() ? 588 : current().access === "password" ? 534 : 450}
      stacked={picker()}
      locked={busy()}
      close={() => {
        if (picker()) {
          failed.set("");
          hidePicker();
          return;
        }
        void close();
      }}
      action={picker() ? "确定" : undefined}
      submit={() => {
        if (picker()) void confirmPicker();
        else void write();
      }}
    >
      <If
        when={picker() && source()}
        else={
          <View style={{ gap: 16 }}>
            <View
              style={{
                ...row,
                gap: 10,
                paddingHorizontal: 11,
                paddingVertical: 7,
                minHeight: 48,
                backgroundColor: colors().subtle,
                borderWidth: 1,
                borderColor: colors().line,
                borderRadius: 6,
              }}
            >
              <View
                style={{
                  ...row,
                  gap: 4,
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderRadius: 4,
                  backgroundColor: colors().soft,
                }}
              >
                <Glyph
                  name={
                    current().kind === "custom"
                      ? "share"
                      : current().kind === "folder"
                        ? "folder"
                        : current().kind === "document"
                          ? "protocol-markdown"
                          : "protocol-" +
                            (current().kind === "websocket"
                              ? "ws"
                              : current().kind)
                  }
                  size={15}
                  color={colors().blue}
                />
                <Label color={colors().blue} bold>
                  {typeName()}
                </Label>
              </View>
              <If when={current().kind === "custom"}>
                {() => (
                  <Button
                    bind={(v) => (pickButton = v)}
                    color={colors().blue}
                    label="选择接口"
                    disabled={!ready() || busy()}
                    onPress={() => {
                      chosen.set(current().refs.slice());
                      picker.set(true);
                    }}
                  />
                )}
              </If>
              <Label color={colors().muted}>
                {"已选择 " + current().refs.length + " 项"}
              </Label>
            </View>
            <View
              style={{
                flexDirection:
                  windowSize().width > 670 && current().refs.length
                    ? "row"
                    : "column",
                gap: 16,
                minHeight: windowSize().width > 670 ? 304 : undefined,
              }}
            >
              <View
                style={{
                  flex: windowSize().width > 670 ? 1 : undefined,
                  minWidth: 0,
                  gap: 15,
                }}
              >
                <View style={{ gap: 6 }}>
                  <Label>分享名称</Label>
                  <Field
                    id="share-name"
                    label="分享名称"
                    placeholder="请输入"
                    value={current().name}
                    disabled={busy() || !ready()}
                    change={(v) => update({ name: v })}
                    blur={() => {
                      if (
                        current().name !== stored()?.name &&
                        current().refs.length
                      )
                        void write();
                    }}
                    submit={() => void write()}
                    style={box()}
                  />
                </View>
                <View style={{ gap: 6 }}>
                  <Label>有效期</Label>
                  <Choice
                    id="share-period"
                    label="有效期"
                    value={current().period}
                    disabled={busy()}
                    options={options(documentSharePeriods)}
                    change={(v) => commitChange({ period: v })}
                    style={{ ...box(), height: 38 }}
                  />
                </View>
                <View style={{ gap: 6 }}>
                  <Label>访问限制</Label>
                  <Choice
                    id="share-access"
                    label="访问限制"
                    value={current().access}
                    disabled={busy()}
                    options={options([
                      ["public", "公开"],
                      ["password", "密码"],
                    ])}
                    change={(v) => {
                      sequence++;
                      revealed.set(false);
                      password.set("");
                      passwordChanged.set(false);
                      if (v === "password" && !stored()?.credential)
                        randomizePassword();
                      commitChange({ access: v });
                    }}
                    style={{ ...box(), height: 38 }}
                  />
                </View>
                <If when={current().access === "password"}>
                  {() => (
                    <View style={{ gap: 6 }}>
                      <Label>访问密码</Label>
                      <View style={{ ...row, gap: 5 }}>
                        <Field
                          id="share-password"
                          label="访问密码"
                          secret={!revealed()}
                          disabled={busy()}
                          placeholder={
                            stored()?.credential
                              ? "已设置，输入新密码可更换"
                              : "请输入"
                          }
                          value={password()}
                          change={(v) => {
                            sequence++;
                            password.set(v);
                            passwordChanged.set(true);
                          }}
                          blur={() => {
                            if (passwordChanged() && password()) void write();
                          }}
                          submit={() => void write()}
                          style={{ flex: 1 }}
                        />
                        <Button
                          label={revealed() ? "隐藏" : "显示"}
                          title="显示或隐藏密码"
                          disabled={busy()}
                          onPress={() => void showPassword()}
                        />
                        <Button
                          label="随机密码"
                          disabled={busy()}
                          onPress={() => {
                            sequence++;
                            randomizePassword();
                            void write();
                          }}
                        />
                      </View>
                      <Label wrap size={12} color={colors().muted}>
                        访客需要输入密码才能查看所选文档。
                      </Label>
                    </View>
                  )}
                </If>
                <View style={{ gap: 6 }}>
                  <Label>字段展示控制</Label>
                  <Button
                    title="字段展示控制"
                    outline
                    style={{
                      justifyContent: "space-between",
                      height: 34,
                      borderColor: colors().line,
                    }}
                    onPress={() => fields.set(!fields())}
                  >
                    <Label color={colors().muted}>
                      {current().attributes.length
                        ? "已选择 " + current().attributes.length + " 个字段"
                        : "选择字段后，文档将展示其内容"}
                    </Label>
                    <Glyph name="chevron-down" size={14} />
                  </Button>
                </View>
                <If when={fields()}>
                  {() => (
                    <View>
                      <Each
                        of={
                          (source()?.settings?.attributes || []) as RecordData[]
                        }
                        key={(a) => a.key}
                      >
                        {(a) => (
                          <View style={row}>
                            <ShareCheck
                              label={a().label || a().key}
                              on={current().attributes.includes(a().key)}
                              disabled={busy()}
                              change={() =>
                                commitChange({
                                  attributes: current().attributes.includes(
                                    a().key,
                                  )
                                    ? current().attributes.filter(
                                        (k: string) => k !== a().key,
                                      )
                                    : [...current().attributes, a().key],
                                })
                              }
                            />
                            <Label>{a().label || a().key}</Label>
                          </View>
                        )}
                      </Each>
                      <If when={!source()?.settings?.attributes?.length}>
                        {() => (
                          <Label color={colors().muted}>暂无可选字段</Label>
                        )}
                      </If>
                    </View>
                  )}
                </If>
              </View>
              <If when={current().refs.length}>
                {() => (
                  <View
                    style={{
                      flex: windowSize().width > 670 ? 1 : undefined,
                      minWidth: 0,
                      gap: 6,
                    }}
                  >
                    <Label>分享方式</Label>
                    <View
                      style={{
                        padding: 8,
                        flexGrow: 1,
                        backgroundColor: colors().subtle,
                        borderColor: colors().line,
                        borderWidth: 1,
                        borderRadius: 7,
                        gap: 8,
                      }}
                    >
                      <View
                        style={{
                          padding: 11,
                          gap: 7,
                          backgroundColor: colors().blue + "10",
                          borderColor: colors().soft,
                          borderWidth: 1,
                          borderRadius: 7,
                        }}
                      >
                        <View style={{ ...row, gap: 5 }}>
                          <Glyph name="▧" color={colors().blue} />
                          <Label color={colors().blue} bold>
                            文档访问
                          </Label>
                        </View>
                        <Label
                          wrap
                          color={colors().muted}
                          size={11}
                          style={{
                            userSelect: "text",
                            fontFamily: "monospace",
                          }}
                        >
                          {delivery()}
                        </Label>
                        <View style={{ ...row, flexWrap: "wrap", gap: 5 }}>
                          <Button
                            outline
                            style={{
                              flexGrow: 1,
                              height: 28,
                              backgroundColor: colors().bg,
                            }}
                            color={colors().blue}
                            label="打开链接"
                            disabled={!canDeliver()}
                            onPress={() =>
                              w.act(() => visitShare(w, owner, stored()!))
                            }
                          />
                          <Button
                            outline
                            style={{
                              flexGrow: 1,
                              height: 28,
                              backgroundColor: colors().bg,
                            }}
                            id="share-copy"
                            label="复制"
                            disabled={!canDeliver()}
                            onPress={() =>
                              w.act(() => visitShare(w, owner, stored()!, true))
                            }
                          />
                          <Button
                            outline
                            style={{
                              flexGrow: 1,
                              height: 28,
                              backgroundColor: colors().bg,
                            }}
                            label="导出 HTML"
                            disabled={!stored() || busy()}
                            onPress={() =>
                              w.act(() =>
                                exportDocs(w, owner, "html", stored()!),
                              )
                            }
                          />
                        </View>
                      </View>
                    </View>
                  </View>
                )}
              </If>
            </View>
          </View>
        }
      >
        {() => (
          <SharePicker source={source()!} refs={chosen()} change={chosen.set} />
        )}
      </If>
      <If when={failed()}>
        {() => (
          <Label wrap color={colors().red}>
            {failed()}
          </Label>
        )}
      </If>
    </ShareWindow>
  );
}
