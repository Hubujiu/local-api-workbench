export function ownsDebugPairComposer(kind, page, mode, parameter, request) {
  return (
    page === "apis" &&
    mode === "debug" &&
    kind === parameter &&
    (kind === "headers" ||
      kind === "query" ||
      (kind === "cookies" && request?.graphqlEditorVersion !== 1))
  );
}

export function debugPairFromKey(key) {
  if (typeof key !== "string" || !key.trim()) return null;
  return { key, value: "", enabled: true };
}

export function debugPairSelection(rows) {
  const enabled = rows.filter((row) => row.enabled !== false).length;
  return {
    checked: enabled === rows.length,
    indeterminate: enabled > 0 && enabled < rows.length,
    disabled: rows.length === 0,
  };
}

export const debugCookieSelection = debugPairSelection;
export const headerNames = [
  "Accept",
  "Accept-Encoding",
  "Accept-Language",
  "Cache-Control",
  "Content-Type",
  "If-Match",
  "If-Modified-Since",
  "If-None-Match",
  "If-Unmodified-Since",
  "Range",
];

export function debugQueryEqualityLabel(checked) {
  return checked
    ? "当参数值为空时，自动添加等号"
    : "当参数值为空时，不添加等号";
}

export const newMultipartTextRow = (key) => {
  const row = debugPairFromKey(key);
  return row && { ...row, type: "text" };
};

export function multipartSelection(rows) {
  const checked = rows.filter(({ enabled }) => enabled !== false).length;
  return {
    disabled: rows.length === 0,
    checked: checked > 0 && checked === rows.length,
    indeterminate: checked > 0 && checked < rows.length,
  };
}
