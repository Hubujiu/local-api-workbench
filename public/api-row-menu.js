import { icon } from "./icons.js";

export function bindApiRowMenu(tree, { prepare, notify }) {
  return bindTreeMenu(tree, {
    menuId: "api-tree-row-menu",
    triggerAttribute: "data-api-row-menu",
    prepare,
    notify,
    commands: [["clone", "copy-request", "克隆"], null, ["trash", "♲", "删除"]],
  });
}

export function bindFolderRowMenu(tree, { prepare, notify }) {
  return bindTreeMenu(tree, {
    menuId: "api-folder-row-menu",
    triggerAttribute: "data-folder-menu",
    contextRows: "[data-tree-folder] > summary",
    prepare,
    notify,
    commands: [
      ["create", "folder-add", "新建"],
      ["paste", "import-paste", "粘贴接口/文本"],
      null,
      ["share", "share", "分享"],
      null,
      ["move", "folder-move", "移动至"],
      ["clone", "copy-request", "复制", "目录复制待接入"],
      ["edit", "⚙", "编辑"],
      null,
      ["trash", "♲", "删除"],
    ],
  });
}

function bindTreeMenu(
  tree,
  { menuId, triggerAttribute, contextRows, prepare, notify, commands },
) {
  const menu = tree?.querySelector("#" + menuId);
  if (!menu) return;
  menu.innerHTML = commands
    .map((command) => {
      if (!command) return '<div role="separator"></div>';
      const [action, mark, label, unavailable] = command;
      return `<button type="button" role="menuitem" tabindex="-1" data-api-row-action="${action}"${unavailable ? ` aria-disabled="true" disabled title="${unavailable}"` : ""}>${icon(mark)}${label}${unavailable ? "<small>待接入</small>" : ""}</button>`;
    })
    .join("");
  const items = [
    ...menu.querySelectorAll("[data-api-row-action]:not(:disabled)"),
  ];
  const open = () => menu.matches(":popover-open");
  let trigger, run;
  const clear = () => {
    trigger?.setAttribute("aria-expanded", "false");
    delete menu.dataset.contextMenu;
    trigger = run = undefined;
  };
  const close = (focus = false) => {
    const previous = trigger;
    if (open()) menu.hidePopover();
    clear();
    if (focus && previous?.isConnected) previous.focus({ preventScroll: true });
  };
  const show = (button, index = 0, point) => {
    if (!tree.isConnected || !button.isConnected) return;
    if (open() && trigger === button && !point) return close(true);
    close();
    try {
      run = prepare(button.getAttribute(triggerAttribute));
      trigger = button;
      button.setAttribute("aria-expanded", "true");
      menu.showPopover();
      if (point) {
        menu.dataset.contextMenu = "";
        menu.style.setProperty(
          "--menu-left",
          Math.max(
            4,
            Math.min(point.clientX, innerWidth - menu.offsetWidth - 4),
          ) + "px",
        );
        menu.style.setProperty(
          "--menu-top",
          Math.max(
            4,
            Math.min(point.clientY, innerHeight - menu.offsetHeight - 4),
          ) + "px",
        );
      }
      items[index].focus({ preventScroll: true });
    } catch (error) {
      close();
      notify(error.message);
    }
  };
  menu.addEventListener("toggle", () => {
    if (!open()) clear();
  });
  if (contextRows)
    tree.addEventListener("contextmenu", (event) => {
      const button = event.target
        .closest(contextRows)
        ?.querySelector(`[${triggerAttribute}]`);
      if (!button) return;
      event.preventDefault();
      show(
        button,
        0,
        event.detail || event.clientX || event.clientY ? event : undefined,
      );
    });
  for (const button of tree.querySelectorAll("[" + triggerAttribute + "]")) {
    button.addEventListener("click", () => show(button));
    button.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      show(button, event.key === "ArrowUp" ? items.length - 1 : 0);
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
    } else if (event.key === "Tab") {
      close(true);
    } else {
      const current = items.indexOf(event.target);
      const index = {
        Home: 0,
        End: items.length - 1,
        ArrowDown: (current + 1) % items.length,
        ArrowUp: (current + items.length - 1) % items.length,
      }[event.key];
      if (!Number.isInteger(index)) return;
      event.preventDefault();
      items[index].focus({ preventScroll: true });
    }
  });
  menu.addEventListener("click", async (event) => {
    const item = event.target.closest("[data-api-row-action]");
    if (!item || !open() || !trigger?.isConnected || !tree.isConnected) return;
    const button = trigger,
      invoke = run;
    close(true);
    try {
      await invoke(item.dataset.apiRowAction, button);
    } catch (error) {
      notify(error.message);
    }
  });
}
