import {
  mysqlPortInput,
  mongoPortInput,
  optionalDatabasePort,
} from "../../public/mysql-port-input.js";
import { parseDatabaseParameterJSON } from "../../public/database-parameter-json.js";

const engines = {
  sqlite: ["SQLite", "SELECT name FROM sqlite_master WHERE type = 'table'", ""],
  postgres: ["PostgreSQL", "SELECT 1 AS answer", "5432"],
  mysql: ["MySQL", "SELECT 1 AS answer", "3306"],
  goldendb: ["GoldenDB", "SELECT 1 AS answer", "3306"],
  clickhouse: ["ClickHouse", "SELECT 1 AS answer", "8123"],
  redis: ["Redis", '["PING"]', "6379"],
  mongodb: [
    "MongoDB",
    '{"collection":"items","filter":{},"limit":100}',
    "27017",
  ],
  sqlserver: ["SQL Server", "SELECT id FROM dbo.items", "1433"],
  oracle: ["Oracle", "SELECT id FROM APP.ITEMS", "2484"],
  dameng: ["达梦 DM8", "SELECT id FROM APP.ITEMS", "5236"],
} as const;

export type Engine = keyof typeof engines;
export type Grant = {
  id: string;
  name: string;
  type: Engine;
  expiresAt?: number;
};
export const engineInfo = (type: Engine) => engines[type];
export const previewEngine = (type: Engine) =>
  ["sqlserver", "oracle", "dameng"].includes(type);
export const supportsSSH = (type: Engine) =>
  ["postgres", "mysql", "goldendb", "redis"].includes(type);
export const supportsWrite = (type: Engine) =>
  ["sqlite", "postgres", "redis"].includes(type);
export function databaseChoices(capabilities: Record<string, unknown>) {
  return (Object.keys(engines) as Engine[])
    .filter(
      (type) =>
        !previewEngine(type) || capabilities[type + "ReadOnlyPreview"] === true,
    )
    .map((value) => ({
      value,
      label: engines[value][0] + (previewEngine(value) ? "（只读预览）" : ""),
    }));
}
export function readGrants(value: unknown): Grant[] {
  if (
    !Array.isArray(value) ||
    !value.every(
      (item) =>
        typeof item?.id === "string" &&
        item.id &&
        typeof item.name === "string" &&
        item.name.trim() &&
        Object.hasOwn(engines, item.type) &&
        (item.expiresAt === undefined ||
          (Number.isFinite(item.expiresAt) &&
            item.expiresAt > 0 &&
            Number.isFinite(new Date(item.expiresAt).valueOf()))),
    )
  )
    throw Error("会话列表无效");
  return value;
}

const newTunnel = () => ({
  tunnel: false,
  sshHost: "",
  sshPort: "22",
  sshUser: "",
  fingerprint: "",
  sshAuth: "password",
  sshPassword: "",
  privateKey: "",
  passphrase: "",
});
export function newConnection(type: Engine = "sqlite") {
  return {
    type,
    filename: "",
    host: "127.0.0.1",
    port: "",
    user: "",
    password: "",
    database: "",
    authSource: "admin",
    ssl: previewEngine(type),
    ca: "",
    clientCert: "",
    clientKey: "",
    serverDN: "",
    relations: "",
    ...newTunnel(),
  };
}
export type Connection = ReturnType<typeof newConnection>;
export function readConnection(
  d: Connection,
  capabilities: Record<string, unknown>,
): Record<string, any> {
  if (d.type === "sqlite") return { type: d.type, filename: d.filename };
  const preview = previewEngine(d.type);
  if (preview && (capabilities[d.type + "ReadOnlyPreview"] !== true || !d.ssl))
    throw Error("请重新核对本机只读预览能力和 TLS 设置");
  const port =
    d.type === "mysql" || d.type === "goldendb"
      ? mysqlPortInput(d.port)
      : d.type === "mongodb"
        ? mongoPortInput(d.port)
        : preview
          ? optionalDatabasePort(d.port)
          : Number(d.port);
  const config: Record<string, any> = {
    type: d.type,
    host: d.host,
    user: d.user,
    password: d.password,
    ...(d.type !== "dameng" && { database: d.database }),
    ...(port !== undefined && { port }),
    ssl: d.ssl,
    ...(d.ssl && d.ca && { ca: d.ca }),
    ...(d.type === "mongodb" && { authSource: d.authSource }),
  };
  if (d.type === "oracle" || d.type === "dameng") {
    config.relations = d.relations
      .trim()
      .split(/[\s,]+/)
      .filter(Boolean);
    if (d.type === "oracle") config.serverDN = d.serverDN;
    if (d.type === "dameng") {
      if (Boolean(d.clientCert) !== Boolean(d.clientKey))
        throw Error("双向 TLS 需要同时提供客户端证书和私钥");
      if (d.clientCert)
        Object.assign(config, {
          clientCert: d.clientCert,
          clientKey: d.clientKey,
        });
    }
  }
  if (supportsSSH(d.type) && d.tunnel) {
    const portText = d.sshPort.trim();
    const port = portText ? Number(portText) : 22;
    if ((portText && !/^\d{1,5}$/.test(portText)) || port < 1 || port > 65535)
      throw Error("SSH 端口无效");
    config.ssh = {
      host: d.sshHost.trim(),
      port,
      username: d.sshUser.trim(),
      hostKeySHA256: d.fingerprint.trim(),
      ...(d.sshAuth === "privateKey"
        ? {
            privateKey: d.privateKey,
            ...(d.passphrase && { passphrase: d.passphrase }),
          }
        : { password: d.sshPassword }),
    };
  }
  return config;
}
export function queryPayload(
  config: Record<string, any>,
  sql: string,
  parameters: string,
  write: boolean,
) {
  const type = config.type as Engine;
  return {
    ...config,
    sql,
    parameters: ["redis", "mongodb"].includes(type)
      ? []
      : parseDatabaseParameterJSON(parameters),
    ...(!previewEngine(type) && { allowWrite: supportsWrite(type) && write }),
  };
}
export function writeDescription(d: Connection, sql: string) {
  let target =
    d.type === "sqlite"
      ? d.filename
      : d.host +
        ":" +
        (d.port || engineInfo(d.type)[2]) +
        "/" +
        d.database +
        "（" +
        (d.user || "default") +
        "）";
  if (d.type === "redis") {
    const command = JSON.parse(sql);
    if (
      !Array.isArray(command) ||
      String(command[0]).toUpperCase() !== "SET" ||
      typeof command[1] !== "string" ||
      !command[1] ||
      /[\uD800-\uDFFF]/u.test(command[1]) ||
      new TextEncoder().encode(command[1]).length > 4096
    )
      throw Error("Redis 写入仅支持一个明确的 SET 键");
    target += "\n目标键 " + JSON.stringify(command[1]);
  }
  const note =
    d.type === "redis"
      ? "SET 可能覆盖现有键或改变其有效期，单键写入不能回滚。"
      : d.type === "postgres"
        ? "仅支持单条 INSERT / UPDATE / DELETE，最多 1000 行。序列和外部副作用无法回滚。"
        : "单条事务最多计数 1000 次变更。";
  return (
    "写入 " +
    engineInfo(d.type)[0] +
    " · " +
    target +
    "\n\n" +
    sql.slice(0, 500) +
    "\n\n" +
    note +
    "超时后请核对实际结果。"
  );
}
