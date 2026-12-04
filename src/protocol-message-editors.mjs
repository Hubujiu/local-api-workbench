import { validateSocketIOEvent } from "./socketio-event-name.mjs";
import { grpcMetadataName } from "./grpc-metadata-requirements.mjs";
import { validateSocketIOExampleSchema } from "../public/socketio-example-schema.js";

const plain = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const fields = (value, names) =>
  plain(value) && Object.keys(value).every((key) => names.includes(key));
const text = (value, max) =>
  typeof value === "string" && value.isWellFormed() && value.length <= max;

export function validateExtendedProtocolEditor(kind, editor) {
  if (editor === undefined) return;
  const fail = () => {
    throw Error(kind + " 消息编辑状态无效");
  };
  const validateMessages = (messages, formats) => {
    const keys = formats
      ? ["name", "body", "format", "requestSchema", "response"]
      : ["name", "body"];
    if (!Array.isArray(messages) || messages.length > 100) fail();
    for (const message of messages) {
      if (
        !fields(message, keys) ||
        !text(message.name, 200) ||
        !text(message.body, 1024 * 1024) ||
        (formats && !formats.includes(message.format)) ||
        (message.response !== undefined &&
          (!fields(message.response, ["body", "format", "schema"]) ||
            !text(message.response.body, 1024 * 1024) ||
            !["Text", "JSON", "Binary"].includes(message.response.format)))
      )
        fail();
      if (message.requestSchema !== undefined)
        validateSocketIOExampleSchema(message.requestSchema);
      if (message.response?.schema !== undefined)
        validateSocketIOExampleSchema(message.response.schema);
    }
  };
  if (kind === "grpc") {
    if (
      !fields(editor, ["grpcMessages"]) ||
      !Array.isArray(editor.grpcMessages) ||
      editor.grpcMessages.length > 100
    )
      fail();
    const methods = new Set();
    for (const group of editor.grpcMessages) {
      if (
        !fields(group, ["service", "method", "messages", "metadataRows"]) ||
        !text(group.service, 256) ||
        !text(group.method, 256) ||
        !group.service ||
        !group.method
      )
        fail();
      const key = JSON.stringify([group.service, group.method]);
      if (methods.has(key)) fail();
      methods.add(key);
      validateMessages(group.messages);
      if (group.metadataRows !== undefined) {
        if (
          !Array.isArray(group.metadataRows) ||
          group.metadataRows.length > 100
        )
          fail();
        for (const row of group.metadataRows) {
          if (
            !fields(row, ["key", "description", "enabled"]) ||
            !text(row.description, 8192) ||
            typeof row.enabled !== "boolean"
          )
            fail();
          grpcMetadataName(row.key);
        }
      }
    }
  } else if (kind === "socketio") {
    if (
      !fields(editor, [
        "messages",
        "activeMessage",
        "event",
        "expectAck",
        "listenerRows",
      ]) ||
      !text(editor.event, 128) ||
      typeof editor.expectAck !== "boolean"
    )
      fail();
    if (editor.event) validateSocketIOEvent(editor.event);
    validateMessages(editor.messages, [
      "Text",
      "JSON",
      "Base64",
      "Hexadecimal",
      "参数数组",
    ]);
    if (editor.listenerRows !== undefined) {
      if (
        !Array.isArray(editor.listenerRows) ||
        editor.listenerRows.length > 200
      )
        fail();
      for (const row of editor.listenerRows) {
        if (
          !fields(row, ["name", "description", "enabled"]) ||
          !text(row.name, 128) ||
          !text(row.description, 8192) ||
          typeof row.enabled !== "boolean"
        )
          fail();
        validateSocketIOEvent(row.name);
      }
    }
    if (
      !Number.isInteger(editor.activeMessage) ||
      editor.activeMessage < 0 ||
      editor.activeMessage >= Math.max(1, editor.messages.length)
    )
      fail();
  } else fail();
  if (Buffer.byteLength(JSON.stringify(editor)) > 1024 * 1024) fail();
}
