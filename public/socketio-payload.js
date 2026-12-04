export function socketIOBinaryFormat(format) {
  return format === "Base64" || format === "Hexadecimal";
}

export function socketIOMessageArguments(format, body) {
  if (format === "参数数组") {
    const args = JSON.parse(body);
    if (!Array.isArray(args)) throw Error("参数必须是 JSON 数组");
    return args;
  }
  if (format === "JSON") {
    try {
      return [JSON.parse(body)];
    } catch {}
  }
  if (format === "Base64") {
    try {
      return [{ $binary: btoa(atob(body)) }];
    } catch {
      throw Error("请输入有效的 Base64 数据");
    }
  }
  if (format === "Hexadecimal") {
    const hex = body.replace(/\s/g, "");
    if (!/^(?:[a-f0-9]{2})*$/i.test(hex))
      throw Error("请输入成对的十六进制字符");
    const bytes = (hex.match(/../g) ?? [])
      .map((pair) => String.fromCharCode(Number.parseInt(pair, 16)))
      .join("");
    return [{ $binary: btoa(bytes) }];
  }
  return [body];
}
