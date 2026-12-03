import { signal } from "nsh";
import { wireMessage, wireTabTitles } from "../../public/protocol-tab-model.js";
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

export const tcpMessageFormats = [
  { value: "XML", label: "raw · XML" },
  { value: "Text", label: "raw · Text" },
  { value: "JSON", label: "raw · JSON" },
  { value: "Hex", label: "raw · Hex" },
  { value: "Base64", label: "raw · Base64" },
  { value: "fixed", label: "定长报文" },
  { value: "delimited", label: "分隔符报文" },
  { value: "iso8583", label: "ISO 8583" },
];

function messageDraft(message: unknown, preferred?: string) {
  if (message && typeof message === "object" && !Array.isArray(message)) {
    const { format, fields, encoding, data, ...options } =
      message as RecordData;
    if (format === "fixed")
      return { format, body: JSON.stringify(fields, null, 2) };
    if (format === "delimited" || format === "iso8583")
      return {
        format,
        body: JSON.stringify(
          { ...(fields === undefined ? {} : { fields }), ...options },
          null,
          2,
        ),
      };
    if (encoding === "hex" || encoding === "base64")
      return {
        format: encoding === "hex" ? "Hex" : "Base64",
        body: String(data || ""),
      };
    return { format: "Text", body: String(data || "") };
  }
  return {
    format: preferred === "Text" || preferred === "JSON" ? preferred : "XML",
    body: typeof message === "string" ? message : "",
  };
}

export function createTCPWorkspace(
  definition: RecordData,
  persisted: boolean,
  metadata?: TCPMetadata,
  parent?: TCPParentDraft,
  editor?: RecordData,
) {
  const parentId = metadata?.parentId || parent?.id || "";
  const method = !!parentId || (persisted && !metadata);
  const description = signal(metadata?.description || "");
  const originalMessage = messageDraft(
    definition.message,
    editor?.messageFormat,
  );
  const message = signal(originalMessage);
  return {
    method,
    parentId,
    parent,
    description,
    persisted: signal(persisted),
    timeout: signal(String((definition.duration ?? 10000) / 1000)),
    panel: signal("message"),
    response: signal("result"),
    actual: signal<RecordData | null>(null),
    run: signal(""),
    stopping: signal(false),
    elapsed: signal<number | undefined>(undefined),
    message,
    payload() {
      const draft = message();
      return draft.body === originalMessage.body &&
        draft.format === originalMessage.format
        ? definition.message
        : wireMessage(draft);
    },
    before: typeof editor?.before === "string" ? editor.before : "",
    after: signal(typeof editor?.after === "string" ? editor.after : ""),
    examples: signal<string[]>(
      Array.isArray(editor?.examples)
        ? editor.examples.filter((item: unknown) => typeof item === "string")
        : [],
    ),
    details: (): TCPMetadata =>
      parentId ? { parentId } : { description: description() },
  };
}

export function tcpScripts(before: string, after: string) {
  if (before.length > 100000 || after.length > 100000)
    throw Error("协议脚本最多支持 100000 字符");
  return before.trim() || after.trim()
    ? { version: 1, before, after }
    : undefined;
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
