import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../src/server.mjs";
import { normalizeRequest } from "../src/core.mjs";
import {
  expandManualMockParameters,
  interpolateManualParameters,
} from "../src/manual-send-parameters.mjs";

test("enabled and disabled manual recognition reach the loopback with distinct actual values and preserve the definition", async (t) => {
  const home = await mkdtemp(join(tmpdir(), "manual-send-options-"));
  const hits = [];
  const peer = createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    hits.push({
      query: Object.fromEntries(
        new URL(req.url, "http://localhost").searchParams,
      ),
      header: req.headers["x-test"],
      body: Buffer.concat(chunks).toString(),
    });
    res.end("OK");
  }).listen(0, "127.0.0.1");
  await once(peer, "listening");
  const app = await createApp({ root: home, port: 0 });
  t.after(async () => {
    await app.close();
    await new Promise((done) => peer.close(done));
    await rm(home, { recursive: true, force: true });
  });
  const p = await app.store.create("Manual send");
  const live = normalizeRequest({
    id: "r",
    name: "Only local",
    method: "POST",
    url:
      "http://127.0.0.1:" +
      peer.address().port +
      "/probe?wire=@integer(7,7)&braces={{@integer(8,8)}}&unknown=@absent",
    headers: [{ key: "X-Test", value: "prefix-@integer(9,9)" }],
    query: [{ key: "other", value: "@word(4)" }],
    bodyType: "json",
    body: '{  "num":"@integer(11,11)", "preserve": 1234567890123456789 }',
  });
  p.requests = [live];
  await app.store.save(p);
  for (const on of [true, false]) {
    const reply = await fetch(app.url + "/api/projects/" + p.id + "/execute", {
      method: "POST",
      headers: {
        "x-local-token": app.token,
        "content-type": "application/json",
      },
      body: JSON.stringify({ request: live, recognizeMock: on }),
    });
    assert.equal(reply.status, 200);
    const r = await reply.json();
    assert.equal(r.status, 200, r.error);
    assert.equal(r.request.headers["x-test"], hits.at(-1).header);
    assert.equal(r.request.body, hits.at(-1).body);
  }
  assert.deepEqual(
    { ...hits[0].query, other: "checked" },
    { wire: "7", braces: "{{8}}", unknown: "@absent", other: "checked" },
  );
  assert.match(hits[0].query.other, /^[a-z]{4}$/);
  assert.equal(hits[0].header, "prefix-9");
  assert.equal(
    hits[0].body,
    '{  "num":"11", "preserve": 1234567890123456789 }',
  );
  assert.deepEqual(hits[1].query, {
    wire: "@integer(7,7)",
    braces: "{{@integer(8,8)}}",
    unknown: "@absent",
    other: "@word(4)",
  });
  assert.equal(hits[1].body, live.body);
  const reread = await app.store.get(p.id);
  assert.equal(reread.history.length, 2);
  assert.deepEqual(reread.requests, [live]);
});
test("recognition preserves file rows, disabled parameters, unrelated raw query encodings and scopes", () => {
  const r = {
    url: "http://localhost/x?a=%2f+b&b=%40integer%285%2C5%29#keep",
    headers: [{ key: "Off", value: "@integer(4,4)", enabled: false }],
    form: [{ key: "file", type: "file", value: "@word" }],
    bodyType: "binary",
    body: "@word",
  };
  const out = expandManualMockParameters(r);
  assert.deepEqual(out, { ...r, url: "http://localhost/x?a=%2f+b&b=5#keep" });
  assert.equal(
    interpolateManualParameters("{{@integer(5,5)}}", {
      "@integer(5,5)": "owned",
    }),
    "owned",
  );
  assert.throws(() => interpolateManualParameters("{{missing}}", {}), /未定义/);
  assert.deepEqual(
    expandManualMockParameters({
      url: "http://localhost",
      headers: [{ value: "@string(3)" }],
    }).headers,
    [{ value: "" }],
  );
});
