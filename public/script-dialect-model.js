/** Explicit compatibility choice: existing projects never change semantics silently. */
export function normalizeScriptDialect(value = "legacy") {
  if (value !== "legacy" && value !== "apipost8")
    throw Error("脚本兼容模式必须为 legacy 或 apipost8");
  return value;
}
export const scriptDialectNotice =
  "切换会改变本请求及其共享脚本中的 apt.response.json、headers、cookies 、apt.variables 和请求快捷方法语义；Apipost 8 子集使用 json()、集合读取方法和请求局部变量；请求快捷方法采用现代值转换与 JSON 路径语义。pm API 不随模式切换，不代表完整 SDK 兼容。";

export function normalizeScriptURLMode(value = "string") {
  if (value !== "string" && value !== "sdk")
    throw Error("URL脚本模式必须为 string 或 sdk");
  return value;
}
export const scriptURLModeNotice =
  "SDK URL模式将本请求及共享脚本中的 pm.request.url / apt.request.url 改为可变Url对象，而非字符串。原URL查询保留原编码，Query表格项仍按表单编码；Path整段 {name} 转为SDK路径变量。状态最多64KiB，不支持函数值或外部变量解析器；cURL仅支持无前置脚本或操作的请求定义；OpenAPI仅支持无前置处理、无运行时状态的静态URL定义；Path须为一一对应的完整命名段，Query名称须唯一；其余请使用项目备份。";

export const scriptSandboxHelp = [
  "JavaScript 在独立 QuickJS 沙箱中执行，无文件/Node或任意模块访问。支持Promise/await、有界定时器及pm.sendRequest(config[, callback]) HTTP子请求（最多10次/并发4次、总计仍限2秒），以及 apt.setVar/getVar、set/removeRequestQuery/Header/Body、pm.environment/pm.globals（持久化）、pm.variables（仅当前请求）、pm.response、pm.test/Chai断言、CryptoJS（含受限安全随机数）、lodash（_）、moment、uuid、JSON5（输入/输出各64KiB）、有界 csv2array(text) / xml2Json(text) 和 console.log；累计250ms脚本运行预算（墙钟时间，不含HTTP等待）、2秒worker总截止、16MiB VM 内存限制。前置 getFinalRequestRawBody() 支持至多64KiB的 raw/JSON正文及已有变量替换，写回后避免发送时重复替换；暂不支持表单和声明式动态正文。后置脚本可用 apt.visualizer.set(template, data) 生成隔离的静态表格/列表；数据库操作须单独授权会话连接。",
  "表单支持 pm.request.body.update 和 urlencoded/formdata 集合；one/all/each 的文本项可赋值或 update。最多1000项，单值64KiB、文本合计256KiB；文件仅提供已选择的元数据，不接受路径或新增文件。后置 setBody/setCode 仅生成独立脚本视图，不改写网络证据。",
];
