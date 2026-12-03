import { expect, test } from "nsh/test";
import { createNativeProtocolSession } from "../native-protocol-session";
import { createProtocolCapture } from "../protocol-capture";
import type { RecordData } from "../workspace";

const instanceId = "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa";
const sessionId = "bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb";

test("native protocol session persists start and send markers before network and restores by GET", async () => {
  const operations: [string, string, RecordData][] = [];
  let intentId = "";
  let persisted: string | null = null;
  let allowStart!: () => void, writingStart!: () => void;
  const heldWrite = new Promise<void>((resolve) => (allowStart = resolve));
  const startWrite = new Promise<void>((resolve) => (writingStart = resolve));
  let writes = 0;
  const storage = {
    getItem: async () => persisted,
    setItem: async (_key: string, value: string) => {
      if (!writes++) {
        writingStart();
        await heldWrite;
      }
      persisted = value;
    },
  };
  const snapshot = {
    id: sessionId,
    type: "websocket",
    state: "open",
    events: [],
  };
  const w = {
    serviceInstance: () => instanceId,
    async api(path: string, method = "GET", data?: unknown) {
      const input = data as RecordData;
      const marker = JSON.parse(persisted!);
      operations.push([method, path, marker]);
      if (method === "POST" && path.startsWith("/protocol-session-intents/")) {
        intentId = path.split("/")[2];
        expect(marker.intentId).toBe(intentId);
        expect(marker.phase).toBe("starting");
        expect(input.instanceId).toBe(instanceId);
        throw Error("lost start reply");
      }
      if (method === "GET")
        return {
          instanceId,
          intentId,
          sessionId,
          retry_safe: false,
          phase: "started",
          session: snapshot,
        };
      expect(marker.phase).toBe("sending");
      expect(marker.pendingSendId).toBe(input.operationId);
      return snapshot;
    },
  };
  const original = createNativeProtocolSession(w, storage);
  try {
    await original.initialize();
    const started = original.connect({
      type: "websocket",
      url: "ws://127.0.0.1:8721/echo",
    });
    const rejection = started?.catch((error: Error) => error.message);
    await startWrite;
    expect(operations).toEqual([]);
    allowStart();
    expect(await rejection).toContain("lost start reply");
    expect(original.canConnect()).toBe(false);
    expect(original.view()?.phase).toBe("uncertain-start");
  } finally {
    original.dispose();
  }
  const restored = createNativeProtocolSession(w, storage);
  try {
    await restored.initialize();
    expect(restored.canSend()).toBe(true);
    await restored.send("local echo");
    expect(operations.map(([method, url]) => [method, url])).toEqual([
      ["POST", "/protocol-session-intents/" + intentId],
      ["GET", "/protocol-session-intents/" + intentId],
      ["POST", "/protocol-sessions/" + sessionId + "/send"],
    ]);
  } finally {
    restored.dispose();
  }
});

test("native protocol capture refuses replay and accepts only the matching owned record", async () => {
  const requests: string[] = [];
  let runId = "";
  let matches = false;
  const state = createProtocolCapture({
    project: () => ({ id: "owner" }),
    lifecycle: () => false,
    async api(path: string, method = "GET", data?: unknown) {
      requests.push(method + " " + path);
      if (method === "POST") {
        runId = (data as RecordData).runId;
        return { runId, recordSaved: false, attemptedRecordId: "retained" };
      }
      return [
        {
          id: "decoy",
          runId,
          type: "sse",
          status: "completed",
          definition: { type: "sse", url: "http://127.0.0.1:8271/events" },
          result: { events: [] },
        },
        ...(matches
          ? [
              {
                id: "retained",
                runId,
                type: "sse",
                status: "partial",
                definition: {
                  type: "sse",
                  url: "http://127.0.0.1:8271/events",
                },
                result: { events: ["local evidence"] },
              },
            ]
          : []),
      ];
    },
  });
  const target = {
    project: "owner",
    type: "sse",
    address: "http://127.0.0.1:8271/events",
  };
  await state.capture(target, { type: target.type, url: target.address });
  expect(state.current(target)?.phase).toBe("unknown");
  expect(
    await state.capture(target, {}).catch((error: Error) => error.message),
  ).toContain("请先核对");
  await state.check(target);
  expect(state.current(target)?.phase).toBe("unknown");
  matches = true;
  await state.check(target);
  expect(state.current(target)?.phase).toBe("partial");
  expect(state.current(target)?.result?.events).toEqual(["local evidence"]);
  expect(requests).toEqual([
    "POST /projects/owner/protocol",
    "GET /projects/owner/protocol-runs?type=sse",
    "GET /projects/owner/protocol-runs?type=sse",
  ]);
});
