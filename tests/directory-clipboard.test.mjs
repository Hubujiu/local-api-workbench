import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { normalizeRequest } from "../src/core.mjs";
import { folderDisplayPath } from "../public/folder-tree.js";
import { prepareGraphQLNamedQueryChange } from "../public/graphql-named-queries.js";
import { createApp } from "../src/server.mjs";
import {
  copyDirectoryClipboard,
  pasteDirectoryClipboard,
} from "../src/directory-clipboard.mjs";

test("folder clipboard copies saved definitions across projects and rejects stale or invalid writes", async () => {
  const root = await mkdtemp(join(tmpdir(), "directory-clipboard-"));
  let app;
  try {
    app = await createApp({ root, port: 0 });
    const source = await app.store.create("Clipboard source");
    const target = await app.store.create("Clipboard destination");
    source.folders.push("Parent", "Parent/Source", "Parent/Source/Empty");
    const url = "http://127.0.0.1:1/request?included=1";
    source.requests.push(
      normalizeRequest({
        id: "source-api",
        name: "Copied interface",
        url,
        folder: "Parent/Source",
        tags: ["keep"],
      }),
    );
    source.literalQueryEditor = {
      version: 1,
      projectId: source.id,
      entries: [
        {
          requestId: "source-api",
          effectiveURL: url,
          rows: [
            { token: "included=1", enabled: true },
            { token: "excluded=2", enabled: false },
          ],
        },
      ],
    };
    source.globalVariables = { sentinel: "outside the clipboard scope" };
    await app.store.save(source);
    const urlFor = (project) =>
      app.url + "/api/projects/" + project.id + "/directory-clipboard";
    const headers = {
      "content-type": "application/json",
      "x-local-token": app.token,
    };
    const copied = await fetch(
      urlFor(source) + "?" + new URLSearchParams({ folder: "Parent/Source" }),
      { headers },
    );
    assert.equal(copied.status, 200);
    const { text } = await copied.json();
    assert.deepEqual(JSON.parse(text).folders, ["Source", "Source/Empty"]);
    assert.ok(!text.includes("outside the clipboard scope"));
    assert.equal((await fetch(urlFor(source) + "?folder=Parent")).status, 403);
    const write = (
      document,
      configRevision = target.configRevision,
      fingerprint = target._diskFingerprint,
    ) =>
      fetch(urlFor(target), {
        method: "POST",
        headers,
        body: JSON.stringify({
          text: document,
          configRevision,
          fingerprint,
          folder: "",
        }),
      });
    const [left, right] = await Promise.all([write(text), write(text)]);
    const accepted = [left, right].find((response) => response.ok);
    const rejected = [left, right].find((response) => !response.ok);
    assert.ok(accepted && rejected);
    assert.equal((await rejected.json()).commit_outcome, "not_committed");
    const result = await accepted.json();
    assert.deepEqual(result.added.folders, ["Source", "Source/Empty"]);
    const saved = await app.store.get(target.id);
    assert.equal(saved.requests.length, 1);
    assert.equal(saved.requests[0].folder, "Source");
    assert.notEqual(saved.requests[0].id, "source-api");
    assert.deepEqual(saved.requests[0].tags, ["keep"]);
    assert.deepEqual(saved.literalQueryEditor.entries, [
      {
        ...source.literalQueryEditor.entries[0],
        requestId: saved.requests[0].id,
      },
    ]);
    const invalid = JSON.parse(text);
    invalid.requests[0].folder = "Not copied";
    const changedFingerprint = await write(
      text,
      saved.configRevision,
      "0".repeat(64),
    );
    assert.equal(
      (await changedFingerprint.json()).commit_outcome,
      "not_committed",
    );
    const failure = await write(
      JSON.stringify(invalid),
      saved.configRevision,
      saved._diskFingerprint,
    );
    assert.equal(failure.ok, false);
    assert.equal((await failure.json()).commit_outcome, "not_committed");
    assert.equal(
      (await app.store.get(target.id)).configRevision,
      saved.configRevision,
    );
  } finally {
    await app?.close();
    await rm(root, { recursive: true, force: true });
  }
});

test("Apipost clipboard keeps same-name sibling directories independent", () => {
  const folder = (target_id, name, parent_id, description) => ({
    target_type: "folder",
    target_id,
    name,
    parent_id,
    description,
  });
  const definitions = [
    folder("outer", "Source", "original-parent", "Outer"),
    folder("nested-one", "Child", "outer", "One"),
    folder("nested-two", "Child", "outer", "Two"),
    folder("nested-three", "Child (2)", "outer", "Three"),
    {
      target_type: "doc",
      target_id: "markdown",
      project_id: "-1",
      parent_id: "nested-two",
      name: "Clipboard note",
      description: "# Saved Markdown",
      mark_id: "1",
      attribute_info: {},
      tags: [],
      is_exampled: 0,
      is_changed: -1,
      has_changed: -1,
    },
  ];
  const project = {
    id: "fixture",
    folders: ["Dest", "Dest/Source"],
    requests: [],
    documents: [],
    protocols: [],
    settings: {},
  };
  const added = pasteDirectoryClipboard(
    project,
    "Dest",
    JSON.stringify(definitions),
  );
  assert.deepEqual(added.folders, [
    "Dest/Source (2)",
    "Dest/Source (2)/Child",
    "Dest/Source (2)/Child (3)",
    "Dest/Source (2)/Child (2)",
  ]);
  assert.deepEqual(project.settings.folderDescriptions, {
    "Dest/Source (2)": "Outer",
    "Dest/Source (2)/Child": "One",
    "Dest/Source (2)/Child (3)": "Two",
    "Dest/Source (2)/Child (2)": "Three",
  });
  assert.equal(project.documents[0].folder, "Dest/Source (2)/Child (3)");
  assert.equal(project.documents[0].content, "# Saved Markdown");
  assert.deepEqual(project.settings.folderDisplayNames, {
    "Dest/Source (2)": "Source",
    "Dest/Source (2)/Child (3)": "Child",
  });
  assert.equal(
    folderDisplayPath(project.documents[0].folder, project.settings),
    "Dest/Source/Child",
  );
  const literalPath = "Dest/Source (2)/Child (2)";
  assert.equal(
    folderDisplayPath(literalPath, project.settings),
    "Dest/Source/Child (2)",
  );
  const copiedText = copyDirectoryClipboard(
    project,
    project.documents[0].folder,
  );
  const copied = JSON.parse(copiedText);
  assert.deepEqual(copied.folders, ["Child (3)"]);
  assert.deepEqual(copied.folderSettings.folderDisplayNames, {
    "Child (3)": "Child",
  });
  assert.deepEqual(
    pasteDirectoryClipboard(project, "Dest", copiedText).folders,
    ["Dest/Child"],
  );
  assert.notEqual(project.documents[0].id, project.documents[1].id);
});

test("mixed desktop clipboard preserves protocol editors and copies TCP links with new identities", async () => {
  const { nativeProtocolFixture } = await import(
    "./fixtures/apipost-native-protocols.mjs"
  );
  const { extendedProtocolFixture } = await import(
    "./fixtures/apipost-extended-protocols.mjs"
  );
  const wire = nativeProtocolFixture().apis;
  const [socketIO, grpc] = extendedProtocolFixture().apis;
  socketIO.ack = -1;
  socketIO.msg_data = "";
  socketIO.message = [];
  const [unary] = grpc.protos[0].services[0].methods;
  unary.request.message = [];
  grpc.protos[0].services[0].methods = [unary];
  wire[0].message.push({
    param_id: "binary",
    name: "Binary example",
    request: { mode: "hexadecimal", raw: "0001ff" },
  });
  const folder = {
    target_type: "folder",
    target_id: "root",
    parent_id: "outside",
    name: "Mixed",
    request: {},
  };
  const nodes = [...wire, socketIO, grpc, folder];
  for (const node of nodes) {
    if (node.parent_id === "0") node.parent_id = "root";
    node.children = [];
    node.is_changed = -1;
  }
  wire[0].tags = ["fixture"];
  const project = {
    id: "fixture",
    folders: ["Target"],
    requests: [],
    documents: [],
    protocols: [],
    settings: {},
  };
  const before = structuredClone(project);
  folder.request = {
    header: {
      parameter: [{ key: "X-Scoped", value: "parent", is_checked: 1 }],
    },
  };
  assert.throws(
    () => pasteDirectoryClipboard(project, "Target", JSON.stringify(nodes)),
    /继承header/,
  );
  assert.deepEqual(project, before);
  folder.request = {};
  socketIO.message.push({ name: "Unsupported message" });
  assert.throws(
    () => pasteDirectoryClipboard(project, "Target", JSON.stringify(nodes)),
    /剪贴板 Socket.IO 消息/,
  );
  assert.deepEqual(project, before);
  socketIO.msg_data = "clipboard-echo";
  socketIO.ack = 1;
  socketIO.active_id = "json";
  socketIO.request.event.parameter = [
    ["reply", "当前连接的通知", "1"],
    ["disabled-event", "保存但不监听", "-1"],
  ].map(([key, description, value], index) => ({
    key,
    description,
    value,
    field_type: "string",
    not_null: 1,
    is_checked: 1,
    schema: { type: "string" },
    param_id: "listener-" + index,
  }));
  const requestSchema = {
    type: "object",
    properties: { value: { type: "integer", default: 3 } },
    "x-schema-orders": ["value"],
  };
  socketIO.message = [
    {
      name: "Text payload",
      param_id: "text",
      request: { mode: "text", raw: "hello 好" },
    },
    {
      name: "Literal JSON payload",
      param_id: "json",
      request: { mode: "json", raw: '{"value":3}', raw_schema: requestSchema },
      response: {
        mode: "json",
        raw: '{ "received": 4 }',
        raw_parameter: [],
        raw_schema: { type: "object" },
      },
    },
  ];

  const added = pasteDirectoryClipboard(
    project,
    "Target",
    JSON.stringify(nodes),
  );
  assert.deepEqual(added.folders, ["Target/Mixed"]);
  assert.equal(added.protocols.length, 4);
  const ws = project.protocols.find(({ type }) => type === "websocket");
  assert.equal(ws.name, "WebSocket");
  assert.deepEqual(ws.tags, ["fixture"]);
  assert.deepEqual(project.settings.wireTabEditors[ws.id].messages, [
    { name: "Echo", format: "Text", body: "wire-payload" },
    { name: "Binary example", format: "Hex", body: "0001ff" },
  ]);
  const tcp = project.protocols.find(({ name }) => name === "TCP");
  const method = project.protocols.find(({ name }) => name === "TCP message");
  assert.equal(method.folder, "Target/Mixed");
  assert.equal(method.message, "wire-payload");
  assert.equal(project.settings.tcpWorkspaces[method.id].parentId, tcp.id);
  assert.equal(project.settings.socketioDefinitions[0].folder, "Target/Mixed");
  assert.deepEqual(project.settings.socketioDefinitions[0].events, ["reply"]);
  const socketEditor =
    project.settings.wireTabEditors[added.socketioDefinitions[0]];
  assert.deepEqual(socketEditor, {
    event: "clipboard-echo",
    expectAck: true,
    activeMessage: 1,
    listenerRows: [
      { name: "reply", description: "当前连接的通知", enabled: true },
      { name: "disabled-event", description: "保存但不监听", enabled: false },
    ],
    messages: [
      { name: "Text payload", format: "Text", body: "hello 好" },
      {
        name: "Literal JSON payload",
        format: "JSON",
        body: '{"value":3}',
        requestSchema,
        response: { format: "JSON", body: '{ "received": 4 }' },
      },
    ],
  });
  assert.equal(
    project.settings.grpcDefinitions[0].protoName,
    "reflection.proto",
  );
  assert.equal(project.settings.grpcDefinitions[0].folder, "Target/Mixed");
  const recipe = copyDirectoryClipboard(project, "Target/Mixed");
  const duplicate = pasteDirectoryClipboard(project, "Target", recipe);
  assert.deepEqual(duplicate.renamed, ["Target/Mixed (2)"]);
  assert.deepEqual(
    project.settings.wireTabEditors[duplicate.socketioDefinitions[0]],
    socketEditor,
  );
  const other = project.protocols.filter(({ id }) =>
    duplicate.protocols.includes(id),
  );
  const otherTCP = other.find(({ name }) => name === tcp.name);
  const otherMethod = other.find(({ name }) => name === method.name);
  assert.notEqual(otherTCP.id, tcp.id);
  assert.equal(
    project.settings.tcpWorkspaces[otherMethod.id].parentId,
    otherTCP.id,
  );
  const persisted = structuredClone(project);
  socketIO.message[1].response.raw_schema = {
    $ref: "#/components/schemas/ExternalModel",
  };
  assert.throws(
    () => pasteDirectoryClipboard(project, "Target", JSON.stringify(nodes)),
    /Socket.IO 消息响应示例/,
  );
  assert.deepEqual(project, persisted);
  socketIO.message[1].response.raw_schema = { type: "object" };
  socketIO.message[1].request.raw_schema = { if: {} };
  assert.throws(
    () => pasteDirectoryClipboard(project, "Target", JSON.stringify(nodes)),
    /Socket.IO 消息 Schema/,
  );
  assert.deepEqual(project, persisted);
});

test("direct Apipost gRPC copy keeps named messages and metadata layout without binding values", async () => {
  const { extendedProtocolFixture } = await import(
    "./fixtures/apipost-extended-protocols.mjs"
  );
  const [, source] = extendedProtocolFixture().apis;
  Object.assign(source, { is_force: -1, is_deleted: -1, is_conflicted: -1 });
  const proto = source.protos[0];
  const [method] = proto.services[0].methods;
  proto.services[0].methods = [method];
  method.request.message = [
    { name: "Arg", param_id: "empty", raw: "", raw_parameter: [] },
  ];
  method.response = {
    example: [
      ["1", "200", "Success", 1],
      ["2", "404", "Failure", -1],
    ].map(([example_id, code, name, is_default]) => ({
      example_id,
      headers: [],
      raw: "",
      raw_parameter: [],
      expect: {
        code,
        content_type: "json",
        is_default,
        mock: "",
        name,
        schema: { properties: {}, type: "object" },
        sleep: 0,
        verify_type: "schema",
      },
    })),
  };
  const project = {
    id: "fixture",
    folders: ["Target"],
    requests: [],
    documents: [],
    protocols: [],
    settings: {},
  };
  const added = pasteDirectoryClipboard(
    project,
    "Target",
    JSON.stringify(source),
  );
  assert.deepEqual(added.folders, []);
  assert.equal(added.grpcDefinitions.length, 1);
  assert.equal(project.settings.grpcDefinitions[0].folder, "Target");
  assert.equal(project.settings.grpcDefinitions[0].method, "Unary");
  method.request.message[0].name = "自定义参数";
  method.response.example[0].expect.name = "成功";
  method.response.example[1].expect.name = "失败";
  assert.equal(
    pasteDirectoryClipboard(project, "Target", JSON.stringify(source))
      .grpcDefinitions.length,
    1,
  );
  method.request.message[0].raw = '{"text":"keep this"}';
  method.request.message.push({
    name: "Same editor, another payload",
    param_id: "next",
    raw: '{ "sequence": "18446744073709551615" }',
    raw_parameter: [],
  });
  method.request.metadata.parameter = [
    { key: "X-Trace", description: "First", is_checked: 1, value: "SOURCE-ON" },
    {
      key: "x-optional",
      description: "Second",
      is_checked: -1,
      value: "SOURCE-OFF",
    },
  ].map((row, index) => ({
    ...row,
    param_id: "metadata-" + index,
    field_type: "string",
    not_null: 1,
    schema: { type: "string" },
  }));
  const result = pasteDirectoryClipboard(
    project,
    "Target",
    JSON.stringify(source),
  );
  const editor = project.settings.wireTabEditors[result.grpcDefinitions[0]];
  const definition = project.settings.grpcDefinitions.find(
    ({ id }) => id === result.grpcDefinitions[0],
  );
  assert.deepEqual(definition.requiredMetadata, ["x-trace"]);
  assert.deepEqual(editor.grpcMessages[0].metadataRows, [
    { key: "X-Trace", description: "First", enabled: true },
    { key: "x-optional", description: "Second", enabled: false },
  ]);
  assert.doesNotMatch(JSON.stringify(project), /SOURCE-(ON|OFF)/);
  assert.deepEqual(editor.grpcMessages[0].messages, [
    { name: "自定义参数", body: '{"text":"keep this"}' },
    {
      name: "Same editor, another payload",
      body: '{ "sequence": "18446744073709551615" }',
    },
  ]);
  const duplicate = pasteDirectoryClipboard(
    project,
    "",
    copyDirectoryClipboard(project, "Target"),
  );
  assert.deepEqual(
    project.settings.wireTabEditors[duplicate.grpcDefinitions.at(-1)],
    editor,
  );
  const before = structuredClone(project);
  assert.throws(
    () =>
      pasteDirectoryClipboard(
        project,
        "Target",
        JSON.stringify({ ...source, is_deleted: 1 }),
      ),
    /资源字段/,
  );
  assert.deepEqual(project, before);
  method.request.message[0].raw = '{ "sequence": 18446744073709551615 }';
  assert.throws(
    () => pasteDirectoryClipboard(project, "Target", JSON.stringify(source)),
    /gRPC消息精确数字/,
  );
  method.request.message[0].raw = "";
  method.response.example[0].raw = '{"text":"saved response"}';
  assert.throws(
    () => pasteDirectoryClipboard(project, "Target", JSON.stringify(source)),
    /剪贴板 gRPC 响应示例/,
  );
  assert.deepEqual(project, before);
});

test("native GraphQL clipboard keeps named queries and variables within the destination folder", () => {
  const source = {
    target_id: "graphql-fixture",
    target_type: "graphql",
    project_id: "fixture-source",
    parent_id: "original-folder",
    name: "GraphQL definitions",
    url: "http://127.0.0.1:1/graphql",
    request: {
      body: {
        query_schema: {},
        query_list: [
          {
            param_id: "first",
            name: "自定义查询",
            query: "query One { viewer { id } }",
            variables: "",
          },
          {
            param_id: "second",
            name: "With variables",
            query: "query Two($id: ID!) { user(id: $id) { id } }",
            variables: '{ "id": "synthetic" }',
          },
        ],
      },
    },
  };
  const project = {
    id: "fixture",
    folders: ["Destination"],
    requests: [],
    documents: [],
    protocols: [],
    settings: {},
  };
  const result = pasteDirectoryClipboard(
    project,
    "Destination",
    JSON.stringify(source),
  );
  const [request] = project.requests;
  assert.deepEqual(result.requests, [request.id]);
  assert.equal(request.folder, "Destination");
  assert.equal(request.graphqlEditorVersion, 1);
  assert.equal(request.method, "POST");
  assert.deepEqual(JSON.parse(request.body), {
    query: source.request.body.query_list[0].query,
  });
  assert.equal(request.graphqlNamedQueries.activeId, "first");
  const [first, second] = request.graphqlNamedQueries.items;
  assert.deepEqual(first, { id: "first", name: "自定义查询" });
  assert.equal(second.name, "With variables");
  assert.deepEqual(JSON.parse(second.body), {
    query: source.request.body.query_list[1].query,
    variables: { id: "synthetic" },
  });
  const saved = structuredClone(project);
  source.request.body.query_schema = { stored: "requires migration" };
  assert.throws(
    () =>
      pasteDirectoryClipboard(project, "Destination", JSON.stringify(source)),
    /GraphQL 查询列表或 Schema/,
  );
  assert.deepEqual(project, saved);
  source.request.body.query_schema = {
    directives: {},
    enums: {},
    inputObjects: {},
    interfaces: {},
    mutations: {},
    objects: {},
    scalars: { ID: { kind: "SCALAR", name: "ID" } },
    subscriptions: {},
    unions: {},
    queries: {
      kind: "OBJECT",
      name: "Query",
      fields: [{ name: "id", type: { kind: "SCALAR", name: "ID" } }],
    },
  };
  const raw = '{ "data": { "id": "example" } }';
  source.request.body.query_list[0].response = {
    mode: "json",
    raw,
    raw_parameter: [],
    raw_schema: { type: "object" },
  };
  const cached = pasteDirectoryClipboard(
    project,
    "Destination",
    JSON.stringify(source),
  );
  const imported = project.requests.find(({ id }) => id === cached.requests[0]);
  assert.deepEqual(
    imported.graphqlSchemaCache,
    source.request.body.query_schema,
  );
  Object.assign(
    imported,
    prepareGraphQLNamedQueryChange(imported, { type: "select", id: "second" }),
  );
  assert.deepEqual(imported.graphqlNamedQueries.items[0].response, {
    format: "JSON",
    body: raw,
  });
  assert.equal(imported.graphqlNamedQueries.items[1].response, undefined);
});

test("desktop clipboard preserves the live folder chain without changing inheritance outside the pasted subtree", async () => {
  const { applyGlobalParameters } = await import(
    "../src/global-parameters.mjs"
  );
  const { applySharedAuth } = await import("../src/shared-auth.mjs");
  const { copyDirectoryClipboard } = await import(
    "../src/directory-clipboard.mjs"
  );
  // The desktop serializes records out of tree order, and retains empty editor
  // defaults alongside real folder parameters.
  const source = [
    {
      target_id: "api",
      target_type: "api",
      parent_id: "nested",
      name: "Echo",
      method: "GET",
      url: "http://127.0.0.1:1/echo",
      request: {
        auth: { type: "inherit" },
        header: {
          parameter: [{ key: "X-Disabled", value: "child", is_checked: -1 }],
        },
      },
      response: { example: [] },
    },
    {
      target_id: "nested",
      target_type: "folder",
      parent_id: "top",
      name: "Child",
      request: {
        header: { parameter: [{ key: "X-Order", value: "child" }] },
        query: { parameter: [{ key: "branch", value: "nested" }] },
      },
    },
    {
      target_id: "top",
      target_type: "folder",
      parent_id: "outside",
      name: "Scope",
      request: {
        restful: { parameter: [] },
        body: {
          mode: "none",
          parameter: [],
          raw: "",
          binary: {},
          raw_parameter: [],
          raw_schema: { type: "object", properties: {} },
        },
        auth: {
          type: "basic",
          basic: { username: "synthetic", password: "fixture" },
        },
        header: {
          parameter: [
            { key: "X-Order", value: "parent", type: "Text" },
            { key: "X-Root", value: "first" },
            { key: "X-Disabled", value: "parent" },
          ],
        },
      },
    },
    {
      target_id: "empty",
      target_type: "folder",
      parent_id: "top",
      name: "Empty",
    },
  ];
  const project = {
    id: "isolated",
    folders: ["Dest", "Other", "Other/Child"],
    requests: [],
    documents: [],
    protocols: [],
    settings: {
      folderParameters: {
        Other: { headers: [{ key: "X-Outside", value: "old" }] },
      },
    },
  };
  pasteDirectoryClipboard(project, "Dest", JSON.stringify(source));
  const request = project.requests[0];
  assert.equal(request.folder, "Dest/Scope/Child");
  assert.deepEqual(
    request.headers.map((r) => r.key),
    ["X-Disabled"],
  );
  const effective = () =>
    Object.fromEntries(
      applyGlobalParameters(project, request)
        .headers.filter((r) => r.enabled !== false)
        .map((r) => [r.key, r.value]),
    );
  assert.deepEqual(effective(), {
    "X-Order": "child",
    "X-Root": "first",
    "X-Disabled": "parent",
  });
  assert.equal(applySharedAuth(project, request).auth.username, "synthetic");
  assert.equal(
    applyGlobalParameters(project, request).query[0].value,
    "nested",
  );
  project.settings.folderParameters["Dest/Scope"].headers.find(
    (r) => r.key === "X-Root",
  ).value = "edited";
  assert.equal(effective()["X-Root"], "edited");
  assert.deepEqual(
    applyGlobalParameters(project, { folder: "Other/Child" }).headers,
    [],
  );
  const copied = JSON.parse(
    copyDirectoryClipboard(project, "Dest/Scope/Child"),
  );
  assert.equal(copied.folderSettings.folderInheritanceRoots.Child, true);
  assert.ok(!JSON.stringify(copied).includes("X-Root"));
  const unsupported = structuredClone(source);
  unsupported[2].request.pre_tasks = [
    { type: "database", data: { connection_id: "outside" } },
  ];
  const before = structuredClone(project);
  assert.throws(
    () => pasteDirectoryClipboard(project, "Dest", JSON.stringify(unsupported)),
    /任务|脚本/,
  );
  assert.deepEqual(project, before);
});

test("retained graphs paste new identities under a locked destination and copy only the chosen live layers", async (t) => {
  const { importIntoProject } = await import("../src/core.mjs");
  const { nativeInheritanceFixture } = await import(
    "./fixtures/native-inheritance.mjs"
  );
  const { resolveNativeInheritance } = await import(
    "../src/native-inheritance.mjs"
  );
  const root = await mkdtemp(join(tmpdir(), "directory-graph-"));
  const app = await createApp({ root, port: 0 });
  t.after(async () => {
    await app.close();
    await rm(root, { recursive: true, force: true });
  });
  const p = await app.store.create("Retained graph");
  importIntoProject(p, nativeInheritanceFixture(), {
    inheritanceMode: "preserve",
  });
  await app.store.save(p);
  const headers = {
    "content-type": "application/json",
    "x-local-token": app.token,
  };
  const route = app.url + "/api/projects/" + p.id + "/directory-clipboard";
  const response = await fetch(route + "?folder=Group", { headers });
  const { text } = await response.json();
  const clipboard = JSON.parse(text);
  assert.equal(clipboard.nativeFolderLayers.Group.headers[0].key, "X-Folder");
  assert.equal(clipboard.requests[0].nativeInheritance, undefined);
  assert.ok(!text.includes("must-not-retain"));
  assert.ok(!text.includes("{{token}}"));
  const post = async (p, text, folder) =>
    fetch(route, {
      method: "POST",
      headers,
      body: JSON.stringify({
        folder,
        text,
        configRevision: p.configRevision,
        fingerprint: p._diskFingerprint,
      }),
    });
  const results = await Promise.all([
    post(p, text, "Group"),
    post(p, text, "Group"),
  ]);
  assert.equal(results.filter((r) => r.ok).length, 1);
  const rejected = results.find((r) => !r.ok);
  assert.equal((await rejected.json()).commit_outcome, "not_committed");
  const saved = await app.store.get(p.id);
  const original = p.requests[0];
  assert.deepEqual(
    saved.requests.find((r) => r.id === original.id),
    original,
  );
  const nested = saved.requests.find((r) => r.id !== original.id);
  assert.equal(nested.folder, "Group/Group");
  assert.notEqual(
    nested.nativeInheritance.sourceId,
    original.nativeInheritance.sourceId,
  );
  assert.equal(
    resolveNativeInheritance(saved, nested).headers.find(
      (r) => r.key === "X-Folder",
    ).value,
    "folder",
  );
  const corrupt = structuredClone(clipboard);
  corrupt.nativeFolderLayers.Group.headers[0].key = "invalid header";
  const invalid = await post(saved, JSON.stringify(corrupt), "Group");
  assert.equal((await invalid.json()).commit_outcome, "not_committed");
  assert.deepEqual(
    (await app.store.get(p.id)).settings.nativeInheritance,
    saved.settings.nativeInheritance,
  );
  const mutated = structuredClone(saved);
  mutated.name = "unrelated detached name";
  const committed = await app.store.save(mutated, {
    directoryPaste: { folder: "Group", text },
  });
  assert.equal(committed.project.name, saved.name);
  assert.deepEqual(committed.added.renamed, ["Group/Group (2)"]);
});

test("a scripted native directory survives scoped copy, edit, recycle and restore", async (t) => {
  const { importIntoProject } = await import("../src/core.mjs");
  const { exportApipost } = await import("../src/apipost-export.mjs");
  const { freezeServiceBinding } = await import("../src/environments.mjs");
  const { nativeInheritanceFixture } = await import(
    "./fixtures/native-inheritance.mjs"
  );
  const { copyDirectoryClipboard } = await import(
    "../src/directory-clipboard.mjs"
  );
  const root = await mkdtemp(join(tmpdir(), "directory-script-lifecycle-"));
  const app = await createApp({ root, port: 0 });
  t.after(async () => {
    await app.close();
    await rm(root, { recursive: true, force: true });
  });
  const project = await app.store.create("Scoped folder script");
  const source = nativeInheritanceFixture();
  const folderRequest = source.apis[0].request;
  const code = 'apt.setRequestHeader("X-From-Folder", "fixture");';
  const afterCode = 'console.log("folder response");';
  const script = (id, data) => ({
    id,
    data,
    name: "自定义脚本",
    type: "customScript",
    enabled: 1,
  });
  folderRequest.pre_tasks = [script("before", code)];
  folderRequest.post_tasks = [script("after", afterCode)];
  importIntoProject(project, source, { inheritanceMode: "preserve" });
  let saved = await app.store.save(project);
  const rootFolder = saved.settings.nativeInheritance.folders[0];
  const original = saved.requests[0];
  const resolve = (p, r) => freezeServiceBinding(p, r);
  assert.equal(resolve(saved, original).sharedBeforeScripts[0].code, code);
  assert.equal(resolve(saved, original).sharedAfterScripts[0].code, afterCode);
  assert.equal(
    freezeServiceBinding(saved, original, { includeSharedScripts: false })
      .sharedBeforeScripts?.length || 0,
    0,
  );
  const exported = exportApipost(saved);
  assert.equal(
    exported.apis.find((node) => node.target_type === "folder").request
      .pre_tasks[0].data,
    code,
  );
  const text = copyDirectoryClipboard(saved, "Group");
  ({ project: saved } = await app.store.save(saved, {
    directoryPaste: { folder: "Group", text },
  }));
  const copied = saved.settings.nativeInheritance.folders.find(
    (f) => f.path === "Group/Group",
  );
  const layer = structuredClone(copied.layer);
  layer.scripts.enabled = false;
  const edit = (operation) =>
    app.store.editNativeInheritance(project.id, {
      configRevision: saved.configRevision,
      operation,
    });
  saved = await edit({
    type: "edit-folder",
    sourceId: copied.sourceId,
    parentId: rootFolder.sourceId,
    name: "Renamed",
    layer,
    description: "Saved folder description",
  });
  const child = saved.requests.find((r) => r.folder === "Group/Renamed");
  assert.deepEqual(
    resolve(saved, child).sharedBeforeScripts.map((s) => s.code),
    [code],
  );
  assert.equal(
    saved.settings.folderDescriptions["Group/Renamed"],
    "Saved folder description",
  );
  saved = await edit({ type: "recycle-folder", sourceId: copied.sourceId });
  const batchId =
    saved.settings.nativeInheritance.folderLifecycle.records[0].batchId;
  assert.ok(!saved.folders.includes("Group/Renamed"));
  assert.ok(!saved.settings.folderDescriptions?.["Group/Renamed"]);
  assert.ok(saved.requests.find((r) => r.id === child.id).deletedAt);
  const collision = {
    type: "edit-folder",
    sourceId: copied.sourceId,
    parentId: "0",
    name: "Conflicting",
  };
  await assert.rejects(edit(collision), /活动目录/);
  saved = await edit({ type: "restore-folder", batchId });
  const reloaded = await app.store.get(saved.id);
  assert.equal(
    reloaded.settings.folderDescriptions["Group/Renamed"],
    "Saved folder description",
  );
  assert.equal(
    reloaded.settings.nativeInheritance.folders.find(
      (f) => f.sourceId === copied.sourceId,
    ).layer.scripts.enabled,
    false,
  );
  assert.equal(
    reloaded.settings.nativeInheritance.folderLifecycle.records[0].state,
    "restored",
  );
  assert.equal(
    reloaded.requests.find((r) => r.id === child.id).deletedAt,
    undefined,
  );
  assert.equal(
    resolve(
      reloaded,
      reloaded.requests.find((r) => r.id === original.id),
    ).sharedBeforeScripts[0].code,
    code,
  );

  const duplicate = structuredClone(source);
  duplicate.apis[0].request.pre_tasks.push(script("other", code));
  const plain = {
    id: "ordinary",
    requests: [],
    folders: [],
    documents: [],
    protocols: [],
    settings: {},
  };
  assert.throws(
    () => pasteDirectoryClipboard(plain, "", JSON.stringify(duplicate.apis)),
    /目录任务/,
  );
  assert.deepEqual(plain.folders, []);
});
