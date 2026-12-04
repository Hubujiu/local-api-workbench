import {
  requireSQLServerPreview,
  validateSQLServerSession,
} from "./sqlserver-provider.mjs";
import { validateSQLiteFilename } from "./sqlite-filename.mjs";
import { validateMySQLConnectionText } from "./mysql-connection-text.mjs";
import { explicitPostgresOptions } from "./postgres-client.mjs";
import { databaseSSHConfig } from "./database-ssh.mjs";
import { randomUUID } from "node:crypto";
import { enterpriseConnection } from "./enterprise-database.mjs";
import { querySQLiteBounded } from "./database.mjs";
import { queryRemoteDatabase } from "./remote-database.mjs";

export function assertDatabaseBindingRequirements(source, config) {
  if (
    !source ||
    source.type !== config.type ||
    (source.requiresSSH !== undefined && source.requiresSSH !== true)
  )
    throw Error("导入数据库来源或类型已变化，须重新核对授权");
  if (
    source.type === "mongodb" &&
    config.user &&
    (typeof config.authSource !== "string" || !config.authSource.trim())
  )
    throw Error(
      "导入MongoDB认证须显式指定当前authSource，不继承原配置或猜测默认认证库",
    );
  if (source.requiresSSH === true && !config.ssh)
    throw Error("此导入数据库要求SSH，须显式配置已核对主机指纹的临时通道");
}

// Explicit ephemeral grants. Connection secrets are never written into projects.
export class DatabaseSessions {
  #connections = new Map();
  #resolveProject;
  constructor({ resolveProject } = {}) {
    if (resolveProject !== undefined && typeof resolveProject !== "function")
      throw Error("数据库项目来源解析器无效");
    this.#resolveProject = resolveProject;
  }
  async #checkSource(projectId, item) {
    if (!item.bindingId || !this.#resolveProject) return;
    let project;
    try {
      project = await this.#resolveProject(projectId);
    } catch {
      throw Error("当前项目数据库来源不可核对，查询或结果应用已拒绝");
    }
    const catalog = project?.settings?.apipostDatabases;
    if (
      project?.id !== projectId ||
      !Array.isArray(catalog) ||
      catalog.length > 100
    )
      throw Error("当前项目数据库来源目录无效");
    const matches = catalog.filter((source) => source?.id === item.bindingId);
    if (matches.length !== 1) throw Error("当前项目数据库来源已移除或不唯一");
    assertDatabaseBindingRequirements(matches[0], item.config);
  }
  register(projectId, input) {
    this.#expire();
    if (this.#connections.size >= 20)
      throw Error("会话数据库连接最多20个，请先撤销不用的连接");
    if (!input || typeof input !== "object" || Array.isArray(input))
      throw Error("连接配置无效");
    const type = input.type || "sqlite";
    if (type === "sqlserver") {
      requireSQLServerPreview();
      if (
        Object.keys(input).some(
          (key) =>
            ![
              "type",
              "name",
              "bindingId",
              "host",
              "port",
              "user",
              "password",
              "database",
              "ca",
              "ssl",
            ].includes(key),
        ) ||
        input.port === 0
      )
        throw Error("SQL Server 预览仅接受显式只读连接字段");
    }
    if (
      ![
        "sqlserver",
        "oracle",
        "dameng",
        "sqlite",
        "postgres",
        "mysql",
        "goldendb",
        "redis",
        "mongodb",
        "clickhouse",
      ].includes(type)
    )
      throw Error("数据库类型无效");
    if (
      typeof input.name !== "string" ||
      !input.name.trim() ||
      input.name.length > 100
    )
      throw Error("连接名称须为1至100字符");
    const config = { type };
    const enterprise = type === "oracle" || type === "dameng";
    if (enterprise) {
      if (Object.hasOwn(input, "sql") || Object.hasOwn(input, "parameters"))
        throw Error("连接授权不接受查询");
      config.relations = enterpriseConnection(input).relations;
    } else if (
      input.relations !== undefined ||
      input.serverDN !== undefined ||
      input.clientKey !== undefined ||
      input.clientCert !== undefined
    )
      throw Error("数据库连接字段无效");
    for (const key of [
      "filename",
      "host",
      "user",
      "password",
      "database",
      "ca",
      "authSource",
      "serverDN",
      "clientCert",
      "clientKey",
    ])
      if (input[key] !== undefined) {
        if (typeof input[key] !== "string" || input[key].length > 65536)
          throw Error("连接字段无效: " + key);
        config[key] = input[key];
      }
    if (type === "sqlite") validateSQLiteFilename(config.filename);
    if (input.port !== undefined && input.port !== 0) {
      if (!Number.isInteger(input.port) || input.port < 1 || input.port > 65535)
        throw Error("数据库端口无效");
      config.port = input.port;
    }
    if (input.ssl !== undefined && typeof input.ssl !== "boolean")
      throw Error("TLS选项必须为布尔值");
    config.ssl = input.ssl === true;
    if (type === "postgres") explicitPostgresOptions(config);
    if (type === "mysql" || type === "goldendb")
      validateMySQLConnectionText(config);
    if (type === "sqlserver") validateSQLServerSession(config);
    if (input.ssh !== undefined) {
      if (!["postgres", "mysql", "goldendb", "redis"].includes(type))
        throw Error("SSH 通道目前仅支持 PostgreSQL/MySQL/Redis");
      config.ssh = databaseSSHConfig(input.ssh);
    }
    if (Buffer.byteLength(JSON.stringify(config)) > 131072)
      throw Error("连接配置最多128KiB");
    const bindingId = input.bindingId;
    if (
      bindingId !== undefined &&
      (typeof bindingId !== "string" ||
        !/^apipost-[a-f0-9]{20}-db-[a-f0-9]{20}$/.test(bindingId) ||
        [...this.#connections.values()].some(
          (item) =>
            item.projectId === projectId && item.bindingId === bindingId,
        ))
    )
      throw Error("导入数据库绑定标识无效或已授权；请先撤销旧会话");
    const id = randomUUID();
    const item = {
      projectId,
      name: input.name.trim(),
      config,
      bindingId,
      generation: randomUUID(),
      controller: new AbortController(),
    };
    if (enterprise) {
      item.expiresAt = Date.now() + 900000;
      item.timer = setTimeout(() => this.#drop(id, item), 900000);
      item.timer.unref();
    }
    this.#connections.set(id, item);
    return {
      id,
      name: input.name.trim(),
      type,
      ...(item.expiresAt && {
        expiresAt: item.expiresAt,
        relations: [...config.relations],
      }),
      ...(bindingId ? { bindingId } : {}),
    };
  }
  list(projectId) {
    this.#expire();
    return [...this.#connections]
      .filter(([, item]) => item.projectId === projectId)
      .map(([id, item]) => ({
        id,
        name: item.name,
        type: item.config.type,
        ...(item.expiresAt && {
          expiresAt: item.expiresAt,
          relations: [...item.config.relations],
        }),
        ...(item.bindingId ? { bindingId: item.bindingId } : {}),
      }));
  }
  revoke(projectId, id) {
    if (this.#connections.get(id)?.projectId !== projectId)
      throw Error("数据库会话连接不存在或不属于此项目");
    this.#drop(id, this.#connections.get(id));
  }
  #drop(id, item) {
    clearTimeout(item.timer);
    item.controller.abort();
    this.#connections.delete(id);
  }
  #expire() {
    for (const [id, item] of this.#connections)
      if (item.expiresAt && Date.now() >= item.expiresAt) this.#drop(id, item);
  }
  // Host-only frozen target capture. This does not confer write authority:
  // the owner ledger still admits and consumes the exact prepared SET slot.
  async captureNativeRedisTarget(projectId, connectionId) {
    const resolvedId = this.#connections.has(connectionId)
      ? connectionId
      : [...this.#connections].find(
          ([, item]) =>
            item.projectId === projectId && item.bindingId === connectionId,
        )?.[0];
    const item = this.#connections.get(resolvedId);
    const invalid = () =>
      Object.assign(Error("原生 Redis 写入目标须显式绑定当前项目来源"), {
        code: "NATIVE_WRITE_TARGET_INVALID",
      });
    if (
      !item ||
      item.projectId !== projectId ||
      !item.bindingId ||
      !this.#resolveProject ||
      item.config.type !== "redis" ||
      item.config.ssh !== undefined
    )
      throw invalid();
    const config = structuredClone(item.config);
    if (
      typeof config.host !== "string" ||
      !config.host ||
      config.host.trim() !== config.host ||
      config.host.length > 253 ||
      !["string", "number"].includes(typeof config.port) ||
      !Number.isInteger(Number(config.port)) ||
      Number(config.port) < 1 ||
      Number(config.port) > 65535 ||
      !["string", "number"].includes(typeof config.database) ||
      !/^(0|[1-9]\d*)$/.test(String(config.database)) ||
      Number(config.database) > 1023 ||
      ["user", "password"].some(
        (key) =>
          config[key] !== undefined &&
          (typeof config[key] !== "string" ||
            Buffer.byteLength(config[key]) > 8192),
      ) ||
      (config.ca !== undefined &&
        (typeof config.ca !== "string" || Buffer.byteLength(config.ca) > 65536))
    )
      throw invalid();
    const assertLive = () => {
      if (
        this.#connections.get(resolvedId) !== item ||
        item.controller.signal.aborted
      )
        throw Object.assign(Error("原生 Redis 写入目标已撤销"), {
          code: "NATIVE_WRITE_REVOKED",
        });
    };
    const revalidate = async () => {
      assertLive();
      await this.#checkSource(projectId, item);
      // A queued revoke/reissue cannot resurrect the captured object or alias.
      assertLive();
    };
    await revalidate();
    assertLive();
    return Object.freeze({
      config: Object.freeze(config),
      sessionGeneration: item.generation,
      bindingId: item.bindingId,
      signal: item.controller.signal,
      assertLive,
      revalidate,
    });
  }
  #resolveAuthorized(projectId, connectionId) {
    this.#expire();
    if (typeof connectionId !== "string" || !connectionId)
      throw Error("数据库会话连接已失效或未授权给此项目，请重新配置");
    const resolvedId = this.#connections.has(connectionId)
      ? connectionId
      : [...this.#connections].find(
          ([, item]) =>
            item.projectId === projectId && item.bindingId === connectionId,
        )?.[0];
    const item = this.#connections.get(resolvedId);
    if (!item || item.projectId !== projectId)
      throw Error("数据库会话连接已失效或未授权给此项目，请重新配置");
    return { resolvedId, item };
  }
  // Authorization-only snapshot: no SQL, driver, connection or config escapes.
  // Unbound sessions (or sessions without a resolver) retain their existing
  // session-only checks; they do not establish current imported-source validity.
  async assertAuthorized(projectId, connectionId, signal) {
    if (signal?.aborted) throw Error("数据库操作已取消");
    // Do not let a missing ID alias the undefined binding of an unbound grant.
    if (typeof connectionId !== "string" || !connectionId)
      throw Error("数据库会话连接已失效或未授权给此项目，请重新配置");
    const { resolvedId, item } = this.#resolveAuthorized(
      projectId,
      connectionId,
    );
    const assertLive = () => {
      if (signal?.aborted) throw Error("数据库操作已取消");
      if (
        this.#connections.get(resolvedId) !== item ||
        item.controller.signal.aborted
      )
        throw Error("数据库会话连接已撤销");
    };
    assertLive();
    await this.#checkSource(projectId, item);
    assertLive();
  }
  // Keep batch identities private and pinned across every asynchronous lookup.
  // A later alias registration cannot replace any grant admitted by this batch.
  async assertAuthorizedMany(projectId, ids, signal) {
    if (signal?.aborted) throw Error("数据库操作已取消");
    const captured = [...ids].map((id) => {
      if (typeof id !== "string" || !id)
        throw Error("数据库会话连接已失效或未授权给此项目，请重新配置");
      return this.#resolveAuthorized(projectId, id);
    });
    const assertLive = () => {
      if (signal?.aborted) throw Error("数据库操作已取消");
      for (const { resolvedId, item } of captured)
        if (
          this.#connections.get(resolvedId) !== item ||
          item.controller.signal.aborted
        )
          throw Error("数据库会话连接已撤销");
    };
    assertLive();
    for (const { resolvedId } of captured) {
      await this.assertAuthorized(projectId, resolvedId, signal);
      assertLive();
    }
    assertLive();
  }
  async query(projectId, operation, signal) {
    if (signal?.aborted) throw Error("数据库操作已取消");
    const { resolvedId, item } = this.#resolveAuthorized(
      projectId,
      operation.connectionId,
    );
    // Capture this grant, never a later registration with the same binding ID.
    const readSignal = signal
      ? AbortSignal.any([signal, item.controller.signal])
      : item.controller.signal;
    await this.#checkSource(projectId, item);
    if (signal?.aborted) throw Error("数据库操作已取消");
    this.#expire();
    if (this.#connections.get(resolvedId) !== item)
      throw Error("数据库会话连接已撤销");
    const config = structuredClone(item.config);
    let result;
    try {
      result =
        config.type === "sqlite"
          ? await querySQLiteBounded(
              config.filename,
              operation.sql,
              operation.parameters,
              { signal: readSignal },
            )
          : await queryRemoteDatabase(
              {
                ...config,
                sql: operation.sql,
                parameters: operation.parameters,
              },
              { signal: readSignal },
            );
    } catch (error) {
      // The driver's merged signal is transport-only. Preserve the caller's
      // cancellation identity and distinguish a revoked grant from a query fault.
      if (signal?.aborted) throw error;
      if (this.#connections.get(resolvedId) !== item)
        throw Error("数据库会话连接已撤销，结果未应用");
      throw error;
    }
    await this.#checkSource(projectId, item);
    if (signal?.aborted) throw Error("数据库操作已取消");
    this.#expire();
    if (this.#connections.get(resolvedId) !== item)
      throw Error("数据库会话连接已撤销，结果未应用");
    if (Buffer.byteLength(JSON.stringify(result)) > 1024 * 1024)
      throw Error("数据库结果超过1MiB");
    return result;
  }
  close() {
    for (const [id, item] of this.#connections) this.#drop(id, item);
  }
}
