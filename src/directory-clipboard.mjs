import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import {
  directoryClipboardField,
  directoryClipboardFields,
  directoryClipboardProtocolFields,
  directoryClipboardFormat,
  directoryProtocolMaps,
  isApipostClipboardNode,
} from "../public/directory-clipboard.js";
import {
  allocateFolderPath,
  folderDisplayName,
  folderSettingMaps,
  reservedFolderPaths,
  setFolderDisplayName,
  validateFolderDisplayName,
} from "../public/folder-tree.js";
import {
  newGraphQLEditorRequest,
  prepareGraphQLEdit,
} from "../public/graphql-editor.js";
import { GRAPHQL_NAMED_QUERY_LIMIT } from "../public/graphql-named-queries.js";
import { readCachedGraphQLSchema } from "../public/graphql-schema-directory.js";
import {
  interfaceDefaultStatus,
  interfaceStatuses,
} from "../public/resource-view.js";
import {
  activeAPIFolders,
  validateResourceDocument,
  validateResourceFolder,
  validateResourceJSON,
} from "./api-resource-lifecycle.mjs";
import { importModernApipost } from "./apipost-modern.mjs";
import {
  isApipostNativeProtocol,
  prepareNativeProtocols,
} from "./apipost-native-protocols.mjs";
import { normalizeRequest } from "./core.mjs";
import { validateExtendedProtocolEditor } from "./protocol-message-editors.mjs";
import {
  copyNativeClipboardInheritance,
  desktopFolderLayer,
  prepareClipboardInheritance,
} from "./directory-clipboard-inheritance.mjs";

const maxBytes = 4 * 1024 * 1024;
const within = (path, base) => path === base || path?.startsWith(base + "/");
const object = (value) =>
  value && typeof value === "object" && !Array.isArray(value);
const entries = (project, key) =>
  directoryClipboardField(project, key)?.[key] || [];

function checkProject(project) {
  if (project.archived) throw Error("项目已归档");
}

function nativeClipboardGraphQL(request) {
  const payload = request?.body;
  if (
    !object(payload) ||
    Object.keys(payload).some(
      (key) => !["query_schema", "query_list"].includes(key),
    ) ||
    !Array.isArray(payload.query_list) ||
    !payload.query_list.length ||
    payload.query_list.length > GRAPHQL_NAMED_QUERY_LIMIT
  )
    throw Error("原版剪贴板的 GraphQL 查询列表或 Schema 超出粘贴范围");
  const cache = payload.query_schema;
  const hasCache = cache !== undefined && !isDeepStrictEqual(cache, {});
  if (hasCache) {
    try {
      readCachedGraphQLSchema(cache);
    } catch {
      throw Error("原版剪贴板的 GraphQL 查询列表或 Schema 超出粘贴范围");
    }
  }
  const emptyResponse = {
    mode: "json",
    raw: "",
    raw_parameter: [],
    raw_schema: { type: "object" },
  };
  const editor = newGraphQLEditorRequest();
  const entries = payload.query_list.map((entry) => {
    if (
      !object(entry) ||
      Object.keys(entry).some(
        (key) =>
          !["param_id", "name", "query", "variables", "response"].includes(key),
      ) ||
      typeof entry.query !== "string" ||
      typeof entry.variables !== "string"
    )
      throw Error("原版剪贴板的 GraphQL 查询或响应示例超出粘贴范围");
    let response;
    if (
      entry.response !== undefined &&
      !isDeepStrictEqual(entry.response, emptyResponse)
    ) {
      const source = entry.response;
      if (
        !object(source) ||
        Object.keys(source).some(
          (key) =>
            !["mode", "raw", "raw_parameter", "raw_schema"].includes(key),
        ) ||
        !["text", "json"].includes(source.mode) ||
        typeof source.raw !== "string" ||
        (source.raw_parameter !== undefined &&
          !isDeepStrictEqual(source.raw_parameter, []))
      )
        throw Error("原版剪贴板的 GraphQL 响应示例超出粘贴范围");
      const schema = source.raw_schema;
      response = {
        format: source.mode === "json" ? "JSON" : "Text",
        body: source.raw,
        ...(schema !== undefined &&
        !isDeepStrictEqual(schema, emptyResponse.raw_schema)
          ? { schema }
          : {}),
      };
    }
    return {
      id: entry.param_id,
      name: entry.name,
      body: prepareGraphQLEdit(editor, {
        query: entry.query,
        ...(entry.variables.trim() ? { variablesSource: entry.variables } : {}),
      }),
      ...(response ? { response } : {}),
    };
  });
  const [{ body, ...active }, ...inactive] = entries;
  return {
    ...editor,
    body,
    ...(hasCache ? { graphqlSchemaCache: cache } : {}),
    graphqlNamedQueries: {
      version: 1,
      activeId: active.id,
      items: [active, ...inactive],
    },
  };
}

export function copyDirectoryClipboard(project, folder) {
  checkProject(project);
  validateResourceFolder(folder);
  const paths = activeAPIFolders(project).filter((path) =>
    within(path, folder),
  );
  if (!paths.length) throw Error("目录已不存在");
  const offset = folder.lastIndexOf("/") + 1;
  const localPath = (path) => path.slice(offset);
  const clipboard = {
    format: directoryClipboardFormat,
    version: 1,
    sourceProjectId: project.id,
    folders: paths.map(localPath),
    folderSettings: {},
  };
  for (const key of folderSettingMaps) {
    const scoped = Object.entries(project.settings?.[key] || {})
      .filter(([path]) => within(path, folder))
      .map(([path, value]) => [localPath(path), value]);
    if (scoped.length)
      clipboard.folderSettings[key] = Object.fromEntries(scoped);
  }
  for (const key of directoryClipboardFields)
    clipboard[key] = entries(project, key)
      .filter((item) => !item.deletedAt && within(item.folder, folder))
      .map(({ folder, ...item }) => ({ ...item, folder: localPath(folder) }));
  copyNativeClipboardInheritance(project, clipboard, folder, localPath);
  const requestIds = new Set(clipboard.requests.map(({ id }) => id));
  const queryEntries = project.literalQueryEditor?.entries.filter(
    ({ requestId }) => requestIds.has(requestId),
  );
  if (queryEntries?.length) clipboard.literalQueryEntries = queryEntries;
  const protocolIds = new Set(
    directoryClipboardProtocolFields.flatMap((key) =>
      clipboard[key].map(({ id }) => id),
    ),
  );
  const protocolSettings = {};
  for (const key of directoryProtocolMaps) {
    const scoped = Object.entries(project.settings?.[key] || {}).filter(
      ([id]) => protocolIds.has(id),
    );
    if (scoped.length) protocolSettings[key] = Object.fromEntries(scoped);
  }
  if (Object.keys(protocolSettings).length)
    clipboard.protocolSettings = protocolSettings;
  const text = JSON.stringify(clipboard);
  if (Buffer.byteLength(text) > maxBytes)
    throw Error("目录剪贴板最多支持 4 MiB，请分目录复制");
  return text;
}

function fromApipost(nodes, project) {
  if (!nodes.length || !nodes.every(isApipostClipboardNode))
    throw Error("剪贴板中暂无目录信息");
  const byId = new Map(nodes.map((node) => [node.target_id, node]));
  if (byId.size !== nodes.length) throw Error("剪贴板中的来源身份重复");
  const layers = new Map();
  const graphQL = new Map();
  const statusId =
    interfaceDefaultStatus(interfaceStatuses(project.settings))?.id || "";
  const foldersByParent = new Map();
  const apis = nodes.map(({ mark_id, tags, ...node }) => {
    if (mark_id && String(mark_id) !== "1")
      throw Error("剪贴板缺少自定义状态定义，请使用完整项目导入");
    if (node.server_id && String(node.server_id) !== "0")
      throw Error("剪贴板缺少关联服务，请使用完整项目导入");
    const request = node.request;
    const parentId = byId.has(node.parent_id) ? node.parent_id : "0";
    if (node.target_type === "doc") {
      const {
        attribute_info,
        is_exampled,
        is_changed,
        has_changed,
        ...document
      } = node;
      if (
        (attribute_info !== undefined &&
          (!attribute_info ||
            typeof attribute_info !== "object" ||
            Object.keys(attribute_info).length)) ||
        tags?.length ||
        is_exampled > 0
      )
        throw Error("原版文档含项目关联属性，请使用完整项目导入");
      return { ...document, project_id: "clipboard", parent_id: parentId };
    }
    if (node.target_type === "folder") {
      layers.set(node.target_id, desktopFolderLayer(request));
      const siblings = foldersByParent.get(parentId) || [];
      siblings.push(node);
      foldersByParent.set(parentId, siblings);
      // Import request-owned definitions only. Parent values remain editable on
      // their original folder and are resolved when a child is executed.
      return { ...node, parent_id: parentId, request: {} };
    }
    if (node.target_type === "graphql") {
      const editor = nativeClipboardGraphQL(request);
      graphQL.set(node.target_id, editor);
      return {
        ...node,
        target_type: "api",
        parent_id: parentId,
        method: editor.method,
        request: {
          ...request,
          body: { mode: editor.bodyType, raw: editor.body, parameter: [] },
        },
      };
    }
    if (isApipostNativeProtocol(node.target_type)) {
      const { children, is_changed, has_changed, server_id, ...protocol } =
        node;
      if (
        children !== undefined &&
        (!Array.isArray(children) || children.length)
      )
        throw Error("剪贴板含嵌套协议资源，请使用完整项目导入");
      if (protocol.target_type === "grpc")
        for (const flag of ["is_force", "is_deleted", "is_conflicted"])
          if (protocol[flag] === -1) delete protocol[flag];
      return { ...protocol, parent_id: parentId, project_id: "clipboard" };
    }
    return { ...node, parent_id: parentId };
  });
  const renamed = new Map();
  for (const siblings of foldersByParent.values()) {
    const names = new Set(siblings.map(({ name }) => name || "未命名目录"));
    const used = new Set();
    for (const node of siblings) {
      const name = node.name || "未命名目录";
      let unique = name;
      for (
        let suffix = 2;
        used.has(unique) || (unique !== name && names.has(unique));
        suffix++
      )
        unique = name + " (" + suffix + ")";
      used.add(unique);
      if (unique !== name) renamed.set(node.target_id, unique);
    }
  }
  for (const node of apis)
    if (renamed.has(node.target_id)) node.name = renamed.get(node.target_id);
  const source = {
    project_id: "clipboard",
    name: "剪贴板",
    global: {},
    models: [],
    samples: [],
    automated_testings: [],
    apis,
  };
  const protocolIds = new Map();
  const nativeProtocols = prepareNativeProtocols(
    {
      ...source,
      apis: apis.map((node) =>
        node.target_type === "folder"
          ? { ...node, request: byId.get(node.target_id).request }
          : node,
      ),
    },
    (kind, sourceId) => {
      const key = JSON.stringify([kind, sourceId]);
      if (!protocolIds.has(key)) protocolIds.set(key, randomUUID());
      return protocolIds.get(key);
    },
    {
      clipboard: (node) => {
        const original = byId.get(node.target_id);
        return {
          statusId: original.mark_id ? statusId : "",
          tags: original.tags,
        };
      },
    },
  );
  const imported = importModernApipost(
    {
      ...source,
      apis: nativeProtocols.nodes.map((node) =>
        node.target_type === "folder" ? { ...node, request: {} } : node,
      ),
    },
    {
      settings: {},
      requests: [],
      documents: [],
      environments: [],
      servers: [],
    },
  );
  const folderDescriptions = {};
  const folderDisplayNames = {};
  const nodesById = new Map(apis.map((node) => [node.target_id, node]));
  const renamedPaths = [];
  const nativeFolderLayers = {};
  for (const node of nativeProtocols.nodes) {
    if (node.target_type !== "folder") continue;
    const names = [node.name || "未命名目录"];
    let parentId = node.parent_id;
    while (parentId !== "0") {
      const parent = nodesById.get(parentId);
      names.unshift(parent.name || "未命名目录");
      parentId = parent.parent_id;
    }
    const path = names.join("/");
    validateResourceFolder(path);
    nativeFolderLayers[path] = layers.get(node.target_id);
    if (node.description) folderDescriptions[path] = node.description;
    if (renamed.has(node.target_id)) {
      folderDisplayNames[path] = byId.get(node.target_id).name || "未命名目录";
      renamedPaths.push(path);
    }
  }
  return {
    folders: imported.folders,
    folderSettings: {
      folderDescriptions,
      ...(renamedPaths.length ? { folderDisplayNames } : {}),
    },
    renamedPaths,
    nativeFolderLayers,
    nativeRequestAuth: Object.fromEntries(
      imported.requests.map((item) => {
        const type = byId.get(item.sourceOperationId.slice("apipost:".length))
          ?.request?.auth?.type;
        return [
          item.id,
          !type
            ? "absent"
            : ["none", "noauth"].includes(type)
              ? "none"
              : type === "inherit"
                ? "inherit"
                : "own",
        ];
      }),
    ),
    requests: imported.requests.map((item) => {
      const node = byId.get(item.sourceOperationId.slice("apipost:".length));
      return {
        ...item,
        ...graphQL.get(node?.target_id),
        statusId: node?.mark_id ? statusId : "",
        tags: node?.tags,
      };
    }),
    documents: imported.documents.map(({ apipostSource, ...document }) => ({
      ...document,
      statusId: byId.get(apipostSource.target_id)?.mark_id ? statusId : "",
    })),
    protocols: nativeProtocols.protocols,
    grpcDefinitions: nativeProtocols.grpc,
    socketioDefinitions: nativeProtocols.socketio,
    protocolSettings: nativeProtocols.protocolSettings,
  };
}

function parseClipboard(text, project) {
  if (typeof text !== "string" || Buffer.byteLength(text) > maxBytes)
    throw Error("目录剪贴板最多支持 4 MiB");
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw Error("剪贴板中暂无目录信息");
  }
  validateResourceJSON(value, maxBytes);
  if (Array.isArray(value)) return fromApipost(value, project);
  if (isApipostClipboardNode(value)) return fromApipost([value], project);
  if (!object(value) || value.format !== directoryClipboardFormat)
    throw Error("剪贴板中暂无目录信息");
  const fields = new Set([
    "format",
    "version",
    "sourceProjectId",
    "folders",
    "folderSettings",
    "literalQueryEntries",
    "protocolSettings",
    "nativeFolderLayers",
    "nativeRequestAuth",
    ...directoryClipboardFields,
  ]);
  if (
    value.version !== 1 ||
    !Array.isArray(value.folders) ||
    !object(value.folderSettings) ||
    Object.keys(value).some((key) => !fields.has(key)) ||
    ["protocolSettings", "nativeFolderLayers", "nativeRequestAuth"].some(
      (key) => value[key] !== undefined && !object(value[key]),
    ) ||
    !directoryClipboardFields.every((key) => Array.isArray(value[key]))
  )
    throw Error("剪贴板中的目录数据格式无效");
  return value;
}

export function pasteDirectoryClipboard(project, folder, text) {
  checkProject(project);
  const active = new Set(activeAPIFolders(project));
  if (folder !== "") {
    validateResourceFolder(folder);
    if (!active.has(folder)) throw Error("目标目录已不存在");
  }
  const occupied = reservedFolderPaths(project);
  const payload = parseClipboard(text, project);
  const paths = new Set(payload.folders);
  if (paths.size !== payload.folders.length)
    throw Error("剪贴板中的目录路径重复");
  const base = folder ? folder + "/" : "";
  const incomingNames = payload.folderSettings.folderDisplayNames;
  if (incomingNames !== undefined) {
    if (!object(incomingNames)) throw Error("剪贴板中的目录名称无效");
    for (const [path, name] of Object.entries(incomingNames)) {
      if (!paths.has(path)) throw Error("剪贴板中的资源目录缺失");
      validateFolderDisplayName(name);
    }
  }
  const rootPaths = new Set();
  for (const path of paths) {
    validateResourceFolder(path);
    const leaf = path.split("/")[0];
    if (!paths.has(leaf)) throw Error("剪贴板中的上级目录缺失");
    rootPaths.add(leaf);
  }
  const rootNames = new Set(
    [...rootPaths].map((path) =>
      folderDisplayName(path, payload.folderSettings),
    ),
  );
  const roots = new Map();
  const renamed = [];
  for (const path of rootPaths) {
    const name = folderDisplayName(path, payload.folderSettings);
    const destination = allocateFolderPath(occupied, folder, name, rootNames);
    if (destination !== base + name) renamed.push(destination);
    occupied.add(destination);
    roots.set(path, destination);
  }
  const rebase = (path) => {
    if (path === "") return folder;
    if (!paths.has(path)) throw Error("剪贴板中的资源目录缺失");
    const root = path.split("/")[0];
    const result = roots.get(root) + path.slice(root.length);
    validateResourceFolder(result);
    return result;
  };
  const services = new Set((project.servers || []).map(({ id }) => id));
  const statuses = interfaceStatuses(project.settings);
  const statusIds = new Set(statuses.map(({ id }) => id));
  const defaultStatus = interfaceDefaultStatus(statuses)?.id || "";
  const checkService = (id) => {
    if (id && !services.has(id)) throw Error("目标项目缺少关联服务，未粘贴");
  };
  const folders = [...paths].map(rebase);
  const folderSettings = {};
  for (const [key, map] of Object.entries(payload.folderSettings)) {
    if (!folderSettingMaps.includes(key) || !object(map))
      throw Error("剪贴板中的目录设置无效");
    if (key === "folderDisplayNames") continue;
    folderSettings[key] = Object.fromEntries(
      Object.entries(map).map(([path, value]) => {
        if (!path) throw Error("剪贴板中的目录设置缺少路径");
        if (key === "folderServices") checkService(value);
        if (key === "folderInheritanceRoots" && value !== true)
          throw Error("剪贴板继承范围无效");
        if (key === "folderDescriptions" && typeof value !== "string")
          throw Error("剪贴板中的目录说明无效");
        return [rebase(path), value];
      }),
    );
  }
  for (const path of paths)
    setFolderDisplayName(
      folderSettings,
      rebase(path),
      folderDisplayName(path, payload.folderSettings),
    );
  if (payload.renamedPaths)
    for (const path of payload.renamedPaths) renamed.push(rebase(path));
  const inheritance = prepareClipboardInheritance(
    project,
    payload,
    folderSettings,
    rebase,
  );
  const added = { folders, renamed };
  const records = {};
  const requestIds = new Map();
  const protocolIds = new Map();
  for (const key of directoryClipboardFields) {
    const items = payload[key].map((item) => {
      if (
        !object(item) ||
        item.deletedAt ||
        item.nativeInheritance ||
        item.nativeMock
      )
        throw Error("剪贴板包含未接入复制的资源或来源绑定");
      if (
        payload.sourceProjectId !== project.id &&
        (item.postmanCollectionId ||
          item.nativeTasks ||
          item.importedNativeTaskSource)
      )
        throw Error("项目绑定的集合或原生任务请使用完整项目导入");
      const { nativeMockRoute, apipostSource, sourceOperationId, ...fields } =
        item;
      const record = {
        ...fields,
        id: randomUUID(),
        folder: rebase(item.folder || ""),
      };
      checkService(record.serviceId);
      if (record.statusId && !statusIds.has(record.statusId))
        record.statusId = defaultStatus;
      if (key === "requests") {
        if (requestIds.has(item.id)) throw Error("剪贴板中的接口身份重复");
        requestIds.set(item.id, record.id);
        inheritance.bindRequest(record, item);
        return normalizeRequest(record);
      }
      if (directoryClipboardProtocolFields.includes(key)) {
        if (protocolIds.has(item.id)) throw Error("剪贴板中的协议身份重复");
        protocolIds.set(item.id, { id: record.id, key, type: record.type });
      }
      if (key === "documents") validateResourceDocument(record);
      return record;
    });
    records[key] = items;
    added[key] = items.map(({ id }) => id);
  }
  if (
    !folders.length &&
    !directoryClipboardFields.some((key) => added[key].length)
  )
    throw Error("剪贴板中暂无目录信息");
  const queryEntries = payload.literalQueryEntries ?? [];
  if (!Array.isArray(queryEntries)) throw Error("剪贴板中的查询编辑状态无效");
  const copiedQueries = queryEntries.map((entry) => {
    const requestId = requestIds.get(entry?.requestId);
    if (!requestId) throw Error("剪贴板中的查询编辑状态缺少接口");
    return { ...entry, requestId };
  });
  const protocolSettings = {};
  for (const [key, values] of Object.entries(payload.protocolSettings || {})) {
    if (!directoryProtocolMaps.includes(key) || !object(values))
      throw Error("剪贴板中的协议编辑设置无效");
    protocolSettings[key] = Object.fromEntries(
      Object.entries(values).map(([sourceId, fields]) => {
        const target = protocolIds.get(sourceId);
        if (!target || !object(fields))
          throw Error("剪贴板中的协议编辑设置缺少定义");
        const { id } = target;
        if (key === "wireTabEditors") {
          if (target.key === "grpcDefinitions")
            validateExtendedProtocolEditor("grpc", fields);
          if (target.key === "socketioDefinitions")
            validateExtendedProtocolEditor("socketio", fields);
          return [id, fields];
        }
        if (target.key !== "protocols" || target.type !== "tcp")
          throw Error("剪贴板中的 TCP 编辑设置缺少连接定义");
        if (!fields.parentId) return [id, fields];
        const parent = protocolIds.get(fields.parentId);
        if (parent?.key !== "protocols" || parent.type !== "tcp")
          throw Error("请同时复制 TCP 方法所属的连接目录");
        return [id, { ...fields, parentId: parent.id }];
      }),
    );
  }
  for (const [key, items] of Object.entries(records)) {
    if (!items.length) continue;
    directoryClipboardField(project, key)[key] = [
      ...entries(project, key),
      ...items,
    ];
  }
  project.folders = [...(project.folders || []), ...folders];
  for (const [key, map] of Object.entries(folderSettings))
    project.settings[key] = { ...project.settings[key], ...map };
  for (const [key, map] of Object.entries(protocolSettings))
    project.settings[key] = { ...project.settings[key], ...map };
  if (copiedQueries.length)
    project.literalQueryEditor = {
      version: 1,
      projectId: project.id,
      entries: [
        ...(project.literalQueryEditor?.entries || []),
        ...copiedQueries,
      ],
    };
  inheritance.finish();
  return added;
}
