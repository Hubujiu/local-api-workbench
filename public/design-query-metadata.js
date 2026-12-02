import { uiHTML } from "./workbench-language.js";
import { designQueryMetadata, designQueryTypes } from "./design-query-model.js";
export {
  designQueryMetadata,
  isDesignQueryScalarType,
  prepareDesignQueryType,
} from "./design-query-model.js";
export function designQueryMetadataHTML(row, index, esc) {
  const info = designQueryMetadata(row);
  if (!info) return "";
  const label = esc(row.key);
  return uiHTML`${info.type ? `<button type="button" class="ghost design-query-type" data-design-query-type="${index}" data-design-query-current="${info.type}" data-query-type-color="${info.type}" aria-label="更改 ${label} 的类型：${info.type}" aria-haspopup="menu" aria-expanded="false" aria-controls="design-query-type-menu">${info.type}</button>` : ""}
    <button type="button" class="ghost design-query-required" data-design-query-required="${index}" aria-pressed="${info.required}" title="必填" aria-label="${label} 必填"><span aria-hidden="true">*</span></button>`;
}

export function designQueryTypeMenuHTML() {
  return uiHTML`<div id="design-query-type-menu" popover role="menu" aria-label="Query 标量类型">${designQueryTypes
    .map(
      (type) =>
        `<button type="button" data-design-query-option="${type}" data-query-type-color="${type}" role="menuitemradio" tabindex="-1" aria-checked="false">${type}</button>`,
    )
    .join("")}</div>`;
}

export function bindDesignQueryTypeMenu(root, { capture, update, notify }) {
  const menu = root?.querySelector("#design-query-type-menu");
  if (!menu) return;
  const options = [...menu.querySelectorAll("[data-design-query-option]")];
  let opener, token;
  const open = () => menu.matches(":popover-open");
  const clear = () => {
    opener?.setAttribute("aria-expanded", "false");
    opener = token = undefined;
  };
  const close = (focus) => {
    const previous = opener;
    if (open()) menu.hidePopover();
    clear();
    if (focus && previous?.isConnected) previous.focus({ preventScroll: true });
  };
  menu.addEventListener("toggle", () => {
    if (!open()) clear();
  });
  const show = (button) => {
    if (!root.isConnected || !button.isConnected) return;
    if (open() && opener === button) return close(true);
    close(false);
    try {
      token = capture(button);
    } catch (error) {
      notify(error.message);
      return;
    }
    opener = button;
    button.setAttribute("aria-expanded", "true");
    const selected = button.dataset.designQueryCurrent;
    for (const option of options)
      option.setAttribute(
        "aria-checked",
        String(option.dataset.designQueryOption === selected),
      );
    menu.showPopover();
    const bounds = button.getBoundingClientRect();
    const x = Math.min(innerWidth - menu.offsetWidth - 8, bounds.left + 6);
    const y =
      bounds.bottom + 6 + menu.offsetHeight <= innerHeight - 8
        ? bounds.bottom + 6
        : Math.min(
            bounds.top - menu.offsetHeight - 6,
            innerHeight - menu.offsetHeight - 8,
          );
    menu.style.setProperty("--design-query-menu-x", Math.max(8, x) + "px");
    menu.style.setProperty("--design-query-menu-y", Math.max(8, y) + "px");
    options
      .find((cue) => cue.dataset.designQueryOption === selected)
      ?.focus({ preventScroll: true });
  };
  for (const trigger of root.querySelectorAll(
    "[data-design-query-type],[data-design-query-draft-type]",
  )) {
    trigger.addEventListener("click", () => show(trigger));
    trigger.addEventListener("keydown", (event) => {
      if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      show(trigger);
    });
  }
  menu.addEventListener("keydown", (event) => {
    if (
      (event.ctrlKey || event.metaKey) &&
      ["s", "Enter"].includes(event.key)
    ) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    } else if (event.key === "Tab") close(true);
    else {
      const index = options.indexOf(event.target);
      const next = {
        Home: 0,
        End: options.length - 1,
        ArrowUp: (index + options.length - 1) % options.length,
        ArrowDown: (index + 1) % options.length,
      }[event.key];
      if (!Number.isInteger(next)) return;
      event.preventDefault();
      options[next]?.focus({ preventScroll: true });
    }
  });
  menu.addEventListener("click", (event) => {
    const item = event.target.closest("[data-design-query-option]");
    if (!item || !open() || !opener?.isConnected) return;
    const previous = token;
    close(true);
    try {
      update(previous, item.dataset.designQueryOption);
    } catch (error) {
      notify(error.message);
    }
  });
}
