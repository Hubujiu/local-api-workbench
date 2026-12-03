"""Drive manual project import through the actual NSH form, GTK picker and persisted local API."""
import json
import re
from pathlib import Path
import tempfile
import time
from native_window_input import window_controls


def exercise_manual_import(win, keys, paste, capture, project, api, command, until):
    roles, inputs, locate, click, key, fill = window_controls(win, keys, paste, until)
    text_label = "粘贴 JSON、YAML 或 cURL"
    original = project()
    original_ids = [r["id"] for r in original["requests"]]
    original_projects = {p["id"] for p in api("/projects")}
    postman = {"info": {"name": "本地导入", "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"},
               "item": [{"name": "桌面手动导入 😀", "request": {"method": "GET", "url": "http://127.0.0.1:1/manual-input"}}]}
    def shot(name):
        keys("mousemove", "--window", win, "10", "20")
        time.sleep(.25)
        capture(win, name)

    def open_form():
        click("新建/导入项目", roles.PUSH_BUTTON)
        click("导入项目", roles.MENU_ITEM)
        until(lambda: locate("本地定义文件", roles.RADIO_BUTTON), "the native manual import source")

    def unmodified():
        assert [r["id"] for r in project()["requests"]] == original_ids
        assert {p["id"] for p in api("/projects")} == original_projects
        assert not project()["history"] and not project()["runs"]

    try:
        keys("windowsize", "--sync", win, "1363", "1023")
        open_form()
        shot("manual")
        key("Right")
        until(lambda: locate("选择备份 JSON", roles.PUSH_BUTTON), "keyboard selection of backup restore")
        key("Right")
        until(lambda: locate("选择本地项目目录", roles.PUSH_BUTTON), "keyboard selection of directory import")
        shot("directory")
        key("Home")
        fill(text_label, json.dumps(postman, ensure_ascii=False, indent=2), inputs)
        key("ctrl+Return")
        unmodified()
        key("Escape")
        key("Down")
        until(lambda: locate("新建项目", roles.MENU_ITEM), "keyboard return to the project menu opener")
        key("End")
        key("Return")
        until(lambda: locate(text_label, inputs), "reopening import from the project menu")
        key("Escape")
        # The welcome entry point must reach exactly the same editor.
        click("标签操作", roles.PUSH_BUTTON)
        click("关闭所有标签", roles.MENU_ITEM)
        click("导入项目", roles.PUSH_BUTTON, "在本机管理和调试 API")
        until(lambda: locate(text_label, inputs), "opening import from the welcome screen")
        fill(text_label, json.dumps(postman, ensure_ascii=False, indent=2), inputs)
        click("导入", roles.PUSH_BUTTON)
        until(lambda: any(r["name"]=="桌面手动导入 😀" for r in project()["requests"]), "the pasted collection on disk")
        until(lambda: locate("桌面手动导入 😀", roles.PAGE_TAB), "the imported request in its own native tab")
        assert not project()["history"] and not project()["runs"]

        # A selected file wins over text, even after switching input modes.
        open_form()
        fill(text_label, "this text must be ignored", inputs)
        spec = {"openapi":"3.0.3", "info":{"title":"手动文件核对","version":"1"},
                "paths":{"/a":{"get":{"summary":"仅导入 A","responses":{"200":{"description":"OK"}}}},
                         "/b":{"get":{"summary":"仅导入 B","responses":{"200":{"description":"OK"}}}}}}
        with tempfile.TemporaryDirectory() as tmp:
            f = Path(tmp) / "native-openapi.json"
            f.write_text(json.dumps(spec, ensure_ascii=False), encoding="utf-8")
            click("选择本地文件", roles.PUSH_BUTTON)
            until(lambda: int(command(["xdotool","getwindowfocus"], capture_output=True,text=True).stdout.strip()) != int(win,0), "focus in the native GTK definition chooser")
            key("ctrl+l")
            paste(str(f))
            key("Return")
            until(lambda: locate("预览 Swagger / OpenAPI", roles.PUSH_BUTTON), "the two native preview actions")
            click("Workbench 备份", roles.RADIO_BUTTON)
            click("本地定义文件", roles.RADIO_BUTTON)
            click("预览 Swagger / OpenAPI", roles.PUSH_BUTTON)
            until(lambda: locate("确认导入", roles.PUSH_BUTTON), "the local preview receipt")
            assert not any(r["name"].startswith("仅导入") for r in project()["requests"])
            shot("preview")
            click("全选接口", roles.CHECK_BOX)
            click("仅导入 A", (roles.CHECK_BOX, roles.TOGGLE_BUTTON))
            click("更新预览", roles.PUSH_BUTTON)
            time.sleep(.25)
            click("确认导入", roles.PUSH_BUTTON)
            until(lambda: any(r["name"]=="仅导入 A" for r in project()["requests"]), "a confirmed import of only the chosen file operation")
            assert not any(r["name"]=="仅导入 B" for r in project()["requests"])
        click("切换主题", roles.PUSH_BUTTON)
        keys("windowsize", "--sync", win, "430", "760")
        until(lambda: (locate("新建/导入项目", roles.PUSH_BUTTON) or (1000,))[0] < 90, "the compact project menu hit target after resize")
        open_form()
        shot("manual-dark-430")
        keys("mousemove", "--window", win, "350", "510", "click", "--repeat", "12", "5")
        shot("paste-dark-430")
        key("Escape")
        keys("windowsize", "--sync", win, "1363", "1023")
        until(lambda: (locate("新建/导入项目", roles.PUSH_BUTTON) or (0,))[0] > 120, "the full project menu after resizing back")
        open_form()
        click("Apipost 原版目录", roles.RADIO_BUTTON)
        vendor_fixture = Path(__file__).resolve().parent / "fixtures/original-offline2/directory"
        click("选择本地项目目录", roles.PUSH_BUTTON)
        def folder_window():
            tree = command(["xwininfo","-root","-tree"],capture_output=True,text=True).stdout
            match = re.search(r'^\s*(0x\w+) "Select Folder"',tree,re.MULTILINE)
            return match.group(1) if match else None
        chooser = until(folder_window,"the GTK folder chooser")
        keys("windowraise",chooser,"windowfocus","--sync",chooser)
        # Browse from Home in the fresh system picker, then select a typed path.
        key("alt+Home")
        key("ctrl+l")
        paste(str(vendor_fixture))
        key("Return")
        until(lambda: not folder_window(), "the system picker accepting the selected folder")
        until(lambda: locate(vendor_fixture.name, None), "the directory returned from the native host")
        assert not any(r["name"]=="Native Echo" for r in project()["requests"])
        click("导入", roles.PUSH_BUTTON)
        until(lambda: any(r["name"]=="Native Echo" for r in project()["requests"]), "the explicitly imported original directory")
        assert not project()["history"] and not project()["runs"]
        original_route = "/projects/" + original["id"]
        backup = api(original_route + "/export?format=native")
        request_names = [r["name"] for r in api(original_route)["requests"]]
        open_form()
        click("Workbench 备份", roles.RADIO_BUTTON)
        fill("粘贴备份 JSON", json.dumps(backup, ensure_ascii=False), inputs)
        assert {p["id"] for p in api("/projects")} == original_projects
        click("导入", roles.PUSH_BUTTON)
        copies = until(lambda: {p["id"] for p in api("/projects")} - original_projects, "a newly restored project")
        assert len(copies)==1
        copy=api("/projects/" + next(iter(copies)))
        assert [r["name"] for r in copy["requests"]] == request_names
        assert [r["name"] for r in api(original_route)["requests"]] == request_names
        assert not copy["history"] and not copy["runs"]
        until(lambda: not locate("选择备份 JSON", roles.PUSH_BUTTON), "closing the confirmed restore")
        shot("restored")
    except Exception:
        shot("manual-import-failure")
        raise


def exercise_settings_file_import(win, keys, paste, capture, project, api, command, until):
    roles, inputs, locate, click, key, fill = window_controls(win, keys, paste, until)
    sources = ["Swagger / OpenAPI", "Postman", "Apipost", "cURL", "Markdown", "Workbench 备份", "Apipost 原版目录"]
    owner = project()["id"]
    doc = {"openapi":"3.0.3", "info":{"title":"配置文件核对","version":"1"},
           "paths":{"/untouched":{"get":{"summary":"配置页文件导入", "responses":{"200":{"description":"OK"}}}}}}
    def shot(name):
        keys("mousemove", "--window", win, "20", "15")
        time.sleep(.25)
        capture(win, name)

    try:
        keys("windowsize", "--sync", win, "1363", "1023")
        click("配置", roles.PUSH_BUTTON)
        click("导入项目（手动）", roles.PUSH_BUTTON)
        until(lambda: all(locate(text, roles.RADIO_BUTTON) for text in sources), "all seven settings import sources")
        shot("settings-import-wide")
        click("导入", roles.PUSH_BUTTON)
        until(lambda: locate("请先选择导入文件", None), "file selection feedback")
        click("Swagger / OpenAPI", roles.RADIO_BUTTON)
        key("Right")
        until(lambda: locate("选择 Postman Collection 或环境 JSON 文件。", None), "keyboard navigation to the next source")
        key("End")
        until(lambda: locate("选择本地项目目录", roles.PUSH_BUTTON), "keyboard navigation to the last source")
        key("Home")
        with tempfile.TemporaryDirectory() as folder:
            file = Path(folder) / "settings-openapi.json"
            file.write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")
            click("选择本地文件", roles.PUSH_BUTTON)
            until(lambda: int(command(["xdotool","getwindowfocus"], capture_output=True,text=True).stdout.strip()) != int(win,0), "the settings file chooser")
            key("ctrl+l")
            paste(str(file))
            key("Return")
            until(lambda: locate("预览 Swagger / OpenAPI", roles.PUSH_BUTTON), "separate direct import and preview actions")
            click("Apipost", roles.RADIO_BUTTON)
            until(lambda: locate("预览 Apipost", roles.PUSH_BUTTON), "explicit ApiPost review")
            click("Swagger / OpenAPI", roles.RADIO_BUTTON)
            click("预览 Swagger / OpenAPI", roles.PUSH_BUTTON)
            until(lambda: locate("配置页文件导入", roles.CHECK_BOX), "read-only settings preview")
            key("Escape")
            assert not any(r["name"]=="配置页文件导入" for r in project()["requests"])
            click("导入", roles.PUSH_BUTTON)
            until(lambda: any(r["name"]=="配置页文件导入" for r in project()["requests"]), "direct OpenAPI import in the owner")
            assert len([r for r in project()["requests"] if r["name"]=="配置页文件导入"])==1
            assert not project()["history"] and not project()["runs"]
            assert len(api("/projects")) == 1 and project()["id"] == owner
            until(lambda: locate("选择本地文件", roles.PUSH_BUTTON), "remaining on the settings page")
        click("切换主题", roles.PUSH_BUTTON)
        keys("windowsize", "--sync", win, "430", "760")
        until(lambda: (locate("Swagger / OpenAPI", roles.RADIO_BUTTON) or (9999,))[0] < 400, "the compact grid")
        shot("settings-import-dark-430")
        keys("mousemove", "--window", win, "340", "595", "click", "--repeat", "18", "5")
        until(lambda: 60 < (locate("导入", roles.PUSH_BUTTON) or (0,0))[1] < 730, "the compact form footer")
        shot("settings-import-scroll-dark-430")
        click("导入", roles.PUSH_BUTTON)
        until(lambda: locate("请先选择导入文件", None), "a reachable narrow-screen validation message")
        assert not project()["history"] and not project()["runs"]
    except Exception:
        shot("settings-import-failure")
        raise
