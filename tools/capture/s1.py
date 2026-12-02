"""Run a command inside the interactive Windows session (session 1).

The agent shell lives in session 0 (Services), but After Effects and the
recording harness need the console session: AE must own a real desktop for
the GPU comp viewer and for the Restro ScriptUI panel, and screen capture /
synthetic mouse input only work on the interactive desktop.

This helper registers a throw-away scheduled task with LogonType
InteractiveToken (the same shape as the pre-existing `tmp-ae-launch` task,
which is known to start AE in session 1), runs it, and waits for it to
finish.

    python tools/capture/s1.py <task-name> "<command>" [--timeout 900]

The command runs through a generated .bat so that paths with spaces (the AE
install directory) and output redirection survive; stdout/stderr land in
`.tmp/s1/<task-name>.out` and are printed when the task ends.
"""
import argparse
import csv
import datetime
import io
import os
import subprocess
import sys
import time

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

ROOT = r"C:\Users\rebui\Desktop\restro-pv-23"
WORK = os.path.join(ROOT, ".tmp", "s1")
TASK_PREFIX = "pv-s1-"


def decode(b):
    for enc in ("utf-16-le", "cp932", "utf-8"):
        try:
            return b.decode(enc)
        except UnicodeDecodeError:
            continue
    return b.decode("utf-8", errors="replace")


def run(cmd):
    return subprocess.run(cmd, capture_output=True)


def task_info(name):
    """Return (status, last_result) for a task, or (None, None).

    `schtasks /query /fo LIST /v` prints a fixed field order; the Japanese
    and English field names differ, so the values are taken by position:
    0 = task name, 1 = next run time, 2 = status, 3 = last run time,
    4 = last result.
    """
    r = run(["schtasks", "/query", "/tn", name, "/fo", "LIST", "/v"])
    if r.returncode != 0:
        return None, None
    lines = [ln.strip() for ln in decode(r.stdout).splitlines() if ln.strip()]
    fields = [ln.split(":", 1)[-1].strip() for ln in lines if ":" in ln]
    if not fields:
        return None, None
    # The field names are localised, so the values are matched instead:
    # schtasks reports "Running" / "実行中" while the task is alive and
    # "Ready" / "準備完了" when it is not.
    running = ("running", "実行中")
    for value in fields:
        if value.lower() in running:
            return "Running", ""
    for value in fields:
        if value.lower() in ("ready", "準備完了", "waiting to run", "実行待ち"):
            return "Ready", ""
    return None, None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("name")
    ap.add_argument("command", nargs="?")
    ap.add_argument("--timeout", type=float, default=900.0)
    ap.add_argument("--out", default=None, help="file to receive stdout/stderr")
    ap.add_argument("--wait-file", default=None,
                    help="stop waiting as soon as this file appears")
    ap.add_argument("--keep", action="store_true")
    ap.add_argument("--tr", default=None,
                    help="raw task action (no cmd wrapper). Use this for "
                         "windowless runs (pythonw) and for AE's -r flag.")
    args = ap.parse_args()

    name = TASK_PREFIX + args.name
    os.makedirs(WORK, exist_ok=True)
    out = os.path.abspath(args.out) if args.out else os.path.join(
        WORK, args.name + ".out")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    if os.path.exists(out):
        os.remove(out)

    if args.tr:
        # A raw action: the task runs it directly, so no console window
        # appears on the recorded desktop. A console window sits on top of
        # After Effects and swallows the synthetic clicks.
        when0 = (datetime.datetime.now() + datetime.timedelta(minutes=10)).strftime("%H:%M")
        r0 = run(["schtasks", "/create", "/tn", name, "/tr", args.tr,
                  "/sc", "once", "/st", when0,
                  "/ru", os.environ.get("USERNAME", "basic"), "/it", "/f"])
        if r0.returncode != 0:
            print("CREATE FAILED:", decode(r0.stdout), decode(r0.stderr))
            return 2
        r0 = run(["schtasks", "/run", "/tn", name])
        if r0.returncode != 0:
            print("RUN FAILED:", decode(r0.stdout), decode(r0.stderr))
            return 3
        print("task %s started" % name)
        t0 = time.time()
        while time.time() - t0 < args.timeout:
            if args.wait_file and os.path.exists(args.wait_file):
                print("wait-file appeared: %s" % args.wait_file)
                break
            time.sleep(1.0)
        else:
            print("TIMEOUT after %.0fs" % args.timeout)
        run(["schtasks", "/delete", "/tn", name, "/f"])
        return 0
    else:
        command = args.command
    bat = os.path.join(WORK, args.name + ".bat")
    end = out + ".end"
    if os.path.exists(end):
        os.remove(end)
    with open(bat, "w", encoding="ascii", errors="replace") as fh:
        fh.write("@echo off\r\n")
        fh.write("set PYTHONIOENCODING=utf-8\r\n")
        fh.write('cd /d "%s"\r\n' % ROOT)
        fh.write('%s > "%s" 2>&1\r\n' % (command, out))
        # A sentinel written after the command returns: the redirect file
        # exists from the first millisecond, so its stability cannot be
        # used to detect completion.
        fh.write('echo done > "%s"\r\n' % end)
        fh.write("exit /b %ERRORLEVEL%\r\n")
    tr = bat
    args.end_marker = end

    when = (datetime.datetime.now() + datetime.timedelta(minutes=10)).strftime("%H:%M")
    r = run(["schtasks", "/create", "/tn", name, "/tr", tr,
             "/sc", "once", "/st", when, "/ru", os.environ.get("USERNAME", "basic"),
             "/it", "/f"])
    if r.returncode != 0:
        print("CREATE FAILED:", decode(r.stdout), decode(r.stderr))
        return 2

    r = run(["schtasks", "/run", "/tn", name])
    if r.returncode != 0:
        print("RUN FAILED:", decode(r.stdout), decode(r.stderr))
        return 3
    print("task %s started" % name)

    t0 = time.time()
    settle = 4.0
    last_sig = None
    stable_since = None
    end_marker = getattr(args, "end_marker", None)
    while time.time() - t0 < args.timeout:
        if args.wait_file and os.path.exists(args.wait_file):
            print("wait-file appeared: %s" % args.wait_file)
            break
        if end_marker and os.path.exists(end_marker):
            print("command finished after %.1fs" % (time.time() - t0))
            break
        sig = None
        if os.path.exists(out):
            st = os.stat(out)
            sig = (st.st_size, st.st_mtime)
        if end_marker:
            # A cmd-wrapped run signals its end with a sentinel file; the
            # output file pauses for minutes while After Effects loads, so
            # the output's stability must not be read as completion.
            time.sleep(1.0)
            continue
        if sig is not None and sig[0] > 0 and sig == last_sig:
            if stable_since is None:
                stable_since = time.time()
            elif time.time() - stable_since >= settle:
                print("task output settled after %.1fs" % (time.time() - t0))
                break
        elif sig is None or sig[0] == 0:
            # No (or still empty) output file: the cmd redirect creates the
            # file up front, so an empty file means the command has not
            # written anything yet. Fall back to the task status.
            if not args.wait_file and not end_marker:
                status, result = task_info(name)
                if status and status not in ("Running", "実行中"):
                    print("task status=%s lastResult=%s" % (status, result))
                    break
        else:
            stable_since = None
        last_sig = sig
        time.sleep(1.0)
    else:
        print("TIMEOUT after %.0fs" % args.timeout)
        run(["schtasks", "/end", "/tn", name])

    time.sleep(1.0)
    if os.path.exists(out):
        with open(out, "r", encoding="utf-8", errors="replace") as fh:
            sys.stdout.write(fh.read())
        print("--- (output above; raw in %s) ---" % out)
    if not args.keep:
        run(["schtasks", "/delete", "/tn", name, "/f"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
