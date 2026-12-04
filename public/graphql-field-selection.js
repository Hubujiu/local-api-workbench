export const pathKey = (path) => JSON.stringify(path);

export function selectedLeaves(
  fields,
  field,
  path,
  ancestors = new Set(),
  result = [],
) {
  const children = fields.get(field.type.name);
  if (
    !children?.length ||
    ancestors.has(field.type.name) ||
    path.length >= 16
  ) {
    result.push(path);
    if (result.length > 500) throw Error("请选择不超过 500 个 GraphQL 字段");
    return result;
  }
  const seen = new Set([...ancestors, field.type.name]);
  for (const child of children)
    selectedLeaves(fields, child, [...path, child.name], seen, result);
  return result;
}

function operationVariables(source) {
  let startAt = 0;
  while (startAt < source.length) {
    if (/[\s,\ufeff]/.test(source[startAt])) startAt++;
    else if (source[startAt] === "#") {
      while (startAt < source.length && !/[\r\n]/.test(source[startAt]))
        startAt++;
    } else break;
  }
  const operation =
    /^(?:query|mutation|subscription)\b(?:\s+[_A-Za-z][_0-9A-Za-z]*)?\s*\(/.exec(
      source.slice(startAt),
    );
  if (!operation) return "";
  const start = startAt + operation[0].length - 1;
  let depth = 1;
  for (let at = start + 1; at < source.length; at++) {
    if (source[at] === "#") {
      while (at < source.length && !/[\r\n]/.test(source[at])) at++;
      continue;
    }
    if (source[at] === '"') {
      const quote = source.startsWith('"""', at) ? '"""' : '"';
      at += quote.length;
      while (at < source.length && !source.startsWith(quote, at)) {
        if (source[at] === "\\") at++;
        at++;
      }
      at += quote.length - 1;
      continue;
    }
    if (source[at] === "(") depth++;
    if (source[at] === ")" && --depth === 0) return source.slice(start, at + 1);
  }
  return "";
}

export function buildGraphQLFieldQuery(schema, selection, original) {
  const variables = operationVariables(original);
  const tree = new Map();
  for (const path of selection.leaves.values()) {
    let parent = tree;
    for (const part of path) {
      if (!parent.has(part)) parent.set(part, new Map());
      parent = parent.get(part);
    }
  }
  const body = (name, children, path, depth) => {
    const indent = "  ".repeat(depth);
    const lines = (schema.fields.get(name) || []).flatMap((field) => {
      const child = children.get(field.name);
      if (!child) return [];
      const next = [...path, field.name];
      const values = selection.arguments.get(pathKey(next));
      const args = (field.args || [])
        .filter(({ name }) => values?.[name])
        .map(({ name }) => `${name}: ${values[name]}`);
      const label = args.length
        ? `${field.name}(${args.join(", ")})`
        : field.name;
      if (!schema.fields.get(field.type.name)?.length) return [indent + label];
      return [
        indent + label + " {",
        ...(child.size
          ? body(field.type.name, child, next, depth + 1)
          : [indent + "  __typename"]),
        indent + "}",
      ];
    });
    return lines;
  };
  const operations = schema.roots.flatMap(({ name, role }) => {
    const chosen = tree.get(name);
    if (!chosen?.size) return [];
    return [
      `${role} ${name}${variables} {\n${body(name, chosen, [name], 1).join("\n")}\n}`,
    ];
  });
  if (operations.length) return operations.join("\n\n");
  const root = schema.roots.find(({ name }) => name === selection.root);
  return root ? `${root.role} ${root.name}${variables} ` : "";
}
