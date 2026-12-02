"""Click / move the mouse inside the interactive session.

Usage:
    python s1-click.py click <x> <y>
    python s1-click.py move  <x> <y>
    python s1-click.py drag  <x1> <y1> <x2> <y2> [seconds]
    python s1-click.py key   <vk>

Coordinates are VIRTUAL screen coordinates (GetCursorPos/SetCursorPos), the
same space the REC-D harness uses. The After Effects window is maximised at
(-8,-8,2568,1448), so a pixel of an AE-window grab at (px,py) is the
virtual coordinate (px-8, py-8).
"""
import ctypes
import ctypes.wintypes as wt
import sys
import time

u = ctypes.windll.user32
k32 = ctypes.windll.kernel32

MOUSEEVENTF_LEFTDOWN = 0x0002
MOUSEEVENTF_LEFTUP = 0x0004
KEYEVENTF_KEYUP = 0x0002


def _windows():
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

    u.EnumWindows(cb, 0)
    return out


def force_foreground(hwnd):
    """Bring a window to the front despite Windows' foreground lock.

    A plain SetForegroundWindow is refused when the calling process does
    not own the current foreground window, so the calling thread is
    temporarily attached to the foreground thread's input queue.
    """
    fg = u.GetForegroundWindow()
    if fg == hwnd:
        return
    cur_tid = k32.GetCurrentThreadId()
    fg_tid = u.GetWindowThreadProcessId(fg, None)
    target_tid = u.GetWindowThreadProcessId(hwnd, None)
    u.AttachThreadInput(cur_tid, fg_tid, True)
    u.AttachThreadInput(cur_tid, target_tid, True)
    u.BringWindowToTop(hwnd)
    u.SetForegroundWindow(hwnd)
    u.SetActiveWindow(hwnd)
    u.AttachThreadInput(cur_tid, fg_tid, False)
    u.AttachThreadInput(cur_tid, target_tid, False)
    time.sleep(0.25)


def focus_ae():
    """Focus the After Effects window, or the dialog sitting on top of it."""
    wins = _windows()
    dialogs = [w for w in wins if w[1] == "#32770" and w[4]]
    ae = [w for w in wins if w[1].startswith("AE_CApplication") and w[4]]
    target = None
    if dialogs:
        target = dialogs[-1][0]
    elif ae:
        target = ae[0][0]
    if target:
        force_foreground(target)
        print("focused hwnd=%s" % target)
    else:
        print("no AE window to focus")
    return target


def move_to(x, y, dur=0.5, hz=60):
    p = ctypes.POINT()
    u.GetCursorPos(ctypes.byref(p))
    sx, sy = p.x, p.y
    steps = max(2, int(dur * hz))
    for i in range(1, steps + 1):
        t = i / steps
        e = t * t * (3 - 2 * t)
        u.SetCursorPos(int(sx + (x - sx) * e), int(sy + (y - sy) * e))
        time.sleep(dur / steps)


def click(x, y, settle=0.2):
    move_to(x, y, 0.25)
    time.sleep(settle)
    u.mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0)
    time.sleep(0.07)
    u.mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0)


def drag(x1, y1, x2, y2, dur=1.0):
    move_to(x1, y1, 0.3)
    time.sleep(0.15)
    u.mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0)
    steps = max(6, int(dur * 60))
    p = ctypes.POINT()
    u.GetCursorPos(ctypes.byref(p))
    sx, sy = p.x, p.y
    for i in range(1, steps + 1):
        t = i / steps
        e = t * t * (3 - 2 * t)
        u.SetCursorPos(int(sx + (x2 - sx) * e), int(sy + (y2 - sy) * e))
        time.sleep(dur / steps)
    time.sleep(0.1)
    u.mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0)


def main():
    what = sys.argv[1]
    focus_ae()
    if what == "click":
        click(int(sys.argv[2]), int(sys.argv[3]))
    elif what == "move":
        move_to(int(sys.argv[2]), int(sys.argv[3]), 0.4)
    elif what == "drag":
        drag(int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]),
             float(sys.argv[6]) if len(sys.argv) > 6 else 1.0)
    elif what == "key":
        vk = int(sys.argv[2])
        u.keybd_event(vk, 0, 0, 0)
        time.sleep(0.08)
        u.keybd_event(vk, 0, KEYEVENTF_KEYUP, 0)
    elif what == "combo":
        # a sequence of virtual key codes, e.g. "combo 9 13" for TAB, ENTER
        for raw in sys.argv[2:]:
            vk = int(raw)
            u.keybd_event(vk, 0, 0, 0)
            time.sleep(0.12)
            u.keybd_event(vk, 0, KEYEVENTF_KEYUP, 0)
            time.sleep(0.25)
    elif what == "focus":
        pass
    else:
        print("unknown command", what)
        return 2
    time.sleep(0.5)
    print("ok", what)
    return 0


if __name__ == "__main__":
    sys.exit(main())
