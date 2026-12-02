import { uiHTML, uiText } from "./workbench-language.js";
import { icon } from "./icons.js";

const actions = [
  ["close-all", "关闭所有标签"],
  ["force-all", "强制关闭所有标签"],
  ["close-others", "关闭其他标签"],
  ["force-others", "强制关闭其他所有标签"],
  ["save", "保存所有标签"],
];

export function workspaceTabTools() {
  return uiHTML`
    <button type="button" class="ghost workspace-tab-tool" id="workspace-tab-list-trigger" aria-label="已打开的标签" title="已打开的标签" aria-haspopup="menu" aria-expanded="false" aria-controls="workspace-tab-list" popovertarget="workspace-tab-list">${icon("chevron-down")}</button>
    <div class="workspace-tab-popover" id="workspace-tab-list" popover role="menu" aria-label="已打开的标签"></div>
    <button type="button" id="tab-add" class="ghost" aria-label="新建接口标签页" aria-expanded="false" aria-controls="api-create-menu">${icon("add")}</button>
    <button type="button" class="ghost workspace-tab-tool" id="workspace-tab-actions-trigger" aria-label="标签操作" title="标签操作" aria-haspopup="menu" aria-expanded="false" aria-controls="workspace-tab-actions" popovertarget="workspace-tab-actions">${icon("more")}</button>
    <div class="workspace-tab-popover" id="workspace-tab-actions" popover role="menu" aria-label="标签操作">${actions
      .map(
        ([action, label]) =>
          `<button type="button" role="menuitem" data-tab-action="${action}">${uiText(label)}</button>`,
      )
      .join("")}</div>
    <button type="button" class="ghost workspace-tab-tool workspace-tab-prev" data-workspace-tab-scroll="-1" aria-label="向左滚动标签" title="向左滚动标签">${icon("helper-pane-right")}</button>
    <button type="button" class="ghost workspace-tab-tool" data-workspace-tab-scroll="1" aria-label="向右滚动标签" title="向右滚动标签">${icon("helper-pane-right")}</button>
  `;
}

export function bindWorkspaceTabTools(root, strip, dispatch) {
  if (!root || !strip) return;
  const tabButtons = [...strip.querySelectorAll(".tab-switch")];
  const arrows = [...root.querySelectorAll("[data-workspace-tab-scroll]")];
  const doc = root.ownerDocument;
  const list = root.querySelector("#workspace-tab-list");
  for (const tab of tabButtons) {
    const button = doc.createElement("button");
    button.type = "button";
    button.setAttribute("role", "menuitem");
    const shell = tab.closest(".tab");
    const label = doc.createElement("span");
    label.className = "workspace-tab-list-label";
    label.textContent =
      tab
        .querySelector(
          "[data-tab-name], [data-workspace-document-tab-name], [data-extra-tab-name]",
        )
        ?.textContent?.trim() || tab.textContent.trim();
    const badge = tab.querySelector(".method")?.cloneNode(true);
    if (badge) button.append(badge);
    button.append(label);
    if (shell?.matches("[data-draft-tab]")) {
      const dot = doc.createElement("span");
      dot.className = "workspace-tab-list-unsaved";
      dot.setAttribute("aria-label", uiText("未保存"));
      button.append(dot);
    }
    if (shell?.matches(".selected"))
      button.setAttribute("aria-current", "true");
    button.addEventListener("click", () => {
      list.hidePopover();
      tab.click();
    });
    list.append(button);
  }
  if (!tabButtons.length) {
    const message = doc.createElement("p");
    message.className = "muted";
    message.textContent = uiText("暂无已打开的标签");
    list.append(message);
  }
  for (const button of root.querySelectorAll("[data-tab-action]")) {
    button.disabled =
      tabButtons.length < (button.dataset.tabAction.endsWith("others") ? 2 : 1);
    button.addEventListener("click", () => {
      const panel = button.closest("[popover]");
      panel.hidePopover();
      root
        .querySelector("#workspace-tab-actions-trigger")
        .focus({ preventScroll: true });
      dispatch(button.dataset.tabAction);
    });
  }
  for (const trigger of root.querySelectorAll(
    ".workspace-tab-tool[popovertarget]",
  )) {
    const panel = doc.getElementById(trigger.getAttribute("popovertarget"));
    const available = () => [
      ...panel.querySelectorAll("button:not(:disabled)"),
    ];
    panel.addEventListener("beforetoggle", (event) => {
      const opening = event.newState === "open";
      trigger.setAttribute("aria-expanded", String(opening));
      if (!opening) return;
      const anchor = trigger.getBoundingClientRect();
      panel.style.setProperty(
        "--tab-menu-right",
        Math.max(10, doc.documentElement.clientWidth - anchor.right) + "px",
      );
      panel.style.setProperty("--tab-menu-top", anchor.bottom + 5 + "px");
    });
    trigger.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowDown") return;
      event.preventDefault();
      if (!panel.matches(":popover-open")) panel.showPopover();
      available()[0]?.focus();
    });
    panel.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        panel.hidePopover();
        trigger.focus();
        return;
      }
      const buttons = available();
      if (!buttons.length) return;
      const current = buttons.indexOf(event.target);
      const offset = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (offset || ["Home", "End"].includes(event.key)) {
        event.preventDefault();
        const index =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? buttons.length - 1
              : ((current < 0 ? (offset > 0 ? -1 : 0) : current) +
                  offset +
                  buttons.length) %
                buttons.length;
        buttons[index].focus();
      }
    });
  }
  const update = () => {
    if (!strip.isConnected) return;
    arrows[0].disabled = strip.scrollLeft <= 1;
    arrows[1].disabled =
      strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 1;
  };
  for (const button of arrows)
    button.addEventListener("click", () => {
      strip.scrollBy({
        left:
          Number(button.dataset.workspaceTabScroll) *
          Math.max(100, strip.clientWidth * 0.7),
      });
      update();
    });
  strip.addEventListener("scroll", update);
  return update;
}
