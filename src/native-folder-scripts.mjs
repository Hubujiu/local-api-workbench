import { parseApipostScriptTasks } from "./apipost-modern.mjs";

// The desktop folder editor enables a script action independently in each
// phase. A workbench directory has one shared switch for its two text editors.
export function nativeFolderScripts(request) {
  let enabled;
  const scripts = { beforeScript: "", afterScript: "" };
  for (const [key, field] of [
    ["pre_tasks", "beforeScript"],
    ["post_tasks", "afterScript"],
  ]) {
    const tasks = request[key];
    if (!parseApipostScriptTasks(tasks, key === "pre_tasks" ? "前置" : "后置"))
      continue;
    if (
      tasks.length !== 1 ||
      tasks[0].name !== "自定义脚本" ||
      (enabled !== undefined && enabled !== (tasks[0].enabled === 1))
    )
      throw Error(
        "多项、有独立名称或不同启停状态的目录任务请使用完整项目导入并选择展开继承",
      );
    if (!tasks[0].data)
      throw Error("目录中含空白的自定义脚本操作，请填写或移除后重新复制");
    enabled = tasks[0].enabled === 1;
    scripts[field] = tasks[0].data;
  }
  return enabled === undefined ? undefined : { ...scripts, enabled };
}

export function exportNativeFolderTasks(scripts, scope, field) {
  const code = scripts?.[field];
  if (!code) return [];
  return [
    {
      id: scope + "-" + field,
      name: "自定义脚本",
      type: "customScript",
      enabled: scripts.enabled !== false ? 1 : -1,
      data: code,
    },
  ];
}
