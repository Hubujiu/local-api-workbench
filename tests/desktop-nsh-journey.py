"""Exercise the shipped Linux NSH window with real input and an isolated profile."""

import argparse
import contextlib
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import sys
import tempfile
import time


def until(read, description, timeout=25):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        value = read()
        if value:
            return value
        time.sleep(0.15)
    raise RuntimeError("Timed out waiting for " + description)


def run_journey(package, profile, evidence, crash):
    launcher = (package / "LocalAPI").resolve(strict=True)
    renderer = (package / "resources/native/LocalAPI").resolve(strict=True)
    env = dict(os.environ, LOCAL_API_DESKTOP_DATA=str(profile / "data"),
               XDG_CONFIG_HOME=str(profile / "config"), XDG_DATA_HOME=str(profile / "xdg-data"),
               GSK_RENDERER="cairo")
    projects = profile / "data/projects"
    sample_body = '{\n  "测试": "原生 &quot; <tag> 🌱",\n  "重试": false\n}'
    evidence.mkdir(parents=True, exist_ok=True)

    def command(args, **opts):
        return subprocess.run(args, env=env, check=True, timeout=12, **opts)

    def keys(*args):
        command(["xdotool", *args])

    def window():
        tree = command(["xwininfo", "-root", "-tree"], capture_output=True, text=True).stdout
        windows = re.findall(r'^\s*(0x\w+) "Local API · 本地接口工作台"', tree, re.MULTILINE)
        return windows[0] if len(windows) == 1 else None

    def capture(win, name):
        command(["import", "-window", win, str(evidence / (name + ".png"))])

    def pixel(win, x, y):
        return command(["import", "-window", win, "-crop", f"1x1+{x}+{y}",
                        "-depth", "8", "RGB:-"], capture_output=True).stdout

    def ready(win):
        # The primary send button is our blue paint reference in both themes.
        rgb = pixel(win, 985, 144)
        return len(rgb) == 3 and rgb[2] > 150 and rgb[2] - rgb[0] > 60

    def libraries():
        for proc in Path("/proc").glob("[0-9]*"):
            try:
                if (proc / "exe").resolve() != renderer:
                    continue
                if ("LOCAL_API_DESKTOP_DATA=" + env["LOCAL_API_DESKTOP_DATA"]).encode() not in (proc / "environ").read_bytes().split(b"\0"):
                    continue
                names = {line.split()[-1] for line in (proc / "maps").read_text().splitlines()
                         if "/lib" in line}
            except OSError:
                continue
            assert any("libgtk-4" in name for name in names), "GTK 4 is missing"
            browser = re.compile(r"webkit|electron|chromium|libcef|javascriptcore|webview2", re.I)
            assert not any(browser.search(Path(name).name) for name in names), "Browser runtime mapped"
            return True
        return False

    def saved_body():
        files = list(projects.glob("*/apis/*.json"))
        return len(files) == 1 and json.loads(files[0].read_text())["body"] == sample_body

    def history():
        files = list(projects.glob("*/history/requests.json"))
        return json.loads(files[0].read_text()) if files else []

    def response_count():
        return sum(record.get("response", {}).get("status") == 200 and
                   record.get("request", {}).get("body") == sample_body for record in history())

    @contextlib.contextmanager
    def launch():
        with (evidence / "application.log").open("ab") as log:
            proc = subprocess.Popen([launcher], env=env, stdout=log, stderr=log, start_new_session=True)
            try:
                win = until(window, "the packaged NSH window", 60)
                keys("windowsize", win, "1188", "848", "windowraise", win, "windowfocus", win)
                until(lambda: ready(win), "the blue request workspace")
                until(libraries, "the native GTK renderer")
                yield proc, win
            finally:
                if proc.poll() is None:
                    proc.terminate()
                    try:
                        proc.wait(timeout=12)
                    except subprocess.TimeoutExpired:
                        os.killpg(proc.pid, signal.SIGKILL)
                        proc.wait()
                        raise
                assert proc.returncode in (0, -signal.SIGKILL), "Unexpected host exit"
                until(lambda: not window(), "the previous window to close")

    with launch() as (proc, win):
        capture(win, "light")
        keys("mousemove", "--window", win, "25", "813", "click", "1")
        until(lambda: max(pixel(win, 75, 25)) < 175 and min(pixel(win, 650, 365)) > 215,
              "the centered recycle bin and its dimmed backdrop")
        capture(win, "recycle-bin")
        keys("key", "Escape")
        until(lambda: ready(win), "the restored request workspace")
        keys("mousemove", "--window", win, "284", "72", "click", "1")
        time.sleep(0.25)
        capture(win, "create-menu")
        keys("key", "Escape")
        keys("mousemove", "--window", win, "1159", "22", "click", "1")
        time.sleep(0.35)
        capture(win, "dark")
        keys("mousemove", "--window", win, "1159", "22", "click", "1")
        keys("mousemove", "--window", win, "1106", "327", "click", "1")
        keys("key", "--clearmodifiers", "Escape")
        keys("mousemove", "--window", win, "525", "379", "click", "1")
        # X11 selections are owned by a live process until another owner takes over.
        clipboard_script = (
            "import sys, tkinter as tk\n"
            "root = tk.Tk()\nroot.withdraw()\nroot.clipboard_clear()\n"
            "root.clipboard_append(sys.argv[1])\nroot.update()\n"
            "print('ready', flush=True)\nroot.mainloop()"
        )
        with subprocess.Popen([sys.executable, "-c", clipboard_script, sample_body], env=env,
                              stdout=subprocess.PIPE, text=True) as owner:
            try:
                assert owner.stdout.readline().strip() == "ready"
                keys("key", "--clearmodifiers", "ctrl+a", "ctrl+v")
                time.sleep(0.4)
                keys("key", "--clearmodifiers", "ctrl+s")
                until(saved_body, "the exact pasted body on disk")
            finally:
                owner.terminate()
        keys("key", "--clearmodifiers", "ctrl+Return")
        until(lambda: response_count() == 1, "a matching HTTP 200 record")
        if crash:
            os.killpg(proc.pid, signal.SIGKILL)
            proc.wait(timeout=8)
        else:
            keys("key", "--clearmodifiers", "ctrl+q")
            assert proc.wait(timeout=12) == 0, "Native Quit did not finish cleanly"
    with launch() as (_, win):
        assert saved_body() and response_count() == 1, "Unexpected automatic replay"
        keys("mousemove", "--window", win, "1002", "157", "click", "1")
        until(lambda: response_count() == 2, "the reopened draft to receive HTTP 200")
        time.sleep(0.3)
        capture(win, "after-restart")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--package-root", type=Path, default=Path("dist/LocalAPI"))
    parser.add_argument("--evidence", type=Path, default=Path("dist/native-desktop-evidence"))
    parser.add_argument("--crash", action="store_true")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="local-api-nsh-") as profile:
        run_journey(args.package_root, Path(profile), args.evidence, args.crash)
    print("PACKAGED_NSH_RESTART_PASS", "crash" if args.crash else "clean")
