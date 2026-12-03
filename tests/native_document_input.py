"""Exercise the shipped native Markdown editor, image picker and project persistence."""
import base64
import struct
import tempfile
import time
import zlib
from pathlib import Path
from native_window_input import window_controls


def exercise_documents(win, keys, paste, capture, project, command, until):
    roles, inputs, locate, click, key, fill = window_controls(win, keys, paste, until)
    title, final_title = "项目说明", "本地接口说明"
    body = "# 项目说明\n\n接口使用说明。\n\n## 本地调试\n\n- 运行请求\n- 核对响应\n\n> 离线保存。\n\n`HTTP`"
    def shot(name):
        keys("mousemove", "--window", win, "1", "43")
        time.sleep(.18)
        capture(win, name)

    def current():
        return next((d for d in project().get("documents", []) if d.get("title") in (title, final_title)), {})

    def copy_source():
        key("ctrl+a")
        key("ctrl+c")
        import tkinter
        root = tkinter.Tk()
        try:
            root.withdraw()
            return root.clipboard_get()
        finally:
            root.destroy()

    click("新建接口", roles.PUSH_BUTTON)
    click("Markdown", roles.PUSH_BUTTON)
    until(lambda: locate("Markdown 正文", inputs), "the new native document editor")
    assert not locate("分享", roles.PUSH_BUTTON)
    fill("文档标题", title, inputs)
    fill("Markdown 正文", "说明😀", inputs)
    key("ctrl+a")
    click("加粗", roles.PUSH_BUTTON)
    assert copy_source() == "**说明😀**", "bold must preserve the selected Unicode text"
    key("ctrl+z")
    assert copy_source() == "说明😀", "one undo must remove only the formatting operation"
    key("ctrl+shift+z")
    assert copy_source() == "**说明😀**", "redo must restore that formatting operation"
    paste(body)
    click("预览", roles.PUSH_BUTTON)
    until(lambda: locate("本地调试", roles.HEADING), "the rendered native Markdown heading")
    assert not current()
    shot("preview")
    click("编辑", roles.PUSH_BUTTON)
    click("文档设置", roles.PUSH_BUTTON)
    fill("标题", "取消设置", inputs)
    key("Escape")
    assert locate("关闭 " + title, roles.PUSH_BUTTON)
    click("文档设置", roles.PUSH_BUTTON)
    fill("标题", final_title, inputs)
    shot("settings")
    key("ctrl+s")
    until(lambda: locate("关闭 " + final_title, roles.PUSH_BUTTON), "local metadata applied to the document tab")
    assert not current()
    click("Markdown 正文", inputs)
    key("ctrl+End")
    key("ctrl+s")
    until(lambda: current().get("content") == body, "the exact saved Markdown draft")
    until(lambda: locate("分享", roles.PUSH_BUTTON), "the saved document share control")
    shot("editor")
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))
    width, height = 48, 24
    png = (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">2I5B", width, height, 8, 2, 0, 0, 0)) +
           chunk(b"IDAT", zlib.compress((b"\0" + bytes([50, 105, 235])*width)*height)) + chunk(b"IEND", b""))
    with tempfile.TemporaryDirectory() as directory:
        path = Path(directory) / "本地示意图.png"
        path.write_bytes(png)
        click("插入本地图片", roles.PUSH_BUTTON)
        until(lambda: locate(None, (roles.FILE_CHOOSER, roles.DIALOG)), "the native document image picker")
        key("ctrl+l")
        paste(str(path))
        key("Return")
        until(lambda: not locate(None, roles.FILE_CHOOSER), "the completed image selection")
        expected = body + "\n\n![图片](data:image/png;base64," + base64.b64encode(png).decode() + ")"
        until(lambda: locate("字数: " + str(len(expected)) + "　行数: " + str(len(expected.splitlines())), None), "the attached offline image in the native editor")
    key("ctrl+s")
    until(lambda: current().get("content") == expected, "the original PNG bytes and exact Markdown on disk")
    shot("image")
    def decoded_image():
        frame = command(["import", "-window", win, "-crop", "398x530+767+222",
                         "-depth", "8", "RGB:-"], capture_output=True).stdout
        return frame.count(bytes([50, 105, 235])) >= 800
    until(decoded_image, "the original blue PNG pixels in the native preview")
    click("示例 · 创建用户", roles.PUSH_BUTTON)
    until(lambda: locate("请求 URL", inputs), "the HTTP editor after switching tabs")
    click(final_title, roles.PAGE_TAB)
    until(lambda: locate("Markdown 正文", inputs), "the previous editing mode after switching back")
    fill("Markdown 正文", "\n\n".join("## 章节 " + str(i) + "\n\n" + "段落文字 " * 8 for i in range(1, 60)), inputs)
    key("ctrl+Home")
    click("回到顶部", roles.PUSH_BUTTON)
    top_heading = until(lambda: locate("章节 1", roles.HEADING), "the first preview heading")
    top_source = until(lambda: locate("Markdown 正文", inputs), "the long source pane")
    keys("mousemove", "--window", win, "952", "470", "click", "--repeat", "7", "5")
    time.sleep(.35)
    def y(label, role):
        point = locate(label, role)
        return point[1] if point else None

    until(lambda: y("章节 1", roles.HEADING) != top_heading[1], "the scrolled preview")
    until(lambda: y("Markdown 正文", inputs) != top_source[1], "proportional motion of the linked source")
    linked_source = y("Markdown 正文", inputs)
    linked_preview = y("章节 1", roles.HEADING)
    shot("scroll-linked")
    click("同步滚动", roles.CHECK_BOX)
    keys("mousemove", "--window", win, "952", "470", "click", "--repeat", "5", "5")
    time.sleep(.35)
    until(lambda: y("章节 1", roles.HEADING) != linked_preview, "movement of the unlinked preview")
    assert y("Markdown 正文", inputs) == linked_source, "the unlinked source must remain stationary"
    shot("scroll-independent")
    click("回到顶部", roles.PUSH_BUTTON)
    until(lambda: y("章节 1", roles.HEADING) == top_heading[1], "the preview returned to its beginning")
    until(lambda: y("Markdown 正文", inputs) == top_source[1], "the source returned to its beginning")
    click("切换主题", roles.PUSH_BUTTON)
    keys("windowsize", win, "430", "740")
    time.sleep(.55)
    shot("editor-dark-430")
    assert not project().get("history"), "editing documents must not execute an HTTP request"
