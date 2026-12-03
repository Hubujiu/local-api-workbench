"""Check selected directory shares in a separate, packaged GTK profile."""
import time
from urllib.parse import urlsplit
from urllib.request import urlopen

from native_window_input import window_controls


def exercise_directory_share(win, keys, paste, capture, project, until):
    roles, inputs, locate, click, key, fill = window_controls(win, keys, paste, until)
    initial = project()
    button = roles.PUSH_BUTTON
    title = "自定义分享"

    def shot(name):
        keys("mousemove", "--window", win, "14", "20")
        time.sleep(.24)
        capture(win, name)

    def saved_share():
        return next(iter(project()["settings"].get("documentShares", [])), None)

    try:
        keys("windowsize", "--sync", win, "1363", "1023")
        click("业务", button, "全部接口")
        click("接口列表", roles.PAGE_TAB)
        for name in ["保存订单", "订单推送"]:
            click("选择 " + name, roles.CHECK_BOX, "目录接口列表")
        click("分享选中接口", button)
        until(lambda: locate(title, roles.DIALOG) and locate("已选择 2 项", None), "the exact share scope")
        created = until(saved_share, "the share of the two saved definitions")
        assert created["kind"] == "custom" and created["refs"] == ["http:write", "sse:stream"]
        assert project()["requests"] == initial["requests"] and project()["protocols"] == initial["protocols"]
        fill("分享名称", "目录所选接口", inputs)
        key("ctrl+s")
        final = until(lambda: (share := saved_share()) and share["name"] == "目录所选接口" and share,
                      "the edited scoped share name")
        assert final["id"] == created["id"] and final["refs"] == created["refs"]
        shot("directory-share")
        click("复制", button)
        import tkinter
        root = tkinter.Tk()
        try:
            root.withdraw()
            def clipboard_url():
                try:
                    value = root.clipboard_get()
                except tkinter.TclError:
                    return None
                return value if value.startswith("http://") else None
            address = until(clipboard_url, "the local share URL on the system clipboard")
        finally:
            root.destroy()
        parsed = urlsplit(address)
        assert parsed.scheme == "http" and parsed.hostname == "127.0.0.1" and parsed.path.endswith("/" + final["id"])
        with urlopen(address, timeout=5) as visitor:
            text = visitor.read().decode()
        assert "保存订单" in text and "订单推送" in text
        assert "查询订单" not in text and "外部资源" not in text and "推送轮询" not in text
        keys("windowsize", "--sync", win, "430", "760")
        shot("directory-share-430")
        key("Escape")
        until(lambda: not locate(title, roles.DIALOG), "closing the share dialog")
        assert locate("已选 2", None, "目录接口列表")
        assert len(project()["settings"]["documentShares"]) == 1
    except Exception:
        shot("directory-share-failure")
        raise
