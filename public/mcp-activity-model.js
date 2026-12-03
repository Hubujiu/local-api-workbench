export const isMCPActivityReceipt = (config) =>
  typeof config?.enabled === "boolean" && Array.isArray(config.activities);

export function mcpTopStatus(config, unavailable = false) {
  if (unavailable) return { kind: "unavailable", text: "MCP · 状态不可用" };
  if (!isMCPActivityReceipt(config))
    return { kind: "loading", text: "MCP · 读取中" };
  const running = config.activities.filter(
    (activity) => activity?.status === "running",
  ).length;
  // Shared local stdio activities can be present while the HTTP switch is off.
  return running
    ? { kind: "running", text: `MCP · ${running} 个任务运行中` }
    : config.enabled
      ? { kind: "enabled", text: "MCP · 已开启" }
      : { kind: "off", text: "MCP · 未开启" };
}
