import test from "node:test";
import assert from "node:assert/strict";
import { importIntoProject } from "../src/core.mjs";
import { apipostGrpcSource } from "../src/apipost-grpc-source.mjs";
import { compileGrpcSchema } from "../src/grpc-schema.mjs";
import { sampleSocketIOExample } from "../src/socketio-example-sample.mjs";
import { extendedProtocolFixture } from "./fixtures/apipost-extended-protocols.mjs";
const project = () => ({
  requests: [],
  folders: [],
  environments: [],
  servers: [],
  globalVariables: {},
  settings: {},
  plans: [],
});

test("gRPC portable Proto preserves the entire same-package definition", () => {
  const source = {
    protoName: "main.proto",
    proto:
      'syntax = "proto3"; package acceptance; import "parts/data.proto"; service Portable { rpc Probe(Data) returns (Data); }',
    files: {
      "parts/data.proto":
        '/* comment with ; and } */ syntax = "proto3"; package acceptance; message Data { oneof subject { string text = 1; uint64 count = 2; } }',
    },
  };
  const portable = apipostGrpcSource(source);
  assert.deepEqual(Object.keys(portable), ["proto", "protoName"]);
  assert.deepEqual(
    compileGrpcSchema(portable).schemaJSON,
    compileGrpcSchema(source).schemaJSON,
  );
  assert.deepEqual(compileGrpcSchema(portable).loaded, ["main.proto"]);
  const crossPackage = structuredClone(source);
  crossPackage.proto = source.proto.replaceAll("(Data)", "(details.Data)");
  crossPackage.files["parts/data.proto"] = source.files[
    "parts/data.proto"
  ].replace("package acceptance", "package details");
  assert.throws(() => apipostGrpcSource(crossPackage), /同一包/);
  const unused = {
    ...source,
    files: {
      ...source.files,
      "unused.proto": 'syntax="proto3"; package acceptance; message Unused {}',
    },
  };
  assert.throws(() => apipostGrpcSource(unused), /未使用文件/);
  const options = structuredClone(source);
  options.files["parts/data.proto"] +=
    ' option java_package = "example.acceptance";';
  assert.throws(() => apipostGrpcSource(options), /文件级 option/);
});

test("Socket.IO applies each named message's enum, format, and Mock overrides", () => {
  const p = {
    dictionary: [
      {
        id: "response",
        schema: { type: "object", properties: { code: { type: "string" } } },
      },
    ],
  };
  const schema = (code) => ({
    type: "object",
    "x-schema-refs": {
      slot: {
        $ref: "#/components/schemas/response",
        "x-schema-overrides": { code },
      },
    },
  });
  const choices = { enum: ["enum-alpha", "enum-beta"] };
  assert.deepEqual(sampleSocketIOExample(p, schema(choices)), {
    code: "enum-alpha",
  });
  const dated = { ...choices, format: "date", default: "fallback" };
  assert.deepEqual(sampleSocketIOExample(p, schema(dated)), {
    code: "2026-01-01",
  });
  assert.deepEqual(
    sampleSocketIOExample(
      p,
      schema({ ...dated, "x-schema-mock": '@string("a",3)' }),
    ),
    { code: "aaa" },
  );
  assert.throws(
    () => sampleSocketIOExample(p, schema({ enum: [4] })),
    /枚举须为与字段类型一致/,
  );
  assert.deepEqual(p.dictionary[0].schema.properties.code, { type: "string" });
});

test("Socket.IO keeps and samples imported anyOf, allOf and oneOf branches", () => {
  const source = extendedProtocolFixture();
  const first = { type: "integer", default: 2 };
  const second = { type: "string", default: "two" };
  const schema = {
    type: "object",
    properties: {
      choice: {
        anyOf: [{ type: "integer", default: 7 }, second, { type: "object" }],
      },
      combined: {
        allOf: [
          { type: "object", properties: { first }, required: ["first"] },
          { type: "object", properties: { second }, required: ["second"] },
        ],
      },
      unique: {
        oneOf: [
          { type: "string", default: "first-choice" },
          { type: "integer", default: 9 },
        ],
      },
    },
  };
  source.apis[0].message[0].response = {
    mode: "json",
    raw: "{}",
    raw_schema: schema,
  };
  const p = project();
  importIntoProject(p, source);
  const [definition] = p.settings.socketioDefinitions;
  const [message] = p.settings.wireTabEditors[definition.id].messages;
  assert.deepEqual(message.response.schema, schema);
  assert.deepEqual(
    sampleSocketIOExample(p, message.response.schema, () => 0),
    {
      choice: 7,
      combined: { first: 2, second: "two" },
      unique: "first-choice",
    },
  );
  assert.deepEqual(
    sampleSocketIOExample(p, message.response.schema, () => 0.6),
    {
      choice: "two",
      combined: { first: 2, second: "two" },
      unique: 9,
    },
  );
  assert.deepEqual(message.response.schema, schema);
  assert.throws(
    () =>
      sampleSocketIOExample(p, {
        anyOf: Array.from({ length: 17 }, () => ({ type: "object" })),
      }),
    /数据结构无效/,
  );
});

test("native Socket.IO project-file import connects the included model with its assigned identity", () => {
  const source = extendedProtocolFixture();
  const [target] = source.apis;
  target.is_changed = target.has_changed = -1;
  target.children = [];
  const modelSchema = {
    type: "object",
    properties: { code: { type: "string", default: "original" } },
  };
  source.models = [
    {
      model_id: "native-model-id",
      model_type: "model",
      name: "Response model",
      parent_id: "0",
      schema: modelSchema,
    },
  ];
  const referenced = {
    type: "object",
    "x-schema-refs": {
      nativeSlot: {
        $ref: "#/components/schemas/native-model-id",
        "x-schema-overrides": { code: { default: "message override" } },
      },
    },
  };
  target.message[0].response = {
    mode: "json",
    raw: "{}",
    raw_schema: referenced,
  };
  const p = project();
  importIntoProject(p, source);
  const [definition] = p.settings.socketioDefinitions;
  const [message] = p.settings.wireTabEditors[definition.id].messages;
  const reference = message.response.schema["x-schema-refs"].nativeSlot;
  assert.equal(reference.$ref, "#/components/schemas/" + p.dictionary[0].id);
  assert.deepEqual(sampleSocketIOExample(p, message.response.schema), {
    code: "message override",
  });
  assert.deepEqual(p.dictionary[0].schema, modelSchema);
  assert.equal(
    referenced["x-schema-refs"].nativeSlot.$ref,
    "#/components/schemas/native-model-id",
  );
  target.children = [{ target_id: "hidden" }];
  assert.throws(() => importIntoProject(project(), source), /资源子项/);
});

test("native Socket.IO/gRPC become scoped definitions and explicit immutable message plans", () => {
  const source = extendedProtocolFixture(),
    original = JSON.stringify(source),
    p = project();
  importIntoProject(p, source);
  assert.equal(p.settings.socketioDefinitions.length, 1);
  assert.equal(p.settings.grpcDefinitions.length, 1);
  assert.equal(p.plans.length, 2);
  assert.equal(p.settings.socketioDefinitions[0].transport, "auto");
  assert.deepEqual(p.settings.socketioDefinitions[0].events, []);
  assert.equal(p.plans[0].steps[0].socketio.commands[0].ackTimeoutMs, 3000);
  assert.equal(p.plans[1].steps[0].grpc.messages[0].big, "9007199254740993");
  const before = JSON.stringify(p);
  importIntoProject(p, source);
  assert.equal(JSON.stringify(p), before);
  assert.equal(JSON.stringify(source), original);
  source.apis[1].protos[0].services[0].methods[0].request.message[0].raw =
    '{"text":"changed"}';
  assert.throws(() => importIntoProject(p, source), /冲突/);
  assert.equal(JSON.stringify(p), before);
});
test("unsupported native RPC/Socket.IO options reject without mutating prior project", () => {
  const cases = [
    (d) => (d.apis[0].url = "http://127.0.0.1:1/{{address}}"),
    (d) => (d.apis[0].description = "x".repeat(1024 * 1024)),
    (d) => (d.apis[0].config.reconnect_num = 8),
    (d) => d.apis[0].request.query.parameter.push({ key: "token", value: "x" }),
    (d) => d.apis[0].request.event.parameter.push({ key: "fixture" }),
    (d) => (d.apis[0].message[0].request.mode = "hexadecimal"),
    (d) => (d.apis[0].message[0].request.raw = "{{variable}}"),
    (d) => (d.apis[0].msg_data = "connect"),
    (d) => d.apis[1].protos[0].include_dirs.push("/etc"),
    (d) => (d.apis[1].protos[0].proto_path = "/secret.proto"),
    (d) => (d.apis[1].protos[0].services[0].methods[0].ssl = 1),
    (d) =>
      d.apis[1].protos[0].services[0].methods[0].request.metadata.parameter.push(
        { key: "grpc-timeout", value: "10S" },
      ),
    (d) => (d.apis[1].protos[0].services[0].methods[0].request_stream = 1),
    (d) =>
      (d.apis[1].protos[0].services[0].methods[0].request.message[0].raw =
        '{"big":9007199254740993}'),
    (d) =>
      (d.apis[1].protos[0].services[0].methods[0].request.message[0].raw =
        '{"text":"{{unsafe}}"}'),
  ];
  for (const change of cases) {
    const source = extendedProtocolFixture(),
      p = project(),
      before = JSON.stringify(p);
    change(source);
    assert.throws(() => importIntoProject(p, source));
    assert.equal(JSON.stringify(p), before);
  }
});

test("native Socket.IO archive keeps ordered listener rows and parses valid JSON for plans", () => {
  const source = extendedProtocolFixture();
  const node = source.apis[0];
  const event = "{{named_event}}";
  node.msg_data = event;
  node.request.event.parameter = [
    [event, "1", "Subscribe to updates"],
    ["probe-b", "-1", "Ignore diagnostics"],
  ].map(([key, value, description]) => ({
    key,
    value,
    description,
    param_id: key,
    field_type: "string",
    not_null: 1,
    is_checked: 1,
    schema: { type: "string" },
  }));
  const body = '{"answer": 12}';
  node.message[0].request = { mode: "json", raw: body };
  node.message[0].response = { mode: "text", raw: "Expected response" };
  const malformed = '{"answer":}';
  node.message.push(
    {
      name: "Malformed JSON",
      param_id: "malformed",
      request: { mode: "json", raw: malformed },
    },
    {
      name: "Binary",
      param_id: "binary",
      request: { mode: "hexadecimal", raw: "00ff0180" },
    },
  );
  const p = project();
  importIntoProject(p, source);
  const [definition] = p.settings.socketioDefinitions;
  assert.deepEqual(definition.events, [event]);
  assert.deepEqual(p.settings.wireTabEditors[definition.id], {
    messages: [
      {
        name: "Message",
        body,
        format: "JSON",
        response: { format: "Text", body: "Expected response" },
      },
      { name: "Malformed JSON", body: malformed, format: "JSON" },
      { name: "Binary", body: "00ff0180", format: "Hexadecimal" },
    ],
    activeMessage: 0,
    event,
    expectAck: true,
    listenerRows: [
      { name: event, description: "Subscribe to updates", enabled: true },
      { name: "probe-b", description: "Ignore diagnostics", enabled: false },
    ],
  });
  assert.equal(p.plans[0].steps[0].socketio.commands[0].event, event);
  assert.deepEqual(p.plans[0].steps[0].socketio.commands[0].args, [
    { answer: 12 },
  ]);
  assert.deepEqual(p.plans[1].steps[0].socketio.commands[0].args, [malformed]);
  assert.deepEqual(p.plans[2].steps[0].socketio.commands[0].args, [
    { $binary: "AP8BgA==" },
  ]);
});

test("native unsupported client-stream messages remain inert instead of creating invented schedules", () => {
  const source = extendedProtocolFixture();
  const proto = source.apis[1].protos[0];
  proto.proto_content = proto.proto_content.replace(
    "rpc Unary(Input)",
    "rpc Unary(stream Input)",
  );
  proto.services[0].methods[0].request_stream = 1;
  const p = project();
  importIntoProject(p, source);
  assert.equal(p.settings.grpcDefinitions.length, 1);
  assert.equal(p.plans.length, 1);
  assert.equal(p.plans[0].steps[0].type, "socketio");
  const notes = p.settings.apipostProtocolSources.find(
    (s) => s.sourceTargetId === "rpc",
  ).notes;
  assert(notes.some((n) => n.includes("不生成发送计划")));
  assert.equal(
    p.settings.apipostProtocolSources.find((s) => s.sourceTargetId === "rpc")
      .source.protos[0].services[0].methods[0].request.message[0].raw,
    source.apis[1].protos[0].services[0].methods[0].request.message[0].raw,
  );
});

test("native authorization metadata migrates only its requirement, not a stored credential", () => {
  const source = extendedProtocolFixture();
  source.apis[1].protos[0].services[0].methods[0].request.metadata.parameter.push(
    { key: "authorization", value: "fixture-source-secret" },
  );
  const original = JSON.stringify(source),
    p = project();
  importIntoProject(p, source);
  assert.deepEqual(p.settings.grpcDefinitions[0].requiredMetadata, [
    "authorization",
  ]);
  assert.doesNotMatch(JSON.stringify(p), /fixture-source-secret/);
  assert.equal(JSON.stringify(source), original);
});

test("ambiguous legacy protocol identity tuples reject atomically in one or successive imports", () => {
  const source = extendedProtocolFixture();
  const a = source.apis[1],
    b = structuredClone(a);
  a.target_id = "a:b";
  b.target_id = "a";
  for (const n of [a, b])
    n.protos[0].services[0].methods = n.protos[0].services[0].methods.slice(
      0,
      1,
    );
  a.protos[0].services[0].methods[0].grpc_method_id = "c";
  b.protos[0].services[0].methods[0].grpc_method_id = "b:c";
  source.apis = [a, b];
  const original = structuredClone(source);
  const empty = project(),
    before = structuredClone(empty);
  assert.throws(() => importIntoProject(empty, source), /身份拼接歧义/);
  assert.deepEqual(empty, before);
  const p = project();
  importIntoProject(p, { ...source, apis: [a] });
  const saved = structuredClone(p);
  importIntoProject(p, { ...source, apis: [a] });
  assert.deepEqual(p, saved, "same source reimport remains idempotent");
  assert.throws(
    () => importIntoProject(p, { ...source, apis: [b] }),
    /身份拼接歧义/,
  );
  assert.deepEqual(p, saved);
  importIntoProject(p, {
    ...source,
    project_id: "another-project",
    apis: [{ ...b, project_id: "another-project" }],
  });
  assert.equal(
    p.settings.grpcDefinitions.length,
    2,
    "different source projects remain isolated",
  );
  assert.deepEqual(source, original);
});
