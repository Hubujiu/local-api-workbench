import { signal } from "nsh";
import { wireMessage } from "../../public/protocol-tab-model.js";
import { wireHTTPHeaders, wireHTTPURL } from "../../public/wire-http-model.js";
import type { RecordData } from "./workspace";

export const websocketFormats = ["Text", "JSON", "Hex", "Base64"] as const;
export type WebSocketMessage = { name: string; format: string; body: string };

export type WebSocketFields = {
  headers: string;
  query: string;
  cookies: string;
  subprotocols: string;
};

function initialMessage(source: unknown): WebSocketMessage {
  if (source && typeof source === "object") {
    const body = source as RecordData;
    const format =
      body.encoding === "hex"
        ? "Hex"
        : body.encoding === "base64"
          ? "Base64"
          : "Text";
    return {
      name: "消息",
      format,
      body:
        format === "Text"
          ? JSON.stringify(source, null, 2)
          : String(body.data ?? ""),
    };
  }
  return { name: "消息", format: "Text", body: String(source ?? "") };
}

export function createWebSocketRequest(
  definition: RecordData,
  editor?: RecordData,
) {
  const messages = Array.isArray(editor?.messages)
    ? editor.messages.filter(
        (entry: RecordData) =>
          entry &&
          typeof entry.name === "string" &&
          typeof entry.body === "string" &&
          typeof entry.format === "string",
      )
    : [];
  return {
    panel: signal("message"),
    response: signal("result"),
    actual: signal<RecordData | null>(null),
    operation: signal<"start" | "stop" | "">(""),
    refreshError: signal(""),
    activeMessage: signal(0),
    messages: signal<WebSocketMessage[]>(
      messages.length ? messages : [initialMessage(definition.message)],
    ),
    fields: signal<WebSocketFields>({
      headers: "",
      query: "",
      cookies: "",
      subprotocols:
        typeof editor?.subprotocols === "string" ? editor.subprotocols : "",
    }),
  };
}

export function websocketDefinition(
  draft: RecordData,
  fields: WebSocketFields,
  messages: WebSocketMessage[],
): RecordData {
  const { message, ...original } = draft;
  const first = messages[0];
  const stored = initialMessage(message);
  const existing =
    message !== undefined &&
    stored.body === first.body &&
    stored.format === first.format;
  return {
    ...original,
    url:
      draft.templateMode === "variables" && !fields.query.trim()
        ? draft.url.trim()
        : wireHTTPURL({ ...fields, address: draft.url }, "websocket"),
    ...(existing
      ? { message }
      : messages.some((entry) => entry.body)
        ? { message: wireMessage(first) }
        : {}),
  };
}

export function websocketSessionInput(
  definition: RecordData,
  fields: WebSocketFields,
  persisted: boolean,
  environmentId: string,
) {
  const headers = wireHTTPHeaders(fields, definition.handshake);
  const target: RecordData = persisted
    ? { definitionId: definition.id }
    : {
        type: "websocket",
        url:
          definition.templateMode === "variables" && !fields.query.trim()
            ? definition.url.trim()
            : wireHTTPURL({ ...fields, address: definition.url }, "websocket"),
        templateMode: definition.templateMode,
      };
  if (Object.keys(headers).length) target.headers = headers;
  if (fields.subprotocols.trim())
    target.protocols = fields.subprotocols
      .split(",")
      .map((entry) => entry.trim());
  if (definition.templateMode === "variables")
    target.environmentId = environmentId;
  return target;
}
