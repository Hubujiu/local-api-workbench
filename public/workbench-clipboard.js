export function writeWorkbenchClipboard(text, view = globalThis) {
  const desktop = view.desktop;
  return typeof desktop?.writeClipboardText === "function"
    ? desktop.writeClipboardText(text)
    : view.navigator.clipboard.writeText(text);
}
