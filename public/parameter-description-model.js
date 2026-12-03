export function descriptionRecord(value, allowed) {
  if (
    !value ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    throw Error("参数说明须为普通对象");
  const fields = Object.getOwnPropertyDescriptors(value);
  for (const key of Reflect.ownKeys(value))
    if (
      typeof key !== "string" ||
      !allowed.includes(key) ||
      !fields[key].enumerable ||
      !Object.hasOwn(fields[key], "value")
    )
      throw Error("参数说明包含未知字段或访问器");
}
export function descriptionList(rows) {
  if (
    !Array.isArray(rows) ||
    rows.length > 2000 ||
    Object.getPrototypeOf(rows) !== Array.prototype ||
    Reflect.ownKeys(rows).length !== rows.length + 1
  )
    throw Error("参数说明数组格式或数量无效");
  const fields = Object.getOwnPropertyDescriptors(rows);
  for (let i = 0; i < rows.length; i++)
    if (!fields[i]?.enumerable || !Object.hasOwn(fields[i], "value"))
      throw Error("参数说明数组不能含空洞或访问器");
  return rows;
}
export function validateParameterDescriptions(rows = []) {
  descriptionList(rows);
  const keys = new Set();
  let bytes = 0;
  for (let i = 0; i < rows.length; i++) {
    const entry = rows[i];
    descriptionRecord(entry, ["key", "description", "apipostSource"]);
    if (
      typeof entry.key !== "string" ||
      !entry.key.trim() ||
      entry.key !== entry.key.trim() ||
      entry.key.length > 200 ||
      keys.has(entry.key)
    )
      throw Error("参数说明名称无效或重复");
    if (
      typeof entry.description !== "string" ||
      entry.description.length > 8000
    )
      throw Error("参数说明最多8000字符");
    if (entry.apipostSource !== undefined) {
      descriptionRecord(entry.apipostSource, ["projectId", "id"]);
      for (const value of Object.values(entry.apipostSource))
        if (typeof value !== "string" || !value.trim() || value.length > 200)
          throw Error("参数说明来源无效");
      if (typeof entry.apipostSource.projectId !== "string")
        throw Error("参数说明来源缺少项目标识");
    }
    keys.add(entry.key);
    bytes += new TextEncoder().encode(JSON.stringify(entry)).length;
    if (bytes > 1024 * 1024) throw Error("参数说明库合计最多1MiB");
  }
  return rows;
}
