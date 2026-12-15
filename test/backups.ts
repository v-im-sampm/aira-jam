/** Backups for the tests: made up by default, or real ones if BACKUPS names a folder holding T-8, J-6, S-1 and P-6. */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Files } from '../src/core/backup.ts';
import type { UnitId } from '../src/core/units.ts';
import { sampleBackup } from './fixtures.ts';

export const DIRS = { t8: 'T-8', j6: 'J-6', s1: 'S-1', p6: 'P-6' } as const satisfies Record<UnitId, string>;
const ROOT = process.env.BACKUPS;
console.log(ROOT ? `Using the real backups in ${ROOT}` : 'Using made-up backups');
export function load(id: UnitId): Files {
  if (!ROOT) return sampleBackup(id);
  const out: Files = new Map(), base = join(ROOT, DIRS[id]);
  const walk = (dir: string): void => { for (const e of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, e.name); if (e.isDirectory()) walk(p); else out.set(relative(base, p), new Uint8Array(readFileSync(p))); } };
  walk(base); return out;
}
