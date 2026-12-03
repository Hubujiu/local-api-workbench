export const searchableValues = (entry) =>
  [entry.key, entry.note, entry.description].filter(
    (value) => typeof value === "string",
  );

export function matchesRawHelperEntry(entry, query) {
  const term = query.trim().toLowerCase();
  return (
    !term ||
    searchableValues(entry).some((value) => value.toLowerCase().includes(term))
  );
}

export function rawHelperVariableNames(project, environmentId, request) {
  if (request !== undefined && !project.requests?.includes(request))
    throw Error("当前请求不属于此项目，未读取变量");
  const environment = project.environments?.find(
    (item) => item.id === environmentId,
  );
  const names = new Map(
    Object.keys(project.globalVariables || {}).map((name) => [
      name,
      "全局变量",
    ]),
  );
  const collectionId = request?.postmanCollectionId;
  if (collectionId !== undefined) {
    // Use only the current owned request's live collection entries, not its
    // definitions/initial values or other collections. Debug precedence is
    // global < owning collection < active environment.
    const collection = project.postmanCollections?.items?.find(
      (item) => item.id === collectionId,
    );
    if (!collection) throw Error("当前请求的 Postman 集合不可用");
    for (const name of Object.keys(collection.variables))
      names.set(name, "集合变量");
  }
  for (const name of Object.keys(environment?.variables || {}))
    names.set(name, "环境变量");
  return Array.from(names, ([name, scope]) => ({ name, scope }));
}

export const bodyDynamicToken = (id) => `{{@value:${id}}}`;

export function rawHelperFixedValue(value) {
  if (typeof value !== "string" || !value.length) return null;
  const preview = JSON.stringify(value);
  if (new TextEncoder().encode(preview).length > 65536) return null;
  return {
    preview,
    spec: { source: "fixed", value, format: "json", functions: [] },
  };
}

export const rawHelperMockGroups = [
  [
    "数值与布尔",
    [
      ["integer", "整数", "@integer(1,100)", "integer"],
      ["boolean", "布尔值", "@boolean()", "boolean"],
    ],
  ],
  [
    "日期",
    [
      ["date", "日期（年-月-日）", "@date()", "string"],
      ["datetime", "ISO 日期时间（UTC 午夜）", "@datetime()", "string"],
    ],
  ],
  ["标识", [["uuid", "UUID", "@uuid()", "string"]]],
  [
    "网络与邮箱",
    [
      ["url", "示例网址", "@url()", "string"],
      ["ip", "示例 IPv4", "@ip()", "string"],
      ["email", "示例邮箱", "@email()", "string"],
    ],
  ],
  [
    "姓名和文本",
    [
      ["cname", "中文姓名", "@cname()", "string"],
      ["name", "英文姓名", "@name()", "string"],
      ["word", "8 位小写字母", "@word(8)", "string"],
    ],
  ],
];
const mockRules = new Map(
  rawHelperMockGroups.flatMap(([, items]) =>
    items.map(([id, , value, type]) => [id, { value, type }]),
  ),
);

export function rawHelperMockPreset(id) {
  const rule = mockRules.get(id);
  return rule
    ? { spec: { source: "mock", ...rule, format: "json", functions: [] } }
    : null;
}
