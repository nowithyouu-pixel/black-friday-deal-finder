// DealHound entrypoint for black-friday-deal-finder-01 (Node 22, stdlib only).
//
// The grader runs `node /bot/main.ts` with no network, a read-only /bot
// (this repository at the submitted commit) and an empty writable /output,
// 10 seconds of wall time, as user 65534. This program therefore does only
// three things, all from files already in the repository:
//
//   1. copies app/ and screenshots/ beside this file into the output dir,
//      regular files only, in sorted path order, so both runs agree;
//   2. writes /output/dossier.json with buildDossier from the kit's
//      vendored library (vendor/makefun-frontend.ts, unchanged);
//   3. exits 0.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Copy one tree of regular files, directory by directory, in sorted order.
// Symlinks and anything that is not a regular file or directory are skipped,
// so the output is plain files only and identical on every run.
function copyTree(srcDir: string, destDir: string): void {
  mkdirSync(destDir, { recursive: true });
  const names = readdirSync(srcDir).sort();
  for (const name of names) {
    const src = join(srcDir, name);
    const dest = join(destDir, name);
    const st = statSync(src);
    if (st.isDirectory()) {
      copyTree(src, dest);
    } else if (st.isFile()) {
      writeFileSync(dest, readFileSync(src));
    }
  }
}

function handIn(): void {
  mkdirSync(outDir, { recursive: true });
  copyTree(join(repoRoot, 'app'), join(outDir, 'app'));
  const shots = join(repoRoot, 'screenshots');
  if (existsSync(shots)) copyTree(shots, join(outDir, 'screenshots'));

  // The scorer's own caps: text capped at 160 KiB, at most 4 screenshots
  // of 256 KiB each, app/ at most 993 entries and 16 MiB.
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    app_max_files: 993,
    app_max_bytes: 16777216,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
}

handIn();
