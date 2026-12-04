"""Launch a packaged NSH window, check its loaded engines and send via the OS keyboard."""

import argparse
import contextlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import signal
import socket
import subprocess
import sys
import tempfile
import threading
import time
from urllib.parse import parse_qs, urlsplit
from urllib.request import Request, urlopen
from uuid import uuid4

from PIL import Image
import psutil

from helpers.native_window_input import image_names, window_for


def until(read, label, timeout=30):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        value = read()
        if value:
            return value
        time.sleep(0.18)
    raise RuntimeError("Timed out waiting for " + label)


def binaries(root):
    if sys.platform == "darwin":
        macos = root / "LocalAPI.app/Contents/MacOS"
        return macos / "LocalAPI", macos / "WorkbenchWindow"
    extension = ".exe" if sys.platform == "win32" else ""
    (renderer,) = [
        p
        for p in (root / "resources/native").iterdir()
        if p.is_file() and p.name.replace(" ", "").lower() == "localapi" + extension
    ]
    return root / ("LocalAPI" + extension), renderer


def button_painted(png):
    # At either system scale, the send action is a solid blue band on the right.
    with Image.open(png) as image:
        image = image.convert("RGB")
        width, height = image.size
        if width < 390 or height < 380:
            return False
        for y in range(35, height // 2, 3):
            length = 0
            for x in range(width // 2, width, 3):
                r, g, b = image.getpixel((x, y))
                length = length + 3 if b > 160 and b - r > 100 and b - g > 80 else 0
                if length >= 42:
                    return True
    return False


def verify_runtime(renderer, members):
    images = image_names(renderer)
    toolkit = {
        "linux": "libgtk-4",
        "win32": "user32.dll",
        "darwin": "AppKit.framework",
    }[sys.platform]
    assert toolkit.lower() in images.lower(), f"Missing native library {toolkit}"
    forbidden = re.compile(
        r"(?:[/\\])(?:libwebkit[^/\\\s]*|libchromium[^/\\\s]*|libjavascriptcoregtk[^/\\\s]*|WebKit(?:Legacy)?\.framework|JavaScriptCore\.framework|Electron Framework\.framework|Chromium Framework\.framework|libcef\.(?:dll|so|dylib)|chrome_elf\.dll|WebView2Loader\.dll|EmbeddedBrowserWebView\.dll)(?:[/\\\s.]|$)",
        re.I,
    )
    if sys.platform == "darwin":
        links = subprocess.check_output(
            ["/usr/bin/otool", "-L", renderer.exe()], text=True, timeout=12
        )
        linked = forbidden.search(links)
        assert not linked, f"Browser dependency linked by {renderer.name()}: {linked.group()}"
        # The AppKit process maps Apple frameworks from the system shared cache.
        # Check the binary's dependencies above and keep rejecting bundled mappings.
        images = re.sub(
            r"(?:(?:/System/Volumes/Preboot)?/Cryptexes/OS)?/System/Library/Frameworks/"
            r"(?:WebKit(?:Legacy)?|JavaScriptCore)\.framework/[^\s]+",
            "",
            images,
            flags=re.I,
        )
    found = forbidden.search(images)
    assert not found, f"Browser library loaded by {renderer.name()}: {found.group()}"
    browser_process = re.compile(
        r"electron|chromium|msedgewebview2|com\.apple\.WebKit", re.I
    )
    for p in members:
        with contextlib.suppress(psutil.NoSuchProcess):
            assert not browser_process.search(p.name()), "Browser child " + p.name()
    return {"renderer": renderer.exe(), "toolkit": toolkit}


@contextlib.contextmanager
def connected_session(renderer, project_id):
    # The test owns this newly spawned renderer and profile. Keep its ephemeral
    # session credential in memory and out of screenshots, evidence and logs.
    session = urlsplit(renderer.environ()["LOCAL_API_NATIVE_SESSION"])
    assert session.scheme == "http" and session.hostname == "127.0.0.1" and session.port
    (token,) = parse_qs(session.fragment)["token"]
    route = (
        f"http://127.0.0.1:{session.port}/api/projects/{project_id}/protocol-sessions"
    )

    def request(suffix="", body=None):
        call = Request(
            route + suffix,
            data=None if body is None else json.dumps(body).encode(),
            headers={"x-local-token": token, "content-type": "application/json"},
        )
        with urlopen(call, timeout=5) as response:
            return json.load(response)

    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        listener.listen(1)
        listener.settimeout(8)
        session_id = request(
            body={"type": "tcp", "host": "127.0.0.1", "port": listener.getsockname()[1]}
        )["id"]
        with listener.accept()[0] as peer:
            until(
                lambda: request("/" + session_id)["state"] == "open",
                "the live session before quitting",
            )
            yield session_id
            peer.settimeout(4)
            assert peer.recv(1) == b"", "Quit left a connection open"


def run(package, evidence, requested_crash, retained_data=None):
    executable, expected_renderer = (p.resolve(strict=True) for p in binaries(package))
    evidence.mkdir(parents=True, exist_ok=True)
    marker = str(uuid4())
    received = []
    proxy_connections = []

    class Peer(BaseHTTPRequestHandler):
        def do_CONNECT(self):
            proxy_connections.append(True)
            self.send_error(502)

        def do_POST(self):
            size = int(self.headers.get("Content-Length", "0"))
            body = self.rfile.read(size)
            if (
                self.path != "/native-window"
                or body
                != json.dumps({"marker": marker}, separators=(",", ":")).encode()
            ):
                self.send_error(400)
                return
            received.append(body)
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(b'{"ok":true}')

        def log_message(self, *args):
            pass

    with (
        tempfile.TemporaryDirectory(prefix="localapi-native-runtime-") as scratch,
        ThreadingHTTPServer(("127.0.0.1", 0), Peer) as server,
    ):
        profile = Path(scratch)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        data = retained_data or profile / "data"
        env = {
            name: value
            for name, value in os.environ.items()
            if name.lower() not in ("http_proxy", "https_proxy", "all_proxy", "no_proxy")
        }
        env.update(
            LOCAL_API_DESKTOP_DATA=str(data),
            XDG_CONFIG_HOME=str(profile / "config"),
            XDG_DATA_HOME=str(profile / "xdg"),
            GSK_RENDERER="cairo",
            # The desktop window must keep its own API connection on loopback.
            HTTP_PROXY=f"http://127.0.0.1:{server.server_port}",
            NO_PROXY="",
            NODE_USE_ENV_PROXY="0",
        )
        fixture = Path(__file__).parent / "helpers/native-window-project.mjs"
        identifiers = json.loads(
            subprocess.check_output(
                [
                    "node",
                    str(fixture),
                    str(data / "projects"),
                    f"http://127.0.0.1:{server.server_port}/native-window",
                    marker,
                ],
                env=env,
                text=True,
                timeout=20,
            )
        )
        history = data / "projects" / identifiers["project"] / "history/requests.json"
        if sys.platform == "win32":
            (data / "workbench-ui.json").write_text(
                json.dumps({"desktop-close-mode": "quit", "desktop-close-remember": "true"}),
                encoding="utf-8",
            )

        def receipt_count():
            if not history.exists():
                return 0
            rows = json.loads(history.read_text(encoding="utf-8"))
            return sum(
                r.get("request", {}).get("id") == identifiers["request"]
                and r.get("response", {}).get("status") == 200
                for r in rows
            )

        def stop_tree(proc):
            if proc.poll() is not None:
                return
            if sys.platform == "win32":
                subprocess.run(
                    ["taskkill", "/T", "/F", "/PID", str(proc.pid)],
                    check=True,
                    capture_output=True,
                    timeout=12,
                )
            else:
                os.killpg(proc.pid, signal.SIGKILL)
            proc.wait(timeout=12)

        runtime = []
        closed_session = None
        protocol_file = history.with_name("protocols.json")
        try:
            for generation in (1, 2):
                crash = requested_crash and generation == 1
                log = evidence / f"generation-{generation}.log"
                with log.open("wb") as output:
                    proc = subprocess.Popen(
                        [str(executable)],
                        env=env,
                        stdin=subprocess.DEVNULL,
                        stdout=output,
                        stderr=subprocess.STDOUT,
                        start_new_session=sys.platform != "win32",
                    )
                    renderer = None
                    try:

                        def find_renderer():
                            if proc.poll() is not None:
                                raise RuntimeError(
                                    f"Launcher exited {proc.returncode}, see {log}"
                                )
                            for member in psutil.Process(proc.pid).children(
                                recursive=True
                            ):
                                with contextlib.suppress(psutil.NoSuchProcess):
                                    if (
                                        Path(member.exe()).resolve()
                                        == expected_renderer
                                    ):
                                        return member
                            return None

                        renderer = until(
                            find_renderer, "the package's own NSH renderer", 60
                        )

                        def find_window():
                            try:
                                return window_for(renderer.pid)
                            except (LookupError, subprocess.CalledProcessError):
                                return None

                        window = until(find_window, "the renderer's visible window")
                        frame = evidence / f"generation-{generation}.png"

                        def painted():
                            window.capture(frame)
                            return button_painted(frame)

                        if sys.platform != "win32":
                            until(painted, "the native request toolbar")
                        if closed_session:
                            prior = json.loads(
                                protocol_file.read_text(encoding="utf-8")
                            )
                            assert [row["id"] for row in prior] == [closed_session], (
                                "Changed terminal receipt after restart"
                            )
                        members = psutil.Process(proc.pid).children(recursive=True)
                        runtime.append(verify_runtime(renderer, members))
                        assert (
                            receipt_count() == generation - 1
                            and len(received) == generation - 1
                        ), "Unrequested dispatch on launch"
                        if sys.platform == "win32":
                            # Send using the actual window so driver-specific capture
                            # behavior cannot stand in for request readiness.
                            def dispatched():
                                if len(received) == generation:
                                    return True
                                window.shortcut("Return")
                                return False

                            until(dispatched, "the native request to reach the peer")
                        else:
                            window.shortcut("Return")
                        until(
                            lambda: receipt_count() == generation
                            and len(received) == generation,
                            "one matching peer and storage receipt",
                        )
                        if sys.platform == "win32":
                            window.capture(frame)
                        verify_runtime(
                            renderer, psutil.Process(proc.pid).children(recursive=True)
                        )
                        if crash:
                            stop_tree(proc)
                            assert proc.returncode != 0, (
                                "Expected abnormal process exit"
                            )
                        else:
                            drain = (
                                connected_session(renderer, identifiers["project"])
                                if generation == 1
                                else contextlib.nullcontext()
                            )
                            with drain as session_id:
                                if sys.platform == "win32":
                                    window.close()
                                else:
                                    window.shortcut("q")
                                assert proc.wait(timeout=20) == 0, "Normal quit failed"
                            if session_id:
                                closed_session = session_id
                                saved_sessions = json.loads(
                                    protocol_file.read_text(encoding="utf-8")
                                )
                                assert [row["id"] for row in saved_sessions] == [
                                    closed_session
                                ], "Missing terminal receipt"
                        _, alive = psutil.wait_procs([renderer], timeout=8)
                        assert not alive or all(
                            not p.is_running() or p.status() == psutil.STATUS_ZOMBIE
                            for p in alive
                        ), "NSH renderer survived host exit"
                    finally:
                        stop_tree(proc)
                        if renderer and renderer.is_running():
                            with contextlib.suppress(psutil.NoSuchProcess):
                                if renderer.status() != psutil.STATUS_ZOMBIE:
                                    renderer.kill()
                                    renderer.wait(timeout=8)
                saved = "LOCAL_API_SHUTDOWN_SAVED" in log.read_text(
                    encoding="utf-8", errors="replace"
                )
                assert saved != crash, "Incorrect native shutdown receipt"
            assert len(received) == receipt_count() == 2
            assert not proxy_connections, "The window routed its loopback service through a proxy"
            (evidence / "runtime.json").write_text(
                json.dumps(
                    {
                        "platform": sys.platform,
                        "crash": requested_crash,
                        "uiDispatches": 2,
                        "peerReceipts": len(received),
                        "diskReceipts": receipt_count(),
                        "generations": runtime,
                        "drainedProtocolSessions": int(closed_session is not None),
                    },
                    indent=2,
                ),
                encoding="utf-8",
            )
        finally:
            server.shutdown()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--package-root", type=Path, default=Path("dist/LocalAPI"))
    parser.add_argument("--evidence", required=True, type=Path)
    parser.add_argument("--crash", action="store_true")
    parser.add_argument("--retain-profile-receipt", type=Path)
    args = parser.parse_args()
    retained = (
        Path(tempfile.mkdtemp(prefix="localapi-native-release-profile-")) / "data"
        if args.retain_profile_receipt
        else None
    )
    run(args.package_root, args.evidence, args.crash, retained)
    if retained:
        subprocess.run(
            [
                "node",
                "--input-type=module",
                "-e",
                'import { recordReleaseProjects } from "./tests/helpers/release-profile-receipt.mjs"; '
                "await recordReleaseProjects(...process.argv.slice(1));",
                str(retained),
                str(args.retain_profile_receipt.resolve()),
            ],
            cwd=Path(__file__).resolve().parents[1],
            check=True,
        )
    print(
        "NATIVE_SYSTEM_RUNTIME_PASS", sys.platform, "crash" if args.crash else "clean"
    )
