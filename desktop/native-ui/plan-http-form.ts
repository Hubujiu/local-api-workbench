import { signal } from "nsh";
import { parseDynamicEdits } from "../../public/dynamic-value-model.js";
import { applyStepEdits } from "../../public/step-snapshot-model.js";
import type { RecordData } from "./workspace";

export const pairFields = ["headers", "query", "path", "cookies", "form"];
export function dynamicFields(spec?: RecordData) {
  return {
    enabled: !!spec,
    source: spec?.source || "fixed",
    value:
      !spec || spec.source === "fixed"
        ? JSON.stringify(spec?.value ?? null)
        : String(spec.value ?? ""),
    type: spec?.type || "string",
    seed: String(spec?.seed ?? ""),
    functions: (spec?.functions || []).join(","),
    format: spec?.format || "json",
  };
}

export function createHTTPForm(initial: RecordData) {
  const request = initial.request;
  const fields = signal<RecordData>({ name: initial.name });
  const field = (key: string, fallback?: any) =>
    Object.hasOwn(fields(), key) ? fields()[key] : (request[key] ?? fallback);
  const set = (key: string, value: any) =>
    fields.set({ ...fields(), [key]: value });
  const groups = signal<Record<string, RecordData[]>>({});
  const touched = new Set<string>();
  const body = signal<Record<string, RecordData>>(
    Object.fromEntries(
      Object.entries(request.bodyDynamic || {}).map(([id, v]) => [
        id,
        dynamicFields(v as RecordData),
      ]),
    ),
  );
  let bodyChanged = false;
  function bodyValues(next: Record<string, RecordData>) {
    bodyChanged = true;
    body.set(next);
  }
  function makeRow(group: string, row: RecordData, index: number) {
    const base = { ...row, index, keyId: crypto.randomUUID() };
    if (group === "assertions")
      return {
        ...base,
        target: row.target || "status",
        op: row.op || "eq",
        value: JSON.stringify(Object.hasOwn(row, "value") ? row.value : 200),
      };
    if (group === "extract")
      return {
        ...base,
        name: row.name || "",
        source: row.source || "json",
        scope: row.scope || "runtime",
        path: row.path || "",
        group: String(row.group ?? 0),
      };
    return {
      ...base,
      key: row.key || "",
      value: String(row.value ?? ""),
      enabled: row.enabled !== false,
      type: row.type || "text",
      requiresFile: row.requiresFile ?? (row.type === "file" && !row.filename),
      dynamic: dynamicFields(row.dynamic),
    };
  }
  groups.set(
    Object.fromEntries(
      [...pairFields, "assertions", "extract"].map((k) => [
        k,
        (request[k] || []).map((v: RecordData, i: number) => makeRow(k, v, i)),
      ]),
    ),
  );
  const rows = (key: string) => groups()[key];
  function write(key: string, list: RecordData[]) {
    touched.add(key);
    groups.set({ ...groups(), [key]: list });
  }
  const patch = (key: string, id: string, values: RecordData) =>
    write(
      key,
      rows(key).map((r) => (r.keyId === id ? { ...r, ...values } : r)),
    );
  function candidate() {
    const edits = { ...fields() },
      pairs: RecordData = {},
      rules: RecordData = {};
    for (const key of touched) {
      if (!pairFields.includes(key)) rules[key] = rows(key);
      else
        pairs[key] = rows(key).map((r) => ({
          ...r,
          dynamic: parseDynamicEdits(
            r.dynamic,
            request[key]?.[r.index]?.dynamic,
          ),
        }));
    }
    if (bodyChanged || Object.hasOwn(edits, "body")) {
      const next: RecordData = {};
      for (const [id, value] of Object.entries(body())) {
        const spec = parseDynamicEdits(value, request.bodyDynamic?.[id]);
        if (spec) next[id] = { ...spec, format: value.format };
      }
      edits.bodyDynamic = next;
    }
    return applyStepEdits(initial, edits, pairs, rules);
  }
  return {
    field,
    set,
    rows,
    patch,
    body,
    bodyValues,
    candidate,
    add: (key: string) => write(key, [...rows(key), makeRow(key, {}, -1)]),
    remove: (key: string, id: string) =>
      write(
        key,
        rows(key).filter((r) => r.keyId !== id),
      ),
  };
}
export type HTTPForm = ReturnType<typeof createHTTPForm>;
