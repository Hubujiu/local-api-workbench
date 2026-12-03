"""Verify native Apipost clipboard review with the packaged GTK window."""
import json
from pathlib import Path
import time
import tkinter

from native_window_input import window_controls


def seed_directory_clipboard(package, projects, command):
    resources = package.resolve() / "resources"
    fixture = Path(__file__).with_name("directory-list-fixture.js").resolve()
    command([str(resources / "node"), "--input-type=module", "-e", """
import { pathToFileURL } from 'node:url';
const [src, root, fixture] = process.argv.slice(1);
const load = (file) => import(pathToFileURL(file).href);
const { Store } = await load(src + '/runtime.mjs');
const { normalizeRequest } = await load(src + '/core.mjs');
const { directoryClipboardFixture } = await load(fixture);
const store = new Store(root);
await store.init();
const owner = await store.create('默认项目');
const data = directoryClipboardFixture('http://127.0.0.1:1');
owner.folders.push(...data.folders);
owner.requests.push(...data.requests.map((entry) => normalizeRequest(entry)));
Object.assign(owner.settings, data.settings);
await store.save(owner);
""", str(resources / "app/src"), str(projects), str(fixture)])


def exercise_directory_clipboard(win, keys, paste, capture, project, until):
    roles, _, locate, click, key, _ = window_controls(win, keys, paste, until)
    initial = project()
    button = roles.PUSH_BUTTON
    radio = roles.RADIO_BUTTON
    export = "导出选中接口"
    clipboard_option = "Apipost 剪贴板"
    sentinel = "Keep this until the native confirmation"
    root = tkinter.Tk()
    root.withdraw()
    root.clipboard_clear()
    root.clipboard_append(sentinel)
    root.update()

    def clipboard():
        root.update()
        try:
            return root.clipboard_get()
        except tkinter.TclError:
            return None

    def shot(name):
        keys("mousemove", "--window", win, "14", "20")
        time.sleep(.24)
        capture(win, name)

    def select(name):
        click("选择 " + name, roles.CHECK_BOX, "目录接口列表")

    def review(title, scene=None):
        click(export, button)
        click(clipboard_option, radio)
        if scene:
            shot(scene + "-formats")
        click("预览范围", button)
        until(lambda: locate(title, roles.DIALOG), "the clipboard confirmation for " + title)
        if scene:
            shot(scene + "-confirmation")

    def copied(kind, name, title):
        click("确定复制", button)
        until(lambda: not locate(title, roles.DIALOG), "closing the confirmed clipboard review")
        value = until(lambda: (text := clipboard()) and text.startswith("{") and
                      json.loads(text).get("target_type") == kind and text,
                      "the new system clipboard content for " + kind)
        node = json.loads(value)
        assert node["name"] == name and node["target_type"] == kind
        assert "apis" not in node and "外部资源" not in value
        assert project() == initial
        return node

    try:
        keys("windowsize", "--sync", win, "1363", "1023")
        click("业务", button, "全部接口")
        click("接口列表", roles.PAGE_TAB)
        select("保存订单")
        select("订单 GraphQL")
        click(export, button)
        until(lambda: locate("导出", roles.DIALOG), "the mixed selection's export formats")
        assert not locate(clipboard_option, radio)
        key("Escape")
        select("保存订单")
        graph_title = "复制 GraphQL 接口"
        review(graph_title, "directory-clipboard-graphql")
        assert clipboard() == sentinel
        key("Escape")
        until(lambda: not locate(graph_title, roles.DIALOG), "cancelling without a clipboard write")
        assert clipboard() == sentinel
        review(graph_title)
        graph = copied("graphql", "订单 GraphQL", graph_title)
        assert graph["request"]["body"]["query_list"][0]["query"] == "query Orders { orders { id } }"

        select("订单 GraphQL")
        select("订单 gRPC")
        grpc_title = "复制 gRPC 接口"
        review(grpc_title, "directory-clipboard-grpc")
        assert json.loads(clipboard()) == graph
        grpc = copied("grpc", "订单 gRPC", grpc_title)
        assert grpc["protos"][0]["services"][0]["methods"][0]["name"] == "Lookup"

        select("订单 gRPC")
        select("订单 Socket.IO")
        click("切换主题", button)
        keys("windowsize", "--sync", win, "430", "760")
        socket_title = "复制 Socket.IO 接口"
        review(socket_title, "directory-clipboard-socket-dark-430")
        assert json.loads(clipboard()) == grpc
        socket = copied("socketio", "订单 Socket.IO", socket_title)
        assert "order" in json.dumps(socket["request"]["event"])
    except Exception:
        shot("directory-clipboard-failure")
        raise
    finally:
        root.destroy()
