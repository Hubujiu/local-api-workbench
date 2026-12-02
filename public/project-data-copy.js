// Stored project data is JSON. QuickJS does not expose the host structured clone API.
export function copyProjectData(value) {
  if (typeof globalThis.structuredClone === "function")
    return globalThis.structuredClone(value);
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}
