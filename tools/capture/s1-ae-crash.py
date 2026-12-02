"""Dismiss After Effects' crash-repair prompt by CLICKING "Continue".

After Effects 2027 shows a modal crash-repair prompt when it finds a crash
state. Its buttons are owner-drawn, so the prompt has to be answered with
a real mouse click on the "Continue" button - the keyboard path
(TAB/ENTER) picks "Start in Safe Mode", which disables the third-party
plug-ins and would take Ae_Restro out of the session.

The "Continue" button is the last of four buttons along the bottom edge
of the prompt, so it is clicked at a measured offset from the prompt's
bottom-right corner.

Usage: python s1-ae-crash.py [timeout_s]
"""
import ctypes
import ctypes.wintypes as wt
import sys
import time

u = ctypes.windll.user32

MOUSEEVENTF_LEFTDOWN = 0x0002
MOUSEEVENTF_LEFTUP = 0x0004


def windows():
    out = []

    @ctypes.WINFUNCTYPE(ctypes.c_bool, wt.HWND, wt.LPARAM)
    def cb(h, l):
        cls = ctypes.create_unicode_buffer(256)
        u.GetClassNameW(h, cls, 256)
        pid = wt.DWORD()
        u.GetWindowThreadProcessId(h, ctypes.byref(pid))
        r = wt.RECT()
        u.GetWindowRect(h, ctypes.byref(r))
        out.append({
            "hwnd": h, "pid": pid.value, "cls": cls.value,
            "rect": (r.left, r.top, r.right, r.bottom),
            "visible": bool(u.IsWindowVisible(h)),
        })
        return True

    u.EnumWindows(cb, 0)
    return out


def click(x, y):
    u.SetCursorPos(int(x), int(y))
    time.sleep(0.35)
    u.mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0)
    time.sleep(0.09)
    u.mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0)


def main():
    timeout = float(sys.argv[1]) if len(sys.argv) > 1 else 240.0
    t0 = time.time()
    clicked = False
    while time.time() - t0 < timeout:
        wins = windows()
        ae_pids = {w["pid"] for w in wins if w["cls"].startswith("AE_CApplication")}
        dialogs = [w for w in wins
                   if w["pid"] in ae_pids and w["visible"] and w["cls"] == "#32770"]
        if dialogs:
            d = dialogs[-1]
            r = d["rect"]
            x = r[2] - 55
            y = r[3] - 53
            print("crash prompt hwnd=%s rect=%s -> click Continue at %s" % (d["hwnd"], r, (x, y)))
            click(x, y)
            clicked = True
            time.sleep(3.0)
            # the prompt is gone when no #32770 of the AE process is left
            left = [w for w in windows()
                    if w["pid"] in ae_pids and w["visible"] and w["cls"] == "#32770"]
            if not left:
                print("prompt cleared")
                return 0
        time.sleep(2)
    print("no crash prompt handled" if not clicked else "prompt still up")
    return 0 if clicked else 1


if __name__ == "__main__":
    sys.exit(main())
