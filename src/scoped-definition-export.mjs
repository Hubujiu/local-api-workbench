import { directoryOpenAPIVersion } from "./directory-openapi-version.mjs";
import { exportDirectoryProtocols } from "./directory-protocol-export.mjs";
import {
  exportPostmanDefinition,
  POSTMAN_DEFINITION_FORMAT,
} from "./postman-definition-export.mjs";
import { types } from "node:util";
import { createHash } from "node:crypto";
import { prepareDefinitionExportScope } from "./definition-export-scope.mjs";
import { projectHistoryProjection } from "./request-definition-history.mjs";
import { exportApipost } from "./apipost-export.mjs";
import { exportApipostDirectory } from "./apipost-directory-export.mjs";
import { exportOpenAPI } from "./core.mjs";
import {
  MCP_PROJECT_DOCUMENT_BYTES,
  MCP_PROJECT_FRAME_BYTES,
} from "./mcp-project-interchange.mjs";

export const SCOPED_EXPORT_ARGUMENT_BYTES = 2 * 1024 * 1024;
const formats = ["apipost", "apipost-directory", POSTMAN_DEFINITION_FORMAT];
const safeErrors = new WeakMap();
const fail = (message) => {
  const error = Error("选择导出：" + message);
  safeErrors.set(error, error.message);
  throw error;
};
export function scopedExportErrorMessage(error) {
  return safeErrors.get(error) || "选择导出失败或当前授权已取消；未返回文档";
}
const plain = (value) =>
  value && typeof value === "object" && !Array.isArray(value);

// This projection must precede *any* argument traversal in direct MCP calls.
// Reusing the descriptor-safe JSON mechanism does not apply history quotas.
export function scopedExportArguments(
  input,
  { exporting = false, mcp = false, allowOpenAPI = false } = {},
) {
  let value;
  try {
    value = projectHistoryProjection(input, {
      maxBytes: SCOPED_EXPORT_ARGUMENT_BYTES,
      maxDepth: 16,
      maxNodes: 100000,
    });
  } catch {
    fail("参数必须为有界普通 JSON 数据，不能含代理、访问器或环");
  }
  if (!plain(value)) fail("参数必须为对象");
  const allowed = new Set([
    "format",
    "selection",
    "modelNameMode",
    "databaseMode",
    ...(mcp ? ["projectId"] : []),
    ...(exporting
      ? ["configRevision", "scopeDigest", "acceptedDependencies"]
      : []),
  ]);
  if (Object.keys(value).some((key) => !allowed.has(key))) fail("未知参数");
  const openAPI =
    allowOpenAPI && ["openapi", "openapi31", "swagger2"].includes(value.format);
  if (!formats.includes(value.format) && !openAPI)
    fail("format 必须为已支持的定义格式");
  if (
    value.format === POSTMAN_DEFINITION_FORMAT &&
    (value.modelNameMode !== undefined || value.databaseMode !== undefined)
  )
    fail("Postman 定义不接受原生格式选项");
  if (!plain(value.selection)) fail("必须提供明确 selection");
  if (
    openAPI &&
    (value.selection.mode !== "explicit" ||
      !Array.isArray(value.selection.resources) ||
      value.selection.resources.some((resource) => resource?.kind !== "api") ||
      value.modelNameMode !== undefined ||
      value.databaseMode !== undefined)
  )
    fail("Swagger 仅接受明确选中的 HTTP 定义");
  if (
    value.modelNameMode !== undefined &&
    !["namespaced", "preserve"].includes(value.modelNameMode)
  )
    fail("modelNameMode 无效");
  if (value.databaseMode !== undefined && value.databaseMode !== "rebind")
    fail("databaseMode 必须为 rebind");
  if (
    mcp &&
    (typeof value.projectId !== "string" ||
      !value.projectId ||
      Buffer.byteLength(value.projectId) > 200)
  )
    fail("projectId 无效");
  if (exporting) {
    if (!Number.isSafeInteger(value.configRevision) || value.configRevision < 0)
      fail("必须提供预览 configRevision");
    if (
      typeof value.scopeDigest !== "string" ||
      !/^[a-f0-9]{64}$/.test(value.scopeDigest)
    )
      fail("必须提供预览 scopeDigest");
    if (
      !Array.isArray(value.acceptedDependencies) ||
      value.acceptedDependencies.length > 10000
    )
      fail("必须明确接受预览依赖");
    const keys = value.acceptedDependencies.map((item) => {
      if (
        !plain(item) ||
        Object.keys(item).length !== 2 ||
        typeof item.kind !== "string" ||
        typeof item.id !== "string" ||
        !item.kind ||
        !item.id
      )
        fail("依赖身份无效");
      return JSON.stringify([item.kind, item.id]);
    });
    if (new Set(keys).size !== keys.length) fail("依赖身份重复");
  }
  return value;
}

function sourceMetadata(project) {
  if (
    !project ||
    typeof project !== "object" ||
    types.isProxy(project) ||
    Array.isArray(project) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(project))
  )
    fail("项目必须为普通 JSON 数据");
  const output = {};
  for (const key of ["id", "archived", "configRevision"]) {
    const descriptor = Object.getOwnPropertyDescriptor(project, key);
    if (
      descriptor &&
      (!Object.hasOwn(descriptor, "value") || !descriptor.enumerable)
    )
      fail("项目元数据不能含访问器");
    output[key] = descriptor?.value;
  }
  if (
    typeof output.id !== "string" ||
    !output.id ||
    Buffer.byteLength(output.id) > 200
  )
    fail("项目身份无效");
  if (!Number.isSafeInteger(output.configRevision) || output.configRevision < 0)
    fail("项目配置版本无效");
  return output;
}
function build(project, args) {
  const metadata = sourceMetadata(project);
  if (metadata.archived) fail("项目已归档");
  let prepared;
  try {
    prepared = prepareDefinitionExportScope(project, args.selection);
  } catch {
    fail("selection 无效、必需依赖缺失或包含未证明可保真的引用；请调整选择");
  }
  if (
    args.format === POSTMAN_DEFINITION_FORMAT &&
    args.selection.mode === "explicit" &&
    args.selection.resources.some((r) => !["api", "folder"].includes(r.kind))
  )
    fail("Postman 定义仅接受接口或目录选择");
  const options = {
    modelNameMode: args.modelNameMode ?? "namespaced",
    databaseMode: args.databaseMode,
  };
  // A graph is not proof of exportability. Existing native converters perform
  // their own semantic and readback validation, without running user code.
  let document;
  try {
    const individualProtocols =
      args.selection.mode === "explicit" &&
      args.selection.resources.some(({ kind }) =>
        ["protocol", "grpc", "socketio"].includes(kind),
      );
    if (individualProtocols && args.format !== "apipost")
      throw Error("此格式无法单独表示协议接口");
    const convert = {
      [POSTMAN_DEFINITION_FORMAT]: exportPostmanDefinition,
      apipost: individualProtocols ? exportDirectoryProtocols : exportApipost,
      "apipost-directory": exportApipostDirectory,
      openapi: exportOpenAPI,
      openapi31: exportOpenAPI,
      swagger2: exportOpenAPI,
    }[args.format];
    document = convert(prepared.project, options);
    if (["openapi", "openapi31", "swagger2"].includes(args.format)) {
      document = directoryOpenAPIVersion(document, args.format);
      const methods = new Set([
        "get",
        "put",
        "post",
        "delete",
        "options",
        "head",
        "patch",
        "trace",
      ]);
      const operations = Object.values(document.paths)
        .flatMap((path) => Object.keys(path))
        .filter((method) => methods.has(method));
      if (operations.length !== prepared.project.requests.length)
        throw Error("Swagger 无法分别表示选中的接口路径与方法");
    }
  } catch {
    fail("所选资源或必需依赖无法保真转换为此定义格式；未生成文档");
  }
  const encoded = JSON.stringify(document);
  const documentBytes = Buffer.byteLength(encoded);
  if (documentBytes > MCP_PROJECT_DOCUMENT_BYTES)
    fail("定义文档超过 4 MiB 上限");
  // Directory conversion includes source timestamps. Bind the actual artifact,
  // not just configRevision or the selection graph, including activity changes.
  const digest = createHash("sha256")
    .update(
      JSON.stringify([prepared.scope.digest, args.format, options, document]),
    )
    .digest("hex");
  return {
    projectId: metadata.id,
    configRevision: metadata.configRevision,
    format: args.format,
    options: {
      modelNameMode: options.modelNameMode,
      databaseMode: options.databaseMode ?? null,
    },
    scope: { ...prepared.scope, digest },
    documentBytes,
    ...(args.format === POSTMAN_DEFINITION_FORMAT
      ? {
          omittedConfiguration: {
            environments: prepared.project.environments.map((e) => ({
              kind: "environment",
              id: e.id,
            })),
            globalVariables:
              Object.keys(prepared.project.globalVariables || {}).length > 0,
            independentlyReplayable: false,
          },
        }
      : {}),
    warnings: [
      ...(args.format === "apipost" &&
      document.apis?.some((node) => node.target_type === "socketio")
        ? [
            "Apipost 单机版 2.0.1 手动导入文件时会跳过 Socket.IO。可在目录接口列表中逐条选择 Socket.IO，使用 Apipost 剪贴板迁移。",
          ]
        : []),
      ...(["openapi", "openapi31", "swagger2"].includes(args.format)
        ? [
            "Swagger 文件包含接口规范及所需 Schema，环境和值、工作台辅助配置可能未写入。",
          ]
        : []),
      ...(args.format === POSTMAN_DEFINITION_FORMAT
        ? [
            "Postman 集合仅包含请求定义；环境及全局变量值未包含，占位符未解析，不能声称可独立重放。",
            "请求 URL、Header、raw 正文可包含已保存凭据；这是非脱敏文件。scope依赖用于确认和校验，不代表全部写入Collection。",
          ]
        : []),
      "定义导出不是完整备份；执行记录、接口版本历史、回收站及计划未包含。",
      "所选定义及必需全局配置可能包含静态认证和变量；导出前应确认依赖，不要公开分享敏感文档。",
      ...(args.databaseMode === "rebind"
        ? ["数据库定义仅保留重绑定信息，运行时凭据和授权不会导出。"]
        : []),
    ],
    document,
  };
}

export function previewDefinitionExport(
  project,
  input,
  { mcp = false, allowOpenAPI = false } = {},
) {
  const args = scopedExportArguments(input, { allowOpenAPI });
  const output = build(project, args);
  // Preview promises deliverability, not merely a small metadata response.
  // The later request can use any permitted 256-byte ID; ASCII control bytes
  // have the worst JSON expansion (six encoded bytes per input byte).
  if (mcp) scopedExportMCPResult(output, "\0".repeat(256));
  const { document: _document, ...preview } = output;
  return preview;
}

export function exportDefinitionSelection(
  project,
  input,
  { allowOpenAPI = false } = {},
) {
  const args = scopedExportArguments(input, { exporting: true, allowOpenAPI });
  if (args.configRevision !== sourceMetadata(project).configRevision)
    fail("配置已变化，请重新预览");
  const output = build(project, args);
  if (args.scopeDigest !== output.scope.digest)
    fail("导出内容已变化，请重新预览");
  const key = (item) => JSON.stringify([item.kind, item.id]);
  const accepted = args.acceptedDependencies.map(key).sort();
  const required = output.scope.dependencies.map(key).sort();
  if (JSON.stringify(accepted) !== JSON.stringify(required))
    fail("必须准确接受预览列出的全部依赖，不可缺失或追加");
  return output;
}

export function scopedExportMCPResult(output, requestId) {
  const value = { content: [{ type: "text", text: JSON.stringify(output) }] };
  if (
    Buffer.byteLength(
      JSON.stringify({ jsonrpc: "2.0", id: requestId, result: value }) + "\n",
    ) > MCP_PROJECT_FRAME_BYTES
  )
    fail("完整 MCP 响应超过 8 MiB 上限");
  return value;
}
