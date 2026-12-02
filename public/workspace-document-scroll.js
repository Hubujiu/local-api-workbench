export function mirroredScrollTop(top, sourceRange, targetRange) {
  if (!Number.isFinite(top) || !(sourceRange > 0) || !(targetRange > 0))
    return 0;
  return (Math.max(0, Math.min(top, sourceRange)) / sourceRange) * targetRange;
}

export function bindWorkspaceDocumentScroll(
  editor,
  preview,
  { active, enabled },
) {
  const expected = new WeakMap();
  const range = (pane) => Math.max(0, pane.scrollHeight - pane.clientHeight);
  const move = (target, top) => {
    if (target.scrollTop === top) return;
    target.scrollTop = top;
    // Compare the browser's real, rounded position rather than our requested
    // value. A subsequent user movement past it can still take ownership.
    expected.set(target, target.scrollTop);
  };
  const mirror = (source, target) => {
    const top = mirroredScrollTop(
      source.scrollTop,
      range(source),
      range(target),
    );
    if (Math.abs(target.scrollTop - top) > 0.5) move(target, top);
  };
  for (const [source, target] of [
    [editor, preview],
    [preview, editor],
  ]) {
    source.addEventListener(
      "scroll",
      () => {
        const position = expected.get(source);
        expected.delete(source);
        if (!active() || !enabled() || position === source.scrollTop) return;
        mirror(source, target);
      },
      { passive: true },
    );
  }
  preview.addEventListener("keydown", (event) => {
    if (
      event.target !== preview ||
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      !["PageUp", "PageDown"].includes(event.key) ||
      !active() ||
      !range(preview)
    )
      return;
    event.preventDefault();
    // Take the keyboard step before the next toolbar action can reset it.
    const direction = event.key === "PageUp" ? -1 : 1;
    const step = Math.max(1, Math.round(preview.clientHeight * 0.875));
    preview.scrollTo({
      top: preview.scrollTop + direction * step,
      behavior: "instant",
    });
  });
  return {
    restore({ editorTop, previewTop }) {
      if (!active()) return;
      move(editor, editorTop);
      move(preview, previewTop);
    },
    top() {
      if (!active()) return;
      for (const pane of [editor, preview]) {
        // A keyboard scroll can still be animating even when its current
        // position is zero. An explicit instant scroll supersedes it.
        pane.scrollTo({ top: 0, behavior: "instant" });
        expected.set(pane, pane.scrollTop);
      }
    },
    refreshPreview() {
      if (!active() || !enabled()) return;
      mirror(editor, preview);
      // Updating Markdown can clamp or anchor the scroll position even when
      // there was no explicit write. It must not move the editing caret pane.
      expected.set(preview, preview.scrollTop);
    },
  };
}
