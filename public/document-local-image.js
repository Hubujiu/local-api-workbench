import { inlineImageURI } from "./inline-image.js";
import { insertTextareaText } from "./textarea-edit-history.js";

import {
  documentImageLimit as imageLimit,
  documentImageMime,
  documentImagePatch,
} from "./document-image-model.js";
export {
  documentImageMime,
  documentImagePatch,
} from "./document-image-model.js";

export async function readLocalDocumentImage(
  file,
  decode = (blob) => createImageBitmap(blob),
) {
  if (file.size > imageLimit) throw Error("图片最多128KiB");
  let bytes;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    throw Error("无法读取本地图片");
  }
  if (bytes.length > imageLimit) throw Error("图片最多128KiB");
  const mime = documentImageMime(bytes, file.type);
  const uri = inlineImageURI(bytes, mime);
  let bitmap;
  try {
    bitmap = await decode(new Blob([bytes], { type: mime }));
  } catch {
    throw Error("图片内容无法解码");
  }
  bitmap.close();
  return uri;
}

export function bindLocalDocumentImage({
  picker,
  input,
  trigger,
  active,
  notify,
}) {
  let selection,
    revision = 0;
  const capture = () => ({
    revision: ++revision,
    text: input.value,
    start: input.selectionStart,
    end: input.selectionEnd,
    direction: input.selectionDirection,
  });
  const owns = () => active() && picker.isConnected && input.isConnected;
  const current = (ticket) =>
    owns() &&
    revision === ticket.revision &&
    input.value === ticket.text &&
    input.selectionStart === ticket.start &&
    input.selectionEnd === ticket.end &&
    input.selectionDirection === ticket.direction;
  input.addEventListener("input", () => {
    revision++;
  });
  trigger?.addEventListener("click", () => {
    if (!owns()) return;
    selection = capture();
    picker.click();
  });
  if (!trigger)
    picker.addEventListener("click", () => {
      if (owns()) selection = capture();
    });
  const cancel = () => {
    selection = undefined;
    revision++;
    if (owns()) trigger?.focus({ preventScroll: true });
  };
  picker.addEventListener("cancel", cancel);
  picker.addEventListener("change", async () => {
    const file = picker.files?.[0];
    if (!file) return cancel();
    const ticket = selection ?? capture();
    selection = undefined;
    picker.value = ""; // the same local file may be chosen again
    if (!current(ticket)) return;
    try {
      const uri = await readLocalDocumentImage(file);
      if (!current(ticket)) return;
      const insertion = documentImagePatch(ticket.text, ticket.end, uri);
      if (
        !insertTextareaText(input, {
          start: ticket.end,
          end: ticket.end,
          replacement: insertion,
        })
      )
        throw Error("无法在当前编辑器插入图片");
      if (ticket.start !== ticket.end)
        input.setSelectionRange(ticket.start, ticket.end, ticket.direction);
      notify("图片已插入到草稿，尚未保存");
    } catch (error) {
      if (current(ticket)) {
        trigger?.focus({ preventScroll: true });
        notify(error.message);
      }
    }
  });
}
