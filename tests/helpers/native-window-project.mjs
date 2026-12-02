import assert from "node:assert/strict";
import { normalizeRequest } from "../../src/core.mjs";
import { Store } from "../../src/runtime.mjs";
import { randomUUID } from "node:crypto";

const [root, address, marker] = process.argv.slice(2);
const peer = new URL(address);
assert.equal(peer.hostname, "127.0.0.1");
assert.equal(peer.protocol, "http:");
const store = new Store(root);
await store.init();
assert.deepEqual(await store.list(), []);
const project = await store.create("原生窗口回归");
const request = normalizeRequest({
  id: randomUUID(),
  name: "Native window request",
  method: "POST",
  url: peer.href,
  bodyType: "json",
  body: JSON.stringify({ marker }),
});
project.requests = [request];
await store.save(project);
console.log(JSON.stringify({ project: project.id, request: request.id }));
