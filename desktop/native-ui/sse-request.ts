import { signal } from "nsh";
import {
  sseBodyInput,
  sseBodySource,
  wireHTTPHeaders,
  wireHTTPURL,
} from "../../public/wire-http-model.js";
import type { RecordData } from "./workspace";

export type SSEFields = {
  headers: string;
  query: string;
  path: string;
  cookies: string;
  authType: string;
  authValue: string;
  bodyType: string;
  body: string;
  before: string;
  after: string;
};

export function createSSERequest(definition: RecordData, editor?: RecordData) {
  const bodyType =
    definition.bodyType ?? (definition.body === undefined ? "none" : "text");
  return {
    panel: signal("body"),
    response: signal("result"),
    selectedEvent: signal(""),
    aggregate: signal(false),
    actual: signal<RecordData | null>(null),
    operation: signal<"start" | "stop" | "">(""),
    refreshError: signal(""),
    examples: signal<string[]>(
      Array.isArray(editor?.examples)
        ? editor.examples.filter((item: unknown) => typeof item === "string")
        : [],
    ),
    draft: signal<SSEFields>({
      headers: "",
      query: "",
      path: "",
      cookies: "",
      authType: "none",
      authValue: "",
      bodyType,
      body: sseBodySource(bodyType, definition.body),
      before: typeof editor?.before === "string" ? editor.before : "",
      after: typeof editor?.after === "string" ? editor.after : "",
    }),
  };
}

export function sseDefinition(
  draft: RecordData,
  fields: SSEFields,
): RecordData {
  const method = draft.method || "GET";
  const previousType =
    draft.bodyType ?? (draft.body === undefined ? "none" : "text");
  const preserved =
    previousType === fields.bodyType &&
    sseBodySource(previousType, draft.body) === fields.body
      ? draft.body
      : undefined;
  const { body, bodyType, ...original } = draft;
  const payload = sseBodyInput(
    { method, body: fields.body, bodyType: fields.bodyType },
    preserved,
  );
  if (
    payload.body !== undefined &&
    new TextEncoder().encode(payload.body).length > 65536
  )
    throw Error("事件流正文最多支持 64 KiB");
  return {
    ...original,
    ...payload,
    url:
      draft.templateMode === "variables" &&
      !fields.query.trim() &&
      !fields.path.trim()
        ? draft.url.trim()
        : wireHTTPURL({ ...fields, address: draft.url }, "sse"),
  };
}

export function sseScripts(fields: Pick<SSEFields, "before" | "after">) {
  const { before, after } = fields;
  if (before.length > 100000 || after.length > 100000)
    throw Error("协议脚本最多支持 100000 字符");
  return before.trim() || after.trim()
    ? { version: 1, before, after }
    : undefined;
}

export function sseSessionInput(
  definition: RecordData,
  fields: SSEFields,
  persisted: boolean,
  environmentId: string,
) {
  const headers = wireHTTPHeaders(fields, definition.handshake);
  const protocolScripts = sseScripts(fields);
  const input: RecordData = persisted ? { definitionId: definition.id } : {};
  if (!persisted) {
    const { type, url, method, body, bodyType, templateMode } = sseDefinition(
      definition,
      fields,
    );
    Object.assign(input, { type, url, method, body, bodyType, templateMode });
  }
  if (Object.keys(headers).length) input.headers = headers;
  if (protocolScripts) input.protocolScripts = protocolScripts;
  if (definition.templateMode === "variables")
    input.environmentId = environmentId;
  return input;
}
