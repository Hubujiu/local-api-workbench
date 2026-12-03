"""Run native folder commands against the real store, clipboard and recycle bin."""
import time

from native_window_input import window_controls


def exercise_folder_actions(win, keys, paste, capture, project, until):
    roles, inputs, locate, click, key, fill = window_controls(win, keys, paste, until)
    initial = project()
    sample, renamed, destination, exchange = "示例接口", "接口示例", "归档", "交换目录"

    def show(name, action):
        click(name + " 的目录操作", roles.PUSH_BUTTON)
        click(action, roles.MENU_ITEM)

    def shot(name):
        keys("mousemove", "--window", win, "12", "20")
        time.sleep(.24)
        capture(win, name)

    def within(path, data=None):
        return [row for row in (data if data is not None else project())["requests"]
                if row.get("folder") == path and not row.get("deletedAt")]

    def confirm():
        click("确定", roles.PUSH_BUTTON)

    try:
        keys("windowsize", "--sync", win, "1363", "1023")
        click(sample, roles.PUSH_BUTTON, "全部接口")
        until(lambda: locate("目录设置", (roles.PUSH_BUTTON, roles.PAGE_TAB)), "the open directory tab")
        x, y = until(lambda: locate(sample, roles.PUSH_BUTTON, "全部接口"), "the resource tree folder")
        keys("mousemove", "--window", win, str(x), str(y), "click", "3")
        for action in ("新建", "粘贴接口/文本", "分享", "移动至", "复制", "编辑", "删除"):
            until(lambda: locate(action, roles.MENU_ITEM), "the " + action + " folder command")
        shot("folder-menu")
        key("Escape")
        until(lambda: not locate("编辑", roles.MENU_ITEM), "dismissing the folder menu")
        show(sample, "编辑")
        until(lambda: locate("目录名称", inputs), "the native edit name field")
        shot("folder-edit")
        key("Escape")
        until(lambda: not locate("目录名称", inputs), "cancelling from the focused name field")
        assert project() == initial
        key("Down")
        click("编辑", roles.MENU_ITEM)
        fill("目录名称", renamed, inputs)
        confirm()
        until(lambda: locate(renamed, roles.PAGE_TAB), "the renamed open directory tab")
        assert project() == initial, "Editing a legacy directory remains part of the workspace draft"
        click("保存项目", roles.PUSH_BUTTON)
        after_rename = until(lambda: (data := project()) and within(renamed, data) and data, "saving the renamed directory")
        assert not within(sample, after_rename)
        assert after_rename["documents"] == initial["documents"]

        show(renamed, "分享")
        until(lambda: locate("分享名称", inputs), "the scoped folder share editor")
        key("Escape")
        until(lambda: not locate("分享名称", inputs), "closing the folder share editor")
        shared = project()
        assert shared["requests"] == after_rename["requests"]
        assert shared["documents"] == after_rename["documents"]
        shares = shared["settings"]["documentShares"]
        assert len(shares) == 1 and shares[0]["refs"] == ["folder:" + renamed]

        show(renamed, "复制")
        until(lambda: locate("复制成功", None), "copying the saved directory with the system clipboard")
        show(exchange, "粘贴接口/文本")
        duplicated = exchange + "/" + renamed
        until(lambda: within(duplicated), "materializing copied definitions below the selected destination")
        assert sorted(row["name"] for row in within(duplicated)) == sorted(row["name"] for row in within(renamed))
        assert not set(row["id"] for row in within(duplicated)) & set(row["id"] for row in within(renamed))

        show(renamed, "移动至")
        until(lambda: locate("目标目录", None), "the native destination selector")
        shot("folder-move")
        click("目标目录")
        key("End")
        key("Return")
        until(lambda: locate(destination, roles.LABEL, "移动"), "keyboard selection of the target directory")
        confirm()
        moved = destination + "/" + renamed
        until(lambda: within(moved) and not within(renamed), "moving the original definitions to the selected destination")
        assert within(duplicated)
        assert locate(renamed, roles.PAGE_TAB)

        choice = renamed + " 的目录操作"
        point = until(lambda: locate(choice, roles.PUSH_BUTTON), "the action on the moved directory")
        keys("mousemove", "--window", win, str(point[0]), str(point[1]), "click", "1")
        click("删除", roles.MENU_ITEM)
        shot("folder-trash")
        key("Escape")
        until(lambda: not locate("删除目录", roles.DIALOG), "cancelling removal")
        assert within(moved)
        show(renamed, "删除")
        confirm()
        ref = "folder:" + moved

        def saved_batch():
            return next((batch for batch in project().get("apiResourceTrash", {}).get("batches", [])
                         if batch["selectedTargetIds"] == [ref]), None)

        until(saved_batch, "saving the exact folder recycle batch")
        assert not within(moved) and within(duplicated)
        assert any(row["id"] == "verification" and not row.get("deletedAt") for row in project()["requests"])
        click("回收站", roles.PUSH_BUTTON)
        click("恢复", roles.PUSH_BUTTON)
        until(lambda: locate("确认恢复", roles.PUSH_BUTTON), "the recycle confirmation")
        time.sleep(.4)
        click("确认恢复", roles.PUSH_BUTTON)
        if locate("确认恢复", roles.PUSH_BUTTON):
            # Some GTK runners report the off-screen bounds of the modal's AX
            # subtree. Confirm through the focused button when it is still open.
            key("End")
            key("Return")
        until(lambda: not locate("确认恢复", roles.PUSH_BUTTON), "closing the confirmation after the chosen action")
        until(lambda: (batch := saved_batch()) and batch.get("restoredAt") and within(moved), "restoring the saved directory batch")
        key("Escape")
        before = project()
        show(exchange, "删除")
        confirm()
        until(lambda: locate("资源回收批次无效：目录包含尚未支持删除的协议资源", None),
              "the existing store's refusal to recycle an unsupported mixed folder")
        click("取消", roles.PUSH_BUTTON)
        assert project() == before
        assert not project()["history"] and not project()["runs"]
        click("切换主题", roles.PUSH_BUTTON)
        keys("windowsize", "--sync", win, "430", "760")
        show(exchange, "编辑")
        until(lambda: locate("目录名称", inputs), "the editable folder at compact width")
        shot("folder-edit-dark-430")
        click("取消", roles.PUSH_BUTTON)
    except Exception:
        shot("folder-input-failure")
        raise
