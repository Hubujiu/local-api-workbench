"""Native pointer and keyboard coverage of HTTP modes with an isolated loopback peer."""

from native_window_input import window_controls
import json
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit


def exercise_http_modes(win, keys, paste, capture, project, pixel, command, until):
    roles, inputs, locate, named_click, _, fill = window_controls(win, keys, paste, until)
    hits = []
    hold = threading.Event()
    release = threading.Event()

    class Peer(BaseHTTPRequestHandler):
        def do_POST(self):
            self.rfile.read(int(self.headers.get("content-length", "0")))
            hits.append(self.path)
            if hold.is_set():
                release.wait(10)
            body = b'{"ok":true}'
            try:
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError):
                pass

        def log_message(self, *_):
            pass

    def click(x, y):
        keys("mousemove", "--window", win, str(x), str(y), "click", "1")
        time.sleep(0.18)

    def key(chord):
        keys("key", "--clearmodifiers", chord)
        time.sleep(0.15)

    def replace(x, y, text):
        click(x, y)
        paste(text)

    def blue(x, y):
        r, _, b = pixel(win, x, y)
        return b > 145 and b - r > 85

    def dark_action():
        # The native confirm button stays at the right; the dialog height follows the URL.
        data = command(["import", "-window", win, "-crop", "1x200+731+350", "-depth", "8", "RGB:-"],
                       capture_output=True).stdout
        consecutive = 0
        for y in range(len(data) // 3):
            consecutive = consecutive + 1 if max(data[y*3:y*3+3]) < 40 else 0
            if consecutive >= 10:
                return 350 + y
        return None

    def confirm_load():
        named_click("开始压测", roles.PUSH_BUTTON)
        y = until(dark_action, "the load confirmation over the original window")
        click(731, y)

    original = project()
    request_id = original["requests"][0]["id"]
    def saved_request():
        return next(r for r in project()["requests"] if r["id"] == request_id)

    peer = ThreadingHTTPServer(("127.0.0.1", 0), Peer)
    thread = threading.Thread(target=peer.serve_forever, daemon=True)
    thread.start()
    address = "http://127.0.0.1:" + str(peer.server_port)
    try:
        click(616, 112)
        capture(win, "mock")
        click(399, 486)
        replace(458, 233, "Native example")
        replace(773, 233, "202")
        replace(875, 233, "15")
        replace(526, 364, '{"proof":"原生 Mock"}')
        replace(520, 543, '{"X-Native":"true"}')
        capture(win, "mock-example")
        key("ctrl+s")
        assert saved_request()["examples"] == original["requests"][0]["examples"]
        assert not hits
        click(965, 749)
        until(lambda: len(saved_request()["examples"]) == 2, "the original request and both examples to save")
        example = saved_request()["examples"][1]
        assert example["name"] == "Native example" and example["status"] == 202 and example["delayMs"] == 15
        assert saved_request()["url"] == original["requests"][0]["url"]
        assert len(project()["history"]) == len(original["history"])
        key("ctrl+s")
        until(lambda: saved_request()["url"].endswith("?example=1"), "the chosen debug address")
        key("ctrl+Return")
        def got_mock():
            return any(h.get("response", {}).get("status") == 202 and
                       h["response"].get("body") == '{"proof":"原生 Mock"}' for h in project()["history"])
        until(got_mock, "one explicit debug request to return the selected example")
        assert len(project()["history"]) == len(original["history"]) + 1

        click(473, 112)
        capture(win, "case-empty")
        click(749, 478)
        replace(626, 102, "Native Order")
        frozen = {**saved_request(), "url": address + "/case", "method": "POST", "query": []}
        replace(855, 255, json.dumps(frozen, ensure_ascii=False))
        capture(win, "case-editor")
        key("ctrl+s")
        until(lambda: any(v["name"] == "Native Order" for v in project()["cases"]), "the frozen case")
        assert not hits
        named_click("运行用例", roles.PUSH_BUTTON)
        until(lambda: hits and urlsplit(hits[0]).path == "/case", "one case snapshot to reach the loopback peer")
        until(lambda: len(project()["history"]) == len(original["history"]) + 2, "the case response history")
        capture(win, "case-result")

        named_click("调试", roles.PAGE_TAB)
        fill("请求 URL", address + "/load?row={{id}}", inputs)
        named_click("一键压测", roles.PAGE_TAB)
        fill("请求数 / 上限", "2", inputs)
        fill("参数化 CSV 数据", "id\nA\nB", inputs)
        capture(win, "load")
        named_click("开始压测", roles.PUSH_BUTTON)
        until(dark_action, "the confirmation before dispatch")
        key("Escape")
        assert len(hits) == 1
        confirm_load()
        until(lambda: len(hits) == 3, "the two CSV rows")
        assert [parse_qs(urlsplit(url).query)["row"] for url in hits[1:]] == [["A"], ["B"]]
        until(lambda: blue(339, 584), "the load form to accept another run")
        capture(win, "load-result")

        hold.set()
        fill("请求数 / 上限", "3", inputs)
        confirm_load()
        until(lambda: len(hits) == 4, "the first pending iteration")
        click(446, 584)
        until(lambda: blue(339, 584), "manual cancellation to restore the load form")
        release.set()
        time.sleep(0.3)
        assert len(hits) == 4, "a queued iteration was sent after cancellation"
        capture(win, "load-cancelled")
        click(473, 112)
        click(549, 112)
        time.sleep(0.25)
        assert len(hits) == 4
        assert saved_request()["url"].endswith("?example=1")
        assert "id\nA\nB" not in json.dumps(project(), ensure_ascii=False).replace("\\n","\n")
    except Exception:
        capture(win, "http-mode-failure")
        raise
    finally:
        release.set()
        peer.shutdown()
        peer.server_close()
        thread.join(timeout=2)
