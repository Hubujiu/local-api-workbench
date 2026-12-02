"""Drive the packaged request editor against one isolated loopback HTTP peer."""
import json
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


def exercise_debug(win, keys, paste, capture, project, session_api, until):
    received = []

    class Peer(BaseHTTPRequestHandler):
        def do_POST(self):
            self.rfile.read(int(self.headers.get("content-length", 0)))
            received.append((self.path, self.headers.get("Cookie")))
            body = b'{"token":"window-proof"}'
            self.send_response(202)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *_):
            pass

    from gi.repository import GLib
    import gi
    gi.require_version("Atspi", "2.0")
    from gi.repository import Atspi

    def find(node, title, role):
        if node.get_name() == title and (role is None or node.get_role() == role):
            rect = node.get_extents(Atspi.CoordType.WINDOW)
            if rect.width > 0 and rect.height > 0:
                return rect.x + rect.width // 2, rect.y + rect.height // 2
        for index in range(node.get_child_count()):
            child = node.get_child_at_index(index)
            if child:
                found = find(child, title, role)
                if found:
                    return found
        return None

    def locate(title, role):
        try:
            return find(Atspi.get_desktop(0), title, role)
        except GLib.Error:
            # The accessibility tree can change while the tab or dialog mounts.
            return None

    def click(title, role=None):
        x, y = until(lambda: locate(title, role), "the native control " + title)
        keys("mousemove", "--window", win, str(x), str(y), "click", "1")
        time.sleep(.15)

    def key(chord):
        keys("key", "--clearmodifiers", chord)
        time.sleep(.15)

    def fill(title, text):
        click(title)
        paste(text)

    def shot(name):
        keys("mousemove", "--window", win, "10", "812")
        time.sleep(.25)
        capture(win, name)

    saved = project()
    request_id = saved["requests"][0]["id"]
    env = saved["environments"][0]["id"]
    jar_path = "/projects/" + saved["id"] + "/cookies?environmentId=" + env

    def definition():
        return next(r for r in project()["requests"] if r["id"] == request_id)

    server = ThreadingHTTPServer(("127.0.0.1", 0), Peer)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    url = "http://127.0.0.1:" + str(server.server_port)
    try:
        fill("请求 URL", url + "/echo?tag=A%2Bb&flag")
        click("断言 (1)", Atspi.Role.PAGE_TAB)
        fill("断言预期值", "202")
        shot("assertions")
        click("提取变量", Atspi.Role.PAGE_TAB)
        click("＋ 提取变量", Atspi.Role.PUSH_BUTTON)
        shot("extract")
        fill("正则捕获组", "-1")
        key("ctrl+s")
        key("ctrl+Return")
        assert not received and definition()["assertions"] == saved["requests"][0]["assertions"]
        fill("正则捕获组", "0")
        key("ctrl+s")
        until(lambda: definition().get("extract") == [{"name": "token", "path": "$.token", "group": 0}],
              "the corrected capture group on disk")
        assert definition()["assertions"][0]["value"] == 202

        click("Cookie", Atspi.Role.PAGE_TAB)
        shot("cookies")
        click("Cookie管理器", Atspi.Role.PUSH_BUTTON)
        time.sleep(.35)
        shot("cookie-library")
        click("开启自动Cookie", Atspi.Role.PUSH_BUTTON)
        until(lambda: session_api(jar_path)["enabled"], "automatic cookies enabled in this environment")
        fill("Cookie 来源 URL", url + "/")
        fill("Set-Cookie", "review=from-library; Path=/")
        click("保存Cookie", Atspi.Role.PUSH_BUTTON)
        until(lambda: any(c["key"] == "review" for c in session_api(jar_path)["cookies"]),
              "the cookie written by the packaged form")
        shot("cookie-library-saved")
        key("Escape")

        click("Query", Atspi.Role.PAGE_TAB)
        shot("url-query")
        # The URL projection has its own rows and one disabled row remains in the local editor.
        click("启用 URL 查询项 1：tag")
        key("ctrl+s")
        until(lambda: definition()["url"] == url + "/echo?flag", "the projected URL on disk")
        choice = project()["literalQueryEditor"]["entries"][0]
        assert choice["rows"] == [{"token": "tag=A%2Bb", "enabled": False}, {"token": "flag", "enabled": True}]
        assert definition()["query"] == [] and not received

        key("ctrl+Return")
        def result():
            return next((h for h in project()["history"]
                         if h["response"].get("body") == '{"token":"window-proof"}'), None)
        reply = until(result, "the real response with assertion and variable receipts")
        assert received == [("/echo?flag", "review=from-library")]
        assert reply["assertions"][0]["passed"] is True and reply["extracted"]["token"] == "window-proof", reply
        click("断言结果", Atspi.Role.PAGE_TAB)
        until(lambda: locate(json.dumps(reply["assertions"], indent=2, ensure_ascii=False), None), "the displayed rule result")
        shot("assertion-result")
        click("实际请求", Atspi.Role.PAGE_TAB)
        shot("debug-result")
        click("切换主题", Atspi.Role.PUSH_BUTTON)
        keys("windowsize", "--sync", win, "430", "740")
        time.sleep(.55)
        shot("debug-dark-430")
        click("更多请求参数标签")
        shot("debug-overflow")
        key("End")
        key("Return")
        until(lambda: locate("正则捕获组", None), "the last parameter tab selected from the narrow menu")
        shot("extract-dark-430")
        keys("windowsize", "--sync", win, "1188", "848")
        time.sleep(.35)
    finally:
        server.shutdown()
        server.server_close()
        thread.join(5)
