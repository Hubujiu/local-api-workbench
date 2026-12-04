"""Exercise saved native WebSocket messages against an isolated binary echo peer."""
import json
import queue
import subprocess
import threading
import time

from native_window_input import window_controls


PEER = """
import { pathToFileURL } from 'node:url';
const { WebSocketServer } = await import(pathToFileURL(process.argv[1]).href);
const listener = new WebSocketServer({ host: '127.0.0.1', port: 0 });
listener.on('listening', () => console.log(JSON.stringify({ port: listener.address().port })));
listener.on('connection', (socket, request) => {
  console.log(JSON.stringify({
    url: request.url, trace: request.headers['x-fixture'],
    cookie: request.headers.cookie, protocol: socket.protocol,
  }));
  socket.on('message', (bytes, binary) => {
    console.log(JSON.stringify({ hex: bytes.toString('hex'), binary }));
    socket.send(bytes, { binary });
  });
});
"""


def exercise_websocket(win, keys, paste, capture, project, until, package):
    roles, inputs, locate, click, key, fill = window_controls(win, keys, paste, until)
    resources = package.resolve() / "resources"
    node = resources / "node"
    ws = resources / "app" / "node_modules" / "ws" / "wrapper.mjs"
    observations = queue.Queue()
    initial = project()
    name = "本地 WebSocket"
    button = roles.PUSH_BUTTON

    def shot(name):
        keys("mousemove", "--window", win, "13", "19")
        time.sleep(.24)
        capture(win, name)

    def read():
        return observations.get_nowait() if not observations.empty() else None

    with subprocess.Popen([str(node), "--input-type=module", "-e", PEER, str(ws)],
                          stdout=subprocess.PIPE, text=True) as fixture:
        def collect():
            for line in fixture.stdout:
                observations.put(json.loads(line))
        worker = threading.Thread(target=collect, daemon=True)
        worker.start()
        try:
            port = until(read, "the packaged Node loopback WebSocket peer")["port"]
            address = f"ws://127.0.0.1:{port}/echo"
            keys("windowsize", "--sync", win, "1363", "1023")
            click("新建接口标签页", button)
            click("WebSocket", button)
            fill("名称", name, inputs)
            fill("URL", address, inputs)
            fill("消息", "备选消息", inputs)
            click("＋ 新增", button)
            click("消息格式", button)
            click("Hex", (roles.MENU_ITEM, roles.RADIO_MENU_ITEM))
            fill("消息", "00ff1a", inputs)
            assert observations.empty()
            shot("websocket-messages")
            click("请求头", roles.PAGE_TAB)
            fill("请求头（每行名称: 值）", "X-Fixture: local-websocket", inputs)
            click("请求参数", roles.PAGE_TAB)
            fill("请求参数（每行名称=值）", "topic=orders", inputs)
            click("Cookie", roles.PAGE_TAB, "请求参数")
            fill("Cookie（每行名称=值）", "fixture=runtime cookie", inputs)
            click("设置", roles.PAGE_TAB)
            fill("WebSocket 子协议（逗号分隔）", "local.v1, second.v2", inputs)
            assert project() == initial
            click("连接", button)
            handshake = until(read, "the exact native WebSocket handshake")
            assert handshake == {"url": "/echo?topic=orders", "trace": "local-websocket",
                                 "cookie": "fixture=runtime%20cookie", "protocol": "local.v1"}
            until(lambda: locate("已连接", None), "the connected native WebSocket")
            click("发送消息", roles.PAGE_TAB)
            click("发送", button)
            assert until(read, "the binary message at the local peer") == {"hex": "00ff1a", "binary": True}
            until(lambda: locate("AP8a", roles.LABEL), "the binary echo in the native response")
            shot("websocket-binary-echo")
            click("断开连接", button)
            until(lambda: locate("已结束", None), "ending the selected WebSocket session")
            assert not project()["protocols"]
            key("ctrl+s")
            saved = until(lambda: next(iter(project()["protocols"]), None), "saving the native WebSocket definition")
            assert saved["url"] == address + "?topic=orders" and saved["message"] == "备选消息"
            assert "headers" not in saved
            editor = project()["settings"]["wireTabEditors"][saved["id"]]
            assert editor["subprotocols"] == "local.v1, second.v2"
            assert editor["messages"][1] == {"name": "消息 2", "format": "Hex", "body": "00ff1a"}
            assert observations.empty()
            click("关闭 " + name, button)
            until(lambda: not locate(name, roles.PAGE_TAB), "closing the saved WebSocket tab")
            click(name, button, "全部接口")
            click("消息 2", button)
            until(lambda: locate("Hex", roles.LABEL), "restoring the second saved message format")
            click("设置", roles.PAGE_TAB)
            click("切换主题", button)
            keys("windowsize", "--sync", win, "430", "760")
            until(lambda: (tab := locate("设置", roles.PAGE_TAB)) and 212 < tab[0] < 418,
                  "the active settings tab visible in the narrow WebSocket window")
            until(lambda: not locate("项目设置已保存", None), "the save notice clearing")
            shot("websocket-dark-430")
        except Exception:
            shot("websocket-failure")
            raise
        finally:
            fixture.terminate()
            fixture.wait(timeout=6)
            worker.join(timeout=6)
