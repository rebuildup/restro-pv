// Keep the render's static assets identical to the repository's `assets/`.
//
// Remotion serves `public/` (the repo root's `public/assets`), not
// `assets/`. The two drifted apart before: a new master was written to
// `assets/audio/`, the render kept playing the older copy in
// `public/assets/audio/`, and a candidate was rendered with the stale
// mix. This script makes the copy explicit and checkable, and records
// exactly which assets a render was made from.
//
//   bun tools/sync-assets.ts            sync, then write the manifest
//   bun tools/sync-assets.ts --check    fail if the two differ
//
// The copy must stay a real copy: Remotion's bundler cannot symlink a
// junction (it fails with EISDIR), and a junction also makes the
// rendered result depend on the machine rather than on the tree.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "..");
const SRC = join(ROOT, "assets");
const DST = join(ROOT, "public", "assets");
const MANIFEST = join(ROOT, "docs", "verification", "render-assets.json");

function walk(dir: string, base = dir): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p, base));
    else out.push(relative(base, p).split("\\").join("/"));
  }
  return out;
}

const sha = (p: string) => createHash("sha256").update(readFileSync(p)).digest("hex").slice(0, 16);

const srcFiles = walk(SRC).sort();
const dstFiles = new Set(walk(DST));

const changed: string[] = [];
const missing: string[] = [];
const extra: string[] = [];

for (const rel of srcFiles) {
  const a = join(SRC, rel);
  const b = join(DST, rel);
  if (!existsSync(b)) missing.push(rel);
  else if (statSync(a).size !== statSync(b).size || sha(a) !== sha(b)) changed.push(rel);
}
for (const rel of dstFiles) if (!srcFiles.includes(rel)) extra.push(rel);

const check = process.argv.includes("--check");
if (check) {
  if (missing.length || changed.length) {
    console.error(
      `public/assets is out of date:\n  missing: ${missing.join(", ") || "-"}\n  changed: ${changed.join(", ") || "-"}`,
    );
    process.exit(1);
  }
  console.log(`public/assets matches assets/ (${srcFiles.length} files)`);
} else {
  for (const rel of [...missing, ...changed]) {
    const to = join(DST, rel);
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, readFileSync(join(SRC, rel)));
  }
  console.log(
    `synced ${missing.length + changed.length} file(s) into public/assets${extra.length ? ` (${extra.length} extra file(s) left in place)` : ""}`,
  );
}

// the manifest: what a render made from this tree would use
const manifest = {
  syncedAt: new Date().toISOString(),
  source: "assets/",
  renderTarget: "public/assets/",
  files: srcFiles.map((rel) => ({
    path: rel,
    bytes: statSync(join(SRC, rel)).size,
    sha256_16: sha(join(SRC, rel)),
  })),
};
mkdirSync(dirname(MANIFEST), { recursive: true });
writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`manifest: ${relative(ROOT, MANIFEST)} (${srcFiles.length} files)`);
