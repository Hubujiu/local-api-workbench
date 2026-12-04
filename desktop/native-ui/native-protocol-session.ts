import { Storage, signal } from "nsh";
import { createProtocolSessionController } from "../../public/protocol-session-controller.js";
import type { RecordData, Workspace } from "./workspace";

type Controller = ReturnType<typeof createProtocolSessionController>;
type SessionState = ReturnType<Controller["status"]>;
const storageKey = "native.protocol-session.global.v1";

export function createNativeProtocolSession(
  w: { api: Workspace["api"]; serviceInstance: () => string },
  storage: Pick<typeof Storage, "getItem" | "setItem"> = Storage,
) {
  const view = signal<SessionState | null>(null),
    ready = signal(false),
    busy = signal(false),
    storageError = signal("");
  let disposed = false;
  let controller: Controller | undefined;
  let loaded: Promise<void> | undefined;
  let instanceId = "";
  let pendingWrite: Promise<unknown> = Promise.resolve();
  const timers = new Set<ReturnType<typeof setTimeout>>();

  function active() {
    return !disposed && instanceId === w.serviceInstance();
  }
  function initialize() {
    return (loaded ??= (async () => {
      instanceId = w.serviceInstance();
      try {
        let marker = await storage.getItem(storageKey);
        if (!active()) return;
        controller = createProtocolSessionController({
          instanceId,
          storageKey,
          storage: {
            getItem: () => marker,
            setItem(key: string, value: string) {
              marker = value;
              const write = pendingWrite
                .catch(() => {})
                .then(() => storage.setItem(key, value));
              pendingWrite = write;
              void write.then(
                () => {
                  if (active() && pendingWrite === write) storageError.set("");
                },
                () => {
                  if (active() && pendingWrite === write)
                    storageError.set("会话恢复标记保存失败");
                },
              );
            },
          },
          async api(path: string, method = "GET", data?: unknown) {
            if (method === "POST" && !path.endsWith("/stop"))
              await pendingWrite;
            if (!active()) throw Error("本地服务实例已变化");
            return w.api(path, method, data);
          },
          schedule(task: () => void, delay = 0) {
            const timer = setTimeout(() => {
              timers.delete(timer);
              if (active()) task();
            }, delay);
            timers.add(timer);
            return timer;
          },
          cancel(timer: ReturnType<typeof setTimeout> | undefined) {
            if (timer === undefined) return;
            timers.delete(timer);
            clearTimeout(timer);
          },
          onChange: (state?: SessionState) => {
            if (state && active()) view.set(state);
          },
        });
        await controller.restore();
        if (active()) ready.set(true);
      } catch (error) {
        if (active())
          storageError.set((error as Error).message || "会话恢复标记不可读取");
      }
    })());
  }
  async function exclusive(action: (current: Controller) => Promise<void>) {
    if (!controller || !ready() || busy() || !active()) return;
    busy.set(true);
    try {
      await action(controller);
    } finally {
      if (active()) busy.set(false);
    }
  }
  const canAttempt = () => ready() && active() && !busy() && !storageError();
  return {
    view,
    ready,
    busy,
    storageError,
    initialize,
    dispose() {
      disposed = true;
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
    },
    canConnect: () => canAttempt() && !!view()?.canConnect,
    canSend: () => canAttempt() && !!view()?.canSend,
    canStop: () => ready() && active() && !busy() && !!view()?.canStop,
    connect(definition: RecordData) {
      return canAttempt()
        ? exclusive((current) => current.connect(definition))
        : undefined;
    },
    send(message: string) {
      return canAttempt()
        ? exclusive((current) => current.send(message))
        : undefined;
    },
    stop: () => exclusive((current) => current.stop()),
    check: () => exclusive((current) => current.poll()),
    evidence: () => controller?.evidence(),
  };
}

export type NativeProtocolSession = ReturnType<
  typeof createNativeProtocolSession
>;
