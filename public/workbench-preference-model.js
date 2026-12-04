export const settingsKey = "local-api-workbench-defaults";

export const endpointMethods = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
];
export const preferences = {
  requestMode: {
    label: "新建或打开接口的默认标签页",
    fallback: "debug",
    options: [
      ["design", "设计"],
      ["debug", "调试"],
    ],
  },
  requestMethod: {
    label: "新建接口默认请求方法",
    fallback: "POST",
    options: endpointMethods.map((method) => [method, method]),
  },
  requestBody: {
    label: "新建接口默认请求正文",
    fallback: "none",
    options: [
      "none",
      "form-data",
      "urlencoded",
      "binary",
      "msgpack",
      "raw",
      "json",
    ].map((format) => [format, format === "json" ? "raw · JSON" : format]),
  },
  queryAddEqual: { label: "Query 值为空时添加等号", fallback: true },
  cookieEncoding: {
    label: "新建接口的 Cookie 值处理方式",
    fallback: "apipost",
    options: [
      ["apipost", "编码处理"],
      ["apipost-name", "仅编码名称"],
      ["raw", "不编码"],
    ],
  },
  folderClick: {
    label: "目录点击设置",
    fallback: "expand-open",
    options: [
      ["open", "打开标签"],
      ["expand", "折叠或展开目录"],
      ["expand-open", "展开并打开标签"],
    ],
  },
  openClone: { label: "克隆后自动跳转至新标签", fallback: false },
};

export function readWorkbenchSettings(storage) {
  let raw;
  try {
    raw = JSON.parse(storage.getItem(settingsKey));
  } catch {
    raw = {};
  }
  return Object.fromEntries(
    Object.entries(preferences).map(([key, { fallback, options }]) => {
      const value = raw?.[key];
      const valid = options
        ? options.some(([option]) => value === option)
        : typeof value === "boolean";
      return [key, valid ? value : fallback];
    }),
  );
}
