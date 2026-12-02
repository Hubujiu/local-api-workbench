const countKinds = {
  create: "created",
  update: "updated",
  reuse: "reused",
  skip: "skipped",
  trash: "trashed",
};
export const kindLabels = {
  api: "接口",
  model: "数据模型",
  folder: "目录",
  environment: "环境",
};
export const apipostImportKinds = {
  ...kindLabels,
  document: "Markdown 文档",
  case: "接口用例",
  "case-folder": "用例目录",
  "model-folder": "模型目录",
  "protocol-bundle": "关联协议定义",
  "plan-bundle": "执行计划",
  "collection-bundle": "集合配置",
  globals: "项目配置",
  artifacts: "来源目录附属文件",
};
export const actionLabels = {
  create: "新增",
  reuse: "复用",
  update: "更新",
  skip: "跳过",
  trash: "移除",
  block: "冲突",
};
const validCount = (value) => Number.isSafeInteger(value) && value >= 0;
const MAX_FILE = 1024 * 1024;

export async function readDefinitionFileReviewInput(file, format) {
  const apipost = format === "apipost";
  if (
    !(apipost ? /\.json$/i : /\.(json|ya?ml)$/i).test(file.name) ||
    file.size < 1 ||
    file.size > MAX_FILE
  )
    throw Error(
      apipost
        ? "请选择不超过 1 MiB 的本地 Apipost JSON 文件"
        : "请选择不超过 1 MiB 的本地 Swagger / OpenAPI JSON 或 YAML 文件",
    );
  const bytes = await file.arrayBuffer();
  if (bytes.byteLength !== file.size)
    throw Error("文件读取结果已变化，请重新选择");
  const document = new TextDecoder("utf-8", {
    fatal: true,
    ignoreBOM: true,
  }).decode(bytes);
  return Object.freeze({
    format,
    document,
    selection: Object.freeze({ mode: "all" }),
  });
}

export function assertOpenAPIReview(
  preview,
  revision,
  excluded,
  apipost = false,
) {
  const receiptInvalid = () => {
    throw Error("预览回执无效或项目版本已变化，请重新加载后预览");
  };
  if (
    preview?.version !== 1 ||
    preview.configRevision !== revision ||
    !validCount(preview.expiresAt) ||
    !Array.isArray(preview.items) ||
    !Array.isArray(preview.blockers) ||
    !Array.isArray(preview.warnings) ||
    typeof preview.noOp !== "boolean" ||
    !preview.counts ||
    preview.items.length > 5000
  )
    receiptInvalid();
  const tallies = Object.fromEntries(
    Object.values(countKinds).map((key) => [key, 0]),
  );
  for (const item of preview.items) {
    if (
      !item ||
      typeof item.kind !== "string" ||
      !Object.hasOwn(actionLabels, item.action)
    )
      receiptInvalid();
    const tally = Object.hasOwn(countKinds, item.action)
      ? countKinds[item.action]
      : null;
    if (tally) tallies[tally]++;
  }
  if (Object.keys(tallies).some((key) => tallies[key] !== preview.counts[key]))
    receiptInvalid();
  if (!preview.blockers.length && !preview.noOp) {
    if (
      typeof preview.token !== "string" ||
      !preview.token ||
      preview.token.length > 4096 ||
      !["createdLineages", "addedSnapshots", "prunedSnapshots"].every((key) =>
        validCount(preview.historyImpact?.[key]),
      )
    )
      receiptInvalid();
  }
  return (
    !preview.blockers.length &&
    !preview.noOp &&
    tallies.created > 0 &&
    preview.historyImpact.prunedSnapshots === 0 &&
    preview.items.every(
      ({ key, kind, action, reason }) =>
        Object.hasOwn(apipost ? apipostImportKinds : kindLabels, kind) &&
        (excluded?.has(key)
          ? action === "skip" && reason === "not_selected"
          : action === "create" || action === "reuse"),
    )
  );
}

export function assertOpenAPIApplyReceipt(applied, preview) {
  if (
    !applied ||
    applied.noOp !== false ||
    applied.configRevision !== preview.configRevision + 1 ||
    !validCount(applied.revision) ||
    applied.revision < applied.configRevision ||
    Object.values(countKinds).some(
      (key) => applied.counts?.[key] !== preview.counts[key],
    )
  )
    throw Error("导入回执缺失或版本不匹配");
}
