import { expect, type App } from "nsh/test";

export async function exerciseDocumentShares(app: App) {
  await app.waitFor("id:page-docs");
  await app.press("id:page-docs");
  await app.waitFor("id:share-new");
  await app.press("id:share-new");
  await app.waitUntil(() => app.enabled("id:share-name"));
  await app.type("id:share-name", "原生受限文档");
  await app.press("text:选择接口");
  await app.type("label:搜索目录或接口", "Native A");
  await app.press("label:全选筛选结果");
  await app.clear("label:搜索目录或接口");
  await app.type("label:搜索目录或接口", "unlisted-native-resource");
  await app.waitFor("text:已选择 1 项");
  await app.keyboard.press("escape");
  await app.waitFor("text:已选择 0 项");
  await app.press("text:选择接口");
  await app.type("label:搜索目录或接口", "Native A");
  await app.press("label:选择 Native A");
  await app.press("id:share-confirm");
  await app.waitFor("id:share-copy");
  await app.waitUntil(() => app.enabled("id:share-copy"));
  await app.press("text:选择接口");
  await app.press("label:选择 Native A");
  await app.press("id:share-confirm");
  await app.waitFor("text:至少选择一项内容");
  await app.keyboard.press("escape");
  await app.waitFor("text:已选择 1 项");
  await app.press("id:share-period");
  await app.press("text:7天有效");
  await app.waitUntil(() => app.enabled("id:share-copy"));
  await app.press("id:share-access");
  await app.press("text:密码");
  await app.waitUntil(
    () => app.enabled("id:share-password") && app.enabled("id:share-copy"),
  );
  expect(app.value("id:share-password")?.length).toBe(6);
  await app.clear("id:share-password");
  await app.type("id:share-password", "local-demo-passphrase");
  await app.submit("id:share-password");
  await app.waitUntil(() => app.enabled("id:share-copy"));
  await app.press("id:share-copy");
  const url = app.clipboard();
  expect(url).toContain("/docs/share/");
  expect(url?.includes("#")).toBe(false);
  expect(url?.includes("local-demo")).toBe(false);
  await app.keyboard.press("escape");
  await app.press("label:编辑 原生受限文档");
  await app.waitFor("id:share-password");
  await app.press("label:显示或隐藏密码");
  await app.waitUntil(
    () => app.value("id:share-password") === "local-demo-passphrase",
  );
  await app.setLifecycle("background");
  await app.setLifecycle("active");
  expect(app.value("id:share-password")).toBe("");
  await app.keyboard.press("escape");
  await app.type("label:搜索分享名称", "无匹配文档");
  await app.waitFor("text:无匹配数据");
  await app.clear("label:搜索分享名称");
  await app.press("label:选择 原生受限文档");
  await app.waitFor("text:批量删除");
  expect(app.shows("id:share-new")).toBe(false);
  await app.press("text:取消");
  await app.waitFor("id:share-new");
  await app.press("label:预览项目文档");
  await app.waitFor("id:share-preview-heading");
  await app.waitFor("text:Native A");
  await app.waitFor("text:响应定义");
  await app.press("text:返回分享");
  await app.waitFor("id:share-new");
  app.onDialog(() => "取消");
  await app.press("label:删除 原生受限文档");
  expect(app.shows("label:编辑 原生受限文档")).toBe(true);
}
