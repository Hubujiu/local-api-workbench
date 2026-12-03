"""Check the native scoped export review and real system Save dialog."""
import json
import re
import time

from native_window_input import window_controls


def system_save_picker(command):
    tree = command(["xwininfo", "-root", "-tree"], capture_output=True, text=True).stdout
    match = re.search(r'^\s*(0x\w+) "Save File"', tree, re.MULTILINE)
    return match.group(1) if match else None


def save_export_path(command, keys, key, paste, until, destination):
    choice = until(lambda: system_save_picker(command), "the GTK Save File chooser")
    keys("windowfocus", "--sync", choice)
    key("ctrl+l")
    paste(str(destination))
    key("Return")
    until(destination.is_file, "the file at the user's selected destination")
    return json.loads(destination.read_text())


def exercise_scoped_export(win, keys, paste, capture, project, command, until, destination):
    roles, _, locate, click, key, _ = window_controls(win, keys, paste, until)
    initial = project()
    name = "选择资源导出定义（预览范围和依赖）"
    submit = "下载所选定义"
    accept = "我已核对完整范围、必需依赖及上述警告，接受可能含敏感信息的非脱敏文件"
    select = "接口 Verification"

    def picker():
        return system_save_picker(command)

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
        data = save_export_path(command, keys, key, paste, until, destination)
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


def exercise_directory_export(win, keys, paste, capture, project, command, until, output):
    roles, _, locate, click, key, _ = window_controls(win, keys, paste, until)
    initial = project()
    button = roles.PUSH_BUTTON
    radio = roles.RADIO_BUTTON
    title = "确认导出范围与依赖"
    export = "导出选中接口"
    preview = "预览范围"
    accept = "我已核对完整范围、必需依赖及上述警告，接受可能含敏感信息的非脱敏文件"

    def shot(name):
        keys("mousemove", "--window", win, "12", "20")
        time.sleep(.24)
        capture(win, name)

    def download(path, scene):
        click(preview, button)
        until(lambda: locate(title, roles.DIALOG), "the scoped directory export review")
        assert not system_save_picker(command)
        shot(scene)
        keys("mousemove", "--window", win, "681", "533", "click", "--repeat", "15", "5")
        until(lambda: (check := locate(accept, roles.CHECK_BOX)) and
              (submit := locate("下载所选定义", button)) and 0 < check[1] < submit[1] - 38,
              "the acknowledgment visible above the fixed download controls")
        click(accept, roles.CHECK_BOX)
        click("下载所选定义", button)
        saved = save_export_path(command, keys, key, paste, until, path)
        until(lambda: not locate(title, roles.DIALOG), "closing the reviewed export")
        assert project() == initial
        return saved

    try:
        keys("windowsize", "--sync", win, "1363", "1023")
        click("业务", button, "全部接口")
        click("接口列表", roles.PAGE_TAB)
        click("选择 保存订单", roles.CHECK_BOX, "目录接口列表")
        click("选择 订单推送", roles.CHECK_BOX, "目录接口列表")
        click(export, button)
        click("Swagger", radio)
        click("Swagger 版本", button)
        click("OpenAPI 3.1", (roles.MENU_ITEM, roles.RADIO_MENU_ITEM))
        shot("directory-export-swagger")
        swagger = download(output / "目录所选.openapi31.json", "directory-export-swagger-review")
        assert swagger.get("openapi", "").startswith("3.1")
        assert set(swagger.get("paths", {})) == {"/submit"}
        assert "post" in swagger["paths"]["/submit"]
        click(export, button)
        apipost = download(output / "目录所选.apipost.json", "directory-export-apipost-review")
        encoded = json.dumps(apipost, ensure_ascii=False)
        assert "保存订单" in encoded and "订单推送" in encoded
        assert "查询订单" not in encoded and "外部资源" not in encoded and "推送轮询" not in encoded
        click("切换主题", button)
        keys("windowsize", "--sync", win, "430", "760")
        click(export, button)
        click("Swagger", radio)
        shot("directory-export-dark-430")
        key("Escape")
        assert project() == initial
    except Exception:
        shot("directory-export-failure")
        raise
