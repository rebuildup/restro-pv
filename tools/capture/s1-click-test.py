"""Decisive test: does a synthetic mouse click fire the Restro panel?

After Effects 2027 draws most of its UI in an Electron surface that
ignores synthetic mouse events, while native ScriptUI panels accept them.
The Restro panel is ScriptUI, so a click on its Decompose button may
still work - this test proves it instead of assuming.

Steps
  1. run tools/capture/rec-func-prep.jsx in mode "decompose" (a comp with
     one text layer, the panel open),
  2. measure the panel buttons from a fresh still,
  3. click the Decompose button,
  4. wait, then ask After Effects for the comp's layer list.

A click that works shows up as STROKE_* layers in step 4.

Usage: python s1-click-test.py
"""
import json
import os
import subprocess
import sys
import time

import numpy as np
from PIL import Image

ROOT = r"C:\Users\rebui\Desktop\restro-pv-23"
AE_EXE = r"D:\4_apps\adobe\Adobe After Effects 2027\Support Files\AfterFX.exe"
PREP_JSX = os.path.join(ROOT, "tools", "capture", "rec-func-prep.jsx")
LAYERS_JSX = os.path.join(ROOT, "tools", "capture", "rec-layers.jsx")
MODE_FILE = os.path.join(ROOT, ".tmp", "rec-func", "mode.txt")
PREP_JSON = os.path.join(ROOT, ".tmp", "rec-func", "prep.json")
LAYERS_TXT = os.path.join(ROOT, ".tmp", "rec-func", "layers.txt")
SHOT = os.path.join(ROOT, ".tmp", "s1", "click-test.png")

sys.path.insert(0, os.path.join(ROOT, "verification", "rec-func"))
import run_func_take as R  # noqa: E402


def run_jsx(path, timeout=180):
    done = path + ".done"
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


def main():
    os.makedirs(os.path.dirname(MODE_FILE), exist_ok=True)
    with open(MODE_FILE, "w", encoding="utf-8") as fh:
        fh.write("decompose")
    try:
        os.remove(PREP_JSON + ".done")
    except OSError:
        pass

    print("prep...", run_jsx(PREP_JSX))
    time.sleep(1.5)
    if os.path.exists(PREP_JSON):
        print("prep:", open(PREP_JSON, encoding="utf-8").read()[:300])

    wins = R.find_ae_window()
    if not wins:
        print("NO_AE_WINDOW")
        return 2
    hwnd, ae_rect = wins[0]
    print("AE hwnd", hwnd, "rect", ae_rect)
    R.force_foreground(hwnd)
    time.sleep(0.5)

    subprocess.run([sys.executable,
                    os.path.join(ROOT, "verification", "rec-d", "ae-shot.py"), SHOT, "ae"],
                   check=True)
    canvas, buttons = R.measure_screen(SHOT, ae_rect)
    print("canvas", canvas)
    print("buttons", buttons)
    if len(buttons) < 3:
        print("ABORT: fewer than three buttons found")
        return 3

    btn = buttons[0]
    print("clicking Decompose at", btn)
    R.click(btn[0], btn[1])
    time.sleep(6.0)

    try:
        os.remove(LAYERS_TXT + ".done")
    except OSError:
        pass
    print("layers...", run_jsx(LAYERS_JSX))
    time.sleep(1.0)
    txt = open(LAYERS_TXT, encoding="utf-8").read() if os.path.exists(LAYERS_TXT) else ""
    print("---- layers ----")
    print(txt)
    strokes = [ln for ln in txt.splitlines() if "STROKE_" in ln]
    if strokes:
        print("RESULT: CLICK WORKS - %d STROKE_* layers appeared" % len(strokes))
        return 0
    print("RESULT: CLICK DID NOT FIRE the panel button")
    return 1


if __name__ == "__main__":
    sys.exit(main())
