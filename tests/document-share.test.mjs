import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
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
