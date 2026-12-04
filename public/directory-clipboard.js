export const directoryClipboardFormat = "local-api-workbench.directory";
export const directoryClipboardProtocolFields = [
  "protocols",
  "grpcDefinitions",
  "socketioDefinitions",
];
export const directoryClipboardFields = [
  "requests",
  "documents",
  ...directoryClipboardProtocolFields,
];
export const directoryProtocolMaps = ["wireTabEditors", "tcpWorkspaces"];

export function isApipostClipboardNode(node) {
  return Boolean(
    node &&
      typeof node === "object" &&
      !Array.isArray(node) &&
      typeof node.target_id === "string" &&
      node.target_id &&
      node.target_id !== "0" &&
      typeof node.target_type === "string",
  );
}

export function directoryClipboardField(project, key) {
  return key === "grpcDefinitions" || key === "socketioDefinitions"
    ? project.settings
    : project;
}

export function isDirectoryClipboard(text) {
  const value = text?.trimStart();
  if (value?.startsWith("[")) return true;
  if (!value?.startsWith("{")) return false;
  if (value.includes('"' + directoryClipboardFormat + '"')) return true;
  if (!value.includes('"target_id"') || !value.includes('"target_type"'))
    return false;
  try {
    return isApipostClipboardNode(JSON.parse(value));
  } catch {
    return false;
  }
}
