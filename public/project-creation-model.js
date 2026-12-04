export const projectCreateCheckpoint = "project-create-needs-review";

const isProjectId = (id) =>
  typeof id === "string" && /^[A-Za-z0-9-]{1,200}$/.test(id);

export function validateCreatedProject(value, input, oldIds) {
  if (
    !value ||
    !isProjectId(value.id) ||
    oldIds.has(value.id) ||
    value.name !== (input.name || "新项目").slice(0, 100) ||
    !Array.isArray(value.requests) ||
    value.requests.length !== 0 ||
    !Array.isArray(value.environments) ||
    value.environments.length === 0 ||
    value.archived ||
    (value.description || "") !== (input.description || "") ||
    !Number.isSafeInteger(value.configRevision) ||
    value.configRevision < 1 ||
    typeof value._diskFingerprint !== "string" ||
    !value._diskFingerprint
  )
    throw Error("无法确认新项目回执");
  return { id: value.id, name: value.name };
}

export function validateProjectRegistry(value, created) {
  const ids = new Set();
  if (
    !Array.isArray(value) ||
    value.some((item) => {
      if (
        !item ||
        !isProjectId(item.id) ||
        ids.has(item.id) ||
        typeof item.name !== "string"
      )
        return true;
      ids.add(item.id);
      return false;
    }) ||
    (created &&
      !value.some(
        (item) =>
          item.id === created.id &&
          item.name === created.name &&
          !item.archived &&
          !item.error,
      ))
  )
    throw Error("无法确认项目列表");
  return value;
}
