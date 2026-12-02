"""Wait until After Effects has finished loading and can run scripts.

After Effects only accepts `-r` scripts once the scripting engine is up,
which is well after the splash screen appears. Running a script too early
gets "Unable to execute script. The Scripting plugin is not installed."

This helper, run in the interactive session, does three things in a loop:

1. dismisses any modal dialog AE is showing (the crash-repair prompt, the
   "Scripting plugin is not installed" notice, ...),
2. waits for the AE_CApplication window to be visible with a real title
   (the splash shows "Adobe After Effects", the workspace shows the
   project name),
3. writes a log and exits.

Usage: python s1-ae-ready.py [timeout_s]
"""
import ctypes
import ctypes.wintypes as wt
import sys
import time

u = ctypes.windll.user32

VK_SPACE = 0x20
VK_TAB = 0x09
VK_RETURN = 0x0D
KEYEVENTF_KEYUP = 0x0002


def windows():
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


def click(x, y):
    u.SetCursorPos(int(x), int(y))
    time.sleep(0.25)
    u.mouse_event(0x0002, 0, 0, 0, 0)
    time.sleep(0.07)
    u.mouse_event(0x0004, 0, 0, 0, 0)


def dismiss(dlg):
    """Click the dialog's default button, falling back to SPACE."""
    h, rect = dlg["hwnd"], dlg["rect"]
    # Look for a real Win32 button child first.
    buttons = []

    @ctypes.WINFUNCTYPE(ctypes.c_bool, wt.HWND, wt.LPARAM)
    def cb(ch, lp):
        cls = ctypes.create_unicode_buffer(256)
        u.GetClassNameW(ch, cls, 256)
        ttl = ctypes.create_unicode_buffer(256)
        u.GetWindowTextW(ch, ttl, 256)
        r = wt.RECT()
        u.GetWindowRect(ch, ctypes.byref(r))
        buttons.append((ch, cls.value, ttl.value, (r.left, r.top, r.right, r.bottom)))
        return True

    u.EnumChildWindows(h, cb, 0)
    ok = [b for b in buttons if b[1] == "Button" and b[2].strip().lower() in ("ok", "&ok")]
    if ok:
        b = ok[0]
        click((b[3][0] + b[3][2]) // 2, (b[3][1] + b[3][3]) // 2)
        return "clicked button %r" % b[2]
    u.SetForegroundWindow(h)
    time.sleep(0.3)
    # After Effects 2027 draws its dialogs in an Electron surface that
    # ignores synthetic clicks, so the keyboard is the only way in:
    # TAB moves the focus to the next button, ENTER presses it.
    u.keybd_event(VK_TAB, 0, 0, 0)
    time.sleep(0.1)
    u.keybd_event(VK_TAB, 0, KEYEVENTF_KEYUP, 0)
    time.sleep(0.35)
    u.keybd_event(VK_RETURN, 0, 0, 0)
    time.sleep(0.1)
    u.keybd_event(VK_RETURN, 0, KEYEVENTF_KEYUP, 0)
    return "sent TAB+ENTER"


def main():
    timeout = float(sys.argv[1]) if len(sys.argv) > 1 else 600.0
    t0 = time.time()
    log = []

    def say(m):
        log.append("%7.1fs %s" % (time.time() - t0, m))
        try:
            with open(r"C:\Users\rebui\Desktop\restro-pv-23\.tmp\s1\ae-ready.log", "w",
                      encoding="utf-8") as fh:
                fh.write("\n".join(log))
        except Exception:
            pass

    while time.time() - t0 < timeout:
        wins = windows()
        ae = [w for w in wins if w["cls"].startswith("AE_CApplication")]
        # While the start-up splash is up (its window is titled exactly
        # "Adobe After Effects") After Effects is still loading plugins and
        # fonts. Nothing has to be dismissed then, and the splash's own
        # window would otherwise be mistaken for a modal dialog.
        splash = [w for w in ae if w["title"] == "Adobe After Effects"]
        if splash:
            say("splash up, waiting")
            time.sleep(4)
            continue
        dialogs = [w for w in wins if w["cls"] == "#32770" and w["visible"]]
        for d in dialogs:
            say("dismiss dialog hwnd=%s rect=%s -> %s" % (d["hwnd"], d["rect"], dismiss(d)))
            time.sleep(1.5)
            break
        else:
            if ae:
                w = ae[0]
                if w["visible"] and w["title"]:
                    say("AE ready: hwnd=%s title=%r rect=%s" % (w["hwnd"], w["title"], w["rect"]))
                    say("READY")
                    return 0
                say("AE not ready yet: visible=%s title=%r" % (w["visible"], w["title"]))
        time.sleep(3)
    say("TIMEOUT")
    return 1


if __name__ == "__main__":
    sys.exit(main())
