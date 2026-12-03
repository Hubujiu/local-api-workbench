import { parseDatabaseParameterJSON } from "./database-parameter-json.js";

export function checkEnabledDatabaseOperation(rows, index) {
  if (
    rows.filter(
      (row, i) =>
        i !== index && row.type === "database" && row.enabled !== false,
    ).length >= 5
  )
    throw Error("每阶段最多5项数据库操作");
}

export function readDatabaseOperation(fields, rows, index, connections) {
  if (!connections.some(({ id }) => id === fields.connectionId))
    throw Error("请明确选择一个已授权的会话连接");
  const parameters = parseDatabaseParameterJSON(fields.parameters),
    name = fields.name.trim();
  if (!Array.isArray(parameters) || parameters.length > 1000)
    throw Error("绑定参数须为最多1000项的数组");
  if (
    !name ||
    name.length > 100 ||
    ["__proto__", "constructor", "prototype"].includes(name)
  )
    throw Error("变量名无效");
  const enabled = rows[index]?.enabled !== false;
  if (enabled) checkEnabledDatabaseOperation(rows, index);
  return {
    type: "database",
    connectionId: fields.connectionId,
    sql: fields.sql,
    parameters,
    name,
    path: fields.path,
    enabled,
  };
}
