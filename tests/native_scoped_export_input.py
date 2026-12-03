"""Check the native scoped export review and real system Save dialog."""
import json
import re
import time

from native_window_input import window_controls


def exercise_scoped_export(win, keys, paste, capture, project, command, until, destination):
    roles, _, locate, click, key, _ = window_controls(win, keys, paste, until)
    initial = project()
    name = "选择资源导出定义（预览范围和依赖）"
    submit = "下载所选定义"
    accept = "我已核对完整范围、必需依赖及上述警告，接受可能含敏感信息的非脱敏文件"
    select = "接口 Verification"

    def picker():
        tree = command(["xwininfo", "-root", "-tree"], capture_output=True, text=True).stdout
        match = re.search(r'^\s*(0x\w+) "Save File"', tree, re.MULTILINE)
        return match.group(1) if match else None

    def open_review():
        click("导出项目", roles.PUSH_BUTTON)
        click(name, roles.PUSH_BUTTON)

    def shot(name):
        keys("mousemove", "--window", win, "12", "20")
        time.sleep(.25)
        capture(win, name)

    try:
        keys("windowsize", "--sync", win, "1363", "1023")
        open_review()
        click("预览范围", roles.PUSH_BUTTON)
        until(lambda: locate("请明确选择至少一个资源；不会默认导出整个项目", None), "a required explicit selection")
        assert picker() is None
        click(select, roles.CHECK_BOX)
        shot("scoped-selection")
        click("预览范围", roles.PUSH_BUTTON)
        until(lambda: locate("确认导出范围与依赖", roles.DIALOG), "the dependency review before exporting")
        assert locate("必须一起接受的依赖（1）", roles.LABEL)
        assert locate("最终范围（2）", roles.LABEL)
        shot("scoped-confirmation")
        assert not picker()
        click(accept, roles.CHECK_BOX)
        click(submit, roles.PUSH_BUTTON)
        choice = until(picker, "the GTK Save File chooser")
        keys("windowfocus", "--sync", choice)
        key("Escape")
        until(lambda: not picker(), "cancelling the system picker")
        assert not destination.exists()
        assert locate("确认导出范围与依赖", roles.DIALOG)
        click(submit, roles.PUSH_BUTTON)
        choice = until(picker, "reopening the picker from the same dependency review")
        keys("windowfocus", "--sync", choice)
        key("ctrl+l")
        paste(str(destination))
        key("Return")
        until(destination.is_file, "the file at the user's selected destination")
        data = json.loads(destination.read_text())
        encoded = json.dumps(data, ensure_ascii=False)
        assert "Verification" in encoded and "/verification" in encoded
        assert all(title not in encoded for title in ("创建用户", "删除用户", "SSE调试示例", "fixture-document"))
        until(lambda: not locate("确认导出范围与依赖", roles.DIALOG), "dismissing the successful review")
        assert project() == initial
        click("切换主题", roles.PUSH_BUTTON)
        keys("windowsize", "--sync", win, "430", "760")
        open_review()
        shot("scoped-selection-dark-430")
        click(select, roles.CHECK_BOX)
        click("预览范围", roles.PUSH_BUTTON)
        until(lambda: locate("确认导出范围与依赖", roles.DIALOG), "the compact dependency review")
        shot("scoped-confirmation-dark-430")
        key("Escape")
        until(lambda: not locate("确认导出范围与依赖", roles.DIALOG), "cancelling the compact review")
        assert project() == initial
        assert not picker()
    except Exception:
        shot("scoped-input-failure")
        raise
