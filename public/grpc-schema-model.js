import { copyProjectData } from "./project-data-copy.js";

export const grpcSourceKeys = ["proto", "protoName", "files", "schema"];

export function grpcSchemaSource(definition) {
  return Object.fromEntries(
    grpcSourceKeys
      .filter((key) => definition[key] !== undefined)
      .map((key) => [key, copyProjectData(definition[key])]),
  );
}

export function grpcSchemaServices(value) {
  if (
    !value ||
    !/^[a-f0-9]{64}$/.test(value.sha256 || "") ||
    !Array.isArray(value.services) ||
    !value.services.length ||
    value.services.some(
      (service) =>
        typeof service.name !== "string" ||
        !Array.isArray(service.methods) ||
        service.methods.some(
          (method) =>
            typeof method.name !== "string" ||
            typeof method.requestStream !== "boolean" ||
            typeof method.responseStream !== "boolean",
        ),
    )
  )
    throw Error("gRPC schema回执无效");
  return value.services;
}
