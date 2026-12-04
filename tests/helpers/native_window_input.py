"""Visible window operations restricted to the renderer launched by the fixture."""

import ctypes
import os
from pathlib import Path
import subprocess
import sys
import time


def command(*args):
    return subprocess.run(
        args, check=True, text=True, capture_output=True, timeout=12
    ).stdout


class X11Window:
    def __init__(self, pid):
        ids = command(
            "xdotool",
            "search",
            "--onlyvisible",
            "--pid",
            str(pid),
            "--name",
            "^Local API · 本地接口工作台$",
        ).splitlines()
        if len(ids) != 1:
            raise LookupError("NSH main window has not appeared")
        self.window = ids[0]

    def shortcut(self, key):
        command(
            "xdotool", "windowraise", self.window, "windowfocus", "--sync", self.window
        )
        if command("xdotool", "getwindowfocus").strip() != self.window:
            raise RuntimeError("NSH window did not take focus")
        command("xdotool", "key", "--clearmodifiers", "ctrl+" + key)

    def capture(self, file):
        command("import", "-window", self.window, str(file))


class Win32Window:
    def __init__(self, pid):
        from ctypes import wintypes as wt

        api = ctypes.WinDLL("user32", use_last_error=True)
        api.GetWindowThreadProcessId.argtypes = [wt.HWND, ctypes.POINTER(wt.DWORD)]
        api.GetForegroundWindow.restype = wt.HWND
        api.GetWindowRect.argtypes = [wt.HWND, ctypes.POINTER(wt.RECT)]
        api.IsWindowVisible.argtypes = [wt.HWND]
        api.GetWindowTextW.argtypes = [wt.HWND, wt.LPWSTR, ctypes.c_int]
        api.ShowWindow.argtypes = [wt.HWND, ctypes.c_int]
        api.SetForegroundWindow.argtypes = [wt.HWND]
        api.PostMessageW.argtypes = [wt.HWND, wt.UINT, wt.WPARAM, wt.LPARAM]
        matches = []
        callback_type = ctypes.WINFUNCTYPE(wt.BOOL, wt.HWND, wt.LPARAM)

        @callback_type
        def inspect(handle, _):
            owner = wt.DWORD()
            api.GetWindowThreadProcessId(handle, ctypes.byref(owner))
            if owner.value == pid and api.IsWindowVisible(handle):
                title = ctypes.create_unicode_buffer(256)
                api.GetWindowTextW(handle, title, len(title))
                if title.value == "Local API · 本地接口工作台":
                    matches.append(handle)
            return True

        api.EnumWindows(inspect, 0)
        if len(matches) != 1:
            raise LookupError("NSH main window has not appeared")
        self.api, self.window = api, matches[0]

    def shortcut(self, key):
        api = self.api
        api.ShowWindow(self.window, 5)
        api.SetForegroundWindow(self.window)
        for _ in range(20):
            if api.GetForegroundWindow() == self.window:
                break
            time.sleep(0.05)
        else:
            raise RuntimeError("NSH window did not take focus")
        vk = {"Return": 0x0D, "q": 0x51}[key]
        api.keybd_event(0x11, 0, 0, 0)
        try:
            api.keybd_event(vk, 0, 0, 0)
            api.keybd_event(vk, 0, 2, 0)
        finally:
            api.keybd_event(0x11, 0, 2, 0)

    def close(self):
        if not self.api.PostMessageW(self.window, 0x0010, 0, 0):
            raise ctypes.WinError(ctypes.get_last_error())

    def capture(self, file):
        from PIL import ImageGrab

        from ctypes import wintypes as wt

        frame = ImageGrab.grab(window=self.window)
        if frame.getbbox() is None and self.api.GetForegroundWindow() == self.window:
            bounds = wt.RECT()
            if self.api.GetWindowRect(self.window, ctypes.byref(bounds)):
                frame = ImageGrab.grab(
                    bbox=(bounds.left, bounds.top, bounds.right, bounds.bottom),
                    all_screens=True,
                )
        frame.save(file)


class CocoaWindow:
    def __init__(self, pid):
        import Quartz as cg
        from AppKit import NSRunningApplication

        self.cg, self.pid = cg, pid
        self.app = NSRunningApplication.runningApplicationWithProcessIdentifier_(pid)
        if self.app is None:
            raise LookupError("NSH application has not appeared")
        windows = (
            cg.CGWindowListCopyWindowInfo(
                cg.kCGWindowListOptionOnScreenOnly, cg.kCGNullWindowID
            )
            or []
        )
        matches = [
            w
            for w in windows
            if w.get(cg.kCGWindowOwnerPID) == pid
            and w.get(cg.kCGWindowLayer) == 0
            and w.get(cg.kCGWindowBounds, {}).get("Width", 0) >= 400
        ]
        if len(matches) != 1:
            raise LookupError("NSH main window has not appeared")
        self.window = int(matches[0][cg.kCGWindowNumber])

    def shortcut(self, key):
        from AppKit import NSApplicationActivateIgnoringOtherApps

        if not self.app.isActive() and not self.app.activateWithOptions_(
            NSApplicationActivateIgnoringOtherApps
        ):
            raise RuntimeError("NSH window did not take focus")
        code = {"Return": 36, "q": 12}[key]
        for down in (True, False):
            event = self.cg.CGEventCreateKeyboardEvent(None, code, down)
            self.cg.CGEventSetFlags(event, self.cg.kCGEventFlagMaskCommand)
            self.cg.CGEventPostToPid(self.pid, event)

    def capture(self, file):
        command("/usr/sbin/screencapture", "-x", "-l", str(self.window), str(file))


def window_for(pid):
    return {"linux": X11Window, "win32": Win32Window, "darwin": CocoaWindow}[
        sys.platform
    ](pid)


def image_names(process):
    if sys.platform == "darwin":
        # Includes resident dyld shared-cache frameworks, which plain otool -L misses.
        return command("/usr/bin/vmmap", "-w", str(process.pid))
    if sys.platform == "linux":
        return Path(f"/proc/{process.pid}/maps").read_text()
    return os.linesep.join(region.path for region in process.memory_maps())
