"""Operate the native action menu, inline script and expanded draft in a real window."""
import time


def exercise_actions(win, keys, paste, click, fill, key, shot, locate, until, definition, project, url, received, roles, inputs):
    fill("请求 URL", url + "/actions", inputs)
    click("预执行操作", roles.PAGE_TAB)
    shot("before-empty")
    click("添加操作项")
    shot("before-menu")
    key("End")
    key("Return")
    fill("等待时长（毫秒）", "10001", inputs)
    key("ctrl+s")
    key("ctrl+Return")
    assert not received and not definition().get("before")
    until(lambda: locate("等待时长须为 0 至 10000 毫秒的整数", None), "the local wait validation")
    shot("invalid-wait")
    fill("等待时长（毫秒）", "15", inputs)
    click("添加操作项")
    click("数据库", roles.MENU_ITEM)
    until(lambda: locate("请先到配置 → 数据库连接，授权本项目的会话连接", None), "the empty session-connection receipt")
    assert not received
    click("添加操作项")
    click("自定义脚本", roles.MENU_ITEM)
    fill("前置脚本", "// 第一行\n// 第二行", inputs)
    key("ctrl+Home")
    click("设置当前请求变量", roles.PUSH_BUTTON)
    key("ctrl+s")
    snippet = 'pm.variables.set("exampleKey", "exampleValue");'
    inline = "// 第一行\n" + snippet + "\n// 第二行"
    until(lambda: definition().get("beforeScript") == inline, "the snippet inserted immediately after the selected line")
    assert definition()["before"] == [{"type":"wait", "waitVersion":1, "enabled":True, "milliseconds":15}]
    shot("inline-script")
    click("常用脚本", roles.PUSH_BUTTON)
    shot("folded-snippets")
    click("展开脚本编辑器", roles.PUSH_BUTTON)
    # The inline and modal editors are both in the accessibility tree. The dialog has keyboard focus.
    key("ctrl+a")
    paste("// 临时文本")
    key("Escape")
    assert definition()["beforeScript"] == inline
    click("后执行操作", roles.PAGE_TAB)
    click("添加操作项")
    click("自定义脚本", roles.MENU_ITEM)
    fill("后置脚本", 'pm.test("本地状态", () => pm.expect(pm.response.code).to.equal(202));', inputs)
    shot("expanded-post")
    key("ctrl+s")
    until(lambda: not locate("应用到接口", roles.PUSH_BUTTON), "the script modal applying locally")
    assert not definition().get("afterScript") and not received
    key("ctrl+s")
    until(lambda: "本地状态" in definition().get("afterScript",""), "the explicitly saved post script")
    key("ctrl+Return")
    until(lambda: len(received) == 1 and project()["history"], "the explicit request with both action stages")
    reply = project()["history"][0]
    assert any(a.get("passed") for a in reply.get("assertions", []) if "本地状态" in str(a)), reply.get("assertions")
    click("切换主题", roles.PUSH_BUTTON)
    click("添加操作项")
    click("自定义脚本", roles.MENU_ITEM)
    keys("windowsize", "--sync", win, "430", "740")
    time.sleep(.45)
    shot("script-dark-430")
    key("Escape")
    assert len(received) == 1
