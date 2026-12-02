import { socketIOError } from "./socketio-errors.mjs";

const reserved = new Set([
  "connect",
  "connect_error",
  "disconnect",
  "disconnecting",
  "newListener",
  "removeListener",
]);

export function validateSocketIOEvent(value) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > 128 ||
    /[\x00-\x1f\x7f]/.test(value) ||
    reserved.has(value)
  )
    throw socketIOError("Socket.IO事件名称无效或属于保留事件");
  return value;
}
