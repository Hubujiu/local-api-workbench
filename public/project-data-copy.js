// Stored project data is JSON. QuickJS does not expose the host structured clone API.
export function copyProjectData(value) {
  if (typeof globalThis.structuredClone === "function")
    return globalThis.structuredClone(value);
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

// Object member order is not part of stored project data. Array order is significant.
export function sameProjectData(left, right) {
  const members = (_key, value) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map((key) => [key, value[key]]),
        )
      : value;
  return JSON.stringify(left, members) === JSON.stringify(right, members);
}
