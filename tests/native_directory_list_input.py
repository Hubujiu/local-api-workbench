"""Check the native directory table with a real project and GTK input."""
import time

from native_window_input import window_controls


def exercise_directory_list(win, keys, paste, capture, project, api, until):
    roles, inputs, locate, click, key, fill = window_controls(win, keys, paste, until)
    initial = project()
    lookup = "搜索接口名称或 URL"
    directory = "业务"
    read, write = "查询订单", "保存订单"
    checkbox = roles.CHECK_BOX

    def item(label):
        return locate(label, roles.PUSH_BUTTON, "目录接口列表")

    def shot(name):
        keys("mousemove", "--window", win, "14", "20")
        time.sleep(.24)
        capture(win, name)

    try:
        keys("windowsize", "--sync", win, "1363", "1023")
        click(directory, roles.PUSH_BUTTON, "全部接口")
        click("接口列表", roles.PAGE_TAB)
        until(lambda: item(read) and item(write), "the nested and direct directory rows")
        assert not item("外部资源")
        assert item(write)[1] - item(read)[1] == 42
        shot("directory-list")
        fill(lookup, "/SUBMIT", inputs)
        until(lambda: item(write) and not item(read), "URL search scoped to the directory")
        key("ctrl+a")
        key("BackSpace")
        until(lambda: item(read), "showing both rows after clearing search")
        click("筛选", roles.PUSH_BUTTON)
        click("添加条件", roles.PUSH_BUTTON)
        click("请选择选项", roles.PUSH_BUTTON)
        click("HTTP", checkbox)
        key("Escape")
        assert item(read) and item(write)
        assert locate("移除筛选值 HTTP", roles.PUSH_BUTTON)
        shot("directory-filters")
        click("清空条件", roles.PUSH_BUTTON)
        key("Escape")
        click("请求类型", roles.PUSH_BUTTON, "目录接口列表")
        until(lambda: item(read)[1] < item(write)[1], "sorting methods in ascending order")
        click("请求类型", roles.PUSH_BUTTON, "目录接口列表")
        until(lambda: item(write)[1] < item(read)[1], "sorting methods in descending order")
        click("选择当前页", checkbox, "目录接口列表")
        until(lambda: locate("已选 2", None, "目录接口列表"), "the selected page count")
        click("选择 " + write, checkbox, "目录接口列表")
        until(lambda: locate("已选 1", None, "目录接口列表"), "the retained single-row selection")
        click("表格设置", roles.PUSH_BUTTON)
        fill("搜索显示字段", "接口路径", inputs)
        click("接口路径", checkbox)
        key("Escape")
        until(lambda: not locate("接口路径", roles.PUSH_BUTTON, "目录接口列表"), "removing one table column")
        shot("directory-columns-hidden")
        click(read, roles.PUSH_BUTTON, "目录接口列表")
        until(lambda: locate("请求 URL", inputs), "the chosen HTTP request")
        click(directory, roles.PUSH_BUTTON, "全部接口")
        assert locate("已选 1", None, "目录接口列表")
        assert not locate("接口路径", roles.PUSH_BUTTON, "目录接口列表")
        assert project() == initial

        addition = [dict(initial["requests"][0], id="more-" + str(n), name="分页接口 " + str(n),
                         url="http://127.0.0.1:1/more/" + str(n), folder="业务/订单")
                    for n in range(13)]
        stored = api("/projects/" + initial["id"], {**initial, "requests": initial["requests"] + addition}, method="PUT")
        click("刷新接口列表", roles.PUSH_BUTTON)
        until(lambda: locate("共 15 条数据", None, "目录接口列表"), "the refreshed directory list")
        click("下一页", roles.PUSH_BUTTON, "目录接口列表")
        until(lambda: locate("每页条数", roles.PUSH_BUTTON, "目录接口列表"), "the native page size selector")
        click("每页条数", roles.PUSH_BUTTON, "目录接口列表")
        key("Down")
        key("Return")
        fill(lookup, "/more/12", inputs)
        until(lambda: item("分页接口 12") and locate("共 1 条数据", None, "目录接口列表"),
              "clamping to a single page after search")
        assert project() == stored
        key("ctrl+a")
        key("BackSpace")
        click("切换主题", roles.PUSH_BUTTON)
        keys("windowsize", "--sync", win, "430", "760")
        time.sleep(.4)
        shot("directory-dark-430")
        x, y = until(lambda: locate("接口表格", None, "目录接口列表"), "the horizontally scrollable table")
        if y > 665:
            y = 300
        keys("mousemove", "--window", win, str(x), str(y), "click", "--repeat", "9", "7")
        time.sleep(.3)
        shot("directory-horizontal-dark-430")
        assert project() == stored
    except Exception:
        shot("directory-input-failure")
        raise
