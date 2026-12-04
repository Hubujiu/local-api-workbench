"""Exercise mixed workspace tabs, draft confirmation, keyboard menus and the real empty state."""
import time
from native_window_input import window_controls


def exercise_workspace_tabs(win, keys, paste, capture, project, until):
    roles, inputs, locate, click, key, fill = window_controls(win, keys, paste, until)
    original = project()
    stored = original["requests"][0]["name"]
    original_ids = [item["id"] for item in original["requests"]]
    document = "未命名Markdown文档"

    def shot(name):
        keys("mousemove", "--window", win, "10", "20")
        time.sleep(.25)
        capture(win, name)

    def open_draft(kind):
        click("新建接口标签页")
        click(kind, roles.PUSH_BUTTON)

    def action(label):
        click("标签操作")
        click(label, roles.MENU_ITEM)

    try:
        open_draft("Markdown")
        until(lambda: locate(document, roles.PAGE_TAB), "the native Markdown draft tab")
        open_draft("HTTP")
        fill("接口名称", "窗口草稿", inputs)
        http = until(lambda: locate("窗口草稿", roles.PAGE_TAB), "the renamed native HTTP draft")
        assert locate(stored, roles.PAGE_TAB)[0] < locate(document, roles.PAGE_TAB)[0] < http[0]
        assert not locate("窗口草稿", roles.PUSH_BUTTON)
        shot("mixed")
        click("窗口草稿", roles.PAGE_TAB)
        key("Left")
        until(lambda: locate("Markdown 正文", inputs), "keyboard navigation to the adjacent document")
        click("已打开的标签")
        shot("open-list")
        key("Escape")
        until(lambda: not locate("POST " + stored, roles.MENU_ITEM), "closing the open-tab menu")
        key("Down")
        until(lambda: locate("POST " + stored, roles.MENU_ITEM), "reopening the native menu with Down")
        key("Home")
        key("Return")
        until(lambda: locate("请求 URL", inputs), "the first request chosen from the reopened keyboard menu")

        action("关闭其他标签")
        until(lambda: locate("放弃并关闭", None), "confirmation for unlisted drafts")
        key("Escape")
        until(lambda: not locate("放弃并关闭", None), "the dismissal of the discard prompt")
        assert locate(document, roles.PAGE_TAB) and locate("窗口草稿", roles.PAGE_TAB)
        click("标签操作")
        shot("actions")
        click("强制关闭其他所有标签", roles.MENU_ITEM)
        until(lambda: not locate(document, roles.PAGE_TAB) and not locate("窗口草稿", roles.PAGE_TAB), "discarded scratch tabs")
        assert [item["id"] for item in project()["requests"]] == original_ids
        open_draft("HTTP")
        fill("接口名称", "已保存的窗口标签", inputs)
        fill("请求 URL", "http://127.0.0.1:1/tab-only", inputs)
        action("保存所有标签")
        until(lambda: any(r.get("name")=="已保存的窗口标签" and r.get("url")=="http://127.0.0.1:1/tab-only" for r in project()["requests"]), "a saved draft acknowledged by the real service")
        action("关闭所有标签")
        until(lambda: locate("四步连接本机 MCP", None), "the four-step native welcome screen")
        key("Return")
        until(lambda: locate("HTTP", roles.PUSH_BUTTON), "focus restored to the add-tab button")
        key("Escape")
        keys("windowsize","--sync",win,"1363","950")
        time.sleep(.4)
        shot("welcome")
        click("切换主题", roles.PUSH_BUTTON)
        shot("welcome-dark")
        keys("windowsize","--sync",win,"430","760")
        time.sleep(.4)
        shot("welcome-dark-430")
        keys("mousemove","--window",win,"374","530","click","--repeat","16","5")
        time.sleep(.35)
        shot("welcome-actions-430")
        click("新建 HTTP 接口", roles.PUSH_BUTTON)
        until(lambda: locate("请求 URL", inputs), "a new native draft from the welcome action")
        assert not project()["history"] and not project()["runs"]
    except Exception:
        shot("tab-input-failure")
        raise
