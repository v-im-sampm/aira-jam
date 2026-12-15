import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, type Page } from '@playwright/test';
import { pack } from '../src/core/library.ts';
import { UNITS, type UnitId } from '../src/core/units.ts';
import { sampleBackup } from '../test/fixtures.ts';

/** A unit's made-up patterns by path, without the BACKUP/ in front. */
export const patterns = (id: UnitId): Map<string, Uint8Array> => new Map([...sampleBackup(id)].map(([p, b]) => [p.replace('BACKUP/', ''), b]));
export const zip = (id: UnitId): { name: string; mimeType: string; buffer: Buffer } => ({ name: `${UNITS[id].name}.zip`, mimeType: 'application/zip', buffer: Buffer.from(pack(patterns(id))) });
export async function addZips(page: Page, ...ids: UnitId[]): Promise<void> { await page.locator('input[accept*=zip]').first().setInputFiles(ids.map(zip)); await expect(page.getByRole('status')).toContainText('Added'); }

/**
 * Puts a pretend drive behind the browser's folder picker. It lives in the page's private file system, so the app uses
 * the same directory handles it would get from a real drive. 'restore' is the P-6's second mode, with no BACKUP folder.
 */
export async function plugIn(page: Page, id: UnitId, files: Map<string, Uint8Array> | Record<string, string>, mode: 'both' | 'restore' = 'both'): Promise<void> {
  const list = files instanceof Map ? [...files].map(([p, b]): [string, string] => [p, Buffer.from(b).toString('latin1')]) : Object.entries(files);
  await page.evaluate(async ([name, all, m]) => {
    const root = await navigator.storage.getDirectory(); await root.removeEntry(name, { recursive: true }).catch(() => {});
    const unit = await root.getDirectoryHandle(name, { create: true }); await unit.getDirectoryHandle('RESTORE', { create: true });
    if (m === 'both') { const backup = await unit.getDirectoryHandle('BACKUP', { create: true }); for (const [path, text] of all) { const parts = path.split('/'), file = parts.pop()!; let d = backup; for (const p of parts) d = await d.getDirectoryHandle(p, { create: true }); const w = await (await d.getFileHandle(file, { create: true })).createWritable(); await w.write(text); await w.close(); } }
    const w = window as unknown as { showDirectoryPicker: unknown; asked: string[] }; w.asked ??= []; w.showDirectoryPicker = async (o: { mode: string }) => { w.asked.push(o.mode); return unit; };
  }, [UNITS[id].name, list, mode] as const);
}
/** What ended up in the drive's RESTORE folder. */
export function restored(page: Page, id: UnitId): Promise<Record<string, string>> {
  return page.evaluate(async (name) => {
    const out: Record<string, string> = {}, walk = async (d: FileSystemDirectoryHandle, at: string): Promise<void> => { for await (const [n, e] of d.entries()) if (e.kind === 'file') out[at + n] = await (await (e as FileSystemFileHandle).getFile()).text(); else await walk(e as FileSystemDirectoryHandle, `${at}${n}/`); };
    await walk(await (await (await navigator.storage.getDirectory()).getDirectoryHandle(name)).getDirectoryHandle('RESTORE'), ''); return out;
  }, UNITS[id].name);
}
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
/** WCAG 2.2 AA, as far as a machine can tell. */
export async function accessible(page: Page): Promise<void> {
  await page.evaluate(axe);
  expect(await page.evaluate(async () => { const a = (window as unknown as { axe: { run(d: Document, o: object): Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe; return (await a.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`); })).toEqual([]);
}
