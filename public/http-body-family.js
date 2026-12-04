export const httpBodyFamilies = Object.freeze([
  "none",
  "form-data",
  "urlencoded",
  "binary",
  "msgpack",
  "raw",
]);

export const httpBodyFamily = (type) => (type === "json" ? "raw" : type);
