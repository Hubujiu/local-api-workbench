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

export function directoryClipboardFixture(endpoint) {
  const data = directoryListFixture(endpoint);
  data.requests.push({
    id: "order-query",
    name: "订单 GraphQL",
    folder: "业务",
    method: "POST",
    url: endpoint + "/graphql",
    bodyType: "json",
    graphqlEditorVersion: 1,
    body: JSON.stringify({ query: "query Orders { orders { id } }" }),
  });
  return {
    ...data,
    settings: {
      grpcDefinitions: [{
        id: "order-rpc",
        name: "订单 gRPC",
        folder: "业务",
        target: "grpc://127.0.0.1:2",
        proto: 'syntax = "proto3"; package local; message Order { string id = 1; } service Orders { rpc Lookup(Order) returns (Order); }',
        service: "local.Orders",
        method: "Lookup",
      }],
      socketioDefinitions: [{
        id: "order-socket",
        name: "订单 Socket.IO",
        folder: "业务",
        url: endpoint,
        path: "/socket.io",
        events: ["order"],
        version: 4,
        transport: "auto",
      }],
    },
  };
}
