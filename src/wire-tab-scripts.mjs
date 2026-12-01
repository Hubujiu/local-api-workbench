import { runScript } from "./scripts.mjs";
import { wireScriptContext } from "./wire-script-context.mjs";

export async function runWireTabScript(code, input, phase, result, signal) {
  if (!code?.trim()) return [];
  const { host, duration, message, ...definition } = input;
  if (definition.type === "tcp") definition.url = host;
  const { logs } = await runScript(
    code,
    { allowNetwork: false, request: { name: input.name || input.type } },
    {
      signal,
      requestLimit: 0,
      wireContext: wireScriptContext(
        {
          definition,
          duration: duration ?? 30000,
          message,
          ...(definition.type === "sse" ? { maxEvents: 20 } : {}),
          ...(definition.type === "websocket"
            ? { maxMessages: input.maxMessages ?? 20 }
            : {}),
        },
        phase,
        result,
      ),
    },
  );
  return logs;
}
