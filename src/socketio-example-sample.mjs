import {
  resolveSocketIOSchemaModels,
  socketIODefaultMatchesType,
  socketIOEnumMatchesType,
  socketIOCombinations,
} from "../public/socketio-example-schema.js";
import { validateResourceJSON } from "./api-resource-lifecycle.mjs";
import { sampleProjectSchema } from "./mock-fields.mjs";
import { parseManualMockCall } from "./manual-mock-call.mjs";
import { createNativeMockEvaluator } from "./native-mock-library.mjs";

function mockValue(rule, type, evaluate) {
  let source = rule;
  if (rule.startsWith("@")) {
    if (!parseManualMockCall(rule)) throw Error("此 Mock 表达式尚未接入");
    source = evaluate(rule);
    if (type === "string") return source;
  }
  if (type === "string" && !source.startsWith('"')) return source;
  try {
    return JSON.parse(source);
  } catch {
    if (type === "string" || type === undefined) return source;
    throw Error("Mock 规则须为与字段类型一致的 JSON 值或内置函数");
  }
}

export function sampleSocketIOExample(project, schema, random = Math.random) {
  validateResourceJSON(schema);
  const resolved = resolveSocketIOSchemaModels(
    schema,
    new Map((project.dictionary ?? []).map((model) => [model.id, model])),
  );
  let evaluator;
  const evaluate = (rule) => {
    evaluator ??= createNativeMockEvaluator(random);
    return evaluator.evaluateParameter(rule);
  };
  const apply = (node) => {
    const next = { ...node };
    if (node.properties)
      next.properties = Object.fromEntries(
        Object.entries(node.properties).map(([key, child]) => [
          key,
          apply(child),
        ]),
      );
    if (node.items) next.items = apply(node.items);
    for (const key of socketIOCombinations) {
      if (!node[key]) continue;
      const branches = node[key].map(apply);
      const start =
        key === "allOf" ? 0 : Math.floor(random() * branches.length);
      next[key] = [...branches.slice(start), ...branches.slice(0, start)];
    }
    const rule = node["x-schema-mock"]?.trim();
    if (!rule) {
      if (node.format && (!node.type || node.type === "string")) {
        delete next.default;
        delete next.enum;
        return next;
      }
      if (
        node.default !== undefined &&
        !socketIODefaultMatchesType(node.default, node.type)
      )
        throw Error("默认值须为与字段类型一致的标量 JSON。");
      if (
        node.enum !== undefined &&
        !socketIOEnumMatchesType(node.enum, node.type)
      )
        throw Error("枚举须为与字段类型一致的不重复标量数组。");
      return next;
    }
    const value = mockValue(rule, node.type, evaluate);
    const type =
      value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
    if (
      node.type &&
      !(
        type === node.type ||
        (node.type === "integer" && Number.isSafeInteger(value))
      )
    )
      throw Error("Mock 结果与字段类型不一致");
    return { ...next, example: value };
  };
  try {
    const prepared = apply(resolved);
    validateResourceJSON(prepared);
    return sampleProjectSchema(project, prepared);
  } finally {
    evaluator?.dispose();
  }
}
