export function directoryListFixture(endpoint) {
  return {
    folders: ["业务", "业务/订单", "归档", "归档/推送"],
    requests: [
      ["read", "GET", "查询订单", "/orders", "业务/订单"],
      ["write", "POST", "保存订单", "/submit", "业务"],
      ["outside", "GET", "外部资源", "/elsewhere", ""],
      ["stream-poll", "GET", "推送轮询", "/poll", "归档/推送"],
    ].map(([id, method, name, url, folder]) => ({
      id,
      method,
      name,
      url: endpoint + url,
      folder,
    })),
    protocols: [
      {
        id: "stream",
        type: "sse",
        name: "订单推送",
        url: endpoint + "/stream",
        folder: "归档/推送",
      },
    ],
  };
}
