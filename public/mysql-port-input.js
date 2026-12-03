// Inspect UI text before Number() erases hexadecimal/exponent syntax. Keep
// provider wrappers so the existing MySQL message and input contract stay fixed.
function decimalPortInput(raw, label) {
  const text = raw.trim();
  if (!text) return 0;
  if (!/^\d+$/.test(text))
    throw Error(`${label}端口须为十进制整数0至65535；留空或0使用默认端口`);
  const port = Number(text);
  if (!Number.isInteger(port) || port < 0 || port > 65535)
    throw Error(`${label}端口须为十进制整数0至65535；留空或0使用默认端口`);
  return port;
}
export function mysqlPortInput(raw) {
  return decimalPortInput(raw, "MySQL");
}
export function mongoPortInput(raw) {
  return decimalPortInput(raw, "MongoDB");
}
export function optionalDatabasePort(raw) {
  if (raw === "") return undefined;
  if (
    typeof raw !== "string" ||
    !/^[1-9][0-9]{0,4}$/.test(raw) ||
    Number(raw) > 65535
  )
    throw Error(
      "数据库端口须留空或为1至65535的十进制整数，不接受空格、零或科学计数法",
    );
  return Number(raw);
}
