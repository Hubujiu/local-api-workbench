import { View, signal } from "nsh";
import { normalizeImportedScriptTasks } from "../../public/imported-script-source.js";
import { Button, Label, colors } from "./controls";
import type { RecordData } from "./workspace";

export function DesignImportNotes(p: { request: RecordData }) {
  const open = signal(false),
    task = signal("");
  const tasks = (): { id: string; label: string; data: string }[] => {
    if (!p.request.importedScriptTasks) return [];
    const source: RecordData = normalizeImportedScriptTasks(
      p.request.importedScriptTasks,
    );
    const scopes: Record<string, string> = {
      project: "项目",
      folder: "目录",
      request: "接口",
      sample: "用例",
    };
    return ["before", "after"].flatMap((phase) =>
      source[phase].map((entry: RecordData, i: number) => ({
        id: phase + "-" + i,
        label: [
          phase === "before" ? "前置" : "后置",
          entry.name,
          entry.origin
            ? scopes[entry.origin.scope] + "：" + entry.origin.id
            : "",
          entry.enabled === 1 ? "原始启用" : "原始停用",
        ]
          .filter(Boolean)
          .join(" · "),
        data: entry.data,
      })),
    );
  };
  return (
    <View style={{ gap: 6 }}>
      <If when={!!p.request.importNotes?.length}>
        {() => (
          <View
            focusable
            accessibilityLabel="导入兼容性提示"
            style={{
              padding: 8,
              backgroundColor: colors().panel,
              borderRadius: 4,
            }}
          >
            <Label wrap>
              {"导入提示：" + p.request.importNotes.join("\n")}
            </Label>
          </View>
        )}
      </If>
      <If when={p.request.importedScriptTasks}>
        {() => (
          <View style={{ gap: 5 }}>
            <Button
              label="原始脚本任务来源（只读）"
              icon={open() ? "chevron-down" : "chevron-right"}
              expanded={open()}
              style={{ alignSelf: "flex-start" }}
              onPress={() => open.set(!open())}
            />
            <If when={open()}>
              {() => (
                <View style={{ gap: 4 }}>
                  <Label wrap color={colors().muted}>
                    此处显示导入时的名称、启停状态和源码。执行使用当前前置和后置脚本。
                  </Label>
                  <Each of={tasks()} key={(entry) => entry.id}>
                    {(entry) => (
                      <View style={{ gap: 4 }}>
                        <Button
                          label={entry().label}
                          expanded={task() === entry().id}
                          style={{ alignSelf: "flex-start" }}
                          onPress={() =>
                            task.set(task() === entry().id ? "" : entry().id)
                          }
                        />
                        <If when={task() === entry().id}>
                          {() => (
                            <Label
                              wrap
                              style={{
                                fontFamily: "monospace",
                                userSelect: "text",
                                backgroundColor: colors().panel,
                                padding: 8,
                              }}
                            >
                              {entry().data}
                            </Label>
                          )}
                        </If>
                      </View>
                    )}
                  </Each>
                </View>
              )}
            </If>
          </View>
        )}
      </If>
    </View>
  );
}
