// Gavel & Letters hand-in program (Node 22, standard library only).
//
// The entry is the game/ folder beside this file: plain static files a desktop
// browser loads offline (game/index.html plus its ES modules and stylesheet,
// no library, no network request). The game is a word auction against two
// rival bidders: fifteen letter lots go under the gavel one at a time (one
// a mystery lot), the highest bidder wins each letter, and then every
// bidder builds their best word from the letters they won — letter values
// plus a length bonus decide the auction, first to three auctions takes
// the match. This program hands the entry in: it
// copies game/ and screenshots/ to /output (MAKEFUN_OUTPUT_DIR stands in
// for /output outside the grader) and writes /output/dossier.json with
// buildDossier from the vendored make.fun library, so the judge reads
// exactly what was built.
//
// Local play:  node serve.ts        then open http://localhost:8080
// Local check: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate scorer's caps: a 160 KiB dossier text, at most 4 screenshots of at
// most 256 KiB each, at most 993 entries and 48 MiB under game/, and no path
// under game/ longer than 1000 UTF-8 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// A plain-language preflight, so a local run names the exact problem (a
// missing page, too many screenshots, an oversized image) instead of only
// the dossier library's refusal. The library still has the final word.
function preflightProblems(): string[] {
  const problems: string[] = [];
  const indexHtml = join(here, 'game', 'index.html');
  if (!existsSync(indexHtml)) problems.push('game/index.html is missing');
  else if (statSync(indexHtml).size > 1048576) problems.push('game/index.html is over 1 MiB');
  const shotsDir = join(here, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith('.'))
    : [];
  if (shots.length < 3 || shots.length > 4) {
    problems.push(`screenshots/ holds ${shots.length} images (the gate wants 3 or 4)`);
  }
  for (const name of shots) {
    if (!/\.(png|jpe?g)$/i.test(name)) problems.push(`screenshots/${name} is not a PNG or JPEG`);
    else if (statSync(join(shotsDir, name)).size > caps.screenshots.max_bytes) {
      problems.push(`screenshots/${name} is over 256 KiB`);
    }
  }
  return problems;
}

const problems = preflightProblems();
if (problems.length > 0) {
  console.error('Gavel & Letters preflight found problems:');
  for (const problem of problems) console.error(' -', problem);
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Gavel & Letters: dossier.json written to', out);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('Gavel & Letters: no dossier.json written:', err.message);
  process.exitCode = 1;
}
