export function socketIOListenerRows(events, stored = []) {
  const selected = new Set(events ?? []);
  const rows = stored.map((row) => ({
    ...row,
    enabled: row.enabled && (events == null || selected.has(row.name)),
  }));
  const represented = new Set(socketIOListenerNames(rows));
  for (const name of selected) {
    if (represented.has(name)) continue;
    const row = rows.find((entry) => entry.name === name);
    if (row) row.enabled = true;
    else rows.push({ name, description: "", enabled: true });
  }
  return rows;
}

export function socketIOListenerNames(rows) {
  return [
    ...new Set(
      rows
        .filter((row) => row.enabled && row.name.trim())
        .map((row) => row.name),
    ),
  ];
}

export function sameSocketIOListeners(left, right) {
  return (
    left === right ||
    (Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((event) => right.includes(event)))
  );
}
