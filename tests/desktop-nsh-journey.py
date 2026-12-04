"""Exercise the shipped Linux NSH window with real input and an isolated profile."""

import argparse
import contextlib
import json
import os
from pathlib import Path
import re
import signal
import socket
import subprocess
import sys
import tempfile
import time
from urllib.parse import parse_qs, urlsplit
from urllib.request import Request, urlopen

from native_project_creation_input import exercise_project_creation
from native_manual_import_input import exercise_manual_import, exercise_settings_file_import
from native_window_input import window_controls
from native_document_input import exercise_documents
from native_directory_list_input import exercise_directory_list
from native_directory_clipboard_input import exercise_directory_clipboard, seed_directory_clipboard
from native_directory_share_input import exercise_directory_share
from native_directory_batch_input import exercise_directory_batch_metadata
from native_directory_structure_input import exercise_directory_structure
from native_directory_settings_input import exercise_directory_creation, exercise_directory_settings
from native_directory_parameters_input import exercise_directory_parameters, seed_retained_directory
from native_folder_actions_input import exercise_folder_actions
from native_scoped_export_input import exercise_directory_export, exercise_scoped_export
from native_workspace_tabs_input import exercise_workspace_tabs
from native_workspace_tree_input import exercise_workspace_tree, seed_workspace_tree
from native_http_debug_input import exercise_debug
from native_http_modes_input import exercise_http_modes
from native_sse_input import exercise_sse_request
from native_websocket_input import exercise_websocket
from native_tcp_input import exercise_tcp_method, exercise_tcp_workspace
from native_protocol_tools_input import exercise_global_sse, exercise_protocol_managers, exercise_protocol_tools


def until(read, description, timeout=25):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        value = read()
        if value:
            return value
        time.sleep(0.15)
    raise RuntimeError("Timed out waiting for " + description)


def run_journey(
    package,
    profile,
    evidence,
    crash,
    *,
    http_modes=False,
    debug=False,
    reduced_motion=False,
    forms=False,
    actions=False,
    documents=False,
    raw_helper=False,
    workspace_tabs=False,
    manual_import=False,
    settings_import=False,
    project_creation=False,
    workspace_tree=False,
    folder_actions=False,
    scoped_export=False,
    directory_list=False,
    directory_parameters=False,
    retained_directory_parameters=False,
    directory_settings=False,
    retained_directory_settings=False,
    directory_batch_metadata=False,
    directory_structure=False,
    directory_export=False,
    directory_share=False,
    directory_clipboard=False,
    directory_creation=False,
    retained_directory_creation=False,
    sse_request=False,
    sse_response=False,
    websocket=False,
    tcp_workspace=False,
    tcp_method=False,
    protocol_tools=False,
    protocol_managers=False,
    global_sse=False,
):
    launcher = (package / "LocalAPI").resolve(strict=True)
    renderer = (package / "resources/native/LocalAPI").resolve(strict=True)
    env = dict(os.environ, LOCAL_API_DESKTOP_DATA=str(profile / "data"),
               XDG_CONFIG_HOME=str(profile / "config"), XDG_DATA_HOME=str(profile / "xdg-data"),
               GSK_RENDERER="cairo")
    projects = profile / "data/projects"
    sample_body = '{\n  "测试": "原生 &quot; <tag> 🌱",\n  "重试": false\n}'
    evidence.mkdir(parents=True, exist_ok=True)
    launch_url = None

    def command(args, **opts):
        return subprocess.run(args, env=env, check=True, timeout=12, **opts)

    if manual_import or settings_import or project_creation or scoped_export or directory_export or protocol_tools or global_sse:
        env.update(LANGUAGE="C", LC_ALL="C.UTF-8")

    if retained_directory_parameters or retained_directory_settings or retained_directory_creation:
        seed_retained_directory(package, projects, command)
    elif directory_creation:
        seed_workspace_tree(package, projects, command, directory_list=True, directory_settings=True)
    elif directory_clipboard:
        seed_directory_clipboard(package, projects, command)
    elif workspace_tree or folder_actions or scoped_export or directory_list or directory_parameters or directory_settings or directory_batch_metadata or directory_structure or directory_export or directory_share:
        seed_workspace_tree(package, projects, command, folder_actions, directory_list or directory_parameters or directory_settings or directory_batch_metadata or directory_structure or directory_export or directory_share, directory_settings, directory_structure or directory_export or directory_share)

    if reduced_motion:
        settings = profile / "config/gtk-4.0/settings.ini"
        settings.parent.mkdir(parents=True, exist_ok=True)
        settings.write_text("[Settings]\ngtk-enable-animations=false\n", encoding="utf-8")
        probe = """
from ctypes import CDLL, c_void_p, c_int, c_char_p, byref
gtk = CDLL('libgtk-4.so.1')
gtk.gtk_init()
gtk.gtk_settings_get_default.restype = c_void_p
value = c_int(-1)
gobject = CDLL('libgobject-2.0.so.0')
gobject.g_object_get(c_void_p(gtk.gtk_settings_get_default()), c_char_p(b'gtk-enable-animations'), byref(value), c_void_p())
assert value.value == 0, value.value
print('GTK_REDUCED_MOTION_CONFIRMED')
"""
        command([sys.executable, "-c", probe])

    def keys(*args):
        command(["xdotool", *args])

    def paste_text(value):
        # X11 selections are owned by a live process until another owner takes over.
        clipboard_script = (
            "import sys, tkinter as tk\n"
            "root = tk.Tk()\nroot.withdraw()\nroot.clipboard_clear()\n"
            "root.clipboard_append(sys.argv[1])\nroot.update()\n"
            "print('ready', flush=True)\nroot.mainloop()"
        )
        with subprocess.Popen([sys.executable, "-c", clipboard_script, value], env=env,
                              stdout=subprocess.PIPE, text=True) as owner:
            try:
                assert owner.stdout.readline().strip() == "ready"
                keys("key", "--clearmodifiers", "ctrl+a", "ctrl+v")
                time.sleep(0.4)
            finally:
                owner.terminate()

    def window():
        tree = command(["xwininfo", "-root", "-tree"], capture_output=True, text=True).stdout
        windows = re.findall(r'^\s*(0x\w+) "Local API · 本地接口工作台"', tree, re.MULTILINE)
        if len(windows) != 1:
            return None
        # GTK can name its X11 window before mapping it. XSetInputFocus
        # requires a viewable window even when the title is already present.
        try:
            info = command(["xwininfo", "-id", windows[0]], capture_output=True, text=True).stdout
        except subprocess.CalledProcessError:
            return None
        return windows[0] if "Map State: IsViewable" in info else None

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
        nonlocal launch_url
        for proc in Path("/proc").glob("[0-9]*"):
            try:
                if (proc / "exe").resolve() != renderer:
                    continue
                process_env = (proc / "environ").read_bytes().split(b"\0")
                if ("LOCAL_API_DESKTOP_DATA=" + env["LOCAL_API_DESKTOP_DATA"]).encode() not in process_env:
                    continue
                names = {line.split()[-1] for line in (proc / "maps").read_text().splitlines()
                         if "/lib" in line}
            except OSError:
                continue
            assert any("libgtk-4" in name for name in names), "GTK 4 is missing"
            browser = re.compile(r"webkit|electron|chromium|libcef|javascriptcore|webview2", re.I)
            assert not any(browser.search(Path(name).name) for name in names), "Browser runtime mapped"
            launch_url = next(v.split(b"=", 1)[1].decode() for v in process_env
                              if v.startswith(b"LOCAL_API_NATIVE_SESSION="))
            return True
        return False

    def session_api(path, body=None, method=None):
        address = urlsplit(launch_url)
        assert address.scheme == "http" and address.hostname == "127.0.0.1" and address.port
        token = parse_qs(address.fragment)["token"][0]
        request = Request(f"http://127.0.0.1:{address.port}/api" + path,
                          data=json.dumps(body).encode() if body is not None else None, method=method,
                          headers={"content-type": "application/json", "x-local-token": token})
        with urlopen(request, timeout=5) as response:
            return json.load(response)

    def share_journey(win):
        def click(x, y):
            keys("mousemove", "--window", win, str(x), str(y), "click", "1")

        def blue(x, y):
            color = pixel(win, x, y)
            return len(color) == 3 and color[2] > 175 and color[2] - color[0] > 100

        click(24, 200)
        until(lambda: blue(1090, 122), "the document sharing page")
        click(1126, 126)
        until(lambda: min(pixel(win, 300, 212)) > 240 and not blue(1090, 122), "the share editor")
        click(356, 280)
        until(lambda: blue(920, 679), "the native resource picker")
        click(268, 310)
        until(lambda: blue(269, 310), "the request checkbox to be selected")
        capture(win, "share-picker")
        click(931, 682)
        project_id = next(projects.glob("*/apis/*.json")).parents[1].name

        def saved():
            rows = session_api("/projects/" + project_id).get("settings", {}).get("documentShares", [])
            return rows[0] if rows else None

        share = until(saved, "the selected resource to be shared")
        assert len(share["refs"]) == 1 and share["refs"][0].startswith("http:")
        origin = "http://127.0.0.1:" + str(urlsplit(launch_url).port)
        with urlopen(origin + "/docs/share/" + project_id + "/" + share["id"], timeout=5) as visitor:
            assert "示例".encode() in visitor.read()
        for suffix, mime in [("js", "javascript"), ("css", "css")]:
            with urlopen(origin + "/document-share-reader." + suffix, timeout=5) as asset:
                assert mime in asset.headers.get("content-type", "") and asset.read(1)
        until(lambda: not blue(920, 679), "the populated document share editor")
        capture(win, "share-editor")
        keys("key", "Escape")
        until(lambda: blue(1090, 122), "the saved share list")
        click(24, 138)
        until(lambda: ready(win), "the HTTP editor after sharing")

    def plan_records():
        project_id = next(projects.glob("*/apis/*.json")).parents[1].name
        return session_api("/projects/" + project_id)

    def design_journey(win):
        def click(x, y):
            keys("mousemove", "--window", win, str(x), str(y), "click", "1")
            time.sleep(0.13)

        def press(chord):
            keys("key", "--clearmodifiers", chord)
            time.sleep(0.11)

        def type_text(text):
            keys("type", "--clearmodifiers", "--delay", "30", text)

        def persisted():
            return json.loads(next(projects.glob("*/apis/*.json")).read_text())

        def clipboard():
            code = "import tkinter as tk; r=tk.Tk(); r.withdraw(); print(r.clipboard_get(), end='')"
            return command([sys.executable, "-c", code], capture_output=True, text=True).stdout

        original = persisted()
        click(357, 112)
        until(lambda: pixel(win, 1137, 149)[2] - pixel(win, 1137, 149)[0] > 110, "the design save action")
        capture(win, "design")
        click(426, 541)
        click(595, 626)
        capture(win, "design-query-types")
        click(618, 712)
        click(642, 626)
        press("ctrl+s")
        assert persisted() == original, "Naming options alone must not save a request"
        click(460, 626)
        type_text("invoiceNumber")
        capture(win, "design-query")
        click(464, 362)
        paste_text("\n".join(f"## Row {i:02d}\nContent {i:02d}" for i in range(1, 35)))
        click(1140, 451)

        def panes():
            # Exclude the insertion caret, scroll thumbs and pointer.
            return [command(["import", "-window", win, "-crop", crop, "-depth", "8", "GRAY:-"],
                            capture_output=True).stdout for crop in ["185x90+336+342", "190x90+748+342"]]

        def changes(before, after):
            return [sum(abs(a - b) > 32 for a, b in zip(left, right)) for left, right in zip(before, after)]

        def wheel(x):
            keys("mousemove", "--window", win, str(x), "385", "click", "--repeat", "6", "5")
            time.sleep(0.3)

        initial = panes()
        wheel(510)
        from_source = panes()
        assert min(changes(initial, from_source)) > 125, "Scrolling Markdown source did not move both panes"
        wheel(990)
        from_preview = panes()
        assert min(changes(from_source, from_preview)) > 125, "Preview did not scroll the source"
        capture(win, "design-linked-scroll")
        click(1040, 451)
        wheel(990)
        independent = changes(from_preview, panes())
        assert independent[0] < 40 and independent[1] > 125, "Unlinked preview moved the source"
        capture(win, "design-independent-scroll")
        click(1140, 451)
        until(lambda: max(changes(initial, panes())) < 55, "both Markdown panes to return to their first line")
        click(1040, 451)
        click(464, 362)
        press("ctrl+a")
        type_text("Native design")
        press("ctrl+a")
        click(389, 321)
        time.sleep(0.18)
        press("ctrl+a")
        press("ctrl+c")
        until(lambda: clipboard() == "**Native design**", "the bold Markdown selection")
        capture(win, "design-markdown")
        press("ctrl+z")
        press("ctrl+a")
        press("ctrl+c")
        until(lambda: clipboard() == "Native design", "one-step Markdown undo")

        click(1131, 758)
        time.sleep(0.17)
        capture(win, "design-response-editor")
        click(895, 333)
        type_text("Native orders")
        click(740, 507)
        time.sleep(0.15)
        type_text("orderId")
        capture(win, "design-response-field")
        press("ctrl+s")
        keys("mousemove", "--window", win, "1070", "653", "click", "--repeat", "4", "5")
        time.sleep(0.4)
        capture(win, "design-response-tree")
        click(425, 508)
        click(445, 584)
        type_text("X-Order")
        click(686, 584)
        type_text("order-1")
        press("ctrl+s")
        assert persisted() == original, "An unresolved response header must hold every design edit"
        capture(win, "design-header-pending")
        click(1117, 621)
        press("ctrl+s")
        saved = until(lambda: (req if (req := persisted()).get("responses") else None),
                      "the explicitly saved response definition")
        assert saved["description"] == "Native design"
        assert saved["query"] == [{"key": "invoiceNumber", "value": "", "enabled": True,
                                   "required": True, "schema": {"type": "integer"}}]
        definition = saved["responses"][0]
        assert definition["status"] == "200" and definition["description"] == "Native orders"
        assert definition["content"]["application/json"]["schema"]["properties"] == {"orderId": {"type": "string"}}
        assert definition["headers"] == {"X-Order": {"schema": {"type": "string"}, "example": "order-1"}}
        assert response_count() == 0, "Designing an API must not dispatch it"
        capture(win, "design-header-saved")
        click(1158, 22)
        keys("windowsize", win, "430", "650", "mousemove", "--window", win, "150", "580")
        time.sleep(0.4)
        capture(win, "design-dark-430")
        keys("windowsize", "--sync", win, "1188", "848")
        until(lambda: pixel(win, 1137, 149)[2] - pixel(win, 1137, 149)[0] > 100,
              "the design toolbar to settle after resizing")
        click(1158, 22)
        until(lambda: min(pixel(win, 200, 65)) > 190, "the light sidebar after restoring the window")
        click(407, 112)
        try:
            until(lambda: ready(win), "the debug workspace after design")
        except RuntimeError:
            capture(win, "design-return-failure")
            raise

    def model_journey(win):
        def click(x, y):
            keys("mousemove", "--window", win, str(x), str(y), "click", "1")

        def blue(x, y):
            r, _, b = pixel(win, x, y)
            return b > 175 and b - r > 100

        click(112, 167)
        until(lambda: blue(1082, 81), "the model directory reached by native scrolling")
        click(1106, 91)
        until(lambda: blue(1105, 108), "the editable model draft")
        time.sleep(0.15)
        keys("type", "--clearmodifiers", "ReceiptModel")
        for name, resolve in [("orderId", "Return"), ("unused", "Escape")]:
            click(618, 225)
            time.sleep(0.12)
            keys("type", "--clearmodifiers", "--delay", "45", name)
            keys("key", "--clearmodifiers", resolve)
            time.sleep(0.15)
        click(738, 263)
        keys("mousemove", "--window", win, "84", "570")
        capture(win, "model-fields")
        click(1126, 186)
        until(lambda: min(pixel(win, 163, 218)) > 250 and max(pixel(win, 100, 25)) < 180,
              "the native JSON code editor")
        capture(win, "model-raw")
        keys("key", "Escape")
        until(lambda: blue(1105, 108), "the model draft after closing Raw")
        click(1159, 22)
        until(lambda: max(pixel(win, 200, 65)) < 90, "the dark model editor")
        keys("mousemove", "--window", win, "84", "570")
        capture(win, "model-dark")
        keys("windowsize", win, "420", "490")
        time.sleep(0.3)
        keys("key", "Tab")
        capture(win, "model-minimum")
        keys("windowsize", win, "1188", "848")
        time.sleep(0.3)
        click(1159, 22)
        until(lambda: blue(1105, 108), "the restored model editor")
        click(1123, 115)
        until(lambda: blue(1082, 81), "the applied model in its native directory")
        assert not any(m.get("name") == "ReceiptModel" for m in plan_records().get("dictionary", []))
        keys("key", "--clearmodifiers", "ctrl+s")
        def saved_model():
            return next((m for m in plan_records().get("dictionary", []) if m.get("name") == "ReceiptModel"), None)
        schema = until(saved_model, "the named model on disk")["schema"]
        assert schema.get("properties") == {"orderId": {"type": "string"}} and schema.get("required") == ["orderId"]
        capture(win, "model-saved")

    def plan_journey(win):
        def click(x, y):
            keys("mousemove", "--window", win, str(x), str(y), "click", "1")

        def blue(x, y):
            r, _, b = pixel(win, x, y)
            return b > 160 and b - r > 105

        click(982, 20)
        until(lambda: blue(250, 220), "the native plan page")
        capture(win, "plans-empty")
        click(286, 218)
        until(lambda: blue(1045, 615), "the plan form")
        roles, inputs, locate, press, key, fill = window_controls(win, keys, paste_text, until)
        fill("计划名称", "Native clipboard plan", inputs)
        capture(win, "plan-editor")
        press("选择要执行的接口", roles.PUSH_BUTTON)
        until(lambda: locate("搜索计划接口", inputs), "the native plan picker")
        capture(win, "plan-picker-open")
        selection = "选择接口 " + plan_records()["requests"][0]["name"]
        press(selection)
        until(lambda: blue(400, 674), "the selected request snapshot")
        capture(win, "plan-picker")
        click(1090, 542)
        until(lambda: min(pixel(win, 400, 648)) < 250, "the closed plan picker")
        keys("key", "--clearmodifiers", "ctrl+s")
        plan = until(lambda: next((p for p in plan_records()["plans"] if p["name"] == "Native clipboard plan"), None),
                     "the named plan to be saved from the focused native input")
        assert len(plan["steps"]) == 1 and plan["steps"][0]["request"]["name"].startswith("示例")
        until(lambda: blue(935, 213), "the saved plan run button")
        capture(win, "plan-saved")
        click(981, 220)
        def results():
            return [r for r in plan_records()["runs"] if r["planId"] == plan["id"]]
        until(lambda: len(results()) == 1 and results()[0]["status"] == "passed", "a single successful plan record")
        until(lambda: not blue(250, 220), "the native execution history")
        capture(win, "plan-record")
        click(280, 149)
        assert len(results()) == 1
        click(1158, 22)
        until(lambda: max(pixel(win, 200, 65)) < 90, "the dark execution history")
        capture(win, "plan-dark")
        keys("windowsize", win, "420", "490")
        time.sleep(0.25)
        keys("key", "Tab")
        capture(win, "plan-minimum-keyboard")
        keys("windowsize", win, "1188", "848")
        time.sleep(0.25)
        click(1158, 22)
        click(24, 138)
        until(lambda: ready(win), "the request workspace after the plan")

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
        if global_sse:
            exercise_global_sse(win, keys, paste_text, capture, plan_records, session_api, command, until, profile / "global-sse.json")
            return
        if protocol_managers:
            exercise_protocol_managers(win, keys, paste_text, capture, plan_records, session_api, until, package)
            return
        if protocol_tools:
            exercise_protocol_tools(win, keys, paste_text, capture, plan_records, command, until, profile / "protocol-session.json")
            return
        if tcp_method:
            exercise_tcp_method(win, keys, paste_text, capture, plan_records, until)
            return
        if tcp_workspace:
            exercise_tcp_workspace(win, keys, paste_text, capture, plan_records, until)
            return
        if websocket:
            exercise_websocket(win, keys, paste_text, capture, plan_records, until, package)
            return
        if sse_request or sse_response:
            exercise_sse_request(win, keys, paste_text, capture, plan_records, until, sse_response)
            return
        if directory_creation or retained_directory_creation:
            exercise_directory_creation(win, keys, paste_text, capture, plan_records, until, retained_directory_creation)
            return
        if directory_clipboard:
            exercise_directory_clipboard(win, keys, paste_text, capture, plan_records, until)
            return
        if directory_share:
            exercise_directory_share(win, keys, paste_text, capture, plan_records, until)
            return
        if directory_export:
            exercise_directory_export(win, keys, paste_text, capture, plan_records, command, until, profile)
            return
        if directory_structure:
            exercise_directory_structure(win, keys, paste_text, capture, plan_records, until)
            return
        if directory_batch_metadata:
            exercise_directory_batch_metadata(win, keys, paste_text, capture, plan_records, until)
            return
        if directory_settings or retained_directory_settings:
            exercise_directory_settings(win, keys, paste_text, capture, plan_records, until, retained_directory_settings)
            return
        if directory_parameters or retained_directory_parameters:
            exercise_directory_parameters(win, keys, paste_text, capture, plan_records, until, retained_directory_parameters)
            return
        if directory_list:
            exercise_directory_list(win, keys, paste_text, capture, plan_records, session_api, until)
            return
        if scoped_export:
            exercise_scoped_export(win, keys, paste_text, capture, plan_records, command, until, profile / "选中定义.json")
            return
        if folder_actions:
            exercise_folder_actions(win, keys, paste_text, capture, plan_records, until)
            return
        if workspace_tree:
            exercise_workspace_tree(win, keys, paste_text, capture, plan_records, until)
            return
        if project_creation:
            exercise_project_creation(win, keys, paste_text, capture, plan_records, session_api, command, until)
            return
        if settings_import:
            exercise_settings_file_import(win, keys, paste_text, capture, plan_records, session_api, command, until)
            return
        if manual_import:
            exercise_manual_import(win, keys, paste_text, capture, plan_records, session_api, command, until)
            return
        if workspace_tabs:
            exercise_workspace_tabs(win, keys, paste_text, capture, plan_records, until)
            return
        if documents:
            exercise_documents(win, keys, paste_text, capture, plan_records, command, until)
            return
        if debug or forms or actions or raw_helper:
            exercise_debug(win, keys, paste_text, capture, plan_records, session_api, until, forms, actions, raw_helper)
            return
        if http_modes:
            exercise_http_modes(win, keys, paste_text, capture, plan_records, pixel, command, until)
            return
        capture(win, "light")
        design_journey(win)
        plan_journey(win)
        if not crash:
            share_journey(win)
        keys("mousemove", "--window", win, "1157", "835", "click", "1")
        until(lambda: max(pixel(win, 75, 25)) < 175 and min(pixel(win, 985, 144)) >= 253,
              "the centered appearance preferences")
        capture(win, "appearance")
        keys("key", "Escape")
        until(lambda: ready(win), "the request workspace after preferences")
        keys("mousemove", "--window", win, "25", "262", "click", "1")
        until(lambda: pixel(win, 1105, 159)[2] - pixel(win, 1105, 159)[0] > 100, "the dictionary toolbar")
        capture(win, "dictionary")
        keys("mousemove", "--window", win, "1128", "165", "click", "1")
        until(lambda: min(pixel(win, 300, 150)) > 245 and min(pixel(win, 100, 25)) < 210,
              "the native dictionary entry form")
        time.sleep(0.15)
        keys("type", "--clearmodifiers", "nativeField")
        capture(win, "dictionary-form")
        keys("key", "--clearmodifiers", "ctrl+s")
        until(lambda: any(e["key"] == "nativeField" for e in plan_records().get("parameterDictionary", [])),
              "the native dictionary entry on disk")
        model_journey(win)
        keys("mousemove", "--window", win, "120", "139", "click", "1")
        until(lambda: pixel(win, 1102, 118)[2] - pixel(win, 1102, 118)[0] > 80,
              "the database manager configuration action")
        capture(win, "database-manager")
        keys("mousemove", "--window", win, "1128", "121", "click", "1")
        until(lambda: pixel(win, 385, 570)[2] - pixel(win, 385, 570)[0] > 75,
              "the local database query action")
        capture(win, "database")
        keys("mousemove", "--window", win, "25", "138", "click", "1")
        until(lambda: ready(win), "the reopened HTTP workspace")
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
        paste_text(sample_body)
        keys("key", "--clearmodifiers", "ctrl+s")
        until(saved_body, "the exact pasted body on disk")
        keys("key", "--clearmodifiers", "ctrl+Return")
        until(lambda: response_count() == 1, "a matching HTTP 200 record")
        if crash:
            os.killpg(proc.pid, signal.SIGKILL)
            proc.wait(timeout=8)
        else:
            project = next(projects.glob("*/apis/*.json")).parents[1]
            route = "/projects/" + project.name + "/protocol-sessions"
            with socket.socket() as listener:
                listener.bind(("127.0.0.1", 0))
                listener.listen(1)
                listener.settimeout(6)
                record = session_api(route, {"type": "tcp", "host": "127.0.0.1", "port": listener.getsockname()[1]})
                with listener.accept()[0] as peer:
                    until(lambda: session_api(route + "/" + record["id"])["state"] == "open",
                          "an active loopback connection before native Quit")
                    keys("key", "--clearmodifiers", "ctrl+q")
                    assert proc.wait(timeout=12) == 0, "Native Quit did not finish cleanly"
                    peer.settimeout(2)
                    assert peer.recv(1) == b"", "Quit left the protocol connection open"
            finished = json.loads((project / "history/protocols.json").read_text())
            assert len(finished) == 1 and finished[0]["id"] == record["id"], "Missing persisted shutdown receipt"
    with launch() as (_, win):
        assert saved_body() and response_count() == 1, "Unexpected automatic replay"
        restored = next(req for req in plan_records()["requests"] if req["description"] == "Native design")
        assert restored["query"][0]["key"] == "invoiceNumber"
        assert restored["responses"][0]["headers"]["X-Order"]["example"] == "order-1"
        keys("mousemove", "--window", win, "1002", "157", "click", "1")
        until(lambda: response_count() == 2, "the reopened draft to receive HTTP 200")
        time.sleep(0.3)
        capture(win, "after-restart")
        saved = plan_records()
        plan = next(p for p in saved["plans"] if p["name"] == "Native clipboard plan")
        assert len([r for r in saved["runs"] if r["planId"] == plan["id"]]) == 1


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--package-root", type=Path, default=Path("dist/LocalAPI"))
    parser.add_argument("--evidence", type=Path, default=Path("dist/native-desktop-evidence"))
    parser.add_argument("--crash", action="store_true")
    parser.add_argument("--project-creation", action="store_true")
    parser.add_argument("--settings-import", action="store_true")
    parser.add_argument("--manual-import", action="store_true")
    parser.add_argument("--directory-clipboard", action="store_true")
    parser.add_argument("--sse-request", action="store_true")
    parser.add_argument("--sse-response", action="store_true")
    parser.add_argument("--websocket", action="store_true")
    parser.add_argument("--tcp-workspace", action="store_true")
    parser.add_argument("--tcp-method", action="store_true")
    parser.add_argument("--protocol-tools", action="store_true")
    parser.add_argument("--protocol-managers", action="store_true")
    parser.add_argument("--global-sse", action="store_true")
    parser.add_argument("--directory-creation", action="store_true")
    parser.add_argument("--retained-directory-creation", action="store_true")
    parser.add_argument("--directory-share", action="store_true")
    parser.add_argument("--directory-export", action="store_true")
    parser.add_argument("--directory-structure", action="store_true")
    parser.add_argument("--directory-batch-metadata", action="store_true")
    parser.add_argument("--directory-settings", action="store_true")
    parser.add_argument("--retained-directory-settings", action="store_true")
    parser.add_argument("--directory-parameters", action="store_true")
    parser.add_argument("--retained-directory-parameters", action="store_true")
    parser.add_argument("--directory-list", action="store_true")
    parser.add_argument("--scoped-export", action="store_true")
    parser.add_argument("--folder-actions", action="store_true")
    parser.add_argument("--workspace-tree", action="store_true")
    parser.add_argument("--workspace-tabs", action="store_true")
    parser.add_argument("--raw-helper", action="store_true")
    parser.add_argument("--documents", action="store_true")
    parser.add_argument("--http-actions", action="store_true")
    parser.add_argument("--http-forms", action="store_true")
    parser.add_argument("--http-debug", action="store_true")
    parser.add_argument("--reduced-motion", action="store_true")
    parser.add_argument("--http-modes", action="store_true")
    args = parser.parse_args()
    flags = vars(args).copy()
    for key in ("package_root", "evidence", "crash"):
        del flags[key]
    flags["debug"] = flags.pop("http_debug")
    flags["forms"] = flags.pop("http_forms")
    flags["actions"] = flags.pop("http_actions")
    with tempfile.TemporaryDirectory(prefix="local-api-nsh-") as profile:
        run_journey(args.package_root, Path(profile), args.evidence, args.crash, **flags)
    journeys = ("global_sse", "protocol_managers", "protocol_tools", "tcp_method", "tcp_workspace", "websocket", "sse_response", "sse_request", "retained_directory_creation", "directory_creation", "directory_clipboard", "directory_share", "directory_export", "directory_structure", "directory_batch_metadata", "retained_directory_settings", "retained_directory_parameters", "directory_settings", "directory_parameters", "directory_list", "scoped_export", "folder_actions", "workspace_tree", "project_creation", "settings_import", "manual_import", "workspace_tabs", "raw_helper", "documents", "http_actions", "http_forms", "http_debug", "http_modes")
    tested = next((name.upper() for name in journeys if getattr(args, name)), None)
    print("PACKAGED_NSH_" + tested + "_PASS" if tested else "PACKAGED_NSH_RESTART_PASS " + ("crash" if args.crash else "clean"))
