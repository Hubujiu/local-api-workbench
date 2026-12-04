import { isDeepStrictEqual } from "node:util";
import { randomUUID } from "node:crypto";
import { globalParameterKinds } from "../public/global-parameters.js";
import {
  nativeSourceLayer,
  validateNativeInheritanceLayer,
  validateNativeInheritanceProject,
} from "./native-inheritance.mjs";

const emptyLayer = () => ({
  auth: { mode: "inherit" },
  headers: [],
  query: [],
  cookies: [],
  form: [],
});

// The desktop clipboard includes empty editor defaults even on an untouched
// folder. Strip only those known defaults before applying the source validator.
export function desktopFolderLayer(input) {
  const request = structuredClone(input || {});
  if (isDeepStrictEqual(request.restful, { parameter: [] }))
    delete request.restful;
  const body = request.body;
  if (body) {
    if (isDeepStrictEqual(body.binary, {})) delete body.binary;
    if (isDeepStrictEqual(body.raw_parameter, [])) delete body.raw_parameter;
    if (
      isDeepStrictEqual(body.raw_schema, {}) ||
      isDeepStrictEqual(body.raw_schema, { type: "object", properties: {} })
    )
      delete body.raw_schema;
  }
  for (const key of ["header", "query", "cookie", "body"]) {
    for (const row of request[key]?.parameter || []) {
      if (typeof row?.type === "string" && row.type.toLowerCase() === "text")
        row.type = "text";
    }
  }
  const layer = nativeSourceLayer(request, true, false, {
    folderScripts: true,
  });
  // null and any are editable desktop folder annotations. HTTP conversion
  // otherwise defaults unknown field types to string.
  for (const [kind, key] of [
    ["headers", "header"],
    ["query", "query"],
    ["form", "body"],
    ["cookies", "cookie"],
  ]) {
    for (const [index, row] of (request[key]?.parameter || []).entries())
      if (["null", "any"].includes(row.field_type))
        layer[kind][index].schema = { type: row.field_type };
  }
  return layer;
}

export function copyNativeClipboardInheritance(
  project,
  clipboard,
  folder,
  localPath,
) {
  const state = validateNativeInheritanceProject(project);
  if (!state) {
    if (
      Object.keys(project.settings?.folderInheritanceRoots || {}).some(
        (path) => path === folder || folder.startsWith(path + "/"),
      )
    )
      (clipboard.folderSettings.folderInheritanceRoots ??= {})[
        localPath(folder)
      ] = true;
    return;
  }
  clipboard.nativeFolderLayers = Object.fromEntries(
    [...state.folders.values()]
      .filter(
        (item) =>
          !state.inactiveFolders.has(item.sourceId) &&
          (item.path === folder || item.path.startsWith(folder + "/")),
      )
      .map((item) => [localPath(item.path), item.layer]),
  );
  clipboard.nativeRequestAuth = Object.fromEntries(
    clipboard.requests.map((item) => {
      const mode = item.nativeInheritance.authMode;
      delete item.nativeInheritance;
      return [item.id, mode];
    }),
  );
}

function applyFolderLayer(settings, path, layer) {
  if (layer.scripts) (settings.folderScripts ??= {})[path] = layer.scripts;
  const parameters = {};
  for (const kind of globalParameterKinds) {
    if (!layer[kind]?.length) continue;
    parameters[kind] = layer[kind].map(
      ({ key, value, enabled, required, description, schema }) => ({
        key,
        value,
        enabled: enabled !== false,
        ...(required ? { required } : {}),
        ...(description ? { description } : {}),
        ...(schema?.type ? { schema: { type: schema.type } } : {}),
      }),
    );
  }
  if (Object.keys(parameters).length)
    (settings.folderParameters ??= {})[path] = parameters;
  if (["none", "own"].includes(layer.auth.mode))
    (settings.folderAuth ??= {})[path] = layer.auth.value || { type: "none" };
}

export function prepareClipboardInheritance(
  project,
  payload,
  folderSettings,
  rebase,
) {
  const state = validateNativeInheritanceProject(project);
  const layers = new Map();
  for (const [sourcePath, layer] of Object.entries(
    payload.nativeFolderLayers || {},
  )) {
    validateNativeInheritanceLayer(layer);
    const path = rebase(sourcePath);
    if (
      !sourcePath ||
      folderSettings.folderParameters?.[path] ||
      folderSettings.folderAuth?.[path] ||
      folderSettings.folderScripts?.[path]
    )
      throw Error("剪贴板目录继承定义重复");
    layers.set(path, layer);
    if (!state) applyFolderLayer(folderSettings, path, layer);
  }
  if (!state && layers.size) {
    for (const name of payload.folders.filter((path) => !path.includes("/")))
      (folderSettings.folderInheritanceRoots ??= {})[rebase(name)] = true;
  }
  const modes = payload.nativeRequestAuth || {};
  const ids = new Set(payload.requests.map((item) => item.id));
  if (
    Object.entries(modes).some(
      ([id, mode]) =>
        !ids.has(id) || !["own", "absent", "inherit", "none"].includes(mode),
    )
  )
    throw Error("剪贴板接口的认证归属无效");
  if (state) {
    if (Object.keys(folderSettings.folderServices || {}).length)
      throw Error("保留原生继承的项目不能接收其他服务绑定");
    for (const sourcePath of payload.folders) {
      const path = rebase(sourcePath);
      if (layers.has(path)) continue;
      const config = folderSettings.folderAuth?.[path];
      layers.set(path, {
        ...emptyLayer(),
        ...folderSettings.folderParameters?.[path],
        ...(folderSettings.folderScripts?.[path]
          ? { scripts: folderSettings.folderScripts[path] }
          : {}),
        auth: config
          ? config.type === "none"
            ? { mode: "none" }
            : { mode: "own", value: config }
          : { mode: "inherit" },
      });
    }
    delete folderSettings.folderParameters;
    delete folderSettings.folderAuth;
    delete folderSettings.folderScripts;
    delete folderSettings.folderInheritanceRoots;
  }
  const foldersByPath = new Map(
    state?.graph.folders.map((f) => [f.path, f.sourceId]),
  );
  const newFolders = (state ? [...layers.keys()] : []).map((path) => {
    const sourceId = randomUUID();
    foldersByPath.set(path, sourceId);
    return {
      sourceId,
      name: path.split("/").at(-1),
      path,
      layer: layers.get(path),
    };
  });
  const parentId = (path) => {
    if (!path) return "0";
    const id = foldersByPath.get(path);
    if (!id || state.inactiveFolders.has(id))
      throw Error("目标目录不属于活动继承图");
    return id;
  };
  const bindings = [];
  return {
    bindRequest(record, item) {
      const mode = modes[item.id];
      if (mode) {
        if (
          (mode === "own") !==
          (!!record.auth?.type && record.auth.type !== "none")
        )
          throw Error("剪贴板认证与接口自身定义不一致");
        record.inheritAuth = mode === "absent" || mode === "inherit";
        record.inheritGlobalParameters = true;
        record.inheritSharedScripts = true;
      }
      if (!state) return;
      if (!mode && record.inheritGlobalParameters === false)
        throw Error("不继承参数的接口无法粘贴到原生继承图");
      const sourceId = randomUUID();
      record.nativeInheritance = {
        sourceProjectId: state.graph.sourceProjectId,
        sourceId,
        authMode:
          mode ||
          (record.auth?.type && record.auth.type !== "none"
            ? "own"
            : record.inheritAuth === false
              ? "none"
              : "inherit"),
      };
      record.inheritAuth =
        record.inheritGlobalParameters =
        record.inheritSharedScripts =
          false;
      // Source operation IDs are referenced by the native export/own-edit paths.
      record.sourceOperationId = "apipost:" + sourceId;
      bindings.push({
        sourceId,
        requestId: record.id,
        parentId: parentId(record.folder),
      });
    },
    finish() {
      if (!state) return;
      for (const item of newFolders) {
        const at = item.path.lastIndexOf("/");
        item.parentId = parentId(at < 0 ? "" : item.path.slice(0, at));
      }
      state.graph.folders.push(...newFolders);
      state.graph.bindings.push(...bindings);
      validateNativeInheritanceProject(project);
    },
  };
}
