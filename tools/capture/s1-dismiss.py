"""Dismiss the After Effects "Crash Repair" dialog.

AE shows a modal crash-repair prompt on start when it finds a crash state.
Its buttons are owner-drawn (no Win32 child buttons), so the way to accept
it is to focus the dialog and press SPACE, which activates the focused
"Continue" button.

Usage: python s1-dismiss.py
Prints the dialogs it found and what it did.
"""
import ctypes
import ctypes.wintypes as wt
import sys
import time

u = ctypes.windll.user32

VK_SPACE = 0x20
KEYEVENTF_KEYUP = 0x0002


def find_dialogs():
    out = []

    @ctypes.WINFUNCTYPE(ctypes.c_bool, wt.HWND, wt.LPARAM)
    def cb(h, l):
        cls = ctypes.create_unicode_buffer(256)
        u.GetClassNameW(h, cls, 256)
        if cls.value == "#32770" and u.IsWindowVisible(h):
            r = wt.RECT()
            u.GetWindowRect(h, ctypes.byref(r))
            ttl = ctypes.create_unicode_buffer(512)
            u.GetWindowTextW(h, ttl, 512)
            out.append((h, (r.left, r.top, r.right, r.bottom), ttl.value))
        return True

    u.EnumWindows(cb, 0)
    return out


def main():
    dialogs = find_dialogs()
    if not dialogs:
        print("NO_DIALOG")
        return 0
    for h, rect, title in dialogs:
        print("dialog hwnd=%s rect=%s title=%r" % (h, rect, title))
    # The last visible dialog is the crash-repair prompt.
    h = dialogs[-1][0]
    u.SetForegroundWindow(h)
    time.sleep(0.5)
    u.keybd_event(VK_SPACE, 0, 0, 0)
    time.sleep(0.08)
    u.keybd_event(VK_SPACE, 0, KEYEVENTF_KEYUP, 0)
    time.sleep(2.0)
    left = find_dialogs()
    if left:
        # SPACE did not take (owner-drawn button + foreground lock): click
        # the "Continue" button instead. Its position is measured from the
        # dialog rect: the crash-repair prompt puts Continue last in a row
        # of four buttons along the bottom edge.
        rect = left[-1][1]
        bx = rect[2] - 55
        by = rect[3] - 53
        print("clicking Continue at", (bx, by))
        u.SetCursorPos(bx, by)
        time.sleep(0.4)
        u.mouse_event(0x0002, 0, 0, 0, 0)
        time.sleep(0.08)
        u.mouse_event(0x0004, 0, 0, 0, 0)
        time.sleep(2.5)
        left = find_dialogs()
    print("dialogs after:", [(d[0], d[2]) for d in left])
    return 0 if not left else 1


if __name__ == "__main__":
    sys.exit(main())
