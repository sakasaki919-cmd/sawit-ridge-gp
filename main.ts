// Sawit Ridge GP — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program runs twice in the grader and both runs must write the same
// bytes: copying files and building the dossier are both deterministic, so
// they do. The screenshots are JPEGs the maker rendered from the game's own
// code in a browser, cropped to 1280x800 and kept under the 256 KiB cap.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps (see the kit's gate): only text_max_bytes shapes the
// dossier bytes; the others refuse an entry the scorer would refuse anyway —
// more than 4 screenshots or one over 256 KiB; more than 993 files in game/
// or 48 MiB of game files in all, or a path under game/ over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  // A local run says where the dossier landed, so the maker can check it.
  console.log(`dossier.json written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first refusal; print every one found, each with
  // the path and the cap it breaks, and exit 1. The grader keeps a run's
  // output, so a local run (above) is where this is read before submitting.
  console.error(dossierReport(out, err));
  process.exitCode = 1;
}

/** Every problem buildDossier would refuse in `dir`, one line each. */
function dossierProblems(dir: string): string[] {
  const found: string[] = [];
  const num = (v: number): string => v.toLocaleString('en-US');

  const gameDir = join(dir, 'game');
  if (!existsSync(gameDir)) {
    found.push('game/ is missing (a directory of static files, its index.html at its root)');
  } else {
    let entries = 0;
    let bytes = 0;
    const walk = (rel: string): void => {
      let items;
      try {
        items = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
      } catch {
        found.push(`game/${rel} cannot be read`);
        return;
      }
      for (const item of items) {
        const path = rel === '' ? item.name : `${rel}/${item.name}`;
        if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) {
          found.push(`game/${path} is a path of ${num(Buffer.byteLength(path))} bytes (max ${num(GAME_PATH_MAX_BYTES)})`);
        }
        entries += 1;
        const full = join(gameDir, path);
        if (item.isDirectory()) walk(path);
        else if (item.isFile()) bytes += lstatSync(full).size;
        else found.push(`game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    };
    walk('');
    if (entries > caps.game_max_files) found.push(`game/ has ${num(entries)} files and directories (max ${num(caps.game_max_files)})`);
    if (bytes > caps.game_max_bytes) found.push(`game/'s files come to ${num(bytes)} bytes (max ${num(caps.game_max_bytes)})`);
    const index = join(gameDir, 'index.html');
    if (!existsSync(index)) found.push('game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (lstatSync(index).size > INDEX_HTML_MAX_BYTES) {
      found.push(`game/index.html is ${num(lstatSync(index).size)} bytes (max ${num(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!existsSync(shotsDir)) {
    found.push('screenshots/ is missing (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    let shots: string[] = [];
    try {
      shots = readdirSync(shotsDir, { withFileTypes: true })
        .filter((e) => e.isFile() && !e.name.startsWith('.'))
        .map((e) => e.name)
        .sort();
    } catch {
      found.push('screenshots/ cannot be read');
    }
    if (shots.length === 0) found.push('screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) found.push(`screenshots/ has ${num(shots.length)} files (max ${num(maxShots)})`);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const path = join(shotsDir, name);
      if (lstatSync(path).size > maxShotBytes) {
        found.push(`screenshots/${name} is ${num(lstatSync(path).size)} bytes (max ${num(maxShotBytes)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }
  return found;
}

/** What main.ts prints on stderr when buildDossier refuses. */
function dossierReport(dir: string, err: Error): string {
  let found: string[] = [];
  try {
    found = dossierProblems(dir);
  } catch {
    // A file that went away mid-walk: buildDossier's own words still follow.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
