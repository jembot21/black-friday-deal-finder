// main.ts — Hand-in program for TrueLow Black Friday Deal Finder
// Node 22 standard library only. Copies app/ and screenshots/ to the output dir
// and writes dossier.json deterministically using makefun-frontend.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Ensure output directories exist
mkdirSync(out, { recursive: true });

// Copy app/ directory to output (skip any dotfiles/hidden entries)
cpSync(join(here, 'app'), join(out, 'app'), {
  recursive: true,
  filter: (src) => !basename(src).startsWith('.'),
});

// Copy screenshots/ directory to output (skip any dotfiles/hidden entries)
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), {
    recursive: true,
    filter: (src) => !basename(src).startsWith('.'),
  });
}

// Write deterministic dossier.json using exact grader caps
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    app_max_files: 993,
    app_max_bytes: 16777216,
  }),
);
