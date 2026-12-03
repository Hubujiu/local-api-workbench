"""Move, recycle and restore selected HTTP and SSE rows in the packaged workspace."""
import time

from native_window_input import window_controls


def exercise_directory_structure(win, keys, paste, capture, project, until):
    roles, inputs, locate, click, key, _ = window_controls(win, keys, paste, until)
    initial = project()
    button = roles.PUSH_BUTTON
    targets = {"write", "stream"}
    destination = "归档/推送"

    def shot(label):
        keys("mousemove", "--window", win, "14", "20")
        time.sleep(.24)
        capture(win, label)

    def open_list(folder):
        click(folder, button, "全部接口")
        click("接口列表", roles.PAGE_TAB)
        until(lambda: locate("保存订单", button, "目录接口列表") and
              locate("订单推送", button, "目录接口列表"), "both resources in their directory table")

    def select_targets():
        for name in ["保存订单", "订单推送"]:
            click("选择 " + name, roles.CHECK_BOX, "目录接口列表")
        until(lambda: locate("已选 2", None, "目录接口列表"), "the two exact HTTP and SSE rows")

    def request_data(item_id):
        return next(entry for entry in project()["requests"] if entry["id"] == item_id)

    def protocol_data():
        return next((entry for entry in project()["protocols"] if entry["id"] == "stream"), {})

    try:
        keys("windowsize", "--sync", win, "1363", "1023")
        open_list("业务")
        click("订单推送", button, "目录接口列表")
        until(lambda: locate("URL", inputs) or locate("连接地址", inputs), "the selected SSE tab")
        open_list("业务")
        select_targets()
        click("移动选中接口", button)
        click("目标目录", button)
        click(destination, (roles.MENU_ITEM, roles.RADIO_MENU_ITEM))
        shot("directory-batch-move")
        assert project() == initial
        key("ctrl+s")
        until(lambda: request_data("write")["folder"] == destination and protocol_data().get("folder") == destination,
              "moving the exact HTTP and SSE definitions")
        assert request_data("read")["folder"] == "业务/订单"
        assert request_data("outside")["folder"] == ""
        assert not locate("保存订单", button, "目录接口列表")

        open_list("归档")
        select_targets()
        click("删除选中接口", button)
        shot("directory-batch-trash")
        key("Escape")
        until(lambda: not locate("删除接口", roles.DIALOG), "canceling the removal")
        assert protocol_data()["folder"] == destination and not request_data("write").get("deletedAt")
        click("删除选中接口", button)
        key("ctrl+s")
        until(lambda: not protocol_data() and request_data("write").get("deletedAt"),
              "recycling both selected resources")
        until(lambda: not locate("订单推送", roles.PAGE_TAB), "closing the recycled SSE tab")

        batches = project()["apiResourceTrash"]["batches"]
        assert set(id for batch in batches for id in batch["selectedTargetIds"]) == targets
        assert not request_data("read").get("deletedAt") and not request_data("outside").get("deletedAt")
        click("回收站", button)
        click("全选本页", button)
        click("恢复所选", button)
        until(lambda: locate("确认恢复", button), "the restore confirmation")
        click("确认恢复", button)
        if locate("确认恢复", button):
            key("End")
            key("Return")
        until(lambda: protocol_data().get("folder") == destination and not request_data("write").get("deletedAt"),
              "restoring both resources in the selected destination")
        assert all(batch.get("restoredAt") for batch in project()["apiResourceTrash"]["batches"])
        assert not project()["history"] and not project()["runs"]
        key("Escape")
        open_list("归档")
        select_targets()
        click("切换主题", button)
        keys("windowsize", "--sync", win, "430", "760")
        click("删除选中接口", button)
        shot("directory-batch-trash-dark-430")
        key("Escape")
    except Exception:
        shot("directory-structure-failure")
        raise
