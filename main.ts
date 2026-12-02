// Emberline GP — entry program.
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json there with the kit's buildDossier.
// Node 22, standard library only. Deterministic: two runs write identical
// bytes. It never deletes the output directory, only writes into it.

import { buildDossier } from './vendor/makefun-game.ts';
import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
// buildDossier returns the dossier as canonical JSON bytes; normalise to
// text once so the round-trip check below compares like with like.
const dossierText = typeof dossier === 'string' ? dossier : Buffer.from(dossier).toString('utf8');
const dossierPath = join(outDir, 'dossier.json');
writeFileSync(dossierPath, dossierText);

// Verify the write round-trips byte for byte, so a bad disk or a partial
// copy fails loudly here instead of at the gate.
const written = readFileSync(dossierPath, 'utf8');
if (written !== dossierText) throw new Error('dossier.json did not round-trip');

const gameFiles = readdirSync(join(outDir, 'game'), { recursive: true });
const shotFiles = readdirSync(join(outDir, 'screenshots')).filter((f) => !f.startsWith('.'));
console.log(`Emberline GP: ${gameFiles.length} game entries, ${shotFiles.length} screenshots, dossier ${dossierText.length} bytes -> ${outDir}`);
