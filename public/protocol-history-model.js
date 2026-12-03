export const protocolRecordId = (record) => record.id || record.runId || "";
export const protocolStatus = (record) => {
  const value = record.status ?? record.result?.status;
  return typeof value === "string" || typeof value === "number"
    ? value
    : value && typeof value.code === "number"
      ? `gRPC 状态码 ${value.code}`
      : typeof (record.state ?? record.result?.state) === "string"
        ? `会话状态 ${record.state ?? record.result.state}`
        : "未提供状态";
};
export function filterProtocolHistory(project, filters = {}) {
  const records = project.protocolRuns || [];
  const query = String(filters.query || "")
    .trim()
    .toLocaleLowerCase();
  return records
    .map((record, index) => ({ record, index }))
    .filter(
      ({ record }) =>
        (!filters.type || (record.type || "未知协议") === filters.type) &&
        (!filters.status ||
          String(protocolStatus(record)) === filters.status) &&
        (!query || JSON.stringify(record).toLocaleLowerCase().includes(query)),
    )
    .map(({ index }) => index);
}

export function storedProtocolRecord(project, projectId, recordId) {
  if (
    !project ||
    project.id !== projectId ||
    typeof recordId !== "string" ||
    !recordId
  )
    return null;
  const matches = (project.protocolRuns || []).filter(
    (record) => protocolRecordId(record) === recordId,
  );
  return matches.length === 1 ? matches[0] : null;
}
