import assert from "node:assert/strict";
import test from "node:test";
import {
  deleteAPIResources,
  validateAPIResourceTrash,
} from "../src/api-resource-lifecycle.mjs";
import { restoreAPIResources } from "../src/api-resource-restore.mjs";
import { purgeAPIResources } from "../src/api-resource-purge.mjs";
import { normalizeProtocol } from "../src/protocol-definitions.mjs";
import { directoryOpenAPIVersion } from "../src/directory-openapi-version.mjs";

const deleteAt = "2026-11-27T10:00:00.000Z";
const restoreAt = "2026-11-27T11:00:00.000Z";

test("a TCP client's unchecked method and saved editor return with the parent or disappear with its purged batch", () => {
  const project = {
    folders: ["Example"],
    requests: [],
    documents: [],
    settings: {
      tcpWorkspaces: {
        client: { description: "alpha" },
        child: { parentId: "client" },
      },
      wireTabEditors: { child: { before: "// before", examples: ["example"] } },
    },
    protocols: ["client", "child", "sibling"].map((id) =>
      normalizeProtocol({
        id,
        name: id,
        type: "tcp",
        url: "127.0.0.1",
        port: 9090,
        folder: "Example",
        statusId: "ready",
        tags: ["review"],
      }),
    ),
  };
  const { project: trashed } = deleteAPIResources(project, ["client"], {
    deletedAt: deleteAt,
    batchId: "entry",
    includeProtocols: true,
  });
  assert.deepEqual(
    trashed.protocols.map((r) => r.id),
    ["sibling"],
  );
  assert.deepEqual(
    trashed.apiResourceTrash.batches[0].protocolDefinitions.map(
      ({ definition }) => definition.id,
    ),
    ["client", "child"],
  );
  assert.deepEqual(trashed.settings.tcpWorkspaces, {});
  const forged = structuredClone(trashed);
  forged.apiResourceTrash.batches[0].protocolDefinitions[0].definition.headers =
    { ignored: "value" };
  assert.throws(() => validateAPIResourceTrash(forged));
  const { project: restored } = restoreAPIResources(trashed, "entry", {
    restoredAt: restoreAt,
  });
  assert.deepEqual(restored.settings, project.settings);
  assert.deepEqual(restored.protocols.map((r) => r.id).sort(), [
    "child",
    "client",
    "sibling",
  ]);
  assert.deepEqual(
    restored.protocols.find((r) => r.id === "child"),
    project.protocols[1],
  );
  assert.deepEqual(
    purgeAPIResources(trashed, [{ kind: "batch", id: "entry" }]).protocols,
    trashed.protocols,
  );
  assert.deepEqual(
    project.protocols.map((r) => r.id),
    ["client", "child", "sibling"],
  );
});

test("versioned Swagger export preserves literal examples, schema bounds, nullability and operation hosts", () => {
  const path = "/demo";
  const doc = {
    openapi: "3.0.3",
    info: { title: "demo", version: "1" },
    paths: {
      [path]: {
        get: {
          servers: [{ url: "https://example.invalid" }],
          responses: {
            200: {
              description: "ok",
              content: {
                "application/json": {
                  schema: {
                    type: "number",
                    nullable: true,
                    minimum: 4,
                    exclusiveMinimum: true,
                  },
                  example: { nullable: true, exclusiveMinimum: true },
                },
              },
            },
          },
        },
      },
    },
  };
  const spec = directoryOpenAPIVersion(doc, "openapi31");
  const response =
    spec.paths[path].get.responses["200"].content["application/json"];
  assert.deepEqual(response.schema, {
    type: ["number", "null"],
    exclusiveMinimum: 4,
  });
  assert.deepEqual(response.example, {
    nullable: true,
    exclusiveMinimum: true,
  });
  const legacy = directoryOpenAPIVersion(doc, "swagger2");
  assert.equal(legacy.host, "example.invalid");
  assert.deepEqual(legacy.schemes, ["https"]);
  assert.deepEqual(legacy.paths[path].get.responses["200"].examples, {
    "application/json": response.example,
  });
  const inconsistent = structuredClone(doc);
  inconsistent.paths["/other"] = {
    post: { responses: {}, servers: [{ url: "http://localhost" }] },
  };
  assert.throws(
    () => directoryOpenAPIVersion(inconsistent, "swagger2"),
    /服务器地址/,
  );
});
