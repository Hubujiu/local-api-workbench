import { literalQueryEffectiveURL } from "./literal-query-rows.js";

const unsafeRaw = /[^\x21-\x7e]|[\\{}<>"`']|%(?![\da-f]{2})/i;
const incompatible = [
  "nativeInheritance",
  "nativeTasks",
  "nativeMock",
  "nativeMockRoute",
  "importedNativeTaskSource",
  "importedScriptTasks",
  "postmanCollectionId",
  "postmanRawBody",
  "graphqlEditorVersion",
  "graphqlVariableTemplate",
  "scriptURLRuntime",
  "openapiExampleBindingsVersion",
  "openapiExampleSources",
];

export function inspectDebugURLQuery(raw) {
  if (typeof raw !== "string") return null;
  const fragmentAt = raw.indexOf("#");
  const head = fragmentAt < 0 ? raw : raw.slice(0, fragmentAt);
  const queryAt = head.indexOf("?");
  if (queryAt < 0) return null;
  const suffix = head.slice(queryAt + 1);
  if (
    !/^https?:\/\/[^/?#@]+(?:[/?]|$)/i.test(head) ||
    head.length > 65536 ||
    unsafeRaw.test(head) ||
    /[{}]/.test(raw) ||
    !suffix
  )
    return { opaque: true };
  try {
    const url = new URL(raw);
    if (url.username || url.password || url.search !== "?" + suffix)
      return { opaque: true };
  } catch {
    return { opaque: true };
  }
  const tokens = suffix.split("&");
  if (
    tokens.length > 1000 ||
    tokens.some((token) => !token || token.startsWith("="))
  )
    return { opaque: true };
  return {
    start: queryAt + 1,
    end: head.length,
    rows: tokens.map((token) => {
      const eq = token.indexOf("=");
      return eq < 0
        ? { key: token, value: "", equals: false }
        : { key: token.slice(0, eq), value: token.slice(eq + 1), equals: true };
    }),
    tokens,
  };
}

export function canEditDebugURLQuery(project, request) {
  return Boolean(
    request?.query &&
      !project?.settings?.nativeInheritance &&
      !request.sourceOperationId &&
      !request.importNotes?.length &&
      !Object.keys(request.openapiOperation || {}).length &&
      !request.serviceId &&
      !project?.settings?.folderServices?.[request.folder] &&
      !request.serviceSnapshot &&
      !request.parametersSnapshot &&
      request.scriptURLMode !== "sdk" &&
      !request.query.some((row) =>
        [
          "querySerialization",
          "queryObjectSerialization",
          "reservedQuerySerialization",
        ].some((key) => Object.hasOwn(row || {}, key)),
      ) &&
      incompatible.every((key) => request[key] === undefined),
  );
}

export function changeDebugURLQueryValue(raw, index, value) {
  const parsed = inspectDebugURLQuery(raw);
  const row = parsed?.rows?.[index];
  if (!Number.isInteger(index) || !row || typeof value !== "string")
    return null;
  if (value === row.value) return raw;
  if (unsafeRaw.test(value) || /[&#]/.test(value) || value.length > 65536)
    return null;
  const next = parsed.tokens.slice();
  next[index] = row.key + "=" + value;
  const updated =
    raw.slice(0, parsed.start) + next.join("&") + raw.slice(parsed.end);
  return inspectDebugURLQuery(updated)?.rows ? updated : null;
}

export function debugURLQueryBlankState(parsed) {
  const blank = parsed?.rows?.filter((row) => row.value === "") || [];
  if (!blank.length) return null;
  if (blank.every((row) => row.equals)) return "true";
  return blank.some((row) => row.equals) ? "mixed" : "false";
}

export function setDebugURLQueryBlankEquality(raw, equals) {
  const parsed = inspectDebugURLQuery(raw);
  if (!parsed?.rows || typeof equals !== "boolean") return null;
  if (debugURLQueryBlankState(parsed) === null) return raw;
  const next = parsed.rows.map((row, index) =>
    row.value === "" ? row.key + (equals ? "=" : "") : parsed.tokens[index],
  );
  const updated =
    raw.slice(0, parsed.start) + next.join("&") + raw.slice(parsed.end);
  return inspectDebugURLQuery(updated)?.rows ? updated : null;
}

function storedRows(project, request) {
  const saved = project?.literalQueryEditor;
  if (saved?.version !== 1 || saved.projectId !== project.id) return undefined;
  return saved.entries.find((entry) => entry.requestId === request.id);
}

function editorAfterUpdate(project, request, rows, effectiveURL = request.url) {
  const entries = (project.literalQueryEditor?.entries || []).filter(
    (entry) => entry.requestId !== request.id,
  );
  if (rows?.some((row) => !row.enabled))
    entries.push({ requestId: request.id, effectiveURL, rows });
  return { version: 1, projectId: project.id, entries };
}

export function expireLiteralURLQueryRows(project, request) {
  if (!project || !request) return false;
  const entry = storedRows(project, request);
  if (
    !entry ||
    (entry.effectiveURL === request.url &&
      canEditDebugURLQuery(project, request))
  )
    return false;
  project.literalQueryEditor = editorAfterUpdate(project, request);
  return true;
}

export function pruneLiteralURLQueryRows(project) {
  for (const request of project.requests)
    expireLiteralURLQueryRows(project, request);
  const entries = project.literalQueryEditor?.entries;
  if (!entries) return;
  const ids = new Set(project.requests.map(({ id }) => id));
  project.literalQueryEditor.entries = entries.filter((entry) =>
    ids.has(entry.requestId),
  );
}

export function projectedRows(project, request) {
  const entry = storedRows(project, request);
  if (
    entry?.effectiveURL === request.url &&
    canEditDebugURLQuery(project, request)
  ) {
    const parsed = inspectDebugURLQuery(
      literalQueryEffectiveURL(request.url, entry.rows, true),
    );
    if (parsed?.rows?.length === entry.rows.length)
      return {
        entry,
        rows: parsed.rows.map((row, i) => ({ ...row, ...entry.rows[i] })),
      };
  }
  const parsed = inspectDebugURLQuery(request.url);
  if (!parsed?.rows) return parsed;
  return {
    rows: parsed.rows.map((row, i) => ({
      ...row,
      token: parsed.tokens[i],
      enabled: true,
    })),
  };
}

export function prepareLiteralQueryRows(project, request, rows) {
  const url = literalQueryEffectiveURL(request.url, rows);
  const full = literalQueryEffectiveURL(request.url, rows, true);
  if (!inspectDebugURLQuery(full)?.rows) return null;
  if (!storedRows(project, request) && rows.every((row) => row.enabled))
    return { url };
  const editor = editorAfterUpdate(project, request, rows, url);
  if (
    editor.entries.length > 100 ||
    new TextEncoder().encode(JSON.stringify(editor)).length > 1024 * 1024
  )
    throw Error("未启用的 URL 查询项超过项目保留上限，本次未应用。");
  return { url, editor };
}
