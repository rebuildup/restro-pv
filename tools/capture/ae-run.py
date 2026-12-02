"""Run a JSX inside the already-running After Effects and wait for its marker.

Usage: pythonw ae-run.py <script.jsx> [timeout_s]

After Effects is a single-instance application on Windows: starting
`AfterFX.exe -r script.jsx` while an AE instance is already up hands the
script to that instance and the new process exits. This helper does that
and then waits for `<script.jsx>.done`, the marker the repo's capture
scripts write when they finish.

It is meant to be launched with pythonw.exe so that no console window
appears on the recorded desktop.
"""
import os
import subprocess
import sys
import time

AE = r"D:\4_apps\adobe\Adobe After Effects 2027\Support Files\AfterFX.exe"


def main():
    if len(sys.argv) < 2:
        sys.stderr.write("usage: ae-run.py <script.jsx> [timeout_s]\n")
        return 2
    jsx = os.path.abspath(sys.argv[1])
    timeout = float(sys.argv[2]) if len(sys.argv) > 2 else 900.0
    done = jsx + ".done"
    if os.path.exists(done):
        os.remove(done)
    log = jsx + ".runner.log"
    with open(log, "w", encoding="utf-8") as fh:
        fh.write("start %s\n" % time.strftime("%H:%M:%S"))
    subprocess.Popen([AE, "-r", jsx])
    t0 = time.time()
    while time.time() - t0 < timeout:
        if os.path.exists(done):
            with open(log, "a", encoding="utf-8") as fh:
                fh.write("done after %.1fs\n" % (time.time() - t0))
            return 0
        time.sleep(0.5)
    with open(log, "a", encoding="utf-8") as fh:
        fh.write("TIMEOUT after %.1fs\n" % (time.time() - t0))
    return 4


if __name__ == "__main__":
    sys.exit(main())
