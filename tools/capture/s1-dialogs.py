"""List the visible dialogs of a process and their child controls.

Usage: python s1-dialogs.py [process-substring]
"""
import ctypes
import ctypes.wintypes as wt
import sys

u = ctypes.windll.user32


def main():
    needle = sys.argv[1] if len(sys.argv) > 1 else "AfterFX"

    @ctypes.WINFUNCTYPE(ctypes.c_bool, wt.HWND, wt.LPARAM)
    def cb(h, l):
        pid = wt.DWORD()
        u.GetWindowThreadProcessId(h, ctypes.byref(pid))
        cls = ctypes.create_unicode_buffer(256)
        u.GetClassNameW(h, cls, 256)
        ttl = ctypes.create_unicode_buffer(512)
        u.GetWindowTextW(h, ttl, 512)
        if not u.IsWindowVisible(h):
            return True
        if cls.value not in ("#32770",) and needle.lower() not in ttl.value.lower():
            return True
        r = wt.RECT()
        u.GetWindowRect(h, ctypes.byref(r))
        print("WINDOW hwnd=%s pid=%s cls=%s title=%r rect=%s"
              % (h, pid.value, cls.value, ttl.value, (r.left, r.top, r.right, r.bottom)))

        @ctypes.WINFUNCTYPE(ctypes.c_bool, wt.HWND, wt.LPARAM)
        def ccb(ch, lp):
            ccls = ctypes.create_unicode_buffer(256)
            u.GetClassNameW(ch, ccls, 256)
            cttl = ctypes.create_unicode_buffer(512)
            u.GetWindowTextW(ch, cttl, 512)
            cr = wt.RECT()
            u.GetWindowRect(ch, ctypes.byref(cr))
            print("   child hwnd=%s cls=%s title=%r rect=%s visible=%s"
                  % (ch, ccls.value, cttl.value, (cr.left, cr.top, cr.right, cr.bottom),
                     bool(u.IsWindowVisible(ch))))
            return True

        u.EnumChildWindows(h, ccb, 0)
        return True

    u.EnumWindows(cb, 0)


if __name__ == "__main__":
    main()
