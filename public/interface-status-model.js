export const defaultInterfaceStatuses = [
  { id: "developing", name: "开发中", color: "#3858df", isDefault: true },
  { id: "ready", name: "已完成", color: "#199779" },
  { id: "needs-changes", name: "需修改", color: "#ba7522" },
  { id: "deprecated", name: "已废弃", color: "#c24c62" },
];
export const interfaceStatuses = (settings) =>
  settings?.statuses ?? defaultInterfaceStatuses;
export const interfaceDefaultStatus = (statuses) =>
  statuses.find(({ isDefault }) => isDefault) || statuses[0];
