export const localImportModes = [
  {
    value: "interfaces",
    title: "本地定义文件",
    hint: "自动识别",
    glyph: "☷",
    target: "导入当前项目",
    fileLabel: "选择本地文件",
    help: "支持 Swagger / OpenAPI JSON 或 YAML、Postman Collection、cURL、本地项目 JSON 及部分 Apipost JSON。现代 Apipost JSON 还会导入支持的环境、服务及全局变量；未知资源会拒绝。",
  },
  {
    value: "restore",
    title: "Workbench 备份",
    hint: "项目 JSON",
    glyph: "▧",
    target: "恢复为新的项目副本",
    fileLabel: "选择备份 JSON",
    help: "仅接受 Workbench 完整项目备份；不会覆盖当前项目。备份可能包含环境、历史与凭据，请仅在本机使用。",
  },
  {
    value: "apipost-directory",
    title: "Apipost 原版目录",
    hint: "实验性 JSON 子集",
    glyph: "⑂",
    target: "导入当前项目（原版目录子集）",
    help: "仅选择含 project.json 的已知目录；未知文件会拒绝。不代表完整迁移。",
  },
];
