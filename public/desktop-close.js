export function bindDesktopClose(
  desktop,
  storage,
  { hasDraft, saveDraft, report },
) {
  if (!desktop?.onCloseRequested) return;
  const dialog = document.createElement("dialog");
  dialog.id = "desktop-close-dialog";
  dialog.setAttribute("aria-labelledby", "desktop-close-heading");
  document.body.append(dialog);
  let opener,
    discard = false,
    working = false;
  const english = () => document.documentElement.lang.startsWith("en");
  const label = (zh, en) => (english() ? en : zh);
  const title = () => label("关闭工作台", "Close workbench");
  const mode = () => storage.getItem("desktop-close-mode") || "tray";
  const action = (value, text, primary = false) =>
    `<button type="button" data-choice="${value}"${primary ? ' class="primary"' : ""}>${text}</button>`;
  const cancel = () => action("cancel", label("取消", "Cancel"));
  const render = (body, buttons) => {
    dialog.innerHTML = `<h2 id="desktop-close-heading">${title()}</h2>${body}
      <p role="status"></p><div class="project-switch-confirm-actions">${buttons}</div>`;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('[data-choice="cancel"]').focus();
  };
  const finish = async (choice) => {
    working = true;
    try {
      await desktop.completeClose(choice, discard, english() ? "en" : "zh");
      if (dialog.open) dialog.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    } finally {
      working = false;
    }
  };
  const chooseMode = async () => {
    if (storage.getItem("desktop-close-remember") === "true") {
      await finish(mode());
      return;
    }
    const options = [
      ["tray", label("最小化到托盘", "Minimize to tray")],
      ["quit", label("退出应用", "Quit")],
    ];
    render(
      `<fieldset><legend>${label("点击关闭按钮后", "When closing the window")}</legend>
      ${options.map(([value, text]) => `<label><input type="radio" name="close-mode" value="${value}" ${value === mode() ? "checked" : ""}>${text}</label>`).join("")}</fieldset>
      <label><input type="checkbox" name="close-remember">${label("不再提醒", "Remember my choice")}</label>`,
      cancel() + action("confirm", label("确定", "Confirm"), true),
    );
  };
  const failure = (error) => {
    if (!dialog.open) render("", cancel());
    dialog.querySelector('[role="status"]').textContent = error.message;
    dialog.querySelector('[data-choice="cancel"]').focus();
  };
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    if (!working) void finish("cancel").catch(failure);
  });
  dialog.addEventListener("click", async (event) => {
    const choice = event.target.closest("[data-choice]")?.dataset.choice;
    if (!choice || working) return;
    working = true;
    try {
      if (choice === "cancel") return await finish("cancel");
      if (choice === "confirm") {
        const selected = dialog.querySelector(
          '[name="close-mode"]:checked',
        ).value;
        storage.setItem("desktop-close-mode", selected);
        storage.setItem(
          "desktop-close-remember",
          String(dialog.querySelector('[name="close-remember"]').checked),
        );
        return await finish(selected);
      }
      if (choice === "save") {
        await saveDraft();
        if (hasDraft())
          throw Error(
            label(
              "请先在对应的编辑器保存剩余草稿。",
              "Save the remaining drafts in their editors first.",
            ),
          );
      }
      discard = choice === "discard";
      await chooseMode();
    } catch (error) {
      failure(error);
    } finally {
      working = false;
    }
  });
  void desktop
    .onCloseRequested(async () => {
      opener = document.activeElement;
      discard = false;
      try {
        if (hasDraft()) {
          render(
            `<p>${label("有修改尚未保存，要保存后再继续吗？", "Save your changes before continuing?")}</p>`,
            cancel() +
              action("discard", label("不保存", "Don't save")) +
              action("save", label("保存并继续", "Save and continue"), true),
          );
        } else await chooseMode();
      } catch (error) {
        failure(error);
      }
    })
    .catch(() =>
      report(
        label(
          "无法连接桌面关闭设置",
          "Could not connect to desktop close settings",
        ),
      ),
    );
}
