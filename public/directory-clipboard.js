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
