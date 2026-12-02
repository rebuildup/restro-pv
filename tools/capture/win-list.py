"""Dump every top-level window (visible or not) of the After Effects process.

Usage: python win-list.py [timeout_s]

Runs in whichever session it is launched from; for AE the interactive
session is required to see the real workspace window.
"""
import ctypes
import ctypes.wintypes as wt
import sys
import time

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

u = ctypes.windll.user32
k32 = ctypes.windll.kernel32


def enum_windows():
    found = []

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
        found.append({
            "hwnd": h,
            "pid": pid.value,
            "cls": cls.value,
            "title": ttl.value,
            "rect": (r.left, r.top, r.right, r.bottom),
            "visible": bool(u.IsWindowVisible(h)),
            "iconic": bool(u.IsIconic(h)),
        })
        return True

    u.EnumWindows(cb, 0)
    return found


def main():
    timeout = float(sys.argv[1]) if len(sys.argv) > 1 else 120.0
    t0 = time.time()
    ae_pids = set()
    wins = []
    while time.time() - t0 < timeout:
        wins = enum_windows()
        ae_pids = {w["pid"] for w in wins if w["cls"].startswith("AE_CApplication")}
        if ae_pids:
            break
        time.sleep(2)
    if not ae_pids:
        print("NO_AE_PROCESS_WINDOW_CLASS")
        return 1
    for pid in sorted(ae_pids):
        sid = ctypes.c_ulong()
        k32.ProcessIdToSessionId(pid, ctypes.byref(sid))
        print("== AE pid=%s session=%s" % (pid, sid.value))
        for w in wins:
            if w["pid"] != pid:
                continue
            print("  hwnd=%-10s vis=%-5s iconic=%-5s rect=%-28s cls=%-28s title=%r"
                  % (w["hwnd"], w["visible"], w["iconic"], w["rect"], w["cls"], w["title"]))
        # dialogs (class #32770) owned by AE
        for w in wins:
            if w["pid"] == pid and w["cls"] == "#32770":
                print("  DIALOG hwnd=%s rect=%s title=%r" % (w["hwnd"], w["rect"], w["title"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
