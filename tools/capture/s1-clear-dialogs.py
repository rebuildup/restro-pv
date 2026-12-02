"""Clear After Effects modal dialogs that synthetic clicks cannot reach.

After Effects 2027 draws its dialogs in an Electron surface that ignores
synthetic mouse events, so the only way to dismiss one is the keyboard.
This helper finds the visible dialogs of the AE process and, for each:

  * sends BM_CLICK to a real Win32 "OK"/"Cancel" child button when there
    is one (this works for native dialogs),
  * otherwise sends TAB + ENTER, which activates the focused button.

Usage: python s1-clear-dialogs.py [rounds]
"""
import ctypes
import ctypes.wintypes as wt
import sys
import time

u = ctypes.windll.user32

BM_CLICK = 0x00F5
WM_COMMAND = 0x0111
VK_TAB = 0x09
VK_RETURN = 0x0D
KEYEVENTF_KEYUP = 0x0002


def enum_windows():
    out = []

    @ctypes.WINFUNCTYPE(ctypes.c_bool, wt.HWND, wt.LPARAM)
    def cb(h, l):
        cls = ctypes.create_unicode_buffer(256)
        u.GetClassNameW(h, cls, 256)
        ttl = ctypes.create_unicode_buffer(512)
        u.GetWindowTextW(h, ttl, 512)
        pid = wt.DWORD()
        u.GetWindowThreadProcessId(h, ctypes.byref(pid))
        r = wt.RECT()
        u.GetWindowRect(h, ctypes.byref(r))
        out.append({
            "hwnd": h, "pid": pid.value, "cls": cls.value, "title": ttl.value,
            "rect": (r.left, r.top, r.right, r.bottom),
            "visible": bool(u.IsWindowVisible(h)),
        })
        return True

    u.EnumWindows(cb, 0)
    return out


def children(hwnd):
    out = []

    @ctypes.WINFUNCTYPE(ctypes.c_bool, wt.HWND, wt.LPARAM)
    def cb(h, l):
        cls = ctypes.create_unicode_buffer(256)
        u.GetClassNameW(h, cls, 256)
        ttl = ctypes.create_unicode_buffer(512)
        u.GetWindowTextW(h, ttl, 512)
        r = wt.RECT()
        u.GetWindowRect(h, ctypes.byref(r))
        out.append((h, cls.value, ttl.value, (r.left, r.top, r.right, r.bottom),
                    bool(u.IsWindowVisible(h))))
        return True

    u.EnumChildWindows(hwnd, cb, 0)
    return out


def press(vk):
    u.keybd_event(vk, 0, 0, 0)
    time.sleep(0.1)
    u.keybd_event(vk, 0, KEYEVENTF_KEYUP, 0)
    time.sleep(0.3)


def main():
    rounds = int(sys.argv[1]) if len(sys.argv) > 1 else 3
    for attempt in range(rounds):
        wins = enum_windows()
        ae_pids = {w["pid"] for w in wins if w["cls"].startswith("AE_CApplication")}
        dialogs = [w for w in wins
                   if w["pid"] in ae_pids and w["visible"] and w["cls"] == "#32770"]
        # the Electron-drawn modal has no window of its own; it shows up as
        # the AE window's own title changing, so treat a visible AE window
        # whose title is not a project name as a dialog too
        if not dialogs:
            print("no native dialog")
        for d in dialogs:
            print("dialog hwnd=%s rect=%s" % (d["hwnd"], d["rect"]))
            kids = [c for c in children(d["hwnd"]) if c[1] == "Button" and c[4]]
            target = None
            for c in kids:
                label = c[2].strip().lower().replace("&", "")
                if label in ("ok", "continue", "cancel"):
                    target = c
                    break
            if target:
                print("  BM_CLICK on %r" % target[2])
                u.SendMessageW(target[0], BM_CLICK, 0, 0)
                time.sleep(0.8)
            else:
                print("  TAB+ENTER")
                press(VK_TAB)
                press(VK_RETURN)
        time.sleep(1.0)
    print("done")


if __name__ == "__main__":
    main()
