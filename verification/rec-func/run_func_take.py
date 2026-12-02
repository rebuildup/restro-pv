# REC-FUNC take driver: records one take per plugin function.
#
#   python run_func_take.py <mode> <outdir> [seconds]
#
#     mode     decompose | merge | refine | animate | panel
#     outdir   where the WGC frame sequence is written (e.g. D:\pv-tmp\rec-func\merge)
#     seconds  recording length (default 20)
#
# The pipeline follows the proven REC-D one (verification/rec-d/):
#
#   1. write the mode and run tools/capture/rec-func-prep.jsx in the live
#      After Effects instance. The script builds the state for the take
#      and then WAITS on a gate file, so the plugin's own command runs
#      while the camera is rolling,
#   2. grab a still and MEASURE the screen: the #f7f7f7 composition area
#      gives the comp->screen mapping, the bright blobs of the Restro
#      panel give the three button positions,
#   3. record the AE window with Windows Graphics Capture,
#   4. open the gate, let the command run, hold the result,
#   5. encode the change-driven frames into a fixed 24 fps H.264 file.
#
# Run this from the interactive Windows session (see tools/capture/s1.py).
import ctypes
import ctypes.wintypes as wt
import json
import os
import subprocess
import sys
import time

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REC_D = os.path.join(os.path.dirname(HERE), "rec-d")
ROOT = r"C:\Users\rebui\Desktop\restro-pv-23"
AE_EXE = r"D:\4_apps\adobe\Adobe After Effects 2027\Support Files\AfterFX.exe"
PREP_JSX = os.path.join(ROOT, "tools", "capture", "rec-func-build.jsx")
OP_JSX = os.path.join(ROOT, "tools", "capture", "rec-func-op.jsx")
OPEN_JSX = os.path.join(ROOT, "tools", "capture", "rec-open.jsx")
TAKE_AEP = os.path.join(ROOT, "verification", "rec-func", "REC-FUNC.aep")
FUNC_DIR = os.path.join(ROOT, ".tmp", "rec-func")
MODE_FILE = os.path.join(FUNC_DIR, "mode.txt")
GO_FILE = os.path.join(FUNC_DIR, "go")
READY_FILE = os.path.join(FUNC_DIR, "op-ready")
DONE_FILE = os.path.join(FUNC_DIR, "op-done")
PREP_JSON = os.path.join(FUNC_DIR, "prep.json")

u = ctypes.windll.user32
k32 = ctypes.windll.kernel32


# --------------------------------------------------------------------------
# input helpers

def cursor_pos():
    p = wt.POINT()
    u.GetCursorPos(ctypes.byref(p))
    return (p.x, p.y)


def move_to(x, y, dur=0.6, hz=60):
    sx, sy = cursor_pos()
    steps = max(2, int(dur * hz))
    for i in range(1, steps + 1):
        t = i / steps
        e = t * t * (3 - 2 * t)
        u.SetCursorPos(int(sx + (x - sx) * e), int(sy + (y - sy) * e))
        time.sleep(dur / steps)


def click(x, y, settle=0.18, shift=False):
    move_to(x, y, 0.25)
    time.sleep(settle)
    if shift:
        u.keybd_event(0x10, 0, 0, 0)
    u.mouse_event(0x0002, 0, 0, 0, 0)
    time.sleep(0.07)
    u.mouse_event(0x0004, 0, 0, 0, 0)
    if shift:
        time.sleep(0.05)
        u.keybd_event(0x10, 0, 2, 0)


def drag(x1, y1, x2, y2, dur=1.1):
    move_to(x1, y1, 0.35)
    time.sleep(0.15)
    u.mouse_event(0x0002, 0, 0, 0, 0)
    steps = max(6, int(dur * 60))
    sx, sy = cursor_pos()
    for i in range(1, steps + 1):
        t = i / steps
        e = t * t * (3 - 2 * t)
        u.SetCursorPos(int(sx + (x2 - sx) * e), int(sy + (y2 - sy) * e))
        time.sleep(dur / steps)
    time.sleep(0.12)
    u.mouse_event(0x0004, 0, 0, 0, 0)


def key(vk):
    u.keybd_event(vk, 0, 0, 0)
    time.sleep(0.08)
    u.keybd_event(vk, 0, 2, 0)


def find_ae_window():
    found = []

    @ctypes.WINFUNCTYPE(ctypes.c_bool, wt.HWND, wt.LPARAM)
    def cb(hwnd, lparam):
        cls = ctypes.create_unicode_buffer(256)
        u.GetClassNameW(hwnd, cls, 256)
        if cls.value.startswith("AE_CApplication"):
            r = wt.RECT()
            u.GetWindowRect(hwnd, ctypes.byref(r))
            found.append((hwnd, (r.left, r.top, r.right, r.bottom)))
        return True

    u.EnumWindows(cb, 0)
    return found


def force_foreground(hwnd):
    """Bring a window to the front despite Windows' foreground lock."""
    if not hwnd:
        return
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


# --------------------------------------------------------------------------
# measurement

def measure_screen(shot_path, ae_rect):
    """Return (canvas_box, buttons) measured from a still of the AE window.

    canvas_box is the #f7f7f7 composition area in VIRTUAL coordinates:
    (x0, y0, w, h) of the 1280x720 composition.
    buttons is the list of the three Restro panel icons, left to right.

    After Effects 2027 lays the Restro panel out as a ROW of three large
    buttons (Decompose / Merge / Refine) at the bottom right of the
    workspace, each with its caption underneath, so the icons are found
    as bright, icon-sized blobs in the lower right of the window.
    """
    img = np.asarray(Image.open(shot_path).convert("RGB")).astype(int)
    h, w = img.shape[:2]
    ax, ay = ae_rect[0], ae_rect[1]

    # --- composition canvas: the largest area of the #f7f7f7 background ---
    near = (np.abs(img[:, :, 0] - 247) < 6) & (np.abs(img[:, :, 1] - 247) < 6) & \
           (np.abs(img[:, :, 2] - 247) < 6)
    rows = np.where(near.sum(axis=1) > 300)[0]
    cols = np.where(near.sum(axis=0) > 200)[0]
    canvas = None
    if len(rows) and len(cols):
        y0, y1 = int(rows.min()), int(rows.max())
        x0, x1 = int(cols.min()), int(cols.max())
        canvas = (ax + x0, ay + y0, x1 - x0 + 1, y1 - y0 + 1)

    # --- Restro panel icons: bright, icon-sized blobs in the lower right ---
    import cv2

    x_from = int(w * 0.45)
    y_from = int(h * 0.35)
    reg = img[y_from:h - 40, x_from:w - 30]
    mask = (reg.min(axis=2) > 185).astype(np.uint8)
    n, labels, stats, cents = cv2.connectedComponentsWithStats(mask, 8)
    icons = []
    for i in range(1, n):
        x, y, bw, bh, area = stats[i]
        if 18 <= bw <= 80 and 22 <= bh <= 80 and area >= 120:
            icons.append((x + x_from, y + y_from, bw, bh,
                          cents[i][0] + x_from, cents[i][1] + y_from))
    buttons = []
    if len(icons) >= 3:
        icons.sort(key=lambda b: (round(b[5] / 25), b[4]))
        rows_found = []
        for b in icons:
            placed = False
            for r in rows_found:
                if abs(r[0][5] - b[5]) < 30:
                    r.append(b)
                    placed = True
                    break
            if not placed:
                rows_found.append([b])
        rows_found.sort(key=len, reverse=True)
        best = sorted(rows_found[0], key=lambda b: b[4])
        buttons = [(ax + int(b[4]), ay + int(b[5])) for b in best[:3]]
    return canvas, buttons


def comp_to_screen(canvas, cx, cy):
    x0, y0, w, h = canvas
    return (x0 + cx * w / 1280.0, y0 + cy * h / 720.0)


# --------------------------------------------------------------------------

def run_jsx(path, timeout=180, marker=None):
    """Run a JSX and wait for its marker file.

    The capture scripts write their own marker (".tmp/rec-func/prep.json.done"
    and ".tmp/rec-func/op.json.done"), not "<script>.done", so the marker is
    given explicitly.
    """
    done = marker or (path + ".done")
    try:
        os.remove(done)
    except OSError:
        pass
    subprocess.Popen([AE_EXE, "-r", path])
    t0 = time.time()
    while time.time() - t0 < timeout:
        if os.path.exists(done):
            time.sleep(0.6)
            return True
        time.sleep(0.3)
    return False


def start_jsx(path):
    """Start a JSX without waiting for it: the prep script parks itself on
    the gate and only writes its .done marker after the operation."""
    try:
        os.remove(path + ".done")
    except OSError:
        pass
    subprocess.Popen([AE_EXE, "-r", path])


def main():
    mode = sys.argv[1]
    outdir = sys.argv[2]
    seconds = float(sys.argv[3]) if len(sys.argv) > 3 else 20.0
    os.makedirs(outdir, exist_ok=True)
    os.makedirs(FUNC_DIR, exist_ok=True)

    with open(MODE_FILE, "w", encoding="utf-8") as fh:
        fh.write(mode)
    for f in (GO_FILE, READY_FILE, DONE_FILE, PREP_JSON + ".done"):
        try:
            os.remove(f)
        except OSError:
            pass

    wins = find_ae_window()
    if not wins:
        print("NO_AE_WINDOW")
        return 2
    hwnd, ae_rect = wins[0]
    print("AE hwnd", hwnd, "rect", ae_rect)
    force_foreground(hwnd)
    time.sleep(0.6)

    # 1. build the state (the script saves the project)
    t0 = time.time()
    print("running the build script...")
    sys.stdout.flush()
    if not run_jsx(PREP_JSX, timeout=300,
                   marker=os.path.join(FUNC_DIR, "prep.json.done")):
        print("ABORT: the build script did not finish")
        return 3
    print("build script done in %.1fs" % (time.time() - t0))
    time.sleep(1.0)

    # 1b. bring the workspace back: opening the saved project in its own
    # script run is what takes After Effects off its Home screen.
    with open(os.path.join(FUNC_DIR, "open-path.txt"), "w", encoding="utf-8") as fh:
        fh.write(TAKE_AEP.replace("\\", "/"))
    print("opening the take project...")
    sys.stdout.flush()
    open_marker = os.path.join(FUNC_DIR, "open-result.txt")
    open_ok = run_jsx(OPEN_JSX, timeout=180, marker=open_marker)
    open_result = ""
    if os.path.exists(open_marker):
        try:
            open_result = open(open_marker, encoding="utf-8").read()[:200]
        except OSError:
            pass
    print("project open ok=%s result=%r" % (open_ok, open_result))
    time.sleep(4.0)
    print("project opened")
    prep = {}
    if os.path.exists(PREP_JSON):
        prep = json.load(open(PREP_JSON, encoding="utf-8"))
    print("prep:", json.dumps(prep, ensure_ascii=False)[:400])

    # 2. measure the screen
    shot = os.path.join(outdir, "pre-take.png")
    subprocess.run([sys.executable, os.path.join(REC_D, "ae-shot.py"), shot, "ae"], check=True)
    canvas, buttons = measure_screen(shot, ae_rect)
    if len(buttons) < 3:
        # The plugin's "Restro" command TOGGLES its panel, so the prep
        # script may have hidden it. Turn it on and measure again.
        print("no Restro buttons in frame - toggling the panel")
        toggle = os.path.join(ROOT, "tools", "capture", "rec-panel-toggle.jsx")
        run_jsx(toggle, timeout=90)
        time.sleep(2.0)
        subprocess.run([sys.executable, os.path.join(REC_D, "ae-shot.py"), shot, "ae"], check=True)
        canvas, buttons = measure_screen(shot, ae_rect)
    print("canvas", canvas)
    print("panel buttons", buttons)
    if not canvas:
        print("ABORT: no composition canvas found")
        return 3
    if len(buttons) < 3:
        # The bright-blob detector is only a framing aid: the operation
        # itself is driven by rec-func-op.jsx through app.executeCommand,
        # and the panel take still records whatever the toggle opened.
        # Abort only when the canvas itself is missing.
        print("WARNING: panel buttons not measured; recording without button framing")

    # 3. record
    rec = subprocess.Popen([sys.executable, os.path.join(REC_D, "wgc-rec2.py"),
                            str(hwnd), str(seconds), outdir])
    time.sleep(2.5)

    # 3b. start the operation script and wait until it is parked on the gate
    start_jsx(OP_JSX)
    t_ready = time.time()
    while not os.path.exists(READY_FILE) and time.time() - t_ready < 120:
        time.sleep(0.4)
    if not os.path.exists(READY_FILE):
        print("ABORT: the operation script never parked on the gate")
        rec.wait()
        return 3
    time.sleep(0.8)

    if mode == "clicktest":
        # Does a synthetic click on the native ScriptUI panel button fire
        # the plugin? The prep script polls the timeline for the STROKE_*
        # layers and writes DONE_FILE when they appear.
        if not buttons:
            print("ABORT: no panel button measured")
            return 3
        btn = buttons[0]
        print("clicking Decompose at", btn)
        click(btn[0], btn[1])
        t_op = time.time()
        while not os.path.exists(DONE_FILE) and time.time() - t_op < 45:
            time.sleep(0.2)
        print("click test finished at t=%.2f" % (time.time() - t0))
        if os.path.exists(DONE_FILE):
            print("RESULT:", open(DONE_FILE, encoding="utf-8").read()[:200])
        while time.time() - t0 < seconds - 1.0:
            time.sleep(0.3)
        rec.wait()
        return 0

    # 4. open the gate: the plugin's own command runs now
    t_click = time.time()
    with open(GO_FILE, "w", encoding="utf-8") as fh:
        fh.write("go")
    print("gate opened at t=%.2f" % (time.time() - t0))

    # the cursor rests over the composition, then over the panel, so the
    # panel and its captions are in frame for the whole take
    if buttons:
        move_to(buttons[0][0], buttons[0][1], 1.0)

    # wait for the operation to finish
    t_op = time.time()
    while not os.path.exists(DONE_FILE) and time.time() - t_op < 60:
        time.sleep(0.2)
    print("operation done at t=%.2f" % (time.time() - t0))
    if os.path.exists(DONE_FILE):
        try:
            print("reply:", open(DONE_FILE, encoding="utf-8").read()[:300])
        except OSError:
            pass

    # 5. hold the result
    while time.time() - t0 < seconds - 1.0:
        time.sleep(0.3)
    rec.wait()
    ts = json.load(open(os.path.join(outdir, "timestamps.json"), encoding="utf-8"))
    print("frames", ts["count"], "unit", ts["timespan_unit"])

    # 6. encode to a fixed 24 fps H.264 file
    out_mp4 = os.path.join(outdir, "take.mp4")
    subprocess.run([sys.executable, os.path.join(REC_D, "encode-take.py"),
                    outdir, out_mp4, "0", "24",
                    str(ae_rect[2] - ae_rect[0]), str(ae_rect[3] - ae_rect[1])], check=True)
    print("wrote", out_mp4)
    return 0


if __name__ == "__main__":
    sys.exit(main())
