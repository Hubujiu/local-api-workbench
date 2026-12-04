export function workspaceTreeFixture(endpoint) {
  const folder = "示例接口";
  return {
    requests: [
      {
        id: "verification",
        name: "Verification",
        method: "GET",
        url: endpoint + "/verification",
      },
      ...[
        ["create", "创建用户", "POST"],
        ["read", "获取用户信息", "GET"],
        ["update", "修改用户信息", "PUT"],
        ["remove", "删除用户", "DELETE"],
      ].map(([id, name, method]) => ({
        id,
        name,
        method,
        url: endpoint + "/" + id,
        folder,
      })),
    ],
    documents: [
      {
        id: "fixture-document",
        title: "什么是Apipost单机版？",
        content: "# 本地测试用文档\n\n本文仅为界面验证生成。",
      },
    ],
    protocols: [
      {
        id: "sse-sample",
        type: "sse",
        name: "SSE调试示例",
        folder,
        url: endpoint + "/sse",
      },
    ],
  };
}
