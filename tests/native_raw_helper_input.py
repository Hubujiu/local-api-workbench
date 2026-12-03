"""Drive real selection, modal dismissal and dynamic JSON insertion in the packaged NSH editor."""
import json
import time


def exercise_raw_helper(win, keys, paste, click, fill, key, shot, locate, until, definition, project, url, received, roles, inputs):
    def open_action(title):
        # Bounds from AT-SPI include children clipped by the dock's scroll viewport.
        top = locate("动态值", roles.PAGE_TAB)
        bottom = locate("实时响应", roles.PAGE_TAB)
        def reveal():
            point = locate(title, roles.PUSH_BUTTON)
            if point and top[1] + 20 <= point[1] <= bottom[1] - 38:
                return True
            wheel = "4" if point and point[1] < top[1] + 20 else "5"
            keys("mousemove", "--window", win, str(top[0]), str((top[1] + bottom[1]) // 2), "click", wheel)
            time.sleep(.12)
        until(reveal, "the visible action in the scrollable native dock: " + title)
        click(title, roles.PUSH_BUTTON)

    fill("请求 URL", url + "/raw-proof", inputs)
    click("请求正文")
    paste('{"msg":PLACE}')
    key("ctrl+Home")
    for _ in range(7):
        key("Right")
    for _ in range(5):
        key("shift+Right")
    click("参数助手", roles.PUSH_BUTTON)
    until(lambda: locate("字典库", roles.PAGE_TAB), "dictionary tab in the native helper")
    fill("搜索参数、备注或描述", "没有匹配的测试条目", inputs)
    shot("dictionary")
    click("动态值", roles.PAGE_TAB)
    shot("actions")
    open_action("引用变量")
    fill("搜索变量", "不存在的测试变量", inputs)
    key("Return")
    until(lambda: locate("搜索变量", inputs), "a search Enter that keeps the variable chooser open")
    shot("variable")
    key("Escape")
    open_action("固定值")
    fixed='单机 "文档" 😀'
    fill("固定值", fixed, inputs)
    key("Return")
    until(lambda: locate("固定值预览", inputs), "the JSON-encoded local preview after Enter")
    shot("fixed")
    click("确定", roles.PUSH_BUTTON)
    until(lambda: not locate("固定值预览", inputs), "the completed fixed-value selection")
    assert not received
    key("ctrl+s")
    def is_inserted():
        record = definition()
        specs = record.get("bodyDynamic", {})
        return len(specs) == 1 and next(iter(specs.values())).get("value") == fixed
    until(is_inserted, "the fixed token and spec committed together on disk")
    saved=definition()
    ident=next(iter(saved["bodyDynamic"]))
    assert saved["body"] == '{"msg":{{@value:' + ident + '}}}', saved["body"]
    shot("inserted")
    key("ctrl+Return")
    until(lambda: len(received)==1, "a single explicit request to the loopback peer")
    assert json.loads(received[0][1]) == {"msg":fixed}
    open_action("Mock数据")
    fill("搜索 Mock 规则", "日期", inputs)
    key("Down")
    key("space")
    shot("mock")
    click("确定", roles.PUSH_BUTTON)
    until(lambda: not locate("搜索 Mock 规则", inputs), "the confirmed date rule selected using the keyboard")
    key("ctrl+s")
    until(lambda: len(definition().get("bodyDynamic", {})) == 2, "both stored dynamic specifications")
    mock_id, = [item for item in definition()["bodyDynamic"] if item != ident]
    assert definition()["bodyDynamic"][mock_id]["value"] == "@date()"
    open_action("编辑 " + mock_id[:8])
    until(lambda: locate("动态值内容", inputs), "the native editor of the stored rule")
    click("预览", roles.PUSH_BUTTON, within="动态参数值")
    until(lambda: not locate("尚未预览", None, within="动态参数值"), "an explicit dynamic preview")
    assert len(received) == 1
    shot("rule-preview")
    click("移除动态值", roles.PUSH_BUTTON, within="动态参数值")
    key("ctrl+s")
    until(lambda: definition()["body"] == saved["body"] and definition()["bodyDynamic"] == saved["bodyDynamic"],
          "removal of just the selected rule and its token")
    click("切换主题", roles.PUSH_BUTTON)
    until(lambda:locate("插入占位符", roles.PUSH_BUTTON), "the compact native helper after the theme changes")
    keys("windowsize",win,"600","740")
    time.sleep(.4)
    shot("raw-dark-600")
    assert len(received)==1 and definition()["body"]==saved["body"]
