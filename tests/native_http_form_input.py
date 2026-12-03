"""Exercise native table editing, the GTK file chooser and the exact HTTP form body."""
from email import policy
from email.parser import BytesParser
from pathlib import Path
from tempfile import TemporaryDirectory
import time
from urllib.parse import parse_qsl


def exercise_forms(win, keys, paste, click, fill, key, shot, locate, until, definition, url, submissions, roles, inputs):
    payload = bytes((0, 255, 128, 13, 10))
    fill("请求 URL", url + "/form", inputs)
    click("form-data", roles.RADIO_BUTTON)
    click("新表单参数名", inputs)
    keys("type", "--clearmodifiers", "--delay", "35", "attachment")
    click("字段类型", roles.COMBO_BOX)
    click("file", roles.OPTION_PANE)
    with TemporaryDirectory() as directory:
        file = Path(directory) / "小样.bin"
        file.write_bytes(payload)
        click("选择参数文件", roles.PUSH_BUTTON)
        until(lambda: locate(None, (roles.FILE_CHOOSER, roles.DIALOG)), "the native file chooser")
        key("ctrl+l")
        paste(str(file))
        key("Return")
        until(lambda: locate(file.name, None), "the selected file name displayed in its own row")
    fill("新表单参数名", "tag", inputs)
    fill("参数值", "汉字 + &", inputs)
    click("启用参数", roles.CHECK_BOX)
    shot("multipart-mixed")
    click("启用全部表单参数", roles.CHECK_BOX)
    shot("multipart")
    assert not submissions
    key("ctrl+s")
    form = until(lambda: definition().get("form") if definition().get("bodyType") == "form-data" else None,
                 "both multipart fields persisted")
    assert [(f["key"], f["value"], f["enabled"]) for f in form] == [
        ("attachment", "AP+ADQo=", True), ("tag", "汉字 + &", True)], form
    assert form[0]["filename"] == "小样.bin"
    key("ctrl+Return")
    until(lambda: len(submissions) == 1, "the multipart body at the loopback peer")
    content_type, body = submissions[0]
    assert content_type.startswith("multipart/form-data;")
    message = BytesParser(policy=policy.default).parsebytes(
        b"Content-Type: " + content_type.encode("ascii") + b"\r\nMIME-Version: 1.0\r\n\r\n" + body)
    parts = list(message.iter_parts())
    assert [(part.get_param("name", header="Content-Disposition"), part.get_payload(decode=True))
            for part in parts] == [("attachment", payload), ("tag", "汉字 + &".encode())]
    assert parts[0].get_filename() == "小样.bin"
    click("urlencoded", roles.RADIO_BUTTON)
    until(lambda: locate("URLencoded 不支持文件或 multipart 分项内容类型，请先处理对应表单字段。", None),
          "the incompatible switch retaining the multipart file")
    click("删除参数", roles.PUSH_BUTTON)
    click("urlencoded", roles.RADIO_BUTTON)
    fill("新表单参数名", "tag", inputs)
    key("Tab")
    paste("second value")
    key("ctrl+s")
    until(lambda: definition().get("bodyType") == "urlencoded"
          and [r["value"] for r in definition().get("form", [])] == ["汉字 + &", "second value"],
          "keyboard focus continuing into the new URLencoded value")
    assert len(submissions) == 1
    shot("urlencoded")
    key("ctrl+Return")
    until(lambda: len(submissions) == 2, "the URLencoded body at the loopback peer")
    content_type, body = submissions[1]
    assert content_type.startswith("application/x-www-form-urlencoded")
    assert parse_qsl(body.decode(), keep_blank_values=True) == [("tag", "汉字 + &"), ("tag", "second value")]
    click("切换主题", roles.PUSH_BUTTON)
    keys("windowsize", "--sync", win, "430", "740")
    time.sleep(.4)
    shot("form-dark-430")
    x, y = until(lambda: locate("URLencoded 参数，可横向滚动", None), "the narrow scrollable table")
    keys("mousemove", "--window", win, str(x), str(y), "click", "--repeat", "16", "7")
    until(lambda: (point := locate("定义参数 tag", roles.PUSH_BUTTON)) and x < point[0] < 430,
          "the rightmost actions within the narrow window")
    shot("form-scroll-dark-430")
    click("定义参数 tag", roles.PUSH_BUTTON)
    until(lambda: locate("参数说明", inputs), "the parameter definition opened at the scrolled cell")
    key("Escape")
    assert len(submissions) == 2
