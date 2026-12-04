"""Create a real project through the shipped NSH dialog and the OS directory picker."""
from pathlib import Path
import tempfile
import time
from native_window_input import select_system_folder, window_controls


def exercise_project_creation(win, keys, paste, capture, project, api, command, until):
    roles, inputs, locate, click, key, fill = window_controls(win, keys, paste, until)
    original=project()
    baseline={row["id"] for row in api("/projects")}
    def open_form():
        click("新建/导入项目", roles.PUSH_BUTTON)
        click("新建项目", roles.MENU_ITEM)
        until(lambda: locate("项目名称", inputs), "the native project name")
    def shot(name):
        keys("mousemove","--window", win,"20","12")
        time.sleep(.25)
        capture(win,name)
    try:
        keys("windowsize","--sync",win,"1363","1023")
        open_form()
        shot("create-wide")
        paste("取消的项目")
        key("Escape")
        key("Down")
        until(lambda: locate("新建项目", roles.MENU_ITEM), "keyboard return to the project trigger")
        key("Escape")
        assert {row["id"] for row in api("/projects")}==baseline
        click("切换主题", roles.PUSH_BUTTON)
        keys("windowsize","--sync",win,"430","760")
        until(lambda: (locate("新建/导入项目", roles.PUSH_BUTTON) or (999,))[0]<90, "compact project trigger")
        open_form()
        shot("create-dark-430")
        name="原生目录项目 😀"
        description="原生工作台创建\n第二行保留空格  和符号 &"
        with tempfile.TemporaryDirectory(prefix="nsh-project-creation-") as folder:
            directory=Path(folder)/"自选目录"; directory.mkdir()
            paste(name)
            key("Tab")
            key("Tab")
            key("Return")
            select_system_folder(directory, keys, key, paste, command, until)
            until(lambda: locate("项目描述", inputs), "returning to editable metadata")
            fill("项目描述",description,inputs)
            assert {row["id"] for row in api("/projects")}==baseline
            click("确定", roles.PUSH_BUTTON)
            created=until(lambda: next((row for row in api("/projects") if row["id"] not in baseline),None), "one new project in the local registry")
            assert len(api("/projects"))==len(baseline)+1 and created["name"]==name, created.get("name")
            new=api("/projects/"+created["id"])
            assert new["description"]==description
            assert not new["requests"] and not new["runs"] and not new["history"]
            assert list(directory.rglob("project.json")), "selected directory did not receive the project"
            assert [r["id"] for r in original["requests"]]==[r["id"] for r in api("/projects/"+original["id"])["requests"]]
            until(lambda: locate("导入项目",roles.PUSH_BUTTON,"在本机管理和调试 API"), "the new project's offline welcome")
            shot("created-welcome")
    except Exception:
        shot("create-failure")
        raise
