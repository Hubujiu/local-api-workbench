"""Exercise native status/tag updates against a disposable directory project."""
import time

from native_window_input import window_controls


def exercise_directory_batch_metadata(win, keys, paste, capture, project, until):
    roles, inputs, locate, click, key, fill = window_controls(win, keys, paste, until)
    before = project()
    button = roles.PUSH_BUTTON
    draft_url = "http://127.0.0.1:1/unsaved-directory-qa"
    tag = "批量标签"

    def shot(label):
        keys("mousemove", "--window", win, "14", "20")
        time.sleep(.24)
        capture(win, label)

    def selected():
        return locate("已选 2", None, "目录接口列表")

    def choose_rows():
        click("选择当前页", roles.CHECK_BOX, "目录接口列表")
        until(selected, "the two selected requests")

    def changes_ready(field, value):
        current = project()
        items = {item["id"]: item for item in current["requests"]}
        return all(items[id].get(field) == value for id in ["read", "write"]) and current

    try:
        keys("windowsize", "--sync", win, "1363", "1023")
        fill("请求 URL", draft_url, inputs)
        click("业务", button, "全部接口")
        click("接口列表", roles.PAGE_TAB)
        choose_rows()
        shot("directory-batch-toolbar")
        click("修改状态", button)
        fill("状态", "完成", inputs)
        until(lambda: locate("已完成", button), "the filtered status option")
        shot("directory-batch-status")
        key("Escape")
        until(lambda: not locate("已完成", button) and locate("状态", inputs), "closing only the option list")
        key("Escape")
        until(lambda: not locate("状态", inputs) and selected(), "canceling without changing the selection")
        assert project() == before

        click("修改状态", button)
        fill("状态", "完成", inputs)
        key("Down")
        key("Return")
        key("ctrl+s")
        status = until(lambda: changes_ready("statusId", "ready"), "the status persisted for both reviewed requests")
        assert not next(item for item in status["requests"] if item["id"] == "outside").get("statusId")
        assert [item["url"] for item in status["requests"]] == [item["url"] for item in before["requests"]]
        until(lambda: not selected(), "clearing the confirmed selection")

        choose_rows()
        click("增加标签", button)
        fill("标签", tag, inputs)
        key("Return")
        until(lambda: locate("取消选择 " + tag, button), "the explicit tag chip")
        shot("directory-batch-tag-add")
        key("ctrl+s")
        until(lambda: changes_ready("tags", [tag]), "the new tag persisted in the selected requests")
        until(lambda: not selected(), "the tag change confirmed")

        choose_rows()
        click("移除标签", button)
        fill("标签", tag, inputs)
        click(tag, button)
        key("ctrl+s")
        until(lambda: changes_ready("tags", []), "removing exactly the selected tag")
        until(lambda: not selected(), "the removal confirmed")
        choose_rows()
        click("切换主题", button)
        keys("windowsize", "--sync", win, "430", "760")
        click("增加标签", button)
        fill("标签", "紧凑布局", inputs)
        shot("directory-batch-dark-430")
        key("Escape")
        key("Escape")
        keys("windowsize", "--sync", win, "1363", "1023")
        until(lambda: (tab := locate("查询订单", roles.PAGE_TAB)) and tab[0] > 365,
              "the first open tab fully visible after widening the window")
        click("查询订单", roles.PAGE_TAB)
        click("请求 URL", inputs)
        key("ctrl+a")
        key("ctrl+c")
        import tkinter
        root = tkinter.Tk()
        try:
            root.withdraw()
            assert root.clipboard_get() == draft_url, "the previous request draft must survive batch changes"
        finally:
            root.destroy()
    except Exception:
        shot("directory-batch-failure")
        raise
