import { Scroll, View, signal, windowSize, reduceMotion } from "nsh";
import { Dialog } from "nsh/base";
import {
  Button,
  Choice,
  Field,
  Glyph,
  Label,
  colors,
  caption,
  locale,
  row,
  textScale,
} from "./controls";
import { SettingRow, Toggle } from "./SettingRow";
import { NetworkSettings } from "./NetworkSettings";
import {
  preferences as extensionSettings,
  settingsKey,
} from "../../public/workbench-preference-model.js";
import type { Workspace } from "./workspace";

const tabs = [
  ["appearance", "外观", "appearance"],
  ["send", "发送设置", "↗"],
  ["proxy", "代理", "⇄"],
  ["certificate", "证书", "▧"],
  ["after", "发送后设置", "⇄"],
  ["extension", "扩展设置", "▤"],
  ["version", "版本信息", "info"],
] as const;
const extensionEntries: [string, { label: string; options?: string[][] }][] =
  Object.entries(extensionSettings);
export function Appearance(p: { w: Workspace; close: () => void }) {
  const w = p.w,
    tab = signal<string>("appearance"),
    problem = signal("");
  let closeButton: any;
  const compact = () => windowSize().width < 620;
  const pref = (key: string) => w.preferences()[key];
  const save = (key: string, value: string | null) =>
    w.act(() => w.prefer(key, value));
  const timeout = signal(String(pref("new-http-request-timeout-ms") || 10000));
  function commitTimeout() {
    const value = timeout().trim(),
      ms = Number(value);
    if (!/^\d{1,5}$/.test(value) || ms < 100 || ms > 60000) {
      problem.set("请输入 100 至 60000 毫秒的整数");
      return;
    }
    problem.set("");
    save("new-http-request-timeout-ms", ms === 10000 ? null : String(ms));
  }
  function select(id: string) {
    tab.set(id);
    problem.set("");
  }
  function changeDefault(key: string, value: string | boolean) {
    save(settingsKey, JSON.stringify({ ...w.defaults(), [key]: value }));
  }
  function toggleRow(label: string, key: string, on = "on", inverted = false) {
    return (
      <SettingRow label={label}>
        <Toggle
          label={label}
          checked={inverted ? pref(key) !== on : pref(key) === on}
          change={(checked) => save(key, checked !== inverted ? on : null)}
        />
      </SettingRow>
    );
  }
  const selectStyle = () => ({
    minWidth: 112,
    borderWidth: 1,
    borderColor: colors().edge,
    backgroundColor: colors().bg,
  });
  async function reset() {
    const id = tab();
    if (id === "appearance") {
      if (w.theme() !== "light") await w.setTheme("light");
      await w.prefer("appearance-font-scale", null);
      return;
    }
    let keys: string[];
    if (id === "send") {
      keys = [
        "new-http-request-timeout-ms",
        "new-http-redirect",
        "send-recognize-mock",
        "send-jsonify",
      ];
      timeout.set("10000");
    } else if (id === "after")
      keys = [
        "after-send-open-response",
        "after-send-example",
        "after-send-pretty-response",
        "after-send-show-assertions",
      ];
    else if (id === "extension")
      keys = [settingsKey, "desktop-close-mode", "desktop-close-remember"];
    else return;
    for (const key of keys) await w.prefer(key, null);
    problem.set("");
  }
  const selected = () => tabs.find(([id]) => id === tab())!;
  return (
    <Dialog
      testID="appearance-dialog"
      accessibilityLabel={caption("全局应用设置")}
      animation={reduceMotion() ? "none" : "fade"}
      closeOnBackdropPress
      closeOnEscape
      onOpen={() => closeButton?.focus()}
      onOpenChange={(e) => {
        if (!e.open) p.close();
      }}
      backdropStyle={{ backgroundColor: "rgba(0,0,0,0.44)" }}
      style={{
        position: "absolute",
        left: Math.max(12, (windowSize().width - 880) / 2),
        top: Math.max(12, (windowSize().height - 600) / 2),
        width: Math.min(880, windowSize().width - 24),
        height: Math.min(600, windowSize().height - 24),
        borderRadius: 12,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: colors().line,
        backgroundColor: colors().surface,
        boxShadow: colors().shadow,
      }}
    >
      <View
        testID="appearance-frame"
        style={{
          flex: 1,
          minHeight: 0,
          flexDirection: compact() ? "column" : "row",
        }}
      >
        <View
          style={{
            width: compact() ? undefined : 200,
            padding: compact() ? 9 : 16,
            paddingRight: compact() ? 42 : 16,
            gap: 10,
            backgroundColor: colors().panel,
            borderRightWidth: compact() ? 0 : 1,
            borderBottomWidth: compact() ? 1 : 0,
            borderColor: colors().line,
          }}
        >
          <If when={!compact()}>
            {() => (
              <Label bold size={18} style={{ marginLeft: 24, marginBottom: 6 }}>
                {caption("全局设置")}
              </Label>
            )}
          </If>
          <Scroll
            horizontal={compact()}
            scrollbar={false}
            style={{
              flex: compact() ? undefined : 1,
              height: compact() ? 35 : undefined,
            }}
          >
            <View
              style={{ flexDirection: compact() ? "row" : "column", gap: 2 }}
            >
              <Each of={tabs} key={(t) => t[0]}>
                {(t) => (
                  <Button
                    id={"settings-tab-" + t()[0]}
                    label={caption(t()[1])}
                    icon={t()[2]}
                    selected={tab() === t()[0]}
                    style={{
                      height: 36,
                      justifyContent: "flex-start",
                      paddingHorizontal: compact() ? 8 : 22,
                    }}
                    onPress={() => select(t()[0])}
                  />
                )}
              </Each>
            </View>
          </Scroll>
          <If
            when={
              !compact() && !["version", "proxy", "certificate"].includes(tab())
            }
          >
            {() => (
              <Button
                label={caption("恢复默认" + selected()[1])}
                onPress={() => w.act(reset)}
              />
            )}
          </If>
        </View>
        <Scroll
          testID="appearance-content"
          style={{
            flex: 1,
            minHeight: 0,
            paddingHorizontal: compact() ? 14 : 30,
            paddingVertical: 18,
          }}
        >
          <Label bold size={16} style={{ marginBottom: 18 }}>
            {caption(selected()[1])}
          </Label>
          <If when={tab() === "appearance"}>
            {() => (
              <View>
                <View
                  style={{
                    ...row,
                    justifyContent: "space-between",
                    gap: 12,
                    height: 104,
                    borderBottomWidth: 1,
                    borderColor: colors().line,
                  }}
                >
                  <Label>{caption("背景")}</Label>
                  <View style={{ ...row, gap: 18 }}>
                    <Each of={["light", "dark"] as const}>
                      {(scheme) => (
                        <View
                          accessibilityLabel={caption(
                            scheme() === "dark" ? "深色" : "浅色",
                          )}
                          role="radio"
                          accessibilityState={{
                            checked: w.theme() === scheme(),
                          }}
                          focusable
                          onPress={() => w.act(() => w.setTheme(scheme()))}
                          style={{
                            width: 60,
                            height: 40,
                            padding: 4,
                            borderRadius: 4,
                            borderWidth: w.theme() === scheme() ? 2 : 1,
                            borderColor:
                              w.theme() === scheme()
                                ? colors().blue
                                : scheme() === "dark"
                                  ? "#283247"
                                  : "#dce2ee",
                            backgroundColor:
                              scheme() === "dark" ? "#141821" : "#ffffff",
                            cursor: "pointer",
                          }}
                          focusVisibleStyle={{
                            outlineColor: colors().blue,
                            outlineWidth: 2,
                            outlineOffset: 2,
                          }}
                        >
                          <View
                            style={{
                              flex: 1,
                              borderTopWidth: 3,
                              borderLeftWidth: 11,
                              borderColor:
                                scheme() === "dark" ? "#283247" : "#e6ebf4",
                            }}
                          />
                          <If when={w.theme() === scheme()}>
                            {() => (
                              <View
                                style={{
                                  position: "absolute",
                                  bottom: 0,
                                  right: 0,
                                  width: 15,
                                  height: 14,
                                  borderRadius: 2,
                                  backgroundColor: colors().blue,
                                  alignItems: "center",
                                }}
                              >
                                <Label size={10} color="#ffffff">
                                  ✓
                                </Label>
                              </View>
                            )}
                          </If>
                        </View>
                      )}
                    </Each>
                  </View>
                </View>
                <SettingRow label="字体缩放">
                  <View style={{ ...row, gap: 4 }}>
                    <Button
                      label="−"
                      title={caption("减小字体")}
                      outline
                      disabled={textScale() <= 80}
                      onPress={() =>
                        save("appearance-font-scale", String(textScale() - 10))
                      }
                    />
                    <Label
                      id="native-font-scale"
                      style={{ width: 48, textAlign: "center" }}
                    >
                      {textScale()}%
                    </Label>
                    <Button
                      label="+"
                      title={caption("增大字体")}
                      outline
                      disabled={textScale() >= 120}
                      onPress={() =>
                        save("appearance-font-scale", String(textScale() + 10))
                      }
                    />
                  </View>
                </SettingRow>
                <SettingRow label="语言">
                  <Choice
                    label={caption("语言")}
                    value={locale()}
                    options={[
                      { value: "zh-CN", label: "简体中文 / CN" },
                      { value: "en", label: "English / EN" },
                    ]}
                    change={(v) => save("workbench-language", v)}
                    style={selectStyle()}
                  />
                </SettingRow>
                <If when={locale() === "en"}>
                  {() => (
                    <Label
                      wrap
                      size={12}
                      color={colors().muted}
                      style={{ marginTop: 8 }}
                    >
                      Some advanced screens and messages are available in
                      Chinese.
                    </Label>
                  )}
                </If>
              </View>
            )}
          </If>
          <If when={tab() === "send"}>
            {() => (
              <View>
                <SettingRow label="新建 HTTP 接口的默认超时">
                  <View style={{ ...row, gap: 5 }}>
                    <Field
                      id="settings-timeout"
                      label={caption("新建 HTTP 接口的默认超时")}
                      value={timeout()}
                      change={timeout.set}
                      style={{ width: 78 }}
                    />
                    <Label>ms</Label>
                    <Button
                      outline
                      label={caption("应用")}
                      onPress={commitTimeout}
                    />
                  </View>
                </SettingRow>
                <If when={problem()}>
                  {() => (
                    <Label wrap color={colors().red}>
                      {problem()}
                    </Label>
                  )}
                </If>
                <SettingRow label="请求自动重定向（同源）">
                  <Toggle
                    label="请求自动重定向（同源）"
                    checked={!!pref("new-http-redirect")}
                    change={(on) => save("new-http-redirect", on ? "3" : null)}
                  />
                </SettingRow>
                <If when={pref("new-http-redirect")}>
                  {() => (
                    <SettingRow label="最大自动重定向次数">
                      <Choice
                        label={caption("最大自动重定向次数")}
                        value={pref("new-http-redirect")}
                        options={["1", "2", "3", "4", "5"].map((value) => ({
                          value,
                          label: value,
                        }))}
                        style={selectStyle()}
                        change={(v) => save("new-http-redirect", v)}
                      />
                    </SettingRow>
                  )}
                </If>
                {toggleRow(
                  "自动识别请求参数的 Mock 变量",
                  "send-recognize-mock",
                  "off",
                  true,
                )}
                {toggleRow("发送数据 JSON 化", "send-jsonify")}
              </View>
            )}
          </If>
          <If when={tab() === "after"}>
            {() => (
              <View>
                <SettingRow label="将响应保存为示例">
                  <Choice
                    label={caption("将响应保存为示例")}
                    value={pref("after-send-example") || "off"}
                    options={[
                      ["off", "不保存（默认）"],
                      ["success", "自动保存到成功示例"],
                      ["failure", "自动保存到失败示例"],
                    ].map(([value, label]) => ({
                      value,
                      label: caption(label),
                    }))}
                    style={selectStyle()}
                    change={(v) =>
                      save("after-send-example", v === "off" ? null : v)
                    }
                  />
                </SettingRow>
                {toggleRow("发送后切换到实时响应", "after-send-open-response")}
                {toggleRow(
                  "发送后自动切换至美化面板",
                  "after-send-pretty-response",
                )}
                {toggleRow(
                  "默认展示断言与校验结果",
                  "after-send-show-assertions",
                )}
              </View>
            )}
          </If>
          <If when={tab() === "extension"}>
            {() => (
              <View>
                <Each of={extensionEntries} key={([id]) => id}>
                  {(entry) => (
                    <SettingRow label={entry()[1].label}>
                      <If
                        when={entry()[1].options}
                        else={
                          <Toggle
                            label={entry()[1].label}
                            checked={w.defaults()[entry()[0]] === true}
                            change={(on) => changeDefault(entry()[0], on)}
                          />
                        }
                      >
                        {() => (
                          <Choice
                            label={caption(entry()[1].label)}
                            value={String(w.defaults()[entry()[0]])}
                            options={entry()[1].options!.map(
                              ([value, label]) => ({
                                value,
                                label: caption(label),
                              }),
                            )}
                            change={(v) => changeDefault(entry()[0], v)}
                            style={selectStyle()}
                          />
                        )}
                      </If>
                    </SettingRow>
                  )}
                </Each>
                <SettingRow label="桌面端关闭按钮">
                  <Choice
                    label={caption("桌面端关闭按钮")}
                    value={pref("desktop-close-mode") || "tray"}
                    options={[
                      { value: "tray", label: caption("最小化到托盘") },
                      { value: "quit", label: caption("退出应用") },
                    ]}
                    change={(v) =>
                      w.act(async () => {
                        await w.prefer("desktop-close-mode", v);
                        await w.prefer("desktop-close-remember", "true");
                      })
                    }
                    style={selectStyle()}
                  />
                </SettingRow>
              </View>
            )}
          </If>
          <If when={["proxy", "certificate"].includes(tab())}>
            {() => <NetworkSettings w={w} page={tab()} />}
          </If>
          <If when={tab() === "version"}>
            {() => (
              <View
                style={{ gap: 9, alignItems: "flex-start", paddingTop: 24 }}
              >
                <Glyph name="↗" color={colors().blue} size={34} />
                <Label bold size={16}>
                  {caption("Local API 单机版")}
                </Label>
                <Label color={colors().muted}>
                  {caption("版本信息")} · {w.version() || "—"}
                </Label>
              </View>
            )}
          </If>
          <If
            when={
              compact() && !["version", "proxy", "certificate"].includes(tab())
            }
          >
            {() => (
              <Button
                label={caption("恢复默认" + selected()[1])}
                style={{ alignSelf: "flex-start", marginTop: 14 }}
                onPress={() => w.act(reset)}
              />
            )}
          </If>
        </Scroll>
        <Button
          id="appearance-close"
          title={caption("关闭外观设置")}
          icon="close"
          bind={(v) => {
            closeButton = v;
          }}
          style={{ position: "absolute", top: 9, right: 9, width: 30 }}
          onPress={p.close}
        />
      </View>
    </Dialog>
  );
}
