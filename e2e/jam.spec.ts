import { existsSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { unpack } from '../src/core/library.ts';
import { accessible, addZips, patterns, plugIn, restored, zip } from './helpers.ts';

const errors: string[] = [];
test.beforeEach(({ page }) => { errors.length = 0; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); });
test.afterEach(() => { expect(errors).toEqual([]); });

test('a backup from each unit is drawn, dated and kept after a reload', async ({ page }) => {
  await page.goto('/'); await expect(page.getByRole('heading', { name: 'Start with a backup' })).toBeVisible(); await accessible(page);
  await addZips(page, 't8', 'j6', 's1', 'p6');
  for (const [name, empty] of [['T-8', 0], ['J-6', 48], ['S-1', 48], ['P-6', 48]] as const) { await page.getByRole('group', { name: 'Unit' }).getByRole('button', { name }).click(); await expect(page.locator('.tile')).toHaveCount(64); await expect(page.locator('.tile.empty')).toHaveCount(empty); }
  await page.reload(); await expect(page.locator('.tile')).toHaveCount(64); await accessible(page);
  await page.locator('input[accept*=zip]').first().setInputFiles(zip('j6')); await expect(page.getByRole('status')).toContainText('Already in your library');
});

test('T-8: copy a pattern, write it, check it, then put the old backup back', async ({ page }) => {
  const before = patterns('t8'), text = (p: string): string => Buffer.from(before.get(p)!).toString('latin1');
  await page.goto('/'); await addZips(page, 't8'); await page.locator('#tile-4').click(); await expect(page.getByRole('heading', { name: 'Copy it to another slot' })).toBeVisible(); await page.getByLabel('Slot').selectOption({ label: '2-1' }); await accessible(page);
  await page.getByRole('button', { name: 'Add to the next write' }).click(); await plugIn(page, 't8', before);
  await page.getByRole('button', { name: 'Write to the T-8' }).click(); await accessible(page); await page.getByRole('button', { name: 'Choose the T-8 drive' }).click();
  const review = page.getByRole('heading', { name: '1 pattern will change' }); await expect(review).toBeFocused(); await accessible(page);
  expect(await restored(page, 't8')).toEqual({});
  await page.getByRole('button', { name: 'Write to the T-8' }).click(); await expect(page.getByRole('heading', { name: 'Eject it, then press ACCENT' })).toBeVisible(); await accessible(page);
  const after = await restored(page, 't8'), changed = [...before.keys()].filter((p) => after[p] !== text(p)).sort();
  expect(Object.keys(after)).toHaveLength(128); expect(changed).toEqual(['BASS/PTN_BANK02/T8_BASS_PTN02_01.PRM', 'RHYTHM/PTN_BANK02/T8_RHYTHM_PTN02_01.PRM']);
  expect(after[changed[0]!]).toBe(text('BASS/PTN_BANK01/T8_BASS_PTN01_05.PRM')); expect(after[changed[1]!]).toBe(text('RHYTHM/PTN_BANK01/T8_RHYTHM_PTN01_05.PRM'));
  await page.getByRole('button', { name: 'I pressed ACCENT' }).click(); await page.getByRole('button', { name: 'It says dOnE' }).click();
  await plugIn(page, 't8', after); await page.getByRole('button', { name: 'Check it' }).click(); await page.getByRole('button', { name: 'Choose the T-8 drive' }).click(); await expect(page.getByRole('heading', { name: 'Everything matches' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to the library' }).click(); await expect(page.locator('.tile.differs')).toHaveCount(1);
  await page.locator('.date').last().click(); await page.locator('#tile-16').click(); await expect(page.getByRole('heading', { name: 'Put it back on the T-8' })).toBeVisible(); await expect(page.getByRole('button', { name: 'Add to the next write' })).toBeEnabled(); await page.getByRole('button', { name: 'Close' }).click(); await page.getByRole('button', { name: 'Put this whole backup back' }).click(); await page.getByRole('button', { name: 'Write to the T-8' }).click(); await page.getByRole('button', { name: 'Choose the T-8 drive' }).click(); await expect(review).toBeVisible();
});

test('a check that finds a difference says which pattern', async ({ page }) => {
  const x = patterns('s1'); await page.goto('/'); await addZips(page, 's1'); await page.locator('#tile-0').click(); await page.getByLabel('Slot').selectOption({ label: '3-2' }); await page.getByRole('button', { name: 'Add to the next write' }).click(); await plugIn(page, 's1', x);
  await page.getByRole('button', { name: 'Write to the S-1' }).click(); await page.getByRole('button', { name: 'Choose the S-1 drive' }).click(); await page.getByRole('button', { name: 'Write to the S-1' }).click(); await page.getByRole('button', { name: 'I pressed HOLD' }).click(); await page.getByRole('button', { name: 'It says dOnE' }).click();
  await page.getByRole('button', { name: 'Check it' }).click(); await page.getByRole('button', { name: 'Choose the S-1 drive' }).click(); await expect(page.getByRole('heading', { name: '1 pattern isn’t as written' })).toBeVisible(); await expect(page.locator('.say')).toContainText('3-2');
});

test('P-6: asks for a restart between reading and writing, and refuses another unit', async ({ page }) => {
  const x = patterns('p6'); await page.goto('/'); await addZips(page, 'p6'); await page.locator('#tile-0').click(); await page.getByLabel('Slot').selectOption({ label: '2-5' }); await page.getByRole('button', { name: 'Add to the next write' }).click();
  await plugIn(page, 'j6', patterns('j6')); await page.getByRole('button', { name: 'Write to the P-6' }).click(); await page.getByRole('button', { name: 'Choose the P-6 drive' }).click(); await expect(page.getByRole('alert')).toHaveText('That’s the J-6, not the P-6. Nothing was changed.');
  await plugIn(page, 'p6', x); await page.getByRole('button', { name: 'Choose the P-6 drive' }).click(); await expect(page.locator('.say')).toContainText('It holds 16 patterns'); await page.getByRole('button', { name: 'Next' }).click(); await expect(page.getByRole('heading', { name: 'Restart it holding REC' })).toBeVisible();
  await plugIn(page, 'p6', new Map(), 'restore'); await page.getByRole('button', { name: 'Choose the drive and write' }).click(); await expect(page.getByRole('heading', { name: 'press KYBD' })).toBeVisible();
  const after = await restored(page, 'p6'); expect(Object.keys(after)).toHaveLength(17); expect(after['P6_PTN2-05.PRM']).toBe(Buffer.from(x.get('P6_PTN1-01.PRM')!).toString('latin1'));
  expect(await page.evaluate(() => (window as unknown as { asked: string[] }).asked)).toEqual(['read', 'read', 'readwrite']);
});

test('a phone or a browser without drive access copies files by hand', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await page.addInitScript(() => { Object.defineProperty(window, 'showDirectoryPicker', { value: undefined }); });
  await page.goto('/'); await addZips(page, 's1'); await page.locator('#tile-2').click(); await page.getByLabel('Slot').selectOption({ label: '2-15' }); expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390); await accessible(page);
  await page.getByRole('button', { name: 'Add to the next write' }).click(); await page.getByRole('button', { name: 'Close' }).click(); await page.getByRole('button', { name: 'Write to the S-1' }).click();
  await page.locator('input[accept=".zip"]').setInputFiles(zip('s1')); await expect(page.getByRole('heading', { name: '1 pattern will change' })).toBeVisible();
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save the files to copy' }).click()]); expect(d.suggestedFilename()).toBe('S-1 RESTORE.zip');
  const chunks: Buffer[] = []; for await (const c of await d.createReadStream()) chunks.push(c as Buffer); const got = unpack(new Uint8Array(Buffer.concat(chunks))); expect(got.size).toBe(64); expect(Buffer.from(got.get('S1_PTN2-15.PRM')!).equals(Buffer.from(patterns('s1').get('S1_PTN1-03.PRM')!))).toBe(true);
});

test('the whole library survives a round trip through one zip', async ({ page, browser }) => {
  await page.goto('/'); await addZips(page, 't8', 'j6'); const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save everything as a zip' }).click()]);
  const other = await (await browser.newContext()).newPage(); await other.goto('http://127.0.0.1:4173/'); await other.locator('input[accept*=zip]').first().setInputFiles((await d.path())!); await expect(other.getByRole('status')).toContainText('Added 2 backups'); await other.context().close();
});

test('the built file works opened straight from disk', async ({ page }) => {
  const file = new URL('../dist/index.html', import.meta.url); expect(existsSync(file), 'run npm run build first').toBe(true);
  await page.goto(file.href); await addZips(page, 'j6'); await page.reload(); await expect(page.locator('.tile')).toHaveCount(64);
});
