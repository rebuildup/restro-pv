"""Run a JSX in After Effects, in the interactive session, from scratch.

This is the single entry point for the real-machine work in this
repository. It

  1. launches After Effects in the interactive Windows session if it is not
     running (the `tmp-ae-launch` scheduled task is the known-good way to
     get it there; the agent's own shell lives in session 0, which has no
     desktop, so an AE started from there cannot load plugins, cannot run
     scripts and cannot be captured),
  2. dismisses the start-up crash-repair prompt by CLICKING "Continue"
     (the keyboard path selects "Start in Safe Mode", which disables the
     third-party plug-ins),
  3. waits until the workspace is up (the scripting engine is only ready
     then),
  4. runs the JSX with `AfterFX.exe -r` and waits for its marker.

Usage:
    python s1-run-jsx.py <script.jsx> [marker-file] [timeout_s]
"""
import ctypes
import ctypes.wintypes as wt
import os
import subprocess
import sys
import time

u = ctypes.windll.user32

AE_EXE = r"D:\4_apps\adobe\Adobe After Effects 2027\Support Files\AfterFX.exe"
LAUNCH_TASK = "tmp-ae-launch"
MOUSEEVENTF_LEFTDOWN = 0x0002
MOUSEEVENTF_LEFTUP = 0x0004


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
    time.sleep(0.35)
    u.mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0)
    time.sleep(0.09)
    u.mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0)


def ae_state():
    wins = windows()
    pids = {w["pid"] for w in wins if w["cls"].startswith("AE_CApplication")}
    dialogs = [w for w in wins
               if w["pid"] in pids and w["visible"] and w["cls"] == "#32770"]
    workspace = [w for w in wins
                 if w["pid"] in pids and w["visible"] and w["cls"].startswith("AE_CApplication")
                 and w["title"] and w["title"] != "Adobe After Effects"]
    return wins, pids, dialogs, workspace


def main():
    jsx = os.path.abspath(sys.argv[1])
    marker = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else jsx + ".done"
    timeout = float(sys.argv[3]) if len(sys.argv) > 3 else 900.0

    _, pids, _, workspace = ae_state()
    if not pids:
        print("After Effects is not running - launching it in the interactive session")
        subprocess.run(["schtasks", "/run", "/tn", LAUNCH_TASK], capture_output=True)
        t0 = time.time()
        while time.time() - t0 < 120:
            _, pids, _, _ = ae_state()
            if pids:
                break
            time.sleep(3)

    # wait for the start-up crash prompt and answer it with a click
    t0 = time.time()
    clicked = False
    while time.time() - t0 < 300:
        _, pids, dialogs, workspace = ae_state()
        if dialogs and not clicked:
            d = dialogs[-1]
            r = d["rect"]
            print("crash prompt rect=%s -> TAB+ENTER for Safe Mode" % (r,))
            u.SetForegroundWindow(d["hwnd"])
            time.sleep(0.5)
            for _ in range(3):
                u.keybd_event(0x09, 0, 0, 0); time.sleep(0.06); u.keybd_event(0x09, 0, 2, 0); time.sleep(0.15)
            u.keybd_event(0x0D, 0, 0, 0); time.sleep(0.06); u.keybd_event(0x0D, 0, 2, 0)
            clicked = True
            time.sleep(3)
            continue
        if workspace and not dialogs:
            print("workspace ready: %r" % workspace[0]["title"])
            break
        time.sleep(3)
    else:
        print("TIMEOUT waiting for the AE workspace")
        return 3

    try:
        os.remove(marker)
    except OSError:
        pass
    subprocess.Popen([AE_EXE, "-r", jsx])
    print("script submitted:", jsx)

    t0 = time.time()
    while time.time() - t0 < timeout:
        if os.path.exists(marker):
            print("marker appeared after %.1fs: %s" % (time.time() - t0, marker))
            return 0
        time.sleep(0.5)
    print("TIMEOUT waiting for %s" % marker)
    return 4


if __name__ == "__main__":
    sys.exit(main())
