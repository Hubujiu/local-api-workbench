import { Scroll, View, windowSize } from "nsh";
import { welcomeSteps } from "../../public/api-welcome-steps.js";
import { Button, Glyph, Label, caption, colors, points, row } from "./controls";

export function WorkspaceWelcome(p: {
  settings: () => void;
  importProject: (opener: any) => void;
  create: () => void;
}) {
  let importButton: any;
  const narrow = () => windowSize().width <= 680;
  const description = { fontSize: 14, lineHeight: points(22) };
  const light = () => colors().bg === "#ffffff";
  return (
    <Scroll
      testID="workspace-welcome"
      accessibilityLabel={caption("在本机管理和调试 API")}
      style={{ flex: 1, minHeight: 0, backgroundColor: colors().bg }}
    >
      <View
        style={{
          alignItems: "center",
          paddingTop: narrow()
            ? 20
            : Math.min(132, Math.max(40, windowSize().height * 0.13)),
          paddingLeft: narrow() ? 12 : 36,
          paddingRight: narrow() ? 12 : 28,
          paddingBottom: narrow() ? 24 : 28,
        }}
      >
        <View style={{ width: "100%", maxWidth: 620, minWidth: 0 }}>
          <View style={{ ...row, gap: 8, marginBottom: 15 }}>
            <View
              style={{
                width: 20,
                height: 20,
                borderRadius: 5,
                alignItems: "center",
                justifyContent: "center",
                backgroundImage:
                  "linear-gradient(135deg,#5274ff," + colors().blue + ")",
                boxShadow: "0 2px 6px rgba(59,91,219,0.3)",
              }}
            >
              <Glyph name="↗" size={14} color="#ffffff" />
            </View>
            <Label
              bold
              size={16}
              color={colors().blue}
              style={{ lineHeight: points(20) }}
            >
              {caption("Local API 单机版")}
            </Label>
          </View>
          <Label
            id="welcome-title"
            wrap
            size={20}
            style={{
              lineHeight: points(26),
              fontWeight: "600",
              letterSpacing: -0.3,
            }}
          >
            {caption("在本机管理和调试 API")}
          </Label>
          <Label
            wrap
            color={colors().secondary}
            style={{ ...description, marginTop: 4, marginBottom: 23 }}
          >
            {caption(
              "创建或导入接口，也可通过 MCP 让受信任的客户端访问已授权项目。",
            )}
          </Label>
          <View
            testID="welcome-card"
            style={{
              paddingHorizontal: narrow() ? 14 : 28,
              paddingVertical: narrow() ? 16 : 24,
              borderWidth: 1,
              borderColor: colors().line,
              borderRadius: 14,
              backgroundColor: light() ? colors().subtle : colors().surface,
              boxShadow: light()
                ? "0 2px 6px rgba(15,23,42,0.06)"
                : "0 2px 8px rgba(0,0,0,0.34)",
            }}
          >
            <Label
              bold
              size={20}
              wrap
              style={{ lineHeight: points(26), marginBottom: 5 }}
            >
              {caption("四步连接本机 MCP")}
            </Label>
            <Label wrap color={colors().secondary} style={description}>
              {caption("以下配置均由你确认。打开设置不会启用服务或授予权限。")}
            </Label>
            <View role="list" style={{ marginTop: 20 }}>
              <Each of={welcomeSteps} key={(step) => step[0]}>
                {(step, index) => (
                  <View
                    style={{
                      ...row,
                      alignItems: "stretch",
                      gap: 12,
                      minHeight: index() === welcomeSteps.length - 1 ? 68 : 69,
                    }}
                  >
                    <View style={{ width: 36, alignItems: "center" }}>
                      <View
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 18,
                          borderWidth: 1,
                          borderColor: light() ? "#97a7e6" : colors().edge,
                          backgroundColor: light()
                            ? "rgba(59,91,219,0.06)"
                            : colors().soft,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Label bold color={colors().blue}>
                          {index() + 1}
                        </Label>
                      </View>
                      <If when={index() < welcomeSteps.length - 1}>
                        {() => (
                          <View
                            style={{
                              flex: 1,
                              borderLeftWidth: 1,
                              borderStyle: "dashed",
                              borderColor: colors().edge,
                            }}
                          />
                        )}
                      </If>
                    </View>
                    <View
                      style={{
                        flex: 1,
                        minWidth: 0,
                        paddingBottom:
                          index() === welcomeSteps.length - 1 ? 0 : 15,
                      }}
                    >
                      <Label
                        wrap
                        bold
                        size={16}
                        style={{ lineHeight: points(22), marginBottom: 4 }}
                      >
                        {caption(step()[0])}
                      </Label>
                      <Label
                        wrap
                        color={colors().secondary}
                        style={description}
                      >
                        {caption(step()[1])}
                      </Label>
                    </View>
                  </View>
                )}
              </Each>
            </View>
            <Button
              id="welcome-mcp"
              primary
              label={caption("打开 MCP 设置") + " →"}
              onPress={p.settings}
              style={{
                minHeight: 36,
                height: "auto",
                paddingVertical: 7,
                paddingHorizontal: 16,
                marginTop: 30,
                marginLeft: narrow() ? 0 : 48,
                alignSelf: narrow() ? "stretch" : "flex-start",
                backgroundImage: light()
                  ? "linear-gradient(180deg,#536fe0,#3b5bdb)"
                  : undefined,
              }}
            />
          </View>
          <View
            style={{
              ...row,
              justifyContent: "center",
              flexWrap: "wrap",
              gap: 10,
              marginTop: 20,
            }}
          >
            <Each
              of={[
                ["import", "导入项目", "folder"],
                ["add", "新建 HTTP 接口", "copy-request"],
              ]}
              key={(v) => v[0]}
            >
              {(action) => (
                <Button
                  id={"welcome-" + action()[0]}
                  title={caption(action()[1])}
                  outline
                  style={{
                    flexGrow: narrow() ? 1 : 0,
                    minWidth: narrow() ? 0 : 146,
                    minHeight: 38,
                    height: "auto",
                    paddingVertical: 5,
                    paddingHorizontal: 12,
                    gap: 8,
                    borderRadius: 8,
                    backgroundColor: colors().surface,
                    boxShadow: "0 1px 2px rgba(15,23,42,0.05)",
                  }}
                  bind={(v) => {
                    if (action()[0] === "import") importButton = v;
                  }}
                  onPress={
                    action()[0] === "add"
                      ? p.create
                      : () => p.importProject(importButton)
                  }
                >
                  <View
                    style={{
                      width: 25,
                      height: 25,
                      borderRadius: 6,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor:
                        action()[0] === "add"
                          ? "rgba(14,159,118,0.11)"
                          : colors().soft,
                    }}
                  >
                    <Glyph
                      name={action()[2]}
                      size={14}
                      color={
                        action()[0] === "add" ? colors().green : colors().blue
                      }
                    />
                  </View>
                  <Label wrap>{caption(action()[1])}</Label>
                </Button>
              )}
            </Each>
          </View>
        </View>
      </View>
    </Scroll>
  );
}
