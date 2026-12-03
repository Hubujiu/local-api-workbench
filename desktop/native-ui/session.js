export function localSession(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    /* handled below */
  }
  const token = url && new URLSearchParams(url.hash.slice(1)).get("token");
  if (
    !url ||
    url.protocol !== "http:" ||
    url.hostname !== "127.0.0.1" ||
    !url.port ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    !/^[a-f0-9]{64}$/.test(token || "")
  ) {
    throw Error("请从桌面启动器打开工作台，以连接本次启动的本地服务。");
  }
  return { url, token };
}

export function serviceFetch(origin, transport) {
  return (path, init = {}) => {
    const target = new URL(path, origin);
    if (
      target.origin !== origin ||
      !target.pathname.startsWith("/api/") ||
      target.username ||
      target.password
    ) {
      throw Error("此操作需要当前工作台的本地服务");
    }
    return transport(target.href, { ...init, redirect: "error" });
  };
}
