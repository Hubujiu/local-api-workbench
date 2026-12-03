export function hasSchema(schema) {
  return (
    typeof schema === "boolean" ||
    (schema && typeof schema === "object" && Object.keys(schema).length > 0)
  );
}
export function documentationParameterRows(parameters, form, text) {
  return parameters.map((parameter) => {
    const file = form && parameter.type === "file";
    const type = file
      ? "file"
      : parameter.schema === false
        ? text("禁止值")
        : parameter.schema === true
          ? text("任意")
          : parameter.schema?.type || "string";
    const constraints = hasSchema(parameter.schema)
      ? "\n" + JSON.stringify(parameter.schema)
      : "";
    return [
      parameter.key,
      file
        ? text("文件：{name}", { name: parameter.filename || text("未指定") }) +
          text(parameter.requiresFile ? "（待重新选择）" : "（内容不内嵌）")
        : (parameter.value ?? ""),
      String(type) +
        (parameter.required === true ? " · " + text("必填") : "") +
        constraints,
      text(parameter.enabled === false ? "停用" : "启用"),
      parameter.description || "",
    ];
  });
}
export function documentationResponses(request) {
  const definitions = request.responses ?? [];
  if (
    request.openapiExampleBindingsVersion !== 1 ||
    !Array.isArray(definitions)
  )
    return definitions;
  return definitions.map((definition) => {
    if (
      !definition?.content ||
      typeof definition.content !== "object" ||
      Array.isArray(definition.content)
    )
      return definition;
    const content = { ...definition.content };
    for (const [type, value] of Object.entries(content)) {
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      const media = { ...value };
      delete media.example;
      if (
        media.examples &&
        typeof media.examples === "object" &&
        !Array.isArray(media.examples)
      ) {
        media.examples = Object.fromEntries(
          Object.entries(media.examples).filter(
            ([, entry]) =>
              !entry ||
              typeof entry !== "object" ||
              !Object.hasOwn(entry, "value"),
          ),
        );
        if (!Object.keys(media.examples).length) delete media.examples;
      }
      content[type] = media;
    }
    return { ...definition, content };
  });
}
export function exampleDescription(request, example) {
  if (typeof example.description === "string") return example.description;
  const source = example.openapiExampleSource;
  if (
    request.openapiExampleBindingsVersion !== 1 ||
    source?.kind !== "examples"
  )
    return "";
  const definition = (request.responses || []).find(
    (item) => String(item.status) === String(source.status),
  );
  const entries = definition?.content?.[source.mediaType]?.examples;
  const entry =
    entries && Object.hasOwn(entries, source.key)
      ? entries[source.key]
      : undefined;
  return typeof entry?.description === "string" ? entry.description : "";
}
