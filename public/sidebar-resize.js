export const sidebarWidthKey = "api-sidebar-width";
const minimumWidth = 124;
const maximumWidth = 370;

export function normalizeSidebarWidth(value) {
  if (!/^\d{3}$/.test(value ?? "")) return;
  const width = Number(value);
  if (width >= minimumWidth && width <= maximumWidth) return String(width);
}

export function bindSidebarResize(sidebar, separator, storage) {
  const shell = sidebar.parentElement;
  const readWidth = () => Math.round(sidebar.getBoundingClientRect().width);
  const availableWidth = () =>
    Math.min(
      maximumWidth,
      Math.max(minimumWidth, Math.floor(shell.clientWidth * 0.42)),
    );
  const syncARIA = () => {
    separator.setAttribute("aria-valuemin", String(minimumWidth));
    separator.setAttribute("aria-valuemax", String(availableWidth()));
    separator.setAttribute("aria-valuenow", String(readWidth()));
    separator.setAttribute("aria-valuetext", readWidth() + " 像素");
  };
  const apply = (width) => {
    const bounded = Math.round(
      Math.max(minimumWidth, Math.min(availableWidth(), width)),
    );
    sidebar.style.width = "min(" + bounded + "px, 42vw)";
    syncARIA();
    return bounded;
  };
  sidebar.id = "workspace-sidebar";
  const stored = normalizeSidebarWidth(storage.getItem(sidebarWidthKey));
  if (stored) sidebar.style.width = "min(" + stored + "px, 42vw)";
  syncARIA();
  separator.addEventListener("focus", syncARIA);

  let drag;
  separator.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    separator.focus({ preventScroll: true });
    separator.setPointerCapture(event.pointerId);
    drag = {
      id: event.pointerId,
      x: event.clientX,
      width: readWidth(),
      original: sidebar.style.width,
    };
    shell.classList.add("sidebar-resizing");
  });
  separator.addEventListener("pointermove", (event) => {
    if (drag?.id === event.pointerId)
      apply(drag.width + event.clientX - drag.x);
  });
  const finish = (event, save) => {
    if (drag?.id !== event.pointerId) return;
    if (save && event.clientX !== drag.x)
      storage.setItem(
        sidebarWidthKey,
        String(apply(drag.width + event.clientX - drag.x)),
      );
    else {
      sidebar.style.width = drag.original;
      syncARIA();
    }
    drag = undefined;
    shell.classList.remove("sidebar-resizing");
  };
  separator.addEventListener("pointerup", (event) => finish(event, true));
  separator.addEventListener("pointercancel", (event) => finish(event, false));
  separator.addEventListener("lostpointercapture", (event) =>
    finish(event, false),
  );
  separator.addEventListener("keydown", (event) => {
    const step = event.shiftKey ? 36 : 12;
    const width = {
      ArrowLeft: readWidth() - step,
      ArrowRight: readWidth() + step,
      Home: minimumWidth,
      End: availableWidth(),
    }[event.key];
    if (!Number.isFinite(width)) return;
    event.preventDefault();
    storage.setItem(sidebarWidthKey, String(apply(width)));
  });
}
