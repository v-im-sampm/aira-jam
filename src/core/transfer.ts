/** Works out exactly what a write will do before anything is written. */
import { Backup, differences, type Files } from './backup.ts';
import { samePattern } from './summary.ts';
import { PATTERNS, slotName, type Unit, type UnitId } from './units.ts';

/** One pattern waiting to be written. It carries its own copy of the pattern, so deleting the backup it came from can't break it. */
export interface Change { to: number; from: number; files: Record<string, Uint8Array>; /** When the backup it came from was taken. */ takenAt: number }

export function takeChange(b: Backup, from: number, to: number, takenAt: number): Change {
  return { to, from, takenAt, files: Object.fromEntries(b.unit.files(from).map((f) => [f.part, b.read(from, f.part).toBytes()])) };
}
/** A one-pattern backup, so a waiting change can be drawn and compared like any other pattern. */
export function changeAsFiles(unit: Unit, c: Change): Files { return new Map(unit.files(c.to).map((f) => [f.path, c.files[f.part]!])); }

export interface Plan { unit: UnitId; before: Backup; after: Backup; changed: number[]; alreadyThere: number[]; /** Slots edited on the unit since the last backup the app had. */ movedOn: number[]; files: Files }

/** Applies the waiting changes to a backup read from the unit moments ago, so edits made on the unit since are kept. */
export function plan(fresh: Backup, changes: Change[], lastKnown?: Backup): Plan {
  const after = new Backup(fresh.unit.id, new Map(fresh.original));
  for (const c of changes) {
    const one = new Map(changeAsFiles(fresh.unit, c));
    for (const f of fresh.unit.files(c.to)) after.writeBytes(c.to, one.get(f.path)!, f.part);
  }
  const changed = differences(fresh, after), wanted = new Set(changes.map((c) => c.to));
  const stray = changed.filter((i) => !wanted.has(i));
  if (stray.length) throw new Error(`Pattern ${slotName(fresh.unit, stray[0]!)} would change without being asked to. Nothing was written.`);
  return {
    unit: fresh.unit.id, before: fresh, after, changed, files: after.restoreFiles(),
    alreadyThere: [...wanted].filter((i) => !changed.includes(i)).sort((a, b) => a - b),
    movedOn: lastKnown ? changed.filter((i) => !samePattern(fresh, i, lastKnown, i)) : [],
  };
}

/** Compares a new backup with what was written. An empty list means every pattern arrived. */
export function notAsWritten(expected: Backup, now: Backup): number[] {
  return Array.from({ length: PATTERNS }, (_, i) => i).filter((i) => expected.hasPattern(i) && !samePattern(expected, i, now, i));
}
