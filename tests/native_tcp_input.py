"""Verify native TCP settings and one-shot methods through GTK and a local peer."""
import hashlib
import queue
import socketserver
import threading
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
        if locate("请求体", roles.PAGE_TAB):
            click("设置", roles.PAGE_TAB, "请求参数")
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
        if locate("请求体", roles.PAGE_TAB):
            click("设置", roles.PAGE_TAB, "请求参数")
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


def exercise_tcp_method(win, keys, paste, capture, project, until):
    roles, inputs, locate, click, key, fill = window_controls(win, keys, paste, until)
    button = roles.PUSH_BUTTON
    seen = queue.Queue()
    initial = project()
    method = "分隔报文查询"
    script = 'console.log("framed-response", wire.result.result.size);'
    message = '{"fields":["HELLO","WORLD"],"delimiter":"|","trailing":true}'
    sent = b"HELLO|WORLD|"

    class Peer(socketserver.BaseRequestHandler):
        def handle(self):
            self.request.settimeout(12)
            received = bytearray()
            while len(received) < len(sent):
                chunk = self.request.recv(512)
                if not chunk:
                    return
                received.extend(chunk)
            seen.put(bytes(received))
            if not self.server.hold_response:
                self.request.sendall(b"OK\r")
                time.sleep(.1)
                self.request.sendall(b"\nNEXT")
            else:
                assert self.request.recv(4096) == b""

    def shot(name):
        keys("mousemove", "--window", win, "13", "19")
        time.sleep(.24)
        capture(win, name)

    def runs(count):
        records = project().get("protocolRuns", [])
        return records if len(records) == count else None

    with socketserver.ThreadingTCPServer(("127.0.0.1", 0), Peer) as fixture:
        fixture.daemon_threads = True
        fixture.hold_response = False
        thread = threading.Thread(target=fixture.serve_forever, daemon=True)
        thread.start()
        try:
            port = str(fixture.server_address[1])
            keys("windowsize", "--sync", win, "1363", "1023")
            click("新建接口标签页", button)
            click("TCP客户端", button)
            fill("定义名称", "本地报文服务", inputs)
            fill("连接地址", "127.0.0.1", inputs)
            fill("端口", port, inputs)
            click("报文接收完成条件", button)
            click("收到指定分隔符", (roles.MENU_ITEM, roles.RADIO_MENU_ITEM))
            fill("分隔符（Hex）", "0D0A", inputs)
            click("新建TCP方法", button)
            fill("定义名称", method, inputs)
            click("请求体格式", button)
            click("分隔符报文", (roles.MENU_ITEM, roles.RADIO_MENU_ITEM))
            fill("报文配置（JSON）", message, inputs)
            shot("tcp-method-request")
            click("后执行操作", roles.PAGE_TAB)
            fill("后置脚本（JavaScript）", script, inputs)
            assert project() == initial and seen.empty()

            click("发送", button)
            assert seen.get(timeout=6) == sent
            until(lambda: locate("已结束", roles.LABEL), "completed native TCP method")
            until(lambda: locate("已匹配分隔符 · 4 B 尾随数据", roles.LABEL), "TCP delimiter and trailing data")
            shot("tcp-method-response")
            click("实际请求", roles.PAGE_TAB)
            until(lambda: locate("实际请求", inputs), "native TCP actual request editor")
            click("控制台", roles.PAGE_TAB)
            until(lambda: locate("控制台", inputs), "the native TCP script console")
            shot("tcp-method-console")
            received = until(lambda: runs(1), "the recorded one-shot TCP evidence")[0]
            assert received["status"] == "completed"
            assert received["definition"]["port"] == int(port)
            assert received["requestHash"] == hashlib.sha256(sent).hexdigest()
            assert received["result"]["base64"] == "T0sNCg=="
            assert received["result"]["framing"] == {"matched": True, "trailingBase64": "TkVYVA==", "trailingSize": 4}
            assert not project()["protocols"]

            click("响应示例", roles.PAGE_TAB)
            click("保存为响应示例", button)
            until(lambda: locate("示例 1", button), "a single authored TCP response example")
            key("ctrl+s")
            saved = until(lambda: project()["protocols"] or None, "the saved client and framed method")
            parent, child = saved
            editor = project()["settings"]["wireTabEditors"][child["id"]]
            assert editor == {"after": script, "examples": ["OK\r\n"]}
            assert child["message"] == {"format": "delimited", "fields": ["HELLO", "WORLD"], "delimiter": "|", "trailing": True}
            assert project()["settings"]["tcpWorkspaces"][child["id"]]["parentId"] == parent["id"]
            assert project()["requests"] == initial["requests"]

            click("关闭 " + method, button)
            until(lambda: not locate(method, roles.PAGE_TAB), "closing the saved TCP method")
            click("本地报文服务", roles.PAGE_TAB)
            click(method, button)
            until(lambda: locate("报文配置（JSON）", inputs), "restoring the saved request format")
            click("响应示例", roles.PAGE_TAB)
            click("示例 1", button)
            until(lambda: locate("响应示例", inputs), "restoring the saved TCP response example")

            fixture.hold_response = True
            click("发送", button)
            assert seen.get(timeout=6) == sent
            click("取消", button)
            until(lambda: locate("已取消", roles.LABEL), "cancelled native TCP receipt")
            recorded = until(lambda: runs(2), "recording the exact cancelled TCP exchange")
            assert {record["status"] for record in recorded} == {"completed", "cancelled"}
            assert len({record["runId"] for record in recorded}) == 2
            assert seen.empty()

            click("切换主题", button)
            keys("windowsize", "--sync", win, "430", "760")
            for label in ("保存", "发送", "请求体格式"):
                point = until(lambda: locate(label, button), "the compact TCP " + label)
                assert 200 < point[0] < 420
            shot("tcp-method-dark-430")
        except Exception:
            shot("tcp-method-failure")
            raise
        finally:
            fixture.shutdown()
            thread.join(timeout=5)
