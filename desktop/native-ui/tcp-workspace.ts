import { signal } from "nsh";
import { wireTabTitles } from "../../public/protocol-tab-model.js";
import type { RecordData } from "./workspace";

export type TCPMetadata = { parentId?: string; description?: string };
export type TCPParentDraft = {
  id: string;
  definition: () => RecordData;
  details: () => TCPMetadata;
  timeout: () => string;
  persisted: () => boolean;
  busy: () => boolean;
  accept: (before: RecordData, saved: RecordData) => void;
};

export const tcpCompletionChoices = [
  { value: "first-data", label: "收到数据" },
  { value: "end", label: "等待服务端关闭" },
  { value: "delimiter", label: "收到指定分隔符" },
];

export function createTCPWorkspace(
  definition: RecordData,
  persisted: boolean,
  metadata?: TCPMetadata,
  parent?: TCPParentDraft,
) {
  const parentId = metadata?.parentId || parent?.id || "";
  const method = !!parentId || (persisted && !metadata);
  const description = signal(metadata?.description || "");
  return {
    method,
    parentId,
    parent,
    description,
    persisted: signal(persisted),
    timeout: signal(String((definition.duration ?? 10000) / 1000)),
    details: (): TCPMetadata =>
      parentId ? { parentId } : { description: description() },
  };
}

export function tcpDefinition(
  fields: RecordData,
  timeout: string,
  method: boolean,
): RecordData {
  const url = fields.url.trim();
  const port = Number(fields.port);
  const duration = Math.round(Number(timeout) * 1000);
  if (
    !url ||
    /[\s/]/.test(url) ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  )
    throw Error("TCP连接地址或端口无效");
  if (!Number.isInteger(duration) || duration < 100 || duration > 30000)
    throw Error("连接超时须为 0.1 至 30 秒");
  const { delimiterHex, ...definition } = fields;
  const completion = fields.completion || "end";
  if (
    completion === "delimiter" &&
    (typeof delimiterHex !== "string" ||
      !/^(?:[0-9a-fA-F]{2}){1,64}$/.test(delimiterHex))
  )
    throw Error("TCP 结束标记须为1至64字节的完整十六进制文本");
  return {
    ...definition,
    url,
    port,
    duration,
    name: fields.name.trim() || wireTabTitles[method ? "tcp-method" : "tcp"],
    completion,
    ...(completion === "delimiter"
      ? { delimiterHex: delimiterHex.toLowerCase() }
      : {}),
  };
}
