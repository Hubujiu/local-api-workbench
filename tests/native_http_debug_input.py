"""Drive the packaged request editor against one isolated loopback HTTP peer."""
import base64
import json
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs

from native_http_action_input import exercise_actions
from native_http_form_input import exercise_forms
from native_raw_helper_input import exercise_raw_helper


def exercise_debug(win, keys, paste, capture, project, session_api, until, forms=False, actions=False, raw_helper=False):
    received, credentials, grants = [], [], []

    preview_hits, submissions = [], []
    class Peer(BaseHTTPRequestHandler):
        def do_GET(self):
            preview_hits.append(self.path)
            self.send_error(404)

        def do_POST(self):
            data = self.rfile.read(int(self.headers.get("content-length", 0)))
            if self.path in ("/form", "/raw-proof"):
                submissions.append((self.headers.get("Content-Type"), data))
            if self.path == "/grant":
                grants.append(parse_qs(data.decode()))
                body = b'{"access_token":"fixture-access","token_type":"Bearer"}'
                self.send_response(200)
            else:
                received.append((self.path, self.headers.get("Cookie")))
                credentials.append(self.headers.get("Authorization"))
                if self.path == "/preview":
                    image = "http://127.0.0.1:" + str(self.server.server_port) + "/unused-image"
                    body = ('<table><tr><th>记录</th></tr><tr><td>原生预览</td></tr></table>'
                            '<img src="' + image + '"><script>unshown-text</script>').encode()
                else:
                    body = b'{"token":"window-proof"}'
                self.send_response(202)
            self.send_header("Content-Type", "text/html; charset=utf-8" if self.path == "/preview" else "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *_):
            pass

    from native_window_input import window_controls
    roles, inputs, locate, click, key, fill = window_controls(win, keys, paste, until)

    def auth_method(method):
        click("认证方式", roles.COMBO_BOX)
        click(method, roles.OPTION_PANE)

    def scroll_auth(title, role):
        # Scroll the upper editor independently of the example editor below it.
        for _ in range(25):
            point = locate(title, role)
            if point and 243 <= point[1] <= 465:
                return
            wheel = "4" if point and point[1] < 243 else "5"
            keys("mousemove", "--window", win, "995", "413", "click", wheel)
            time.sleep(.1)
        raise RuntimeError("Unable to reveal the native auth field " + title)

    def response_tab(title):
        point = locate(title, roles.PAGE_TAB)
        more = locate("更多响应标签", None)
        if more and (not point or point[0] < 329 or point[0] >= more[0] - 17):
            click("更多响应标签")
            click(title, roles.RADIO_MENU_ITEM)
        else:
            click(title, roles.PAGE_TAB)

    def clipboard():
        import tkinter
        root = tkinter.Tk()
        try:
            root.withdraw()
            return root.clipboard_get()
        finally:
            root.destroy()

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
        if raw_helper:
            exercise_raw_helper(win, keys, paste, click, fill, key, shot, locate, until, definition, project, url, submissions, roles, inputs)
            return
        if actions:
            exercise_actions(win, keys, paste, click, fill, key, shot, locate, until, definition, project, url, received, roles, inputs)
            return
        if forms:
            exercise_forms(win, keys, paste, click, fill, key, shot, locate, until, definition, url, submissions, roles, inputs)
            return
        response_tab("实际请求")
        until(lambda: locate("未定义请求头", None), "the empty actual request")
        shot("unsent-actual")
        response_tab("响应头")
        until(lambda: locate("暂无数据", None), "the empty response headers")
        shot("unsent-headers")
        fill("请求 URL", url + "/echo?tag=A%2Bb&flag")
        click("断言 (1)", roles.PAGE_TAB)
        fill("断言预期值", "202")
        shot("assertions")
        click("提取变量", roles.PAGE_TAB)
        click("＋ 提取变量", roles.PUSH_BUTTON)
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

        click("Cookie", roles.PAGE_TAB)
        shot("cookies")
        click("Cookie管理器", roles.PUSH_BUTTON)
        time.sleep(.35)
        shot("cookie-library")
        click("开启自动Cookie", roles.PUSH_BUTTON)
        until(lambda: session_api(jar_path)["enabled"], "automatic cookies enabled in this environment")
        fill("Cookie 来源 URL", url + "/")
        fill("Set-Cookie", "review=from-library; Path=/")
        click("保存Cookie", roles.PUSH_BUTTON)
        until(lambda: any(c["key"] == "review" for c in session_api(jar_path)["cookies"]),
              "the cookie written by the packaged form")
        shot("cookie-library-saved")
        key("Escape")

        click("Query", roles.PAGE_TAB)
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
        response_tab("实时响应")
        click("原生", roles.PUSH_BUTTON)
        click("复制响应正文", roles.PUSH_BUTTON)
        until(lambda: clipboard() == '{"token":"window-proof"}', "the raw body copied by the packaged window")
        click("美化", roles.PUSH_BUTTON)
        click("复制响应正文", roles.PUSH_BUTTON)
        assert clipboard() == '{\n    "token": "window-proof"\n}'
        click("断言与校验", roles.PUSH_BUTTON)
        shot("response-inspection")
        click("断言与校验", roles.PUSH_BUTTON)
        click("自动换行", roles.PUSH_BUTTON)
        shot("response-pretty")
        response_tab("断言结果")
        until(lambda: locate(json.dumps(reply["assertions"], indent=2, ensure_ascii=False), None), "the displayed rule result")
        shot("assertion-result")
        response_tab("实际请求")
        shot("debug-result")
        click("切换主题", roles.PUSH_BUTTON)
        keys("windowsize", "--sync", win, "430", "740")
        time.sleep(.55)
        method = until(lambda: locate("HTTP 方法", roles.COMBO_BOX), "the compact HTTP method")
        address = until(lambda: locate("请求 URL", inputs), "the compact request address")
        send = until(lambda: locate("发 送", roles.PUSH_BUTTON), "the compact send action")
        assert 210 < method[0] < address[0] < 414 and abs(method[1] - address[1]) <= 4
        assert send[1] - address[1] >= 42, (method, address, send)
        click("HTTP 方法", roles.COMBO_BOX)
        until(lambda: locate("GET", roles.OPTION_PANE), "the compact HTTP method picker")
        key("Escape")
        assert received == [("/echo?flag", "review=from-library")]
        keys("mousemove", "--window", win, "9", "19")
        shot("debug-dark-430")
        click("更多请求参数标签")
        shot("debug-overflow")
        key("End")
        key("Return")
        until(lambda: locate("正则捕获组", None), "the last parameter tab selected from the narrow menu")
        shot("extract-dark-430")
        keys("windowsize", "--sync", win, "1188", "848")
        time.sleep(.35)
        click("切换主题", roles.PUSH_BUTTON)
        click("认证", roles.PAGE_TAB)
        shot("auth-type")
        auth_method("Basic auth")
        fill("Username", "fixture-user", inputs)
        fill("Password", "fixture-password", inputs)
        shot("auth-basic")
        assert len(received) == 1 and not grants
        assert definition().get("auth", {}).get("type") != "basic"
        key("ctrl+Return")
        basic = base64.b64encode(b"fixture-user:fixture-password").decode()
        until(lambda: credentials == [None, "Basic " + basic], "an explicit request with Basic credentials")
        until(lambda: len(project()["history"]) >= 2, "the second response recorded")
        auth_method("OAuth 2.0")
        for title, value in (("tokenEndpoint", url + "/grant"), ("clientId", "fixture-client"),
                             ("clientSecret", "fixture-secret")):
            scroll_auth(title, inputs)
            fill(title, value, inputs)
        scroll_auth("获取令牌", roles.PUSH_BUTTON)
        assert not grants and len(received) == 2
        click("获取令牌", roles.PUSH_BUTTON)
        until(lambda: grants, "the explicitly requested OAuth grant")
        assert grants == [{"grant_type": ["client_credentials"], "client_id": ["fixture-client"],
                           "client_secret": ["fixture-secret"]}]
        until(lambda: locate("OAuth 令牌已获取，尚未保存到磁盘", None), "the grant receipt in the native window")
        shot("auth-grant")
        assert definition().get("auth", {}).get("type") != "oauth2" and len(received) == 2
        key("ctrl+s")
        until(lambda: definition().get("auth", {}).get("token") == "fixture-access", "the selected OAuth configuration")
        assert "fixture-password" not in json.dumps(definition())
        key("ctrl+Return")
        until(lambda: len(credentials) == 3 and credentials[-1] == "Bearer fixture-access", "the OAuth-authenticated request")
        until(lambda: len(project()["history"]) >= 3, "the third response recorded")
        initial = definition()["examples"]
        response_tab("响应示例")
        shot("response-examples")
        click("失败", roles.PAGE_TAB)
        fill("响应示例正文", "Native example body", inputs)
        click("编辑响应示例", roles.PUSH_BUTTON)
        fill("示例名称", "原生示例", inputs)
        fill("示例状态码", "409", inputs)
        shot("edit-example")
        key("ctrl+s")
        until(lambda: locate("原生示例", roles.PAGE_TAB), "the metadata applied to the unsaved example")
        assert definition()["examples"] == initial
        key("ctrl+s")
        until(lambda: any(item["name"] == "原生示例" for item in definition()["examples"]), "the explicitly saved example")
        assert definition()["examples"] == initial + [{"name": "原生示例", "status": 409, "body": "Native example body",
                                                        "headers": {"content-type": "text/plain"}}]
        assert len(grants) == 1 and len(received) == 3
        click("切换主题", roles.PUSH_BUTTON)
        keys("windowsize", "--sync", win, "430", "740")
        time.sleep(.4)
        click("编辑响应示例", roles.PUSH_BUTTON)
        until(lambda: locate("示例名称", inputs), "the narrow example editor")
        shot("example-dark-430")
        key("Escape")
        keys("windowsize", "--sync", win, "1188", "848")
        time.sleep(.4)
        fill("请求 URL", url + "/preview", inputs)
        key("ctrl+s")
        until(lambda: definition()["url"] == url + "/preview", "the URL edited above the scrolled OAuth form")
        assert definition()["auth"]["clientSecret"] == "fixture-secret"
        key("ctrl+Return")
        until(lambda: len(received) == 4 and received[-1][0] == "/preview", "the explicitly requested HTML response")
        until(lambda: len(project()["history"]) >= 4, "the HTML response recorded")
        response_tab("实时响应")
        # The earlier JSON extractor cannot consume this HTML. Its error and the network
        # body stay available until the user removes that rule and sends again.
        shot("response-extract-error")
        click("提取变量 (1)", roles.PAGE_TAB)
        click("删除提取变量", roles.PUSH_BUTTON)
        key("ctrl+Return")
        until(lambda: len(received) == 5 and len(project()["history"]) >= 5, "the HTML response without a JSON extraction rule")
        response_tab("实时响应")
        click("预览", roles.PUSH_BUTTON)
        until(lambda: locate("原生预览", None), "the HTML table drawn as native text")
        shot("response-html-dark")
        assert not preview_hits and not locate("unshown-text", None)
        click("保存为响应示例")
        click("新增响应示例")
        click("示例", roles.PAGE_TAB)
        shot("capture-original")
        key("Escape")
        assert len(definition()["examples"]) == len(initial) + 1
        keys("windowsize", "--sync", win, "430", "740")
        time.sleep(.45)
        shot("response-dark-430")
    except Exception:
        shot("debug-input-failure")
        raise
    finally:
        server.shutdown()
        server.server_close()
        thread.join(5)
