import { readGraphQLEditor } from "../public/graphql-editor.js";
import { normalizeGraphQLNamedQueries } from "../public/graphql-named-queries.js";
import {
  interfaceDefaultStatus,
  interfaceStatuses,
} from "../public/resource-view.js";
import { exportApipost } from "./apipost-export.mjs";
import { prepareDefinitionExportScope } from "./definition-export-scope.mjs";
import { pasteDirectoryClipboard } from "./directory-clipboard.mjs";

export function copyGraphQLApipostClipboard(project, id) {
  const source = project.requests.find(
    (item) => item.id === id && !item.deletedAt,
  );
  if (project.archived || !source || !readGraphQLEditor(source))
    throw Error("所选 GraphQL 接口不可用");
  const fallback = interfaceDefaultStatus(
    interfaceStatuses(project.settings),
  )?.id;
  if (source.statusId && source.statusId !== fallback)
    throw Error("GraphQL 剪贴板尚不支持自定义状态");
  const collection = normalizeGraphQLNamedQueries(source);
  const items = collection?.items ?? [{ id: "default", name: "自定义查询" }];
  const queryList = items.map(({ id, name, body, response }) => {
    const selected = readGraphQLEditor({
      ...source,
      body: body ?? source.body,
    });
    if (!selected || selected.operationName !== undefined)
      throw Error(
        "GraphQL 剪贴板尚不支持独立 operationName，请把操作写入 Query",
      );
    return {
      param_id: id,
      name,
      query: selected.query,
      variables: selected.variablesSource ?? "",
      response: {
        mode: response?.format === "Text" ? "text" : "json",
        raw: response?.body ?? "",
        raw_parameter: [],
        raw_schema: response?.schema ?? { type: "object" },
      },
    };
  });
  const scope = prepareDefinitionExportScope(project, {
    mode: "explicit",
    resources: [{ kind: "api", id }],
  });
  const document = exportApipost(scope.project);
  const globals = document.global.global_param;
  if (
    scope.project.servers?.length ||
    [
      "envs",
      "global_vars",
      "codes",
      "attributes",
      "mock_custom_rules",
      "db_link",
      "describe_library",
      "custom_func",
    ].some((key) => Object.keys(document.global[key] ?? {}).length) ||
    document.models.length ||
    document.samples.length ||
    !["noauth", "inherit"].includes(globals.auth?.type) ||
    ["header", "query", "cookie", "body"].some(
      (key) => globals[key]?.parameter?.length || globals[key]?.raw,
    ) ||
    globals.pre_tasks?.length ||
    globals.post_tasks?.length
  )
    throw Error("GraphQL 定义含项目关联配置，请使用完整项目备份");
  const node = document.apis.find((item) => item.target_type === "api");
  const text = JSON.stringify({
    ...node,
    target_type: "graphql",
    method: "",
    parent_id: "0",
    mark_id: "1",
    request: {
      ...node.request,
      body: {
        query_schema: source.graphqlSchemaCache ?? {},
        query_list: queryList,
      },
    },
  });
  pasteDirectoryClipboard(
    {
      id: "validate-graphql-copy",
      folders: [],
      requests: [],
      documents: [],
      protocols: [],
      settings: {},
    },
    "",
    text,
  );
  return text;
}
