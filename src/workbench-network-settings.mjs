import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { isIPv6 } from "node:net";
import { createSecureContext, getCACertificates } from "node:tls";
import { acquireFileLock } from "./file-lock.mjs";
import { databaseCertificates } from "./database-ca.mjs";

const defaults = () => ({
  revision: 0,
  proxy: {
    mode: "off",
    host: "",
    port: "",
    http: true,
    https: false,
    auth: false,
    user: "",
    password: "",
  },
  ca: { enabled: false, pem: "", name: "" },
  clients: [],
});
const proxyModeVersion = 2;

function hostname(value) {
  if (
    typeof value !== "string" ||
    !value ||
    /[\s\x00-\x1f\x7f/\\#?@%]/u.test(value) ||
    value.length > 253
  )
    throw Error("请输入有效主机名或 IP 地址");
  try {
    const host = isIPv6(value) ? "[" + value + "]" : value;
    if (host.includes(":") && !/^\[[0-9a-f:.]+\]$/i.test(host)) throw Error();
    const url = new URL("https://" + host);
    if (!url.hostname || url.host !== url.hostname) throw Error();
    return url.hostname;
  } catch {
    throw Error("请输入有效主机名或 IP 地址");
  }
}
function portNumber(value) {
  if (!/^\d{1,5}$/.test(value) || Number(value) < 1 || Number(value) > 65535)
    throw Error("端口须为 1 至 65535");
  return String(Number(value));
}
function textValue(value, max = 1024) {
  if (typeof value !== "string" || value.length > max)
    throw Error("设置内容无效或超过大小限制");
  return value;
}
function fileName(name) {
  return textValue(name, 255).split(/[/\\]/).at(-1);
}
function describe({ revision, proxy, ca, clients }) {
  const { password, ...fields } = proxy;
  return {
    revision,
    proxy: { ...fields, hasPassword: !!password },
    ca: { enabled: ca.enabled, name: ca.name },
    clients: clients.map(({ id, host, port, certName, keyName, pfxName }) => ({
      id,
      host,
      port,
      certName,
      keyName,
      pfxName,
    })),
  };
}
function change(state, input) {
  if (input.revision !== state.revision)
    throw Error("网络设置已在其他窗口变更，请重新打开设置");
  if (input.action === "reset") {
    Object.assign(state, defaults(), { revision: state.revision });
    return;
  }
  if (input.action === "proxy") {
    const mode = input.mode;
    if (!["custom", "off", "system", "environment"].includes(mode))
      throw Error("代理模式无效");
    if (mode !== "custom") {
      state.proxy.mode = mode;
      return;
    }
    const host = hostname(input.host),
      port = portNumber(input.port);
    const http = input.http === true,
      https = input.https === true;
    const auth = input.auth === true;
    const user = auth ? textValue(input.user) : "";
    const prior = state.proxy;
    const password = !auth
      ? ""
      : input.password !== undefined
        ? textValue(input.password)
        : prior.host === host && prior.port === port && prior.user === user
          ? prior.password
          : "";
    state.proxy = { mode, host, port, http, https, auth, user, password };
    return;
  }
  if (input.action === "ca") {
    if (input.pem !== undefined) {
      if (
        !input.pem ||
        !databaseCertificates(input.pem, "请选择有效的 PEM CA 证书").length
      )
        throw Error("请选择有效的 PEM CA 证书");
      state.ca = { enabled: true, name: fileName(input.name), pem: input.pem };
    } else state.ca.enabled = input.enabled === true;
    return;
  }
  const previous = state.clients.find((x) => x.id === input.id);
  if (input.action === "deleteClient" && previous) {
    state.clients = state.clients.filter((x) => x !== previous);
    return;
  }
  if (input.action !== "client" || (input.id && !previous))
    throw Error("客户端证书已变更，请重开设置");
  if (!previous && state.clients.length >= 100)
    throw Error("最多保存 100 个域名");
  const host = hostname(input.host),
    port = portNumber(input.port || "443");
  if (state.clients.some((x) => x !== previous && x.host === host))
    throw Error("该域名已有证书，请选择编辑");
  const material = {};
  for (const key of ["key", "cert", "pfx"]) {
    if (input[key] === undefined && previous) {
      material[key] = previous[key];
      material[key + "Name"] = previous[key + "Name"];
    } else {
      material[key] = textValue(input[key] || "", 196608);
      material[key + "Name"] = fileName(input[key + "Name"] || "");
    }
  }
  const passphrase =
    input.passphrase === undefined
      ? previous?.passphrase || ""
      : textValue(input.passphrase);
  if (previous && (host !== previous.host || port !== previous.port))
    throw Error("编辑证书时域名和端口须保持一致");
  if (
    material.pfx
      ? material.key || material.cert
      : !material.key || !material.cert
  )
    throw Error("请选择配对的证书和私钥，或一个 PFX 文件");
  try {
    createSecureContext(
      material.pfx
        ? { pfx: Buffer.from(material.pfx, "base64"), passphrase }
        : { key: material.key, cert: material.cert, passphrase },
    );
  } catch {
    throw Error("证书、私钥或密码无效，请重新选择");
  }
  const client = {
    ...material,
    id: previous?.id || randomUUID(),
    host,
    port,
    passphrase,
  };
  if (previous) state.clients[state.clients.indexOf(previous)] = client;
  else state.clients.push(client);
}

export class WorkbenchNetworkSettings {
  constructor(root, { legacyEnvironmentProxy = false } = {}) {
    this.directory = path.join(root, ".workbench-network");
    this.file = path.join(this.directory, "settings.json");
    this.legacyEnvironmentProxy = legacyEnvironmentProxy;
  }
  async read() {
    try {
      const state = JSON.parse(await readFile(this.file, "utf8"));
      if (
        this.legacyEnvironmentProxy &&
        state.proxyModeVersion === undefined &&
        state.proxy.mode === "system"
      )
        state.proxy.mode = "environment";
      return state;
    } catch (error) {
      if (error.code === "ENOENT") return defaults();
      throw Error("无法读取本机网络设置");
    }
  }
  async summary() {
    return describe(await this.read());
  }
  async update(input) {
    await mkdir(this.directory, { mode: 0o700, recursive: true });
    // This machine's credentials must never be staged with a data repository.
    await writeFile(path.join(this.directory, ".gitignore"), "*\n", {
      mode: 0o600,
    });
    const release = await acquireFileLock(
      path.join(this.directory, "settings.lock"),
    );
    const temporary = this.file + "." + randomUUID() + ".tmp";
    try {
      const state = await this.read();
      change(state, input);
      state.revision++;
      state.proxyModeVersion = proxyModeVersion;
      await writeFile(temporary, JSON.stringify(state), {
        mode: 0o600,
        flag: "wx",
      });
      await rename(temporary, this.file);
      return describe(state);
    } finally {
      try {
        await rm(temporary, { force: true });
      } finally {
        await release();
      }
    }
  }
}

function environmentProxy(url) {
  const env = process.env;
  const host = url.hostname,
    port = url.port || (url.protocol === "https:" ? "443" : "80");
  const bypass = (env.no_proxy ?? env.NO_PROXY ?? "")
    .toLowerCase()
    .split(/[,\s]+/)
    .some((entry) => {
      if (!entry) return false;
      if (entry === "*") return true;
      const suffix = entry.match(/:(\d+)$/);
      if (suffix && suffix[1] !== port) return false;
      const rule = suffix ? entry.slice(0, suffix.index) : entry;
      return rule.startsWith(".") || rule.startsWith("*.")
        ? host.endsWith(rule.replace(/^\*/, "")) ||
            host === rule.replace(/^\*?\./, "")
        : host === rule;
    });
  if (bypass) return "";
  return (
    (url.protocol === "https:"
      ? (env.https_proxy ?? env.HTTPS_PROXY)
      : (env.http_proxy ?? env.HTTP_PROXY)) ||
    env.all_proxy ||
    env.ALL_PROXY ||
    ""
  );
}
async function systemProxy(url, resolveProxy) {
  if (!resolveProxy) return environmentProxy(url);
  const entry = String(await resolveProxy(url.href))
    .split(";")[0]
    .trim();
  if (entry === "DIRECT") return "";
  const match = /^(PROXY|HTTP|HTTPS)\s+([^\s/@]+)$/i.exec(entry);
  if (!match) throw Error("系统代理返回了不支持的代理类型");
  return (
    (match[1].toUpperCase() === "HTTPS" ? "https://" : "http://") + match[2]
  );
}
export async function applyWorkbenchNetwork(
  request,
  target,
  state,
  resolveProxy,
) {
  const { proxy, ca, clients } = state;
  let address = request.proxy;
  if (!address && proxy.mode === "system")
    address = await systemProxy(target, resolveProxy);
  if (!address && proxy.mode === "environment")
    address = environmentProxy(target);
  if (
    !address &&
    proxy.mode === "custom" &&
    proxy[target.protocol.slice(0, -1)]
  ) {
    const url = new URL("http://" + proxy.host + ":" + proxy.port);
    if (proxy.auth) {
      // Proxy transport decodes URL userinfo once. Preserve literal percent signs.
      url.username = encodeURIComponent(proxy.user);
      url.password = encodeURIComponent(proxy.password);
    }
    address = url.href;
  }
  const tls = { ...request.tls };
  if (target.protocol === "https:") {
    if (!tls.ca && ca.enabled && ca.pem)
      tls.ca = [...getCACertificates("default"), ca.pem];
    const client = clients.find(
      (x) => x.host === target.hostname && x.port === (target.port || "443"),
    );
    if (client && !tls.cert && !tls.key && !tls.pfx) {
      if (client.pfx) tls.pfx = Buffer.from(client.pfx, "base64");
      else {
        tls.cert = client.cert;
        tls.key = client.key;
      }
      tls.passphrase = client.passphrase;
    }
  }
  return { ...request, proxy: address, tls };
}
