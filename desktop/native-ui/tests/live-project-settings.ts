import { expect, type App } from "nsh/test";
export async function exerciseProjectSettings(app: App) {
  await app.waitFor("id:page-settings");
  await app.press("id:page-settings");
  await app.waitFor("id:project-storage-path");
  await app.press("id:project-edit-description");
  await app.type("id:project-metadata-input", "本机原生配置验证");
  await app.press("id:project-form-submit");
  await app.waitFor("text:本机原生配置验证");
  await app.press("id:settings-nav-statuses");
  await app.press("id:new-interface-status");
  await app.type("id:interface-status-name", "已核对");
  await app.press("text:保存");
  await app.waitFor("text:已核对");
  await app.press("label:将 已核对 设为默认状态");
  await app.waitUntil(() => !app.shows("label:将 已核对 设为默认状态"));
  await app.press("id:settings-nav-env");
  await app.press("text:＋ 新建环境");
  await app.type("label:环境名称", "核对环境");
  await app.clear("id:environment-variables");
  await app.type("id:environment-variables", '{"site":"本地"}');
  await app.press("id:project-form-submit");
  await app.waitFor("text:核对环境");
  await app.press("id:settings-nav-parameters");
  await app.press("label:新增 Header 参数");
  await app.type("label:Header参数名", "X-Review");
  await app.type("label:Header参数值", "native");
  await app.press("text:保存配置");
  await app.waitFor("text:已保存到本地");
  await app.press("id:settings-nav-import");
  const document = {
    openapi: "3.0.3",
    info: { title: "本机导入验证", version: "1" },
    paths: {
      "/native-a": {
        get: {
          summary: "Native A",
          responses: { "200": { description: "OK" } },
        },
      },
      "/native-b": {
        get: {
          summary: "Native B",
          responses: { "200": { description: "OK" } },
        },
      },
    },
  };
  app.onPick(() => [
    {
      name: "native.json",
      type: "application/json",
      data: new TextEncoder().encode(JSON.stringify(document)),
    },
  ]);
  await app.press("id:manual-import-file");
  await app.waitFor("text:native.json");
  await app.press("id:manual-preview-openapi");
  await app.waitFor("label:Native B", { timeout: 7000 });
  await app.press("label:Native B");
  expect(app.enabled("id:project-form-submit")).toBe(false);
  await app.press("id:import-review-refresh");
  await app.waitUntil(() => app.enabled("id:project-form-submit"));
  await app.press("id:project-form-submit");
  await app.waitFor("text:已导入项目");
  await app.press("id:settings-nav-mcp");
  await app.waitFor("id:mcp-native-permissions");
  await app.waitUntil(() => app.enabled("id:mcp-native-permissions"));
  await app.press("id:mcp-native-permissions");
  await app.waitFor("label:开启本机 MCP 服务");
  await app.press("label:开启本机 MCP 服务");
  await app.press("label:协议工作台");
  await app.press("id:project-form-submit");
  await app.waitFor("text:已保存 MCP 授权");
  await app.press("text:查看本机配置");
  await app.waitUntil(() => app.enabled("text:复制配置"));
  await app.press("text:复制配置");
  await app.waitFor("text:已复制配置");
  expect(app.clipboard()?.includes("Authorization")).toBe(true);
  await app.press("id:mcp-native-permissions");
  await app.waitFor("label:开启本机 MCP 服务");
  await app.press("label:开启本机 MCP 服务");
  await app.press("id:project-form-submit");
  await app.waitFor("text:MCP 已关闭，令牌已撤销");
  expect(app.enabled("text:复制配置")).toBe(false);
}
