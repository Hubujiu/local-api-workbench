"""Exercise the native SSE request controls against an isolated loopback peer."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import threading
import time

from native_window_input import window_controls


def exercise_sse_request(win, keys, paste, capture, project, until):
    roles, inputs, locate, click, key, fill = window_controls(win, keys, paste, until)
    requests = []
    release = threading.Event()
    event = 'id: local-1\nevent: order\ndata: {"message":"订阅成功"}\n\n'

    class Peer(BaseHTTPRequestHandler):
        def do_PUT(self):
            body = self.rfile.read(int(self.headers.get("Content-Length", 0))).decode()
            requests.append((self.path, dict(self.headers), body))
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.end_headers()
            self.wfile.write(event.encode())
            self.wfile.flush()
            release.wait(12)

        def log_message(self, format, *args):
            pass

    button = roles.PUSH_BUTTON
    menu = (roles.MENU_ITEM, roles.RADIO_MENU_ITEM)
    header_value = "native-peer"
    body = '{"order": "雪"}'
    before = 'console.log("start", wire.request.method);'
    after = 'console.log("events", wire.result.result.events.length);'

    def shot(name):
        keys("mousemove", "--window", win, "15", "20")
        time.sleep(.24)
        capture(win, name)

    def choose(control, option):
        click(control, button)
        click(option, menu)

    with ThreadingHTTPServer(("127.0.0.1", 0), Peer) as server:
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        base = f"http://127.0.0.1:{server.server_port}"
        try:
            keys("windowsize", "--sync", win, "1363", "1023")
            click("新建接口标签页", button)
            click("Event Stream Request", button)
            fill("名称", "本地 SSE 请求", inputs)
            fill("URL", base + "/orders/{id}?include=yes", inputs)
            choose("方法", "PUT")
            choose("Body 类型", "raw · JSON")
            fill("请求正文", body, inputs)
            shot("sse-body")
            click("Path", roles.PAGE_TAB)
            fill("路径参数（每行名称=值）", "id=42 north", inputs)
            click("Query", roles.PAGE_TAB)
            fill("请求参数（每行名称=值）", "page=2", inputs)
            click("Header", roles.PAGE_TAB)
            fill("请求头（每行名称: 值）", "X-Fixture: " + header_value, inputs)
            click("预执行操作", roles.PAGE_TAB)
            fill("前置脚本（JavaScript）", before, inputs)
            click("后执行操作", roles.PAGE_TAB)
            fill("后置脚本（JavaScript）", after, inputs)
            assert not project()["protocols"]
            key("ctrl+Return")
            until(lambda: requests, "the local SSE PUT request")
            address, headers, sent = requests[0]
            headers = {key.lower(): value for key, value in headers.items()}
            assert address == "/orders/42%20north?include=yes&page=2"
            assert sent == body and headers["content-type"] == "application/json"
            assert headers["x-fixture"] == header_value
            until(lambda: locate("关闭连接", button), "the active native SSE session")
            time.sleep(.8)
            shot("sse-connected")
            release.set()
            until(lambda: locate("发送", button) and not locate("关闭连接", button), "the SSE peer closing its stream")

            def run():
                return next(iter(project().get("protocolRuns", [])), None)

            evidence = until(run, "the persisted event stream receipt")
            assert evidence["type"] == "sse" and evidence["result"]["events"][0]["sse"]["id"] == "local-1"
            assert evidence["status"] == "completed"
            assert not project()["protocols"]
            key("ctrl+s")
            definition = until(lambda: next(iter(project()["protocols"]), None), "the saved SSE definition")
            assert definition["url"] == base + address and definition["method"] == "PUT"
            assert definition["body"] == body and definition["bodyType"] == "json"
            assert "headers" not in definition
            assert project()["settings"]["wireTabEditors"][definition["id"]] == {"before": before, "after": after}
            click("切换主题", button)
            keys("windowsize", "--sync", win, "430", "760")
            for control in ("保存", "发送", "方法"):
                point = until(lambda: locate(control, button), "the compact SSE control " + control)
                assert 200 < point[0] < 420 and point[1] < 280
            until(lambda: not locate("项目设置已保存", None), "the save notice clearing")
            shot("sse-dark-430")
            assert len(requests) == 1
        except Exception:
            shot("sse-request-failure")
            raise
        finally:
            release.set()
            server.shutdown()
            worker.join(timeout=6)
