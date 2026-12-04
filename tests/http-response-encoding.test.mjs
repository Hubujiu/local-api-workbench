import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { gzipSync } from "node:zlib";
import { executeRequest } from "../src/runtime.mjs";
import {
  captureTextPreviewBytes,
  manualTextPreviewBytes,
  decodeResponseText,
} from "../src/http-response-encoding.mjs";
import {
  responseByteLimit,
  textPreviewBase64,
} from "../public/http-response-encodings.js";
test("manual byte evidence uses final decompressed HTTP bytes and stays out of ordinary execution", async (t) => {
  const data = Buffer.from([0xd6, 0xd0, 0xce, 0xc4]);
  const peer = createServer((req, res) => {
    if (req.url === "/start") {
      res.writeHead(302, { location: "/final" });
      res.end("first");
      return;
    }
    res.writeHead(200, {
      "content-type": "text/plain",
      "content-encoding": "gzip",
    });
    res.end(gzipSync(data));
  }).listen(0, "127.0.0.1");
  await once(peer, "listening");
  t.after(() => new Promise((done) => peer.close(done)));
  const url = "http://127.0.0.1:" + peer.address().port + "/start";
  const target = {
    name: "Synthetic",
    method: "GET",
    url,
    redirect: { mode: "same-origin" },
  };
  const plain = await executeRequest(target);
  assert.equal(manualTextPreviewBytes(plain), undefined);
  const response = await executeRequest(target, undefined, {
    captureTextPreviewBytes,
  });
  assert.equal(response.body, data.toString("utf8"));
  assert.equal(response.size, data.length);
  assert.equal(manualTextPreviewBytes(response), data.toString("base64"));
  assert.equal(Object.hasOwn(response, "textPreviewBytes"), false);
  assert.deepEqual(
    decodeResponseText({
      encoding: "GBK",
      base64: manualTextPreviewBytes(response),
    }),
    { text: "中文" },
  );
});
test("binary codecs, old history, invalid inputs and oversize bodies never fabricate a text encoding", () => {
  for (const [type, bytes] of [
    ["application/octet-stream", Buffer.from([0xff])],
    ["application/msgpack", Buffer.from([0xc0])],
    ["image/png", Buffer.from([0x89])],
    ["text/plain", Buffer.alloc(0)],
    ["text/plain", Buffer.alloc(responseByteLimit + 1)],
  ]) {
    const response = { headers: { "content-type": type } };
    captureTextPreviewBytes(response, bytes);
    assert.equal(manualTextPreviewBytes(response), undefined);
  }
  const utf8 = Buffer.from("樂");
  const response = {
    headers: { "content-type": "application/vnd.api+json" },
    size: utf8.length,
    body: utf8.toString(),
  };
  captureTextPreviewBytes(response, utf8);
  assert.equal(manualTextPreviewBytes(response), true);
  assert.equal(
    textPreviewBase64({ ...response, textPreviewBytes: true }),
    utf8.toString("base64"),
  );
  assert.equal(
    textPreviewBase64({ ...response, textPreviewBytes: true, size: 5 }),
    null,
  );
  assert.equal(textPreviewBase64(response), null);
  assert.throws(() =>
    decodeResponseText({ encoding: "unknown", base64: "QQ==" }),
  );
  assert.throws(() =>
    decodeResponseText({ encoding: "utf16le", base64: "@#==" }),
  );
  assert.throws(() =>
    decodeResponseText({
      encoding: "hex",
      base64: Buffer.alloc(responseByteLimit + 1).toString("base64"),
    }),
  );
});
