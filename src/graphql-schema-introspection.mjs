import {
  LOCAL_SCHEMA_LIMIT,
  readCachedGraphQLSchema,
} from "../public/graphql-schema-directory.js";
import { validateResourceJSON } from "./api-resource-lifecycle.mjs";

let reference = "kind name";
for (let depth = 0; depth < 8; depth++)
  reference = `kind name ofType { ${reference} }`;
const input = `name description defaultValue type { ${reference} }`;

export const graphQLSchemaRequestBody = JSON.stringify({
  query: `query WorkbenchIntrospection {
    __schema {
      queryType { name }
      mutationType { name }
      subscriptionType { name }
      types {
        kind name description
        fields(includeDeprecated: true) {
          name description isDeprecated deprecationReason
          args { ${input} }
          type { ${reference} }
        }
        inputFields { ${input} }
        interfaces { ${reference} }
        enumValues(includeDeprecated: true) { name description isDeprecated deprecationReason }
        possibleTypes { ${reference} }
      }
      directives { name description locations args { ${input} } }
    }
  }`,
});

const groups = {
  OBJECT: "objects",
  INTERFACE: "interfaces",
  UNION: "unions",
  ENUM: "enums",
  INPUT_OBJECT: "inputObjects",
  SCALAR: "scalars",
};
const rootGroups = {
  query: "queries",
  mutation: "mutations",
  subscription: "subscriptions",
};
const invalid = () => Error("接口没有返回有效的 GraphQL Schema");

export function schemaCacheFromResponse(result) {
  if (
    !Number.isInteger(result?.status) ||
    result.status < 200 ||
    result.status >= 300 ||
    typeof result.body !== "string" ||
    Buffer.byteLength(result.body) > LOCAL_SCHEMA_LIMIT
  )
    throw invalid();
  let response;
  try {
    response = JSON.parse(result.body);
  } catch {
    throw invalid();
  }
  const schema = response?.data?.__schema;
  if (
    response?.errors?.length ||
    !Array.isArray(schema?.types) ||
    !Array.isArray(schema.directives)
  )
    throw invalid();
  const cache = Object.fromEntries(
    [...Object.values(groups), ...Object.values(rootGroups), "directives"].map(
      (name) => [name, Object.create(null)],
    ),
  );
  const types = new Map();
  for (const type of schema.types) {
    if (
      !type ||
      typeof type.name !== "string" ||
      !Object.hasOwn(groups, type.kind) ||
      types.has(type.name)
    )
      throw invalid();
    types.set(type.name, type);
  }
  const roots = new Set();
  for (const [role, group] of Object.entries(rootGroups)) {
    const name = schema[role + "Type"]?.name;
    if (role !== "query" && name === undefined) continue;
    const type = types.get(name);
    if (type?.kind !== "OBJECT") throw invalid();
    cache[group] = type;
    roots.add(name);
  }
  for (const [name, type] of types) {
    if (name.startsWith("__") || roots.has(name)) continue;
    cache[groups[type.kind]][name] = type;
  }
  for (const directive of schema.directives) {
    if (
      !directive ||
      typeof directive.name !== "string" ||
      Object.hasOwn(cache.directives, directive.name)
    )
      throw invalid();
    cache.directives[directive.name] = directive;
  }
  // Introspection returns null where the native cache omits an inapplicable list.
  for (const type of types.values())
    for (const key of [
      "fields",
      "inputFields",
      "interfaces",
      "enumValues",
      "possibleTypes",
    ])
      if (type[key] === null) delete type[key];
  validateResourceJSON(cache);
  readCachedGraphQLSchema(cache);
  return cache;
}
