"""Inspect or close the NSH window owned by an installed-product test."""

import argparse
import json
from pathlib import Path
import re
import time
from urllib.parse import parse_qs, urlsplit

import psutil

from native_window_input import image_names, window_for


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pid", type=int)
    parser.add_argument("executable", type=Path)
    parser.add_argument("profile", type=Path)
    parser.add_argument("--close", action="store_true")
    parser.add_argument("--capture", type=Path)
    args = parser.parse_args()

    launcher = psutil.Process(args.pid)
    executable = args.executable.resolve(strict=True)
    assert Path(launcher.exe()).resolve() == executable, "Unexpected launcher"
    native = (executable.parent / "resources/native").resolve(strict=True)
    deadline = time.monotonic() + 30
    while time.monotonic() < deadline:
        for process in launcher.children(recursive=True):
            try:
                binary = Path(process.exe()).resolve()
                if binary.parent != native or binary.name.replace(" ", "").lower() != "localapi.exe":
                    continue
                window = window_for(process.pid)
            except (LookupError, psutil.NoSuchProcess):
                continue
            env = process.environ()
            assert Path(env["LOCAL_API_DESKTOP_DATA"]).resolve() == args.profile.resolve()
            if args.close:
                window.close()
                return
            if args.capture:
                window.capture(args.capture)
                return
            modules = image_names(process)
            assert not re.search(r"WebView2Loader\.dll|EmbeddedBrowserWebView\.dll|libcef\.dll|chrome_elf\.dll", modules, re.I)
            session = urlsplit(env["LOCAL_API_NATIVE_SESSION"])
            assert session.scheme == "http" and session.hostname == "127.0.0.1" and session.port
            (token,) = parse_qs(session.fragment)["token"]
            # Only the test parent consumes this private subprocess pipe.
            print(json.dumps({
                "executable": str(executable),
                "userData": str(args.profile.resolve()),
                "origin": f"http://127.0.0.1:{session.port}",
                "token": token,
            }))
            return
        time.sleep(0.15)
    raise RuntimeError("Installed NSH window did not appear")


if __name__ == "__main__":
    main()
