import { copyProjectData } from "./project-data-copy.js";
import { validateMockResponse } from "./response-example.js";
import { isJsonResponseType, isResponseMediaType } from "./response-media.js";

const encoder = new TextEncoder();
const bodyLimit = 8 * 1024 * 1024;
const editableLimit = 256 * 1024;
const presets = [
  { key: "success", name: "成功", status: 200 },
  { key: "failure", name: "失败", status: 404 },
];

export function ordinaryExampleDraft(request) {
  return Boolean(
    request &&
      !(
        typeof request.sourceOperationId === "string" &&
        /^apipost(?:-sample)?:/i.test(request.sourceOperationId)
      ) &&
      [
        "graphqlEditorVersion",
        "graphqlVariableTemplate",
        "openapiExampleBindingsVersion",
        "openapiExampleSources",
        "nativeInheritance",
        "nativeMock",
        "nativeMockRoute",
        "nativeTasks",
        "importedNativeTaskSource",
        "importedScriptTasks",
        "postmanCollectionId",
      ].every((key) => request[key] === undefined),
  );
}

export function debugExampleChoices(request, selected) {
  const actual = request.examples.map((row, index) => ({
    key: String(index),
    row,
    name: row?.name || String(row?.status ?? "") || "未命名",
  }));
  const choices = [
    ...actual,
    ...(ordinaryExampleDraft(request)
      ? presets.filter(
          ({ status, key }) =>
            selected === key ||
            !actual.some(
              ({ row }) =>
                Math.floor(row?.status / 100) === Math.floor(status / 100),
            ),
        )
      : []),
  ];
  return {
    choices,
    current:
      choices.find((choice) =>
        typeof selected === "string"
          ? choice.key === selected && !choice.row
          : choice.row === selected && selected !== undefined,
      ) || choices[0],
  };
}

// The selected slot is independent of the status of the received response.
export function captureAfterSendExample(request, choice, result) {
  const preset = presets.find((item) => item.key === choice);
  if (
    !preset ||
    !ordinaryExampleDraft(request) ||
    !Number.isInteger(result?.status) ||
    result.status < 100 ||
    result.status > 599 ||
    result.error ||
    result.codecError ||
    result.rawBodyBase64 !== undefined ||
    typeof result.body !== "string"
  )
    return false;
  const row = request.examples.find((item) => item.name === preset.name);
  if (!row && request.examples.length >= 1000)
    throw Error("每个接口响应示例最多1000项");
  if (row?.body === result.body) return false;
  const media = result.headers?.["content-type"];
  const next = row
    ? { ...row, body: result.body }
    : {
        name: preset.name,
        status: preset.status,
        body: result.body,
        headers: {
          "content-type":
            typeof media === "string" && /^[\x20-\x7e]{1,512}$/.test(media)
              ? media
              : "text/plain",
        },
      };
  validateMockResponse(next, { allowInformational: true });
  budget(request, next, row);
  if (row) row.body = result.body;
  else request.examples.push(next);
  return true;
}

export function editableDebugExamplePreset(request, key) {
  return (
    ordinaryExampleDraft(request) &&
    request.examples.length < 1000 &&
    presets.some((preset) => preset.key === key)
  );
}

export function editableMedia(row) {
  const contentTypes = Object.entries(row?.headers || {}).filter(
    ([key]) => key.toLowerCase() === "content-type",
  );
  if (contentTypes.length > 1) return "";
  const type = contentTypes.length ? contentTypes[0][1] : "application/json";
  if (isJsonResponseType(type)) return "json";
  if (
    isResponseMediaType(type) &&
    type.split(";")[0].trim().toLowerCase() === "text/plain"
  )
    return "text";
  return "";
}

export function editableDebugExample(request, row) {
  if (
    !ordinaryExampleDraft(request) ||
    !row ||
    Object.keys(row).some(
      (key) => !["name", "status", "body", "headers", "delayMs"].includes(key),
    ) ||
    typeof row.body !== "string" ||
    encoder.encode(row.body).length > editableLimit ||
    !editableMedia(row)
  )
    return false;
  try {
    validateMockResponse(row, { allowInformational: true });
    return true;
  } catch {
    return false;
  }
}

function budget(request, value, existing) {
  if (request.examples.length + Number(!existing) > 1000)
    throw Error("每个接口响应示例最多1000项");
  let bytes = encoder.encode(value.body).length;
  for (const row of request.examples)
    if (row !== existing && typeof row?.body === "string")
      bytes += encoder.encode(row.body).length;
  if (bytes > bodyLimit) throw Error("每个接口响应示例正文合计最多8MiB");
}

export function validateDebugExampleBody(request, row, body) {
  if (encoder.encode(body).length > editableLimit)
    throw Error("行内编辑正文最多256KiB；请在 Mock 页编辑更大的示例");
  const next = { ...row, body };
  validateMockResponse(next, { allowInformational: true });
  if (editableMedia(row) === "json")
    try {
      JSON.parse(body);
    } catch {
      throw Error("JSON 响应示例正文无效");
    }
  budget(request, next, row);
}

export function prepareDebugExampleMetadata(request, row, name, rawStatus) {
  if (
    !ordinaryExampleDraft(request) ||
    (row && !editableDebugExample(request, row))
  )
    throw Error("此示例仅供查看；请使用对应的响应定义或 Mock 编辑器");
  if (typeof name !== "string" || !name.trim() || name.length > 8192)
    throw Error("请输入非空示例名称（最多8192字符）");
  const status = /^\d{3}$/u.test(rawStatus) ? Number(rawStatus) : NaN;
  const next = row
    ? { ...row, name, status }
    : { name, status, body: "", headers: { "content-type": "text/plain" } };
  validateMockResponse(next, { allowInformational: true });
  budget(request, next, row);
  return next;
}

export function createDebugExampleDrafts() {
  const invalid = new WeakMap();
  const implicit = new WeakMap();
  const cleanLineage = new WeakMap();
  const pinned = new WeakSet();
  return {
    soleImplicitEdit(owner, row, version, dirty) {
      if (!implicit.has(row) || pinned.has(row)) return false;
      const lineage = cleanLineage.get(row);
      return (
        !dirty || (lineage?.owner === owner && lineage.version === version)
      );
    },
    rememberSoleEdit(owner, row, version) {
      cleanLineage.set(row, { owner, version });
    },
    pinSave(owner, snapshot) {
      const captured = [];
      for (const [requestIndex, request] of owner.requests.entries())
        for (const [rowIndex, row] of (request.examples || []).entries())
          if (implicit.has(row)) {
            const example = copyProjectData(
              snapshot.requests[requestIndex].examples[rowIndex],
            );
            captured.push({ id: request.id, rowIndex, row, example });
            pinned.add(row);
          }
      return {
        confirm(saved) {
          if (!captured.length) return;
          const byId = new Map(
            saved.requests.map((request) => [request.id, request]),
          );
          for (const { id, rowIndex, example } of captured) {
            const confirmed = byId.get(id)?.examples?.[rowIndex];
            if (
              !confirmed ||
              confirmed.name !== example.name ||
              confirmed.status !== example.status ||
              confirmed.body !== example.body ||
              confirmed.headers?.["content-type"] !==
                example.headers["content-type"]
            )
              throw Error("响应示例保存回执不完整或不匹配");
          }
          for (const { row } of captured) {
            pinned.delete(row);
            cleanLineage.delete(row);
            implicit.delete(row);
          }
        },
        reject() {
          for (const { row } of captured) pinned.delete(row);
        },
      };
    },
    implicitPreset(row) {
      return implicit.get(row);
    },
    materializePreset(request, key, body) {
      if (!body.trim() || !editableDebugExamplePreset(request, key)) return;
      const preset = presets.find((item) => item.key === key);
      const row = prepareDebugExampleMetadata(
        request,
        undefined,
        preset.name,
        String(preset.status),
      );
      request.examples.push(row);
      implicit.set(row, key);
      return row;
    },
    keepExample(row) {
      implicit.delete(row);
      cleanLineage.delete(row);
    },
    returnToPreset(request, row, body) {
      const key = implicit.get(row);
      const index = request.examples.indexOf(row);
      if (!key || index < 0 || pinned.has(row) || body.trim()) return;
      request.examples.splice(index, 1);
      implicit.delete(row);
      cleanLineage.delete(row);
      invalid.delete(row);
      return key;
    },
    read: (row) => invalid.get(row),
    assertReplaceable(row) {
      if (invalid.has(row))
        throw Error("请返回调试的响应示例，修正或撤回该示例的无效正文后再编辑");
    },
    clear: (row) => invalid.delete(row),
    pending: (requests) =>
      requests.some((request) =>
        request.examples?.some((row) => invalid.has(row)),
      ),
    edit(request, row, body) {
      try {
        validateDebugExampleBody(request, row, body);
        row.body = body;
        invalid.delete(row);
      } catch (error) {
        invalid.set(row, { body, message: error.message });
      }
    },
  };
}
