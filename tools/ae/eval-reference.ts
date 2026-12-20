#!/usr/bin/env bun
// Ask After Effects for its OWN evaluated values, frame by frame.
//
//   bun tools/eval-ae-reference.ts <input.aep> <output.json> [--timeout 600000]
//
// This is the authority for "what the original project actually
// computes". SPEC §4 requires the recovery of the original
// interpolation to be checked against the real machine's evaluation
// over the whole consecutive run — not at keyframes, endpoints or an
// average — so the reference has to come from AE.
//
// The script (tools/analysis/eval-ae-reference.jsx) opens the AEP, walks
// the master comp's `runs4` hero group and the `Baseline` comp's FUDE
// layers, and writes every frame's evaluated position / scale /
// rotation / opacity.
//
// After Effects is launched if it is not running and left running
// afterwards; the opened project is closed without saving.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { parse } from "acorn";

import { aeIsRunning, resolveAe, WINDOWS_SCRIPT_FLAG } from "../lib/host.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const TEMPLATE = join(ROOT, "tools", "analysis", "eval-reference.jsx");

function parseArgs(argv: string[]) {
  const positional: string[] = [];
  let timeoutMs = 900_000;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--timeout") timeoutMs = Number(argv[++i]);
    else positional.push(argv[i]);
  }
  if (positional.length !== 2) {
    throw new Error(
      "usage: bun tools/eval-ae-reference.ts <input.aep> <output.json> [--timeout ms]",
    );
  }
  return { aep: resolve(positional[0]), out: resolve(positional[1]), timeoutMs };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main(): Promise<void> {
  const { aep, out, timeoutMs } = parseArgs(process.argv.slice(2));
  if (!existsSync(aep)) throw new Error("AEP not found: " + aep);

  const ae = await resolveAe();
  mkdirSync(dirname(out), { recursive: true });
  const workDir = join(ROOT, ".tmp", "ae-reference");
  mkdirSync(workDir, { recursive: true });
  const scriptPath = join(workDir, "eval-run.jsx");
  const donePath = out + ".done";
  rmSync(donePath, { force: true });
  rmSync(out, { force: true });

  const template = readFileSync(TEMPLATE, "utf8");
  // After Effects' ExtendScript engine is ES3/ES5, NOT ES6: an arrow
  // function or a modern literal is a SYNTAX ERROR there, and it surfaces
  // as a modal dialog in After Effects minutes later — long after this
  // tool said "running the reference evaluation". Parse the template here
  // so such a failure is a one-line error instead of a lost AE session.
  try {
    parse(template, { ecmaVersion: 5 });
  } catch (e) {
    throw new Error(
      "the AE script is not ES5-parseable, so After Effects cannot run it: " + (e as Error).message,
    );
  }
  writeFileSync(
    scriptPath,
    template
      .replaceAll("__AEP_PATH__", aep.replaceAll("\\", "/"))
      .replaceAll("__OUT_PATH__", out.replaceAll("\\", "/")),
  );

  if (!aeIsRunning()) {
    console.log("launching After Effects...");
    const launcher = spawn(ae.executable, [], { detached: true, stdio: "ignore" });
    launcher.unref();
    const deadline = Date.now() + 120_000;
    while (!aeIsRunning()) {
      if (Date.now() > deadline) throw new Error("After Effects did not start");
      await sleep(2000);
    }
    await sleep(15_000);
  } else {
    console.log("After Effects already running");
  }

  console.log("running the reference evaluation in AE...");
  const child = spawn(ae.executable, [WINDOWS_SCRIPT_FLAG, scriptPath], {
    cwd: dirname(ae.executable),
    stdio: "ignore",
  });
  child.unref();

  const deadline = Date.now() + timeoutMs;
  while (!existsSync(donePath)) {
    if (Date.now() > deadline) throw new Error("evaluation timed out after " + timeoutMs + "ms");
    await sleep(2000);
  }
  if (!existsSync(out)) throw new Error("evaluation finished but no output file: " + out);
  const size = readFileSync(out).length;
  console.log(`reference written: ${out} (${(size / 1024 / 1024).toFixed(1)} MB)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
