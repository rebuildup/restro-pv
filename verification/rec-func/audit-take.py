# Audit a recorded take: find the frames where the operation happened and
# where the result landed.
#
#   python audit-take.py <framesdir> [out.txt]
#
# The WGC recorder only emits a frame when the window changes, so the
# frames are compared against each other; a large change in the
# composition area means the viewer repainted, a large change in the
# lower part of the window means the layer list changed.
#
# The output is the evidence the SPEC §5 D asks for: where the command
# ran and where the result appeared.
import glob
import json
import os
import sys

import numpy as np
from PIL import Image

# Regions of the 2568x1448 After Effects window (measured on the real
# machine). They are expressed as fractions of the window so the audit
# survives a different window size.
REGIONS = {
    "viewer": (0.11, 0.05, 0.44, 0.46),    # the composition canvas
    "panel": (0.55, 0.42, 0.99, 0.72),     # the Restro panel buttons
    "timeline": (0.0, 0.44, 0.42, 0.99),   # the layer list
}


def main():
    fdir = sys.argv[1]
    out_path = sys.argv[2] if len(sys.argv) > 2 else None
    files = sorted(glob.glob(os.path.join(fdir, "f*.jpg")))
    ts = json.load(open(os.path.join(fdir, "timestamps.json"), encoding="utf-8"))
    times = ts["times"]
    assert len(files) == len(times), (len(files), len(times))
    unit = ts.get("timespan_unit", "ms")
    scale = 1e7 if unit == "100ns" else 1.0
    t0 = times[0]

    imgs = [np.asarray(Image.open(p).convert("L"), dtype=np.int16) for p in files]
    h, w = imgs[0].shape

    rows = []
    for i in range(1, len(imgs)):
        prev, cur = imgs[i - 1], imgs[i]
        rec = {"frame": i, "t": (times[i] - t0) / scale}
        for name, (fx0, fy0, fx1, fy1) in REGIONS.items():
            x0, y0 = int(fx0 * w), int(fy0 * h)
            x1, y1 = int(fx1 * w), int(fy1 * h)
            diff = np.abs(cur[y0:y1, x0:x1].astype(np.int32) -
                          prev[y0:y1, x0:x1].astype(np.int32))
            rec[name] = int(diff.sum() // 1000)
        rec["total"] = int(np.abs(cur.astype(np.int32) - prev.astype(np.int32)).sum() // 1000)
        rows.append(rec)

    total_span = (times[-1] - t0) / scale
    print("frames=%d span=%.2fs resolution=%dx%d unit=%s"
          % (len(files), total_span, w, h, unit))
    print()
    print("top changes (total pixel difference):")
    for r in sorted(rows, key=lambda r: -r["total"])[:12]:
        print("  f%03d t=%6.2fs  total=%8d  viewer=%8d  panel=%7d  timeline=%8d"
              % (r["frame"], r["t"], r["total"], r["viewer"], r["panel"], r["timeline"]))
    print()
    print("viewer repaints:")
    for r in rows:
        if r["viewer"] > 20000:
            print("  f%03d t=%6.2fs  viewer=%8d" % (r["frame"], r["t"], r["viewer"]))
    print()
    print("layer-list changes:")
    for r in rows:
        if r["timeline"] > 30000:
            print("  f%03d t=%6.2fs  timeline=%8d" % (r["frame"], r["t"], r["timeline"]))

    if out_path:
        with open(out_path, "w", encoding="utf-8") as fh:
            fh.write("frames=%d span=%.2fs resolution=%dx%d unit=%s\n"
                     % (len(files), total_span, w, h, unit))
            for r in rows:
                fh.write("f%03d t=%6.3f total=%8d viewer=%8d panel=%7d timeline=%8d\n"
                         % (r["frame"], r["t"], r["total"], r["viewer"], r["panel"],
                            r["timeline"]))
        print("\nwrote " + out_path)


if __name__ == "__main__":
    main()
