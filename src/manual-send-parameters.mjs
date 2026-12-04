// Expansion is confined to a manual send snapshot. Definitions and script sources
// retain their original text, including expressions that the user switches off.
import { createNativeMockEvaluator } from "./native-mock-library.mjs";
import { interpolate } from "./core.mjs";

import { parseManualMockCall } from "./manual-mock-call.mjs";

// Apipost treats {{@integer(7,7)}} as literal braces around a Mock value.
// Preserve existing scope priority and normal unresolved-variable diagnostics.
export function interpolateManualParameters(value, variables) {
  if (Array.isArray(value))
    return value.map((v) => interpolateManualParameters(v, variables));
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [
        k,
        interpolateManualParameters(v, variables),
      ]),
    );
  if (typeof value !== "string" || !value.includes("{{@"))
    return interpolate(value, variables);
  return value
    .split(/(\{\{@[a-z][a-z0-9]*(?:\([^()\r\n]{0,512}\))?\}\})/i)
    .map((part) =>
      part.startsWith("{{@") &&
      /^\{\{@[^{}]+\}\}$/.test(part) &&
      !Object.hasOwn(variables, part.slice(2, -2))
        ? part
        : interpolate(part, variables),
    )
    .join("");
}
export function expandManualMockParameters(request) {
  let scope;
  function expand(value) {
    if (typeof value !== "string" || !value.includes("@")) return value;
    return value.replace(
      /@[a-z][a-z0-9]*(?:\([^()\r\n]{0,512}\)|(?![a-z0-9(]))/gi,
      (token) => {
        const spec = parseManualMockCall(token);
        if (!spec) return token;
        // In the offline client a numeric string() argument alone has no pool.
        if (
          (spec.name === "string" || spec.name === "str") &&
          spec.args.length === 1 &&
          typeof spec.args[0] === "number"
        )
          return "";
        scope ??= createNativeMockEvaluator(Math.random);
        return scope.evaluateParameter(token);
      },
    );
  }
  try {
    const next = { ...request };
    const queryAt = next.url.indexOf("?");
    if (queryAt >= 0) {
      const prefix = next.url.slice(0, queryAt + 1);
      const [query, ...fragment] = next.url.slice(queryAt + 1).split("#");
      next.url =
        prefix +
        query
          .split("&")
          .map((pair) => {
            const equals = pair.indexOf("=");
            if (equals < 0) return pair;
            const raw = pair.slice(equals + 1);
            if (!/@|%40/i.test(raw)) return pair;
            let decoded;
            try {
              decoded = decodeURIComponent(raw.replace(/\+/g, " "));
            } catch {
              return pair;
            }
            const sampled = expand(decoded);
            return sampled === decoded
              ? pair
              : pair.slice(0, equals + 1) + encodeURIComponent(sampled);
          })
          .join("&") +
        (fragment.length ? "#" + fragment.join("#") : "");
    }
    for (const group of ["query", "headers", "path", "cookies", "form"])
      if (Array.isArray(next[group]))
        next[group] = next[group].map((row) =>
          row.enabled === false || row.type === "file"
            ? row
            : { ...row, value: expand(row.value) },
        );
    if (
      ["json", "raw", "text", "xml", "graphql", "javascript", "html"].includes(
        next.bodyType,
      )
    )
      next.body = expand(next.body);
    return next;
  } finally {
    scope?.dispose();
  }
}
