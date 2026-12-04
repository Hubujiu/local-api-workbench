"""Edit ordinary and retained directory parameters in the packaged desktop."""
from pathlib import Path
import time

from native_window_input import window_controls


def seed_retained_directory(package, projects, command):
    resources = package.resolve() / "resources"
    fixture = Path(__file__).with_name("fixtures") / "native-inheritance.mjs"
    command([str(resources / "node"), "--input-type=module", "-e", """
import { pathToFileURL } from 'node:url';
const [src, root, fixturePath] = process.argv.slice(1);
const load = (file) => import(pathToFileURL(file).href);
const { Store } = await load(src + '/runtime.mjs');
const { importIntoProject } = await load(src + '/core.mjs');
const { nativeInheritanceFixture } = await load(fixturePath);
const store = new Store(root);
await store.init();
const project = await store.create('目录继承验证');
importIntoProject(project, nativeInheritanceFixture(), { inheritanceMode: 'preserve' });
await store.save(project);
""", str(resources / "app/src"), str(projects), str(fixture)])


def exercise_directory_parameters(win, keys, paste, capture, project, until, retained=False):
    roles, inputs, locate, click, key, fill = window_controls(win, keys, paste, until)
    initial = project()
    name = "Group" if retained else "业务"
    path = name

    def open_parameters():
        click(name, roles.PUSH_BUTTON, "全部接口")
        click("目录参数", roles.PAGE_TAB)

    def shot(name):
        keys("mousemove", "--window", win, "15", "20")
        time.sleep(.24)
        capture(win, name)

    try:
        keys("windowsize", "--sync", win, "1363", "1023")
        open_parameters()
        until(lambda: locate("Header 参数名 1", inputs), "the native directory Header entry")
        shot("directory-parameters")
        if retained:
            original = initial["settings"]["nativeInheritance"]
            source = original["folders"][0]
            fill("Header 参数值 1", "新目录参数", inputs)
            assert project() == initial
            key("ctrl+s")

            def stored_layer():
                settings = project()["settings"]
                return next(folder for folder in settings["nativeInheritance"]["folders"]
                            if folder["sourceId"] == source["sourceId"])
            changed = until(lambda: (layer := stored_layer()) and layer["layer"]["headers"][0]["value"] == "新目录参数" and layer,
                            "the saved native inherited folder layer")
            assert changed["path"] == path and changed["parentId"] == source["parentId"]
            assert changed["layer"]["headers"][0]["key"] == source["layer"]["headers"][0]["key"]
            assert project()["settings"]["nativeInheritance"]["projectLayer"] == original["projectLayer"]
        else:
            fill("Header 参数名 1", "X-Fixture", inputs)
            fill("Header 参数值 1", "directory", inputs)
            until(lambda: locate("Header 参数名 2", inputs), "the next blank parameter row")
            click("Query", roles.PAGE_TAB)
            fill("Query 参数名 1", "page", inputs)
            fill("Query 参数值 1", "2", inputs)
            click("Query 参数类型 1", roles.PUSH_BUTTON)
            key("Home")
            key("Down")
            key("Down")
            key("Return")
            shot("directory-query")
            click("Header", roles.PAGE_TAB)
            assert project() == initial
            key("ctrl+s")

            def saved_scope():
                settings = project()["settings"]
                return settings.get("folderParameters", {}).get(path)
            values = until(saved_scope, "saving the Header and Query as one scoped operation")
            assert values["headers"] == [{"key": "X-Fixture", "value": "directory", "enabled": True}]
            assert values["query"] == [{"key": "page", "value": "2", "enabled": True, "schema": {"type":"integer"}}]
            assert "归档" not in project()["settings"]["folderParameters"]
        saved = project()
        assert saved["requests"] == initial["requests"]
        assert not saved["history"] and not saved["runs"]
        click("切换主题", roles.PUSH_BUTTON)
        keys("windowsize", "--sync", win, "430", "760")
        time.sleep(.3)
        shot("directory-parameters-dark-430")
    except Exception:
        shot("directory-parameters-failure")
        raise
