"""Verify the native protocol tools against an isolated TCP peer and system picker."""
import base64
import json
from pathlib import Path
import queue
import socketserver
import subprocess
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


MANAGER_PEERS = """
import { createServer } from 'node:http';
import { Server as SocketIO } from 'socket.io';
import * as grpc from '@grpc/grpc-js';
const http = createServer();
const socket = new SocketIO(http);
socket.on('connection', (peer) => peer.on('echo', (message) => peer.emit('echo', message)));
const rpc = new grpc.Server();
rpc.addService({ chat: {
  path: '/manager.Echo/Chat', requestStream: true, responseStream: true,
  requestSerialize: (data) => data, requestDeserialize: (data) => data,
  responseSerialize: (data) => data, responseDeserialize: (data) => data,
}}, { chat(call) {
  call.on('data', (data) => call.write(data));
  call.on('end', () => call.end());
}});
const [ioPort, rpcPort] = await Promise.all([
  new Promise((resolve) => http.listen(0, '127.0.0.1', () => resolve(http.address().port))),
  new Promise((resolve, reject) => rpc.bindAsync('127.0.0.1:0', grpc.ServerCredentials.createInsecure(),
    (error, port) => error ? reject(error) : resolve(port))),
]);
console.log(JSON.stringify({ ioPort, rpcPort }));
"""


def exercise_protocol_managers(win, keys, paste, capture, project, api, until, package):
    roles, inputs, locate, click, _, fill = window_controls(win, keys, paste, until)
    button = roles.PUSH_BUTTON
    menu = roles.MENU_ITEM, roles.RADIO_MENU_ITEM
    owner = project()["id"]
    base = "/projects/" + owner
    root = Path(__file__).resolve().parents[1]

    def shot(name):
        keys("mousemove", "--window", win, "13", "19")
        time.sleep(.24)
        capture(win, name)

    def open_tool(name):
        click("协议工具", button)
        click(name, menu)

    with subprocess.Popen([str(package.resolve() / "resources/node"), "--input-type=module", "-e", MANAGER_PEERS],
                          cwd=root, stdout=subprocess.PIPE, text=True) as peers:
        try:
            ports = json.loads(peers.stdout.readline())
            socket_name = "本地 Socket.IO 会话"
            grpc_name = "本地 gRPC 双向流"
            socket_id = "manager-local-socket"
            grpc_id = "manager-local-grpc"
            api(base + "/socketio-definitions", {
                "id": socket_id, "name": socket_name, "url": f"http://127.0.0.1:{ports['ioPort']}",
                "path": "/socket.io/", "transport": "websocket", "version": 4, "events": ["echo"],
            })
            api(base + "/grpc-definitions", {
                "id": grpc_id, "name": grpc_name, "target": f"grpc://127.0.0.1:{ports['rpcPort']}",
                "service": "manager.Echo", "method": "Chat", "timeoutMs": 30000,
                "proto": 'syntax="proto3"; package manager; service Echo { rpc Chat(stream Note) returns (stream Note); } message Note { string text=1; }',
            })
            io = api(base + "/socketio-sessions", {"definitionId": socket_id})
            until(lambda: api(base + "/socketio-sessions/" + io["id"])["state"] == "open", "the owned Socket.IO fixture session")

            keys("windowsize", "--sync", win, "1363", "1023")
            click("重新加载项目", button)
            open_tool("Socket.IO 会话管理")
            until(lambda: locate(socket_name, button), "the saved Socket.IO definition")
            click("列出已有会话", button)
            click("选择已有会话", button)
            click(socket_name + " · 已连接", menu)
            click("刷新会话", button)
            until(lambda: locate("已连接", roles.LABEL) and locate("会话回执", inputs), "the scoped Socket.IO receipt")
            shot("socketio-session-manager")
            click("在定义中核对", button)
            until(lambda: locate("会话记录与入站确认", button) and locate("刷新会话", button), "opening the chosen Socket.IO session in its definition")
            assert len(api(base + "/socketio-sessions")) == 1
            assert api(base + "/socketio-sessions/" + io["id"])["state"] == "open"

            grpc = api(base + "/grpc-sessions", {"definitionId": grpc_id})
            open_tool("gRPC 调用与会话管理")
            fill("会话 ID", grpc["id"], inputs)
            click("刷新会话", button)
            until(lambda: locate("流式调用中", roles.LABEL) and locate("会话回执", inputs), "the owned gRPC stream receipt")
            shot("grpc-session-manager")
            click("切换主题", button)
            keys("windowsize", "--sync", win, "430", "760")
            for caption in ("刷新会话", "在定义中核对"):
                point = until(lambda: locate(caption, button), "the compact management control " + caption)
                assert 45 < point[0] < 422, (caption, point)
            shot("grpc-session-manager-dark-430")
            keys("windowsize", "--sync", win, "1363", "1023")
            click("在定义中核对", button)
            until(lambda: locate("原会话 ID", inputs) and locate("已连接", roles.LABEL), "opening the exact active gRPC stream")
            receipt = api(base + "/grpc-sessions/" + grpc["id"])
            assert receipt["id"] == grpc["id"] and receipt["lifecycle"] == "active" and not receipt["requestMessages"]
        except Exception:
            shot("protocol-manager-failure")
            raise
        finally:
            peers.terminate()
