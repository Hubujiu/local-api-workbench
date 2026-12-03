export function createRequest(name: string, folder = "") {
  return {
    id: crypto.randomUUID(),
    name,
    folder,
    method: "GET",
    url: "",
    headers: [],
    query: [],
    path: [],
    cookies: [],
    auth: { type: "none" },
    bodyType: "none",
    body: "",
    form: [],
    before: [],
    after: [],
    examples: [],
    assertions: [],
    extract: [],
    schema: {},
    description: "",
    timeout: 15000,
  };
}
export function addWelcomeRequest(project: any, origin: string) {
  const request = createRequest("示例 · 创建用户", "示例接口");
  project.environments[0].variables.baseUrl = origin;
  project.requests.push({
    ...request,
    method: "POST",
    url: origin + "/mock/" + project.id + "/" + request.id,
    bodyType: "json",
    body: JSON.stringify(
      {
        id: 0,
        username: "username",
        firstName: "",
        lastName: "",
        email: "",
        password: "",
        phone: "",
        userStatus: 0,
      },
      null,
      2,
    ),
    description: "本地 Mock 响应示例，不是真实用户账户服务。",
    examples: [
      {
        name: "成功响应",
        status: 200,
        body: JSON.stringify(
          { message: "欢迎使用 Local API", local: true },
          null,
          2,
        ),
      },
    ],
    assertions: [{ target: "status", op: "eq", value: 200 }],
  });
}
