import { View } from "nsh";
import { BodyEditor } from "./BodyEditor";
import { BinaryBody, changeBodyFamily, bodyFamilies } from "./BodyFields";
import { Button, Choice, Glyph, Label, colors, row } from "./controls";
import { DesignHeading } from "./DesignMetadata";
import { DesignPairs } from "./DesignPairs";
import { DesignTabs } from "./DesignTabs";
import { AuthScope } from "./ProjectParameters";
import type { RecordData, Workspace } from "./workspace";

function DesignBody(p: { w: Workspace }) {
  const w = p.w,
    r = () => w.current()!,
    family = () => (r().bodyType === "json" ? "raw" : r().bodyType);
  return (
    <If
      when={r().graphqlEditorVersion === 1}
      else={
        <View style={{ gap: 8 }}>
          <View style={{ ...row, gap: 4, flexWrap: "wrap" }}>
            <Each of={bodyFamilies}>
              {(name) => (
                <Button
                  label={name()}
                  selected={name() === family()}
                  style={{ height: 29 }}
                  onPress={() =>
                    w.act(
                      () =>
                        name() !== family() &&
                        changeBodyFamily(w, name() === "raw" ? "json" : name()),
                    )
                  }
                >
                  <View
                    style={{
                      width: 12,
                      height: 12,
                      borderWidth: 1,
                      borderRadius: 6,
                      borderColor:
                        name() === family() ? colors().blue : colors().muted,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <If when={name() === family()}>
                      {() => (
                        <View
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: 3,
                            backgroundColor: colors().blue,
                          }}
                        />
                      )}
                    </If>
                  </View>
                </Button>
              )}
            </Each>
            <If when={family() === "raw"}>
              {() => (
                <Choice
                  label="Raw格式"
                  value={r().bodyType}
                  options={[
                    { value: "json", label: "JSON" },
                    { value: "raw", label: "Text" },
                  ]}
                  change={(v) => w.edit({ bodyType: v })}
                />
              )}
            </If>
          </View>
          <If when={family() === "binary"}>
            {() => (
              <View style={{ minHeight: 100 }}>
                <BinaryBody w={w} />
              </View>
            )}
          </If>
          <If when={family() === "none"}>
            {() => (
              <View
                style={{
                  height: 120,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                }}
              >
                <Glyph name="body-empty" color={colors().muted} size={26} />
                <Label color={colors().muted}>当前请求未包含 Body</Label>
              </View>
            )}
          </If>
          <If when={!["none", "binary"].includes(family())}>
            {() => (
              <View style={{ gap: 8 }}>
                <View style={{ ...row, gap: 6, flexWrap: "wrap" }}>
                  <Button
                    label="基于数据结构生成"
                    onPress={() => w.act(w.generateBody)}
                  />
                  <Label color={colors().muted} style={{ flex: 1 }}>
                    请求体 · 保存在本地
                  </Label>
                  <Button
                    label="格式化 JSON"
                    onPress={() =>
                      w.act(() =>
                        w.edit({
                          body: JSON.stringify(
                            JSON.parse(r().body || ""),
                            null,
                            2,
                          ),
                        }),
                      )
                    }
                  />
                </View>
                <If
                  when={["urlencoded", "form-data"].includes(family())}
                  else={
                    <BodyEditor
                      id="design-body-code"
                      label="请求正文"
                      value={r().body || ""}
                      language={r().bodyType === "json" ? "json" : "text"}
                      font={13}
                      line={19}
                      decorations={[]}
                      bind={() => {}}
                      owner={() => w.selected()}
                      onInput={(body) => w.edit({ body })}
                      style={{
                        height: 180,
                        borderWidth: 1,
                        borderColor: colors().line,
                        backgroundColor: colors().bg,
                      }}
                      styles={{
                        gutter: { backgroundColor: colors().panel },
                        lineNumber: { color: colors().muted },
                      }}
                    />
                  }
                >
                  {() => <DesignPairs w={w} group="form" />}
                </If>
              </View>
            )}
          </If>
        </View>
      }
    >
      {() => (
        <View style={{ gap: 8 }}>
          <Label wrap color={colors().muted}>
            此接口使用 GraphQL 请求编辑器。切到调试可编辑 Query / Variables。
          </Label>
          <Button
            label="打开 GraphQL 调试"
            outline
            style={{ alignSelf: "flex-start" }}
            onPress={() => {
              w.parameter.set("graphql");
              w.mode.set("调试");
            }}
          />
        </View>
      )}
    </If>
  );
}
export function DesignParameters(p: { w: Workspace }) {
  const w = p.w,
    r = () => w.current()!,
    tab = w.designParameter;
  const tabs = () => {
    const count = (r().path || []).filter((item: RecordData) =>
      String(item.key || "").trim(),
    ).length;
    return [
      ["headers", "Header"],
      ["query", "Query"],
      ["path", count ? "Path(" + count + ")" : "Path"],
      ["body", "Body"],
      ["auth", "认证"],
    ];
  };
  return (
    <View style={{ gap: 9 }}>
      <DesignHeading label="设计请求参数" icon="☷" />
      <DesignTabs
        id="design-tab"
        label="设计请求参数标签"
        tabs={tabs()}
        value={tab()}
        change={tab.set}
      />
      <View style={{ paddingTop: 3 }}>
        <If when={["headers", "query", "path"].includes(tab())}>
          {() => (
            <DesignPairs w={w} group={tab() as "headers" | "query" | "path"} />
          )}
        </If>
        <If when={tab() === "body"}>{() => <DesignBody w={w} />}</If>
        <If when={tab() === "auth"}>
          {() => (
            <AuthScope
              value={r().auth || { type: "none" }}
              change={(auth) => w.edit({ auth })}
            />
          )}
        </If>
      </View>
    </View>
  );
}
