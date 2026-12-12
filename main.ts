// Lantern Depths — hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ beside this file: open
// game/index.html in a desktop browser and it plays offline, no network,
// no build step. This program's only job is to hand that game in: it copies
// game/ and screenshots/ from beside itself into the output directory
// (/output in the grader, or $MAKEFUN_OUTPUT_DIR elsewhere) and writes
// dossier.json there using buildDossier from the vendored make.fun library
// in vendor/makefun-game.ts, under the scorer's caps.
//
// The copy is a sorted, recursive walk of plain files, so two runs over the
// same repository produce byte-identical output: no timestamps, no random
// names, no directory-order surprises.

import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: only text_max_bytes shapes the dossier bytes; the rest
// refuse an entry the scorer would refuse anyway (more than 4 screenshots
// or one over 256 KiB, more than 993 entries in game/, 48 MiB of game
// files, or a game/ path over 1000 bytes).
const caps: DossierCaps & { screenshots: { max: number; max_bytes: number } } = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Every plain file under `dir`, as paths relative to it, in sorted order. */
function listFilesSorted(dir: string, prefix = ''): string[] {
  const found: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    const relative = prefix === '' ? name : `${prefix}/${name}`;
    if (statSync(join(dir, name)).isDirectory()) found.push(...listFilesSorted(join(dir, name), relative));
    else found.push(relative);
  }
  return found;
}

/** Copy one repository folder into the output, file by file, in sorted order. */
function copyTreeSorted(sourceDir: string, targetDir: string): number {
  let copied = 0;
  for (const relative of listFilesSorted(sourceDir)) {
    const target = join(targetDir, relative);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(sourceDir, relative), target);
    copied += 1;
  }
  return copied;
}

/**
 * Preflight, in plain words, before anything is copied: the page must exist
 * and the screenshots must be 3-4 images within the scorer's size cap. The
 * dossier builder would refuse these anyway; naming the exact file here
 * turns a grader refusal into a one-line fix during development.
 */
function preflightProblems(): string[] {
  const problems: string[] = [];
  if (!existsSync(join(repoRoot, 'game', 'index.html'))) {
    problems.push('game/index.html is missing (the page a browser opens)');
  }
  const shotsDir = join(repoRoot, 'screenshots');
  const shots = existsSync(shotsDir)
    ? listFilesSorted(shotsDir).filter((name) => /\.(png|jpe?g)$/i.test(name))
    : [];
  if (shots.length < 3 || shots.length > caps.screenshots.max) {
    problems.push(`screenshots/ holds ${shots.length} images (the scorer wants 3 to ${caps.screenshots.max})`);
  }
  for (const shot of shots) {
    const bytes = statSync(join(shotsDir, shot)).size;
    if (bytes > caps.screenshots.max_bytes) {
      problems.push(`screenshots/${shot} is ${bytes} bytes (max ${caps.screenshots.max_bytes})`);
    }
  }
  return problems;
}

const problems = preflightProblems();
if (problems.length > 0) {
  for (const problem of problems) console.error(`main.ts: ${problem}`);
  process.exit(1);
}

mkdirSync(outputDir, { recursive: true });
const gameFiles = copyTreeSorted(join(repoRoot, 'game'), join(outputDir, 'game'));
let shotFiles = 0;
if (existsSync(join(repoRoot, 'screenshots'))) {
  shotFiles = copyTreeSorted(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));
}

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Lantern Depths handed in: ${gameFiles} game files, ${shotFiles} screenshots, dossier.json ${dossier.length} bytes.`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
