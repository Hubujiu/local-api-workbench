import { isDeepStrictEqual } from "node:util";
import { normalizeProtocol } from "./protocol-definitions.mjs";
import { normalizeGrpcDefinition } from "./grpc.mjs";
import { normalizeSocketIODefinition } from "./socketio.mjs";
import { validateExtendedProtocolEditor } from "./protocol-message-editors.mjs";

const maps = ["wireTabEditors", "tcpWorkspaces"];
const plain = (item) =>
  item && typeof item === "object" && !Array.isArray(item);
const extended = { grpc: "grpcDefinitions", socketio: "socketioDefinitions" };

export function protocolTrashMembers(project) {
  return [
    ...(project.protocols || []).map((definition) => ({
      kind: definition.type,
      definition,
    })),
    ...Object.entries(extended).flatMap(([kind, key]) =>
      (project.settings?.[key] || []).map((definition) => ({
        kind,
        definition,
      })),
    ),
  ];
}

export function validateTrashedProtocol(entry) {
  if (
    !plain(entry) ||
    Object.keys(entry).some(
      (key) => !["kind", "definition", ...maps].includes(key),
    ) ||
    !plain(entry.definition) ||
    !entry.definition.id ||
    maps.some((key) => entry[key] !== undefined && !plain(entry[key]))
  )
    throw Error("协议回收快照无效");
  const { kind, definition } = entry;
  const normalize =
    kind === "grpc"
      ? normalizeGrpcDefinition
      : kind === "socketio"
        ? normalizeSocketIODefinition
        : normalizeProtocol;
  if (normalize === normalizeProtocol && kind !== definition.type)
    throw Error("回收协议类型不匹配");
  if (Object.hasOwn(extended, kind))
    validateExtendedProtocolEditor(kind, entry.wireTabEditors);
  if (
    !isDeepStrictEqual(
      JSON.parse(JSON.stringify(normalize(definition))),
      definition,
    )
  )
    throw Error("协议回收快照与已保存定义不一致");
}

export function takeProtocolTrash(project, entries, chosen) {
  const selected = new Set(chosen);
  const parents = new Set(
    entries
      .filter(
        ({ kind, definition }) =>
          kind === "tcp" &&
          chosen.has(definition.id) &&
          !project.settings?.tcpWorkspaces?.[definition.id]?.parentId,
      )
      .map(({ definition }) => definition.id),
  );
  for (const { kind, definition } of entries) {
    const parent = project.settings?.tcpWorkspaces?.[definition.id]?.parentId;
    if (kind === "tcp" && parents.has(parent)) selected.add(definition.id);
  }
  const removed = entries.filter(({ definition }) =>
    selected.has(definition.id),
  );
  if (!removed.length) return [];
  const sources = project.settings?.apipostProtocolSources || [];
  if (
    sources.some((source) => {
      const prefix = source?.id?.split("-protocol-source-")[0];
      return (
        prefix?.startsWith("apipost-") &&
        removed.some(({ definition }) => definition.id.startsWith(prefix + "-"))
      );
    })
  )
    throw Error("关联原版协议来源的定义需要随项目结构更新");
  for (const entry of removed) {
    const { definition } = entry;
    for (const key of maps) {
      const map = project.settings?.[key];
      if (map && Object.hasOwn(map, definition.id)) {
        entry[key] = map[definition.id];
        delete map[definition.id];
      }
    }
  }
  project.protocols = (project.protocols || []).filter(
    (item) => !selected.has(item.id),
  );
  for (const key of Object.values(extended))
    if (project.settings?.[key])
      project.settings[key] = project.settings[key].filter(
        (item) => !selected.has(item.id),
      );
  return structuredClone(removed);
}

export function putProtocolTrash(project, entries) {
  for (const { kind, definition, ...metadata } of entries) {
    const key = extended[kind];
    const list = key
      ? (project.settings[key] ??= [])
      : (project.protocols ??= []);
    list.push(structuredClone(definition));
    for (const [map, value] of Object.entries(metadata)) {
      project.settings[map] ??= {};
      if (Object.hasOwn(project.settings[map], definition.id))
        throw Error("协议编辑信息的原槽位已被占用");
      Object.defineProperty(project.settings[map], definition.id, {
        value: structuredClone(value),
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }
  }
}
