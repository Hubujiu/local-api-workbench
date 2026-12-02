import { isDeepStrictEqual } from "node:util";
import protobuf from "protobufjs";
import { compileGrpcSchema } from "./grpc-schema.mjs";

function splitProtoFile(text) {
  const separators = /\s+|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//y;
  const tokens =
    /[a-zA-Z_]\w*|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\S/y;
  let offset = 0,
    previousEnd = 0,
    body = "",
    syntax = "proto2";
  let depth = 0,
    atDeclaration = true;
  const take = () => {
    separators.lastIndex = offset;
    while (separators.exec(text)) offset = separators.lastIndex;
    const start = offset;
    tokens.lastIndex = offset;
    const token = tokens.exec(text)?.[0];
    if (token) offset = tokens.lastIndex;
    return { token, start };
  };
  for (;;) {
    const { token, start } = take();
    if (!token) return { body: body + text.slice(previousEnd), syntax };
    if (
      depth ||
      !atDeclaration ||
      !["syntax", "package", "import", "option", "edition"].includes(token)
    ) {
      if (token === "{") depth++;
      else if (token === "}") depth--;
      atDeclaration = depth === 0 && (token === "}" || token === ";");
      continue;
    }
    if (token === "option" || token === "edition")
      throw Error("gRPC 多文件导出暂不支持文件级 option 或 edition。");
    body += text.slice(previousEnd, start);
    const statement = [];
    for (;;) {
      const { token: part } = take();
      if (part === ";") break;
      if (!part) throw Error("gRPC 文件声明缺少分号。");
      statement.push(part);
    }
    if (token === "syntax") syntax = statement[1]?.slice(1, -1);
    previousEnd = offset;
  }
}

export function apipostGrpcSource(input) {
  const original = compileGrpcSchema(input);
  const { source } = original;
  if (!source.files) return source;
  const entry = source.protoName ?? "main.proto";
  if (
    original.unused.length ||
    original.loaded.some(
      (name) => name !== entry && !Object.hasOwn(source.files, name),
    )
  )
    throw Error(
      "gRPC 多文件导出需要完整的本地依赖图。未使用文件和内置库导入待接入。",
    );
  const parts = original.loaded.map((name) => {
    const content = name === entry ? source.proto : source.files[name];
    return {
      ...splitProtoFile(content),
      package: protobuf.parse(content).package,
    };
  });
  const first = parts[0];
  if (
    !["proto2", "proto3"].includes(first.syntax) ||
    parts.some(
      (part) => part.package !== first.package || part.syntax !== first.syntax,
    )
  )
    throw Error("gRPC 多文件导出要求所有文件位于同一包且使用相同 Proto 语法。");
  const proto =
    `syntax = "${first.syntax}";\n` +
    (first.package ? `package ${first.package};\n` : "") +
    parts.map(({ body }) => body).join("\n");
  if (Buffer.byteLength(proto) > 65536)
    throw Error("gRPC 多文件合并后的单个 Proto 超过 64KiB。");
  const portable = {
    proto,
    ...(source.protoName ? { protoName: source.protoName } : {}),
  };
  let combined;
  try {
    combined = compileGrpcSchema(portable);
  } catch (cause) {
    throw Error("gRPC 多文件合并后的单个 Proto 未能解析。", { cause });
  }
  if (!isDeepStrictEqual(combined.schemaJSON, original.schemaJSON))
    throw Error("gRPC 多文件合并后定义发生变化。");
  return portable;
}
