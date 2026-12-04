const excluded = ["__proto__", "constructor", "prototype"];

export function designPathNames(url) {
  if (typeof url !== "string" || /[\u0000-\u0020\\]/u.test(url)) return [];
  const match =
    /^(?:https?:\/\/[^/?#]+|\{\{[^{}]+\}\})(\/[^?#]*)?(?:[?#]|$)/iu.exec(url);
  const relative = url.startsWith("/") && !url.startsWith("//");
  const pathname = relative ? url.split(/[?#]/u)[0] : match?.[1] || "";
  if (!pathname) return [];
  const whole = new Map();
  const counts = new Map();
  for (const segment of pathname.split("/")) {
    const parsed = /^\{([A-Za-z0-9_.-]{1,100})\}$/u.exec(segment);
    if (parsed && !excluded.includes(parsed[1]))
      whole.set(parsed[1], (whole.get(parsed[1]) || 0) + 1);
  }
  if (!whole.size) return [];
  // The ordinary serializer replaces a token globally. Do not add a binding
  // that would also alter a query, fragment or partial path.
  for (const [, name] of url.matchAll(/\{([A-Za-z0-9_.-]{1,100})\}/gu))
    if (whole.has(name)) counts.set(name, (counts.get(name) || 0) + 1);
  return [...whole]
    .filter(([name, count]) => counts.get(name) === count)
    .map(([name]) => name);
}

export function usesDesignPathDraft(project, request) {
  return Boolean(
    request &&
      Array.isArray(request.path) &&
      request.graphqlEditorVersion !== 1 &&
      !project?.settings?.nativeInheritance &&
      !request.nativeInheritance &&
      request.scriptURLMode !== "sdk" &&
      request.scriptURLRuntime === undefined &&
      !request.path.some((row) => Object.hasOwn(row, "pathSerialization")),
  );
}

const blank = (key) => ({
  key,
  value: "",
  enabled: true,
  required: true,
  schema: { type: "string" },
});
const untouched = (row, key) =>
  row.key === key &&
  row.value === "" &&
  row.enabled === true &&
  row.required === true &&
  Object.keys(row).length === 5 &&
  row.schema?.type === "string" &&
  Object.keys(row.schema).length === 1;

export function syncDesignPathRows(rows, url, owned) {
  const current = new Set(designPathNames(url));
  const keep = new Map();
  const path = rows.filter((row) => {
    const sourceKey = owned.get(row);
    if (!sourceKey) return true;
    if (current.has(sourceKey) && row.key === sourceKey) {
      keep.set(row, sourceKey);
      return true;
    }
    return !untouched(row, sourceKey);
  });
  const known = new Set(path.map((row) => row.key));
  for (const key of current) {
    if (known.has(key)) continue;
    const generated = blank(key);
    path.push(generated);
    keep.set(generated, key);
  }
  return { path, keep };
}

export function designPathTabLabel(request, { debug = false } = {}) {
  const count = (request.path || []).filter(
    (row) => typeof row.key === "string" && row.key.trim(),
  ).length;
  return count ? `Path${debug ? " " : ""}(${count})` : "Path";
}
