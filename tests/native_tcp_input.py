"""Verify native TCP clients, inherited methods and durable relationships."""
import time

from native_window_input import window_controls


def exercise_tcp_workspace(win, keys, paste, capture, project, until):
    roles, inputs, locate, click, key, fill = window_controls(win, keys, paste, until)
    initial = project()
    client = "本地 TCP 客户端"
    method = "消息查询"
    description = "# TCP 配置\n\n局部方法使用已保存的父客户端。"
    button = roles.PUSH_BUTTON

    def shot(name):
        keys("mousemove", "--window", win, "14", "20")
        time.sleep(.24)
        capture(win, name)

    def choose(control, option):
        click(control, button)
        click(option, (roles.MENU_ITEM, roles.RADIO_MENU_ITEM))

    try:
        keys("windowsize", "--sync", win, "1363", "1023")
        click("新建接口标签页", button)
        click("TCP客户端", button)
        fill("定义名称", client, inputs)
        fill("连接地址", "127.0.0.1", inputs)
        fill("端口", "9001", inputs)
        fill("连接超时（秒）", "8.5", inputs)
        choose("目录", "示例接口")
        choose("报文接收完成条件", "收到指定分隔符")
        fill("分隔符（Hex）", "0D0A", inputs)
        fill("客户端说明", description, inputs)
        shot("tcp-client")
        click("新建TCP方法", button)
        until(lambda: locate("上级客户端", roles.LABEL), "the new method attached to the client")
        fill("定义名称", method, inputs)
        fill("连接超时（秒）", "2", inputs)
        shot("tcp-method")
        assert project() == initial
        key("ctrl+s")

        def persisted():
            data = project()
            return data if len(data["protocols"]) == 2 else None

        saved = until(persisted, "saving the client and method together")
        parent, child = saved["protocols"]
        assert [parent["name"], child["name"]] == [client, method]
        assert [parent["duration"], child["duration"]] == [8500, 2000]
        assert all(item["folder"] == "示例接口" and item["url"] == "127.0.0.1" and
                   item["port"] == 9001 and item["completion"] == "delimiter" and
                   item["delimiterHex"] == "0d0a" for item in (parent, child))
        assert saved["settings"]["tcpWorkspaces"] == {
            parent["id"]: {"description": description},
            child["id"]: {"parentId": parent["id"]},
        }
        assert saved["requests"] == initial["requests"] and not saved.get("protocolRuns")

        click(client, button)
        until(lambda: locate(method, button), "the linked method in the parent editor")
        click(method, button)
        click("关闭 " + method, button)
        until(lambda: not locate(method, roles.PAGE_TAB), "closing the saved method tab")
        click(client, roles.PAGE_TAB)
        click(method, button)
        until(lambda: locate("上级客户端", roles.LABEL), "reopening the method through its durable relation")
        click("切换主题", button)
        keys("windowsize", "--sync", win, "430", "760")
        for control in ("保存", "报文接收完成条件"):
            point = until(lambda: locate(control, button), "the narrow TCP control " + control)
            assert 200 < point[0] < 420
        until(lambda: not locate("项目设置已保存", None), "the save notice clearing")
        shot("tcp-method-dark-430")
    except Exception:
        shot("tcp-workspace-failure")
        raise
