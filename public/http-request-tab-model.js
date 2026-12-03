import { designPathTabLabel } from "./design-path-model.js";
const tabs = [
  ["headers", "Header"],
  ["query", "Query"],
  ["path", "Path"],
  ["body", "Body"],
  ["auth", "认证"],
  ["cookies", "Cookie"],
  ["before", "预执行操作"],
  ["after", "后执行操作"],
  ["examples", "响应示例"],
  ["assertions", "断言"],
  ["extract", "提取变量"],
];

const graphqlTabs = [
  ["graphql", "Query"],
  ["headers", "Header"],
  ["auth", "认证"],
  ["cookies", "Cookie"],
  ["before", "预执行操作"],
  ["after", "后执行操作"],
  ["query", "URL 参数"],
  ...tabs.filter(([key]) =>
    ["path", "examples", "assertions", "extract"].includes(key),
  ),
];
export const namedFormRows = (request) =>
  (request.form || []).filter((row) => String(row.key || "").trim()).length;

export function requestParameterItems(
  request,
  pathLinked = false,
  translate = (text) => text,
) {
  return (request.graphqlEditorVersion === 1 ? graphqlTabs : tabs).map(
    ([key, label]) => {
      const count =
        key === "body"
          ? ["form-data", "urlencoded"].includes(request.bodyType)
            ? namedFormRows(request)
            : Number(request.bodyType !== "none")
          : Array.isArray(request[key])
            ? request[key].length
            : 0;
      return {
        key,
        label:
          key === "path" && pathLinked
            ? designPathTabLabel(request, { debug: true })
            : translate(label) + (count ? " (" + count + ")" : ""),
      };
    },
  );
}
