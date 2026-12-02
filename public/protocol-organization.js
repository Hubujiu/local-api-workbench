import { normalizeInterfaceTags } from "./resource-view.js";

export const protocolOrganizationFields = ["folder", "statusId", "tags"];

export function protocolOrganization(definition = {}) {
  const { folder, statusId, tags } = definition;
  if (
    folder !== undefined &&
    (typeof folder !== "string" ||
      folder.length > 500 ||
      /[\r\n\0]/.test(folder))
  )
    throw Error("协议目录无效");
  if (
    statusId !== undefined &&
    (typeof statusId !== "string" || statusId.length > 200)
  )
    throw Error("协议状态标识无效");
  return {
    ...(folder === undefined ? {} : { folder }),
    ...(statusId === undefined ? {} : { statusId }),
    ...(tags === undefined ? {} : { tags: normalizeInterfaceTags(tags) }),
  };
}

export function directoryResourceList(project, kind) {
  if (kind === "http") return project.requests || [];
  if (kind === "grpc") return project.settings?.grpcDefinitions || [];
  if (kind === "socketio") return project.settings?.socketioDefinitions || [];
  return (project.protocols || []).filter((item) => item.type === kind);
}
