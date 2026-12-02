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
import sys
import time

u = ctypes.windll.user32

MOUSEEVENTF_LEFTDOWN = 0x0002
MOUSEEVENTF_LEFTUP = 0x0004
KEYEVENTF_KEYUP = 0x0002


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
    else:
        print("unknown command", what)
        return 2
    time.sleep(0.5)
    print("ok", what)
    return 0


if __name__ == "__main__":
    sys.exit(main())
