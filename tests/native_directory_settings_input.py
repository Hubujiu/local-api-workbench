"""Exercise directory settings, Markdown and scope persistence in the packaged window."""
import time

from native_window_input import window_controls


def exercise_directory_settings(win, keys, paste, capture, project, until, retained=False):
    roles, inputs, locate, click, key, fill = window_controls(win, keys, paste, until)
    initial = project()
    name = "Group" if retained else "业务"
    new_name = "Group Updated" if retained else "交易配置"
    path = new_name if retained else "归档/" + new_name
    body = "## 发布说明\n\n目录说明的本地草稿。"
    markdown = "目录 Markdown 正文"

    def shot(label):
        keys("mousemove", "--window", win, "14", "20")
        time.sleep(.24)
        capture(win, label)

    def source_text():
        key("ctrl+a")
        key("ctrl+c")
        import tkinter
        root = tkinter.Tk()
        try:
            root.withdraw()
            return root.clipboard_get()
        finally:
            root.destroy()

    try:
        keys("windowsize", "--sync", win, "1363", "1023")
        click(name, roles.PUSH_BUTTON, "全部接口")
        until(lambda: locate(markdown, inputs), "the folder opens on its settings")
        assert locate("上级目录", roles.PUSH_BUTTON)
        shot("directory-settings")
        if not retained:
            click("服务（前置 URL）", roles.PUSH_BUTTON)
            key("End")
            key("Return")
            click("上级目录", roles.PUSH_BUTTON)
            menu_roles = (roles.MENU_ITEM, roles.RADIO_MENU_ITEM)
            click("归档", menu_roles)
        fill("名称", new_name, inputs)
        fill(markdown, "说明😀", inputs)
        key("ctrl+a")
        click("加粗", roles.PUSH_BUTTON)
        assert source_text() == "**说明😀**"
        key("ctrl+z")
        assert source_text() == "说明😀"
        key("ctrl+shift+z")
        assert source_text() == "**说明😀**"
        paste(body)
        click("仅预览", roles.PUSH_BUTTON)
        until(lambda: locate("发布说明", roles.HEADING), "the native directory Markdown preview")
        shot("directory-settings-preview")
        click("双栏", roles.PUSH_BUTTON)
        click("全屏编辑", roles.PUSH_BUTTON)
        until(lambda: locate("退出全屏", roles.PUSH_BUTTON), "the expanded editor")
        shot("directory-settings-expanded")
        key("Escape")
        until(lambda: locate("全屏编辑", roles.PUSH_BUTTON) and locate("名称", inputs), "the original layout")
        if not retained:
            click("目录参数", roles.PAGE_TAB)
            fill("Header 参数名 1", "X-Directory", inputs)
            fill("Header 参数值 1", "owned", inputs)
            click("目录设置", roles.PAGE_TAB)
        assert project() == initial

        key("ctrl+s")
        saved = until(lambda: (current := project())["settings"].get("folderDescriptions", {}).get(path) == body and current,
                      "the matching folder description, name and scope persisted")
        assert not saved["history"] and not saved["runs"]
        assert not locate(name, roles.PUSH_BUTTON, "全部接口")
        until(lambda: locate(new_name, roles.PAGE_TAB), "the renamed native folder tab")
        if retained:
            original = initial["settings"]["nativeInheritance"]
            current = saved["settings"]["nativeInheritance"]
            assert current["projectLayer"] == original["projectLayer"]
            assert current["folders"] == [
                {**original["folders"][0], "name": new_name, "path": path}
            ]
            assert current["bindings"] == original["bindings"]
        else:
            settings = saved["settings"]
            assert settings["folderServices"][path] == "orders"
            assert settings["folderParameters"][path]["headers"] == [
                {"enabled": True, "key": "X-Directory", "value": "owned"}
            ]
            assert path + "/订单" in saved["folders"]
            assert {item["id"]: item["folder"] for item in saved["requests"]} == {
                "read": path + "/订单", "write": path, "outside": "", "stream-poll": "归档/推送",
            }
        click("切换主题", roles.PUSH_BUTTON)
        keys("windowsize", "--sync", win, "430", "760")
        time.sleep(.3)
        assert locate("保存", roles.PUSH_BUTTON)
        until(lambda: not locate("已保存到本地", None), "the save confirmation to clear")
        shot("directory-settings-dark-430")
    except Exception:
        shot("directory-settings-failure")
        raise
