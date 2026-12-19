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


def child_windows(parent):
    """Child windows of `parent`, with class, text and rect."""
    out = []

    @ctypes.WINFUNCTYPE(ctypes.c_bool, wt.HWND, wt.LPARAM)
    def cb(h, l):
        cls = ctypes.create_unicode_buffer(256)
        u.GetClassNameW(h, cls, 256)
        ttl = ctypes.create_unicode_buffer(512)
        u.GetWindowTextW(h, ttl, 512)
        r = wt.RECT()
        u.GetWindowRect(h, ctypes.byref(r))
        out.append({
            "hwnd": h, "cls": cls.value, "title": ttl.value,
            "rect": (r.left, r.top, r.right, r.bottom),
            "visible": bool(u.IsWindowVisible(h)),
        })
        return True

    u.EnumChildWindows(parent, cb, 0)
    return out


def dismiss_crash_prompt(dlg):
    """Answer AE's 'Crash Repair Options' dialog with Continue.

    The dialog is a '#32770' owned by the AE process whose buttons are
    AE's own 'DroverLord' widgets, not standard Win32 buttons, so the
    control tree carries no button captions and the button can only be
    found by LOOKING at it. It is also wider than the monitor edge it
    spawns on, so the button is clipped off-screen until the dialog is
    moved back onto the visible area.

    The old behaviour clicked a fixed offset from the dialog's
    bottom-right corner; with the dialog clipped that click landed
    outside the button and the workspace never came up (the run timed
    out with 'After Effects is not running' even though AE was running
    with this prompt on screen).

    So: move the dialog so it fits, capture it, and click the button
    whose caption reads 'Continue'.
    """
    dlg_hwnd = dlg["hwnd"]
    rect = dlg["rect"]
    width = rect[2] - rect[0]
    height = rect[3] - rect[1]
    # park it inside the primary monitor's visible area
    u.SetWindowPos(wt.HWND(dlg_hwnd), None, 200, 400, width, height, 0x0040)
    time.sleep(1.0)

    shot = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                        "..", "..", ".tmp", "crash-prompt.png")
    try:
        capture_screen_rect(150, 350, width + 100, height + 120, shot)
    except Exception:
        shot = None

    target = find_continue_button(shot, 200, 400)
    if target is None:
        # fall back to the old fixed offset
        target = (rect[2] - 55, rect[3] - 53)
    print("crash prompt: clicking Continue at %r" % (target,))
    click(target[0], target[1])


def capture_screen_rect(x, y, w, h, path):
    """Capture a screen region to a PNG (no PIL: write a BMP by hand)."""
    import struct
    gdi = ctypes.windll.gdi32
    hdc = u.GetDC(0)
    mem = gdi.CreateCompatibleDC(hdc)
    bmp = gdi.CreateCompatibleBitmap(hdc, w, h)
    gdi.SelectObject(mem, bmp)
    gdi.BitBlt(mem, 0, 0, w, h, hdc, x, y, 0x00CC0020)
    class BITMAPINFOHEADER(ctypes.Structure):
        _fields_ = [
            ("biSize", ctypes.c_uint32), ("biWidth", ctypes.c_int32),
            ("biHeight", ctypes.c_int32), ("biPlanes", ctypes.c_uint16),
            ("biBitCount", ctypes.c_uint16), ("biCompression", ctypes.c_uint32),
            ("biSizeImage", ctypes.c_uint32), ("biXPelsPerMeter", ctypes.c_int32),
            ("biYPelsPerMeter", ctypes.c_int32), ("biClrUsed", ctypes.c_uint32),
            ("biClrImportant", ctypes.c_uint32),
        ]

    class BITMAPINFO(ctypes.Structure):
        _fields_ = [("bmiHeader", BITMAPINFOHEADER),
                    ("bmiColors", ctypes.c_uint32 * 3)]

    bi = BITMAPINFO()
    bi.bmiHeader.biSize = ctypes.sizeof(BITMAPINFOHEADER)
    bi.bmiHeader.biWidth = w
    bi.bmiHeader.biHeight = -h
    bi.bmiHeader.biPlanes = 1
    bi.bmiHeader.biBitCount = 32
    bi.bmiHeader.biCompression = 0
    buf = ctypes.create_string_buffer(w * h * 4)
    gdi.GetDIBits(mem, bmp, 0, h, buf, ctypes.byref(bi), 0)
    gdi.DeleteObject(bmp)
    gdi.DeleteDC(mem)
    u.ReleaseDC(0, hdc)
    rows = []
    for y in range(h):
        row = buf[y * w * 4:(y + 1) * w * 4]
        rows.append(row)
    # BMP rows are bottom-up and BGR
    out = bytearray()
    for row in reversed(rows):
        out += bytes(row)
    hdr = struct.pack("<2sIHHI", b"BM", 14 + 40 + len(out), 0, 0, 54)
    hdr += struct.pack("<IiiHHIIiiII", 40, w, h, 1, 32, 0, len(out),
                       2835, 2835, 0, 0)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(hdr + bytes(out))
    return path


def find_continue_button(shot, origin_x, origin_y):
    """Locate the 'Continue' button in the captured dialog.

    The caption cannot be read from the control tree (AE draws its own
    widgets), so the button is found by its look: it is the RIGHTMOST
    outlined capsule in the button row near the dialog's bottom. The
    row is the run of bright pixels at the dialog's bottom edge; the
    rightmost such capsule is 'Continue'.
    """
    if not shot or not os.path.exists(shot):
        return None
    try:
        import zlib
        with open(shot, "rb") as f:
            data = f.read()
    except Exception:
        return None
    # minimal BMP reader (32bpp, bottom-up)
    import struct
    if data[:2] != b"BM":
        return None
    off = struct.unpack("<I", data[10:14])[0]
    hdr_size = struct.unpack("<I", data[14:18])[0]
    w = struct.unpack("<i", data[18:22])[0]
    h = struct.unpack("<i", data[22:26])[0]
    bpp = struct.unpack("<H", data[28:30])[0]
    if bpp != 32:
        return None
    row_bytes = w * 4
    # convert to top-down rows
    def px(x, y):
        yy = h - 1 - y
        p = off + yy * row_bytes + x * 4
        b, g, r = data[p], data[p + 1], data[p + 2]
        return (r + g + b) / 3.0
    # the button row sits in the lower third of the dialog
    y0 = int(h * 0.62)
    y1 = int(h * 0.92)
    best = None
    for y in range(y0, y1):
        x = 0
        while x < w:
            if px(x, y) > 150:
                x0 = x
                while x < w and px(x, y) > 150:
                    x += 1
                x1 = x
                if x1 - x0 > 30:
                    if best is None or x1 > best[1]:
                        best = (x0, x1)
            else:
                x += 1
    if best is None:
        return None
    cx = (best[0] + best[1]) / 2
    # find the vertical extent of that capsule at its centre column
    cy = y0
    for y in range(y0, y1):
        if px(int(cx), y) > 150:
            cy = y
            break
    return (origin_x + cx, origin_y + cy)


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
            print("crash prompt rect=%s" % (d["rect"],))
            dismiss_crash_prompt(d)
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
