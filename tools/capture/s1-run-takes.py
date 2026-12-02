"""Run every function take in one go, from the interactive session.

    python s1-run-takes.py [modes]

Each take is a separate continuous recording of the After Effects window
(verification/rec-func/run_func_take.py): the state is built by
tools/capture/rec-func-prep.jsx, the camera rolls, the plugin's own
command runs on camera through the gate file, the result is held, and the
frames are encoded to a fixed 24 fps H.264 file.

The frames stay on the machine (D:\\pv-tmp\\rec-func\\<mode>); the encoded
mp4 is copied into the repository's assets/rec/ afterwards.

Usage (inside the interactive session):
    python s1-run-takes.py                # all takes
    python s1-run-takes.py merge refine   # only these
"""
import os
import shutil
import subprocess
import sys
import time

ROOT = r"C:\Users\rebui\Desktop\restro-pv-23"
DRIVER = os.path.join(ROOT, "verification", "rec-func", "run_func_take.py")
OUTROOT = r"D:\pv-tmp\rec-func"
ASSETS = os.path.join(ROOT, "assets", "rec")

MODES = ["decompose", "merge", "refine", "animate", "panel"]
SECONDS = 20.0

# The name each take gets in assets/rec/.
ASSET_NAMES = {
    "decompose": "ae-decompose-take2.mp4",
    "merge": "ae-merge-ui.mp4",
    "refine": "ae-refine-ui.mp4",
    "animate": "ae-stroke-edit-ui.mp4",
    "panel": "ae-panel-ui.mp4",
}


def main():
    modes = sys.argv[1:] or MODES
    os.makedirs(OUTROOT, exist_ok=True)
    os.makedirs(ASSETS, exist_ok=True)
    results = []
    for mode in modes:
        outdir = os.path.join(OUTROOT, mode)
        if os.path.isdir(outdir):
            shutil.rmtree(outdir, ignore_errors=True)
        os.makedirs(outdir, exist_ok=True)
        print("=" * 60)
        print("TAKE", mode, "->", outdir)
        print("=" * 60)
        t0 = time.time()
        rc = subprocess.run([sys.executable, DRIVER, mode, outdir, str(SECONDS)]).returncode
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


if __name__ == "__main__":
    main()
