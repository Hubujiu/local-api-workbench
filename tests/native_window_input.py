"""Locate and exercise named controls in the isolated GTK accessibility tree."""
import re
import time


def window_controls(win, keys, paste, until):
    from gi.repository import GLib
    import gi
    gi.require_version("Atspi", "2.0")
    from gi.repository import Atspi

    inputs = (Atspi.Role.ENTRY, Atspi.Role.TEXT, Atspi.Role.PASSWORD_TEXT, Atspi.Role.GROUPING)

    def find(node, title, role, within):
        if within is not None and node.get_name() == within:
            within = None
        if within is None and (title is None or node.get_name() == title) and (role is None or node.get_role() in (role if isinstance(role, tuple) else (role,))):
            rect = node.get_extents(Atspi.CoordType.WINDOW)
            if rect.width > 0 and rect.height > 0:
                return rect.x + rect.width // 2, rect.y + rect.height // 2
        for index in range(node.get_child_count()):
            child = node.get_child_at_index(index)
            if child:
                found = find(child, title, role, within)
                if found:
                    return found
        return None

    def locate(title, role, within=None):
        try:
            return find(Atspi.get_desktop(0), title, role, within)
        except GLib.Error:
            # The accessibility tree can change while the tab or dialog mounts.
            return None

    def click(title, role=None, within=None):
        x, y = until(lambda: locate(title, role, within), "the native control " + title)
        keys("mousemove", "--window", win, str(x), str(y), "click", "1")
        time.sleep(.15)

    def key(chord):
        keys("key", "--clearmodifiers", chord)
        time.sleep(.15)

    def fill(title, text, role=None):
        click(title, role)
        paste(text)

    return Atspi.Role, inputs, locate, click, key, fill


def select_system_folder(folder, keys, key, paste, command, until):
    def folder_window():
        tree = command(["xwininfo","-root","-tree"],capture_output=True,text=True).stdout
        match = re.search(r'^\s*(0x\w+) "Select Folder"',tree,re.MULTILINE)
        return match.group(1) if match else None
    chooser = until(folder_window,"the GTK folder chooser")
    keys("windowraise",chooser,"windowfocus","--sync",chooser)
    # Browse from Home in the fresh system picker, then select a typed path.
    key("alt+Home")
    key("ctrl+l")
    paste(str(folder))
    key("Return")
    until(lambda: not folder_window(), "the system picker accepting the selected folder")
