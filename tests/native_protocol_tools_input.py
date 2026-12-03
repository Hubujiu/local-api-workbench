"""Verify the native protocol tools against an isolated TCP peer and system picker."""
import base64
import queue
import socketserver
import threading
import time

from native_scoped_export_input import save_export_path
from native_window_input import window_controls


def exercise_protocol_tools(win, keys, paste, capture, project, command, until, destination):
    roles, inputs, locate, click, key, fill = window_controls(win, keys, paste, until)
    initial = project()
    seen = queue.Queue()
    button = roles.PUSH_BUTTON
    menu = roles.MENU_ITEM, roles.RADIO_MENU_ITEM
    title = "单次采集与会话核对"

    class Peer(socketserver.BaseRequestHandler):
        def handle(self):
            self.request.settimeout(12)
            pending = bytearray()
            while True:
                data = self.request.recv(1024)
                if not data:
                    return
                pending.extend(data)
                if not pending.endswith(b"\n"):
                    continue
                value = bytes(pending)
                seen.put(value)
                self.request.sendall(b"reply:" + value)
                pending.clear()
                if value == b"capture\n":
                    return

    def shot(name):
        keys("mousemove", "--window", win, "13", "19")
        time.sleep(.24)
        capture(win, name)

    def open_tool(name):
        click("协议工具", button)
        click(name, menu)

    def read():
        try:
            return seen.get_nowait()
        except queue.Empty:
            return None

    with socketserver.ThreadingTCPServer(("127.0.0.1", 0), Peer) as fixture:
        fixture.daemon_threads = True
        worker = threading.Thread(target=fixture.serve_forever, daemon=True)
        worker.start()
        try:
            keys("windowsize", "--sync", win, "1363", "1023")
            click("协议工具", button)
            until(lambda: locate(title, menu), "the native protocol tools menu")
            shot("protocol-tools-menu")
            click(title, menu)
            click("协议", button)
            click("TCP", menu)
            fill("TCP 地址", "127.0.0.1", inputs)
            fill("TCP 端口", str(fixture.server_address[1]), inputs)
            fill("发送消息", "capture\n", inputs)
            assert project() == initial and seen.empty()
            click("连接并采集", button)
            assert until(read, "the one-shot TCP payload") == b"capture\n"
            until(lambda: locate("采集完成", roles.LABEL), "the completed native capture")
            result = until(lambda: next(iter(project().get("protocolRuns", [])), None), "the scoped capture record")
            assert result["type"] == "tcp" and result["status"] == "completed"
            assert base64.b64decode(result["result"]["base64"]) == b"reply:capture\n"
            shot("protocol-tools-capture")

            click("建立交互会话", button)
            until(lambda: locate("已连接", roles.LABEL), "the explicit interactive TCP session")
            assert seen.empty()
            fill("发送消息", "interactive\n", inputs)
            click("发送消息", button)
            assert until(read, "one interactive send at the peer") == b"interactive\n"
            until(lambda: locate("会话消息", inputs), "the interactive native event editor")
            click("返回接口", button)
            open_tool("gRPC 调用与会话管理")
            until(lambda: locate("新建 gRPC", button), "the native gRPC manager")
            click("返回接口", button)
            open_tool("Socket.IO 会话管理")
            until(lambda: locate("新建 Socket.IO", button), "the native Socket.IO manager")
            click("返回接口", button)
            open_tool(title)
            until(lambda: locate("已连接", roles.LABEL), "retaining the global session across native pages")
            until(lambda: locate("采集完成", roles.LABEL), "retaining the capture and its input across native pages")
            click("核对会话", button)
            assert seen.empty()
            click("导出消息", button)
            exported = save_export_path(command, keys, key, paste, until, destination)
            assert exported["type"] == "tcp" and exported["state"] == "open"
            assert exported["connectionRecovery"]["sendSequence"] == 1
            data = [entry["data"] for entry in exported["events"] if entry["direction"] in ("sent", "received")]
            assert data == ["interactive\n", "reply:interactive\n"]
            assert len(project()["protocolRuns"]) == 1 and seen.empty()
            click("断开会话", button)
            until(lambda: locate("已结束", roles.LABEL), "the verified stop receipt")
            shot("protocol-tools-session")

            click("切换主题", button)
            keys("windowsize", "--sync", win, "430", "760")
            for label in ("返回接口", "连接并采集", "建立交互会话"):
                point = until(lambda: locate(label, button), "the compact tool control " + label)
                assert 44 < point[0] < 420 and 64 < point[1] < 700, (label, point)
            shot("protocol-tools-dark-430")
            click("返回接口", button)
            open_tool(title)
            until(lambda: locate("当前全局会话", roles.LABEL), "reopening the protocol menu in the compact workbench")
            assert project()["protocols"] == initial["protocols"] and project()["requests"] == initial["requests"]
        except Exception:
            shot("protocol-tools-failure")
            raise
        finally:
            fixture.shutdown()
            worker.join(timeout=5)
