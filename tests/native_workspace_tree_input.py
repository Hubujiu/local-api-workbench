"""Verify the packaged NSH resource tree with the same project as the blue UI."""
from pathlib import Path
import time

from native_window_input import window_controls


def seed_workspace_tree(package, projects, command, folder_actions=False, directory_list=False, directory_settings=False, directory_structure=False):
    resources = package.resolve() / "resources"
    fixture = Path(__file__).with_name("directory-list-fixture.js" if directory_list else "workspace-tree-fixture.js").resolve()
    command([str(resources / "node"), "--input-type=module", "-e", """
import { pathToFileURL } from 'node:url';
const [src, root, fixture, folders, settings, structure] = process.argv.slice(1);
const load = (file) => import(pathToFileURL(file).href);
const { Store } = await load(src + '/runtime.mjs');
const { normalizeRequest } = await load(src + '/core.mjs');
const { normalizeProtocol } = await load(src + '/protocol-definitions.mjs');
const { workspaceTreeFixture, directoryListFixture } = await load(fixture);
const store = new Store(root);
await store.init();
const owner = await store.create('默认项目');
const data = (workspaceTreeFixture || directoryListFixture)('http://127.0.0.1:1');
owner.folders.push(...(data.folders || []));
if (settings) {
  (owner.servers ??= []).push({ id: 'orders', name: '订单服务' });
  (owner.environments[0].serverUrls ??= {}).orders = 'http://127.0.0.1:1';
}
if (structure) data.protocols[0].folder = '业务/订单';
if (folders) {
  owner.folders.push('示例接口', '归档', '交换目录');
  data.protocols[0].folder = '交换目录';
}
owner.requests.push(...data.requests.map((r) => normalizeRequest(r)));
owner.documents.push(...(data.documents || []));
owner.protocols.push(...data.protocols.map((r) => normalizeProtocol(r)));
await store.save(owner);
""", str(resources / "app/src"), str(projects), str(fixture), "folders" if folder_actions else "", "settings" if directory_settings else "", "structure" if directory_structure else ""])


def exercise_workspace_tree(win, keys, paste, capture, project, until):
    roles, inputs, locate, click, key, fill = window_controls(win, keys, paste, until)
    initial = project()
    toggle = "折叠或展开目录 示例接口"
    draft = "本地未保存草稿"
    doc = "什么是Apipost单机版？"

    def leaf(name):
        return locate(name, roles.PUSH_BUTTON, "全部接口")

    def shot(name):
        keys("mousemove", "--window", win, "12", "18")
        time.sleep(.25)
        capture(win, name)

    def choose_type(index):
        click("内容类型")
        key("Home")
        for _ in range(index):
            key("Down")
        key("Return")

    def dimensions(width, height):
        keys("windowsize", "--sync", win, str(width), str(height))
        time.sleep(.3)

    def focused():
        from gi.repository import Atspi, GLib
        def visit(node):
            if node.get_state_set().contains(Atspi.StateType.FOCUSED):
                return node.get_name()
            for i in range(node.get_child_count()):
                child = node.get_child_at_index(i)
                if child:
                    found = visit(child)
                    if found: return found
            return None
        try:
            return visit(Atspi.get_desktop(0))
        except GLib.Error:
            return None

    try:
        dimensions(1363, 1023)
        until(lambda: leaf("SSE调试示例"), "the saved stream in its resource folder")
        assert leaf(doc)[1] < locate(toggle, roles.PUSH_BUTTON)[1] < leaf("创建用户")[1] < leaf("Verification")[1]
        assert leaf("Verification")[1] - leaf("创建用户")[1] == 150
        shot("tree-expanded")
        click(toggle)
        until(lambda: not leaf("创建用户"), "collapsing the folder without its root siblings")
        assert leaf("Verification")[1] - leaf(doc)[1] == 60
        shot("tree-collapsed")
        fill("搜索接口", "/UPDATE", inputs)
        until(lambda: leaf("修改用户信息"), "searching a URL inside a collapsed ancestor")
        assert not leaf("创建用户") and not leaf("Verification")
        key("ctrl+a")
        key("BackSpace")
        until(lambda: leaf(doc) and not leaf("修改用户信息"), "the saved collapsed state after clearing search")
        click(toggle)
        click("创建用户", roles.PUSH_BUTTON, "全部接口")
        fill("接口名称", draft, inputs)
        click(toggle)
        choose_type(7)
        until(lambda: leaf(doc) and not leaf("Verification"), "the document-only filter")
        fill("搜索接口", "暂时隐藏当前资源", inputs)
        click("定位当前接口")
        until(lambda: leaf(draft), "locating the unsaved name and expanding its folder")
        until(lambda: focused() == draft, "focus on the located HTTP resource")
        key("Tab")
        until(lambda: focused() == "更多操作：" + draft, "focus on the keyboard row action")
        key("Return")
        until(lambda: locate("克隆", roles.MENU_ITEM), "keyboard focus on the located request and its actions")
        shot("tree-actions")
        key("Escape")
        until(lambda: not locate("克隆", roles.MENU_ITEM), "dismissing the request actions")
        choose_type(2)
        until(lambda: leaf("SSE调试示例") and not leaf("Verification"), "filtering the resource type to SSE")
        click("SSE调试示例", roles.PUSH_BUTTON, "全部接口")
        until(lambda: locate("名称", inputs) or locate("定义名称", inputs), "opening the saved protocol editor")
        choose_type(7)
        click(doc, roles.PUSH_BUTTON, "全部接口")
        until(lambda: locate("本地测试用文档", roles.HEADING), "opening the saved Markdown document")
        click(draft, roles.PAGE_TAB)
        choose_type(0)
        click("切换主题", roles.PUSH_BUTTON)
        dimensions(600, 780)
        until(lambda: leaf(draft) and leaf("Verification"), "the compact resource sidebar")
        shot("tree-dark-600")
        click(toggle)
        click("定位当前接口")
        until(lambda: leaf(draft), "locating in the narrow dark theme")
        before = leaf("Verification")[0]
        x,y = until(lambda: locate("调整侧栏宽度", None), "the sidebar separator")
        keys("mousemove", "--window", win, str(x), str(y), "mousedown","1",
             "mousemove", "--window", win, str(x+38), str(y), "mouseup","1")
        until(lambda: leaf("Verification")[0] > before + 12, "dragging the sidebar separator")
        key("Left")
        dimensions(430, 760)
        until(lambda: (save := locate("保存", roles.PUSH_BUTTON)) and save[0] < 422, "the compact Save action inside the window")
        shot("tree-dark-430")
        assert project() == initial, "Browsing, filtering, resizing and draft editing must preserve the saved project"
    except Exception:
        shot("tree-input-failure")
        raise
