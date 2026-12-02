"""Record every plugin-function take, in the interactive Windows session.

    python s1-run-takes.py [modes...]

This is the whole recording pipeline in one process, because After Effects
only accepts one script at a time and only in the session that owns a
desktop:

  1. make sure After Effects runs in the interactive session (launch it
     with the `tmp-ae-launch` scheduled task), dismiss the start-up
     crash-repair prompt by CLICKING "Continue" (the keyboard path picks
     "Start in Safe Mode", which disables Ae_Restro), and wait for the
     workspace,
  2. for every mode: run tools/capture/rec-func-prep.jsx, which builds the
     state for the take and parks on a gate file,
  3. start the Windows Graphics Capture of the AE window, open the gate so
     the plugin's own command runs while the camera rolls, hold the
     result, stop the capture,
  4. encode the change-driven frames into a fixed 24 fps H.264 file and
     copy it into assets/rec/.

The frame sequences stay on the machine (D:\\pv-tmp\\rec-func\\<mode>).
"""
import builtins
import ctypes
import ctypes.wintypes as wt
import os
import shutil
import subprocess
import sys
import time

ROOT = r"C:\Users\rebui\Desktop\restro-pv-23"
DRIVER = os.path.join(ROOT, "verification", "rec-func", "run_func_take.py")
OUTROOT = r"D:\pv-tmp\rec-func"
ASSETS = os.path.join(ROOT, "assets", "rec")
LAUNCH_TASK = "tmp-ae-launch"
AE_EXE = r"D:\4_apps\adobe\Adobe After Effects 2027\Support Files\AfterFX.exe"

MODES = ["merge", "refine", "animate", "decompose", "panel"]
SECONDS = 20.0
ASSET_NAMES = {
    "decompose": "ae-decompose-take2.mp4",
    "merge": "ae-merge-ui.mp4",
    "refine": "ae-refine-ui.mp4",
    "animate": "ae-stroke-edit-ui.mp4",
    "panel": "ae-panel-ui.mp4",
}

u = ctypes.windll.user32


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
        out.append({"hwnd": h, "pid": pid.value, "cls": cls.value, "title": ttl.value,
                    "rect": (r.left, r.top, r.right, r.bottom),
                    "visible": bool(u.IsWindowVisible(h))})
        return True

    u.EnumWindows(cb, 0)
    return out


def click(x, y):
    u.SetCursorPos(int(x), int(y))
    time.sleep(0.35)
    u.mouse_event(0x0002, 0, 0, 0, 0)
    time.sleep(0.09)
    u.mouse_event(0x0004, 0, 0, 0, 0)


def ae_state():
    wins = windows()
    pids = {w["pid"] for w in wins if w["cls"].startswith("AE_CApplication")}
    dialogs = [w for w in wins if w["pid"] in pids and w["visible"] and w["cls"] == "#32770"]
    workspace = [w for w in wins
                 if w["pid"] in pids and w["visible"]
                 and w["cls"].startswith("AE_CApplication")
                 and w["title"] and w["title"] != "Adobe After Effects"]
    return pids, dialogs, workspace


def bootstrap_ae():
    """After Effects up, in the interactive session, with the workspace ready."""
    pids, dialogs, workspace = ae_state()
    if not pids:
        print("AE not running - launching it in the interactive session")
        subprocess.run(["schtasks", "/run", "/tn", LAUNCH_TASK], capture_output=True)
        t0 = time.time()
        while time.time() - t0 < 180:
            pids, dialogs, workspace = ae_state()
            if pids:
                break
            time.sleep(3)
    clicked = False
    t0 = time.time()
    while time.time() - t0 < 420:
        pids, dialogs, workspace = ae_state()
        if dialogs and not clicked:
            d = dialogs[-1]
            r = d["rect"]
            x, y = r[2] - 55, r[3] - 53
            print("crash prompt rect=%s -> click Continue at %s" % (r, (x, y)))
            click(x, y)
            clicked = True
            time.sleep(3)
            continue
        if workspace and not dialogs:
            print("workspace ready: %r" % workspace[0]["title"])
            return True
        time.sleep(3)
    print("could not bring the AE workspace up")
    return False


def main():
    modes = sys.argv[1:] or MODES
    log_path = os.path.join(ROOT, ".tmp", "s1", "takes.log")
    done_path = log_path + ".done"
    try:
        os.remove(done_path)
    except OSError:
        pass
    try:
        os.remove(log_path)
    except OSError:
        pass
    real_print = builtins.print

    def print(*a, **k):  # noqa: A001 - keep the log file and the console in sync
        real_print(*a, **k)
        try:
            with open(log_path, "a", encoding="utf-8") as fh:
                fh.write(" ".join(str(x) for x in a) + "\n")
        except Exception:
            pass
    os.makedirs(OUTROOT, exist_ok=True)
    os.makedirs(ASSETS, exist_ok=True)
    if not bootstrap_ae():
        return 2
    results = []
    for mode in modes:
        outdir = os.path.join(OUTROOT, mode)
        shutil.rmtree(outdir, ignore_errors=True)
        os.makedirs(outdir, exist_ok=True)
        print("=" * 64)
        print("TAKE", mode, "->", outdir)
        print("=" * 64)
        t0 = time.time()
        env = dict(os.environ)
        env["PYTHONUNBUFFERED"] = "1"
        rc = subprocess.run([sys.executable, DRIVER, mode, outdir, str(SECONDS)],
                            env=env).returncode
        print("take %s rc=%s in %.1fs" % (mode, rc, time.time() - t0))
        mp4 = os.path.join(outdir, "take.mp4")
        if os.path.exists(mp4):
            dest = os.path.join(ASSETS, ASSET_NAMES.get(mode, "ae-%s-ui.mp4" % mode))
            shutil.copyfile(mp4, dest)
            print("copied to", dest, os.path.getsize(dest), "bytes")
            results.append((mode, rc, dest))
        else:
            print("NO MP4 for", mode)
            results.append((mode, rc, None))
    print()
    print("SUMMARY")
    for mode, rc, dest in results:
        print("  %-10s rc=%s %s" % (mode, rc, dest or "-"))
    try:
        with open(done_path, "w", encoding="utf-8") as fh:
            fh.write("done")
    except Exception:
        pass


if __name__ == "__main__":
    sys.exit(main())
