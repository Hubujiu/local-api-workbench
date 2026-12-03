import { uiHTML } from "./workbench-language.js";
import { orderedTypes } from "./model-field-type.js";
export {
  isModelTypeProperty,
  changeWorkspaceModelFieldType,
} from "./model-field-type.js";

export function modelFieldTypeMenuHTML() {
  return uiHTML(
    '<div id="model-field-type-menu" class="model-field-type-menu" popover role="menu" aria-label="字段类型"></div>',
  );
}

export function bindModelFieldTypeMenu(container, { active, choose, notify }) {
  const menu = container?.querySelector("#model-field-type-menu");
  if (!menu) return;
  let options = [],
    anchor;
  const open = () => menu.matches(":popover-open");
  const focusOption = (index) => {
    for (const [position, option] of options.entries())
      option.tabIndex = position === index ? 0 : -1;
    options[index].focus({ preventScroll: true });
  };
  const clear = () => {
    anchor?.setAttribute("aria-expanded", "false");
    anchor = undefined;
    options = [];
    menu.replaceChildren();
  };
  const dismiss = (restoreFocus = false) => {
    const previous = anchor;
    if (open()) menu.hidePopover();
    clear();
    if (restoreFocus && previous?.isConnected)
      previous.focus({ preventScroll: true });
  };
  menu.addEventListener("toggle", () => {
    if (!open()) clear();
  });
  for (const trigger of container.querySelectorAll(
    "[data-model-type-trigger]",
  )) {
    const show = () => {
      if (!active() || !container.isConnected) return;
      if (open() && anchor === trigger) return dismiss(true);
      dismiss();
      anchor = trigger;
      trigger.setAttribute("aria-expanded", "true");
      const current = trigger.dataset.modelTypeCurrent;
      menu.innerHTML = orderedTypes
        .map(
          (type) =>
            `<button type="button" role="menuitemradio" aria-checked="${type === current}" tabindex="-1" data-model-type-option="${type}">${type}</button>`,
        )
        .join("");
      options = [...menu.querySelectorAll("[data-model-type-option]")];
      menu.showPopover();
      focusOption(
        options.findIndex(
          (option) => option.dataset.modelTypeOption === current,
        ),
      );
    };
    trigger.addEventListener("click", show);
    trigger.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      show();
    });
  }
  menu.addEventListener("keydown", (event) => {
    if (!anchor) return;
    const index = options.indexOf(event.target);
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      dismiss(true);
      return;
    }
    if (event.key === "Tab") {
      // Move relative to the original position instead of the detached menu.
      dismiss(true);
      return;
    }
    const next = {
      Home: 0,
      End: options.length - 1,
      ArrowDown: (index + 1) % options.length,
      ArrowUp: (index + options.length - 1) % options.length,
    }[event.key];
    if (!Number.isInteger(next)) return;
    event.preventDefault();
    focusOption(next);
  });
  menu.addEventListener("click", (event) => {
    const option = event.target.closest("[data-model-type-option]");
    if (!option || !active() || !anchor || !container.isConnected || !open())
      return;
    try {
      const index = Number(anchor.dataset.modelTypeTrigger),
        target = option.dataset.modelTypeOption;
      dismiss(true);
      choose(index, target);
    } catch (error) {
      notify(error.message);
    }
  });
}
