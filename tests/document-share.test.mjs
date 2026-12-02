import { createServer } from "node:net";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import test from "node:test";
import { normalizeRequest } from "../src/core.mjs";
import { createApp } from "../src/server.mjs";

test("local documentation shares publish only their selected saved definitions", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "workbench-document-share-"));
  const app = await createApp({ root, port: 0 });
  t.after(async () => {
    await app.close();
    await rm(root, { recursive: true, force: true });
  });
  const project = await app.store.create("Owner project");
  project.requests.push(
    normalizeRequest({
      id: "selected",
      name: "Selected request",
      description: "<script>alert(1234)</script>",
      url: "http://127.0.0.1:1/selected",
      folder: "API",
    }),
    normalizeRequest({
      id: "private",
      name: "Unselected request",
      url: "http://127.0.0.1:1/private",
      folder: "API-private",
    }),
    {
      ...normalizeRequest({
        id: "deleted",
        name: "Deleted request",
        folder: "API",
      }),
      deletedAt: "2026-01-01T01:00:00.000Z",
    },
  );
  project.documents.push(
    {
      id: "md",
      title: "Selected document",
      folder: "API/Guides",
      content: "A local guide.",
    },
    {
      id: "private-md",
      title: "Unselected document",
      folder: "Other",
      content: "Keep local.",
    },
  );
  project.environments[0].variables = {
    accessToken: "synthetic-unshared-secret",
  };
  const baseShare = {
    name: "Public documentation",
    kind: "folder",
    refs: ["folder:API"],
    attributes: [],
    access: "public",
    period: "permanent",
    expiresAt: null,
    updatedAt: Date.now(),
  };
  const publicShare = { ...baseShare, id: randomUUID() };
  const expired = {
    ...baseShare,
    id: randomUUID(),
    period: "7",
    expiresAt: Date.now() - 1,
  };
  const closed = { ...baseShare, id: randomUUID(), period: "closed" };
  const password = { ...baseShare, id: randomUUID(), access: "password" };
  project.settings.documentShares = [publicShare, expired, closed, password];
  await app.store.save(project);
  const file = (id) => app.url + "/docs/share/" + project.id + "/" + id;
  const response = await fetch(file(publicShare.id));
  assert.equal(response.status, 200);
  assert.match(
    response.headers.get("content-security-policy"),
    /sandbox; default-src 'none'/,
  );
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("content-language"), "zh-CN");
  assert.equal(response.headers.get("vary"), "Accept-Language");
  const html = await response.text();
  assert.match(html, /Public documentation/);
  assert.match(html, /Selected request/);
  assert.match(html, /Selected document/);
  for (const privateText of [
    "Unselected request",
    "Unselected document",
    "Deleted request",
    "synthetic-unshared-secret",
    "<script>",
  ])
    assert(!html.includes(privateText));
  for (const id of [expired.id, closed.id, password.id, randomUUID()]) {
    const gated = await fetch(file(id));
    assert.equal(gated.status, 404);
    assert(!(await gated.text()).includes("Selected request"));
  }
  const english = await fetch(file(publicShare.id), {
    headers: { "Accept-Language": "fr, zh-CN;q=0.4, en-GB;q=0.9" },
  });
  assert.equal(english.headers.get("content-language"), "en");
  assert.match(await english.text(), /<html lang="en">.*Response definitions/s);
  const unavailable = await fetch(file(expired.id), {
    headers: { "Accept-Language": "en-US" },
  });
  assert.equal(unavailable.status, 404);
  assert.match(await unavailable.text(), /Document unavailable/);
  const defaultLanguage = await fetch(file(expired.id), {
    headers: { "Accept-Language": "en;q=0, zh;q=0.9" },
  });
  assert.equal(defaultLanguage.headers.get("content-language"), "zh-CN");
  assert.equal(
    (await fetch(file(publicShare.id), { method: "POST" })).status,
    405,
  );
  assert.equal(
    (
      await fetch(file(publicShare.id), {
        headers: { origin: "https://example.invalid" },
      })
    ).status,
    403,
  );
  assert.equal(
    (await fetch(app.url + "/api/projects/" + project.id)).status,
    403,
  );
  const saved = await app.store.get(project.id);
  saved.settings.documentShares = [];
  await app.store.save(saved);
  assert.equal((await fetch(file(publicShare.id))).status, 404);
});

test("password protected documentation grants access only to the selected live share", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "workbench-protected-doc-"));
  let app = await createApp({ root, port: 0, rememberPort: true });
  t.after(async () => {
    await app.close();
    await rm(root, { recursive: true, force: true });
  });
  const p = await app.store.create("Owner");
  p.documents.push(
    { id: "published", title: "Selected", content: "Protected example only" },
    { id: "other", title: "Private", content: "Private example only" },
  );
  await app.store.save(p);
  const id = randomUUID();
  const full = () => app.url + "/docs/share/" + p.id + "/" + id;
  const author = () =>
    app.url + "/api/projects/" + p.id + "/document-share-password/" + id;
  const secret = "Synthetic owner password 42";
  const enroll = async () => {
    const response = await fetch(author(), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-local-token": app.token,
      },
      body: JSON.stringify({ password: secret }),
    });
    assert.equal(response.status, 200);
    return response.json();
  };
  const post = (password, url = full(), headers = {}) =>
    fetch(url, {
      method: "POST",
      body: new URLSearchParams({ password }),
      headers,
      redirect: "manual",
    });
  assert.equal((await fetch(author())).status, 403);
  assert.equal((await post(secret, author())).status, 403);
  const credential = await enroll();
  const share = {
    id,
    name: "Protected <read>",
    kind: "custom",
    access: "password",
    refs: ["document:published"],
    attributes: [],
    period: "permanent",
    updatedAt: Date.now(),
    expiresAt: null,
    credential,
  };
  const persist = async (changes) => {
    const project = await app.store.get(p.id);
    project.settings.documentShares = changes;
    await app.store.save(project);
  };
  const another = { ...share, id: randomUUID() };
  await persist([share, another]);
  const gate = await fetch(full());
  assert.equal(gate.status, 200);
  assert.equal(gate.headers.get("cache-control"), "no-store");
  const html = await gate.text();
  assert.match(html, /Protected &lt;read&gt;/);
  for (const privateData of [
    secret,
    ...Object.values(credential),
    "Protected example only",
    "Private example only",
    app.token,
  ])
    assert(!html.includes(privateData));
  assert.equal(
    (await post(secret, full(), { origin: "https://example.invalid" })).status,
    403,
  );
  assert.equal((await post("", full())).status, 400);
  const failure = await post("incorrect");
  assert.equal(failure.status, 403);
  assert.equal(failure.headers.get("set-cookie"), null);
  assert.match(await failure.text(), /密码错误/);
  const accepted = await post(secret);
  assert.equal(accepted.status, 303);
  assert.equal(accepted.headers.get("location"), new URL(full()).pathname);
  const cookieHeader = accepted.headers.get("set-cookie");
  assert(
    cookieHeader.includes(
      "HttpOnly; SameSite=Strict; Path=" + new URL(full()).pathname,
    ),
  );
  const cookie = cookieHeader.split(";")[0];
  const read = async (url = full()) =>
    (await fetch(url, { headers: { cookie } })).text();
  const unlocked = await read();
  assert.match(unlocked, /Protected example only/);
  assert(!unlocked.includes("Private example only"));
  assert(!unlocked.includes(secret));
  assert(
    !(await read(full().replace(id, another.id))).includes(
      "Protected example only",
    ),
  );
  assert.equal(
    (await fetch(app.url + "/api/projects/" + p.id, { headers: { cookie } }))
      .status,
    403,
  );
  assert.equal((await fetch(author(), { headers: { cookie } })).status, 403);
  for (const update of [
    { period: "closed" },
    { period: "7", expiresAt: Date.now() - 1 },
  ]) {
    await persist([{ ...share, ...update }]);
    assert.equal((await fetch(full(), { headers: { cookie } })).status, 404);
    assert.equal((await post(secret)).status, 404);
  }
  await persist([share]);
  const localRead = async () =>
    (await fetch(author(), { headers: { "x-local-token": app.token } })).json();
  assert.deepEqual(await localRead(), { password: secret });
  const originalURL = full();
  const rules = (await readFile(join(root, ".gitignore"), "utf8")).split("\n");
  assert(rules.includes(".document-share-key"));
  assert(rules.includes(".document-share-key.*"));
  await app.close();
  app = await createApp({ root, port: 0, rememberPort: true });
  assert.equal(full(), originalURL);
  assert.match(await (await fetch(originalURL)).text(), /立即查看/);
  assert.deepEqual(await localRead(), { password: secret });
  assert(!(await read()).includes("Protected example only"));
  assert.equal((await post(secret)).status, 303);
  await persist([]);
  assert.equal((await fetch(full(), { headers: { cookie } })).status, 404);
  assert.deepEqual(await localRead(), { password: null });
});

test("desktop falls back to a usable origin and reports when the saved share port is occupied", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "workbench-document-port-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const first = await createApp({ root, port: 0, rememberPort: true });
  const oldOrigin = first.url;
  await first.close();
  const occupied = createServer();
  occupied.listen(Number(new URL(oldOrigin).port), "127.0.0.1");
  await once(occupied, "listening");
  t.after(() => new Promise((resolve) => occupied.close(resolve)));
  const replacement = await createApp({ root, port: 0, rememberPort: true });
  const session = await (
    await fetch(replacement.url + "/api/session", {
      headers: { "x-local-token": replacement.token },
    })
  ).json();
  assert.match(session.documentLinkWarning, /重新复制链接/);
  const newOrigin = replacement.url;
  await replacement.close();
  assert.notEqual(newOrigin, oldOrigin);
  const again = await createApp({ root, port: 0, rememberPort: true });
  t.after(() => again.close());
  assert.equal(again.url, newOrigin);
});
