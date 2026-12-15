import { expect, test, type Page } from '@playwright/test';
import { accessible, addZips, patterns, plugIn, restored } from './helpers.ts';

const errors: string[] = [];
test.beforeEach(({ page }) => { errors.length = 0; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); });
test.afterEach(() => { expect(errors).toEqual([]); });
const openEditor = async (page: Page): Promise<void> => { await page.goto('/'); await addZips(page, 't8'); await page.getByRole('link', { name: 'T-8 editor' }).click(); await expect(page.getByRole('heading', { name: 'Drums' })).toBeVisible(); };
/** A pretend T-8 on MIDI that writes down everything it's sent. */
const fakeMidi = async (page: Page, name = 'T-8'): Promise<void> => { await page.addInitScript((n) => { const w = window as unknown as { sent: [number[], number][] }; w.sent = []; const out = { id: 'o', name: n, state: 'connected', send: (d: number[], t: number) => { w.sent.push([[...d], t]); } }; navigator.requestMIDIAccess = (async () => ({ outputs: new Map([['o', out]]), inputs: new Map() })) as unknown as typeof navigator.requestMIDIAccess; }, name); };
const sent = (page: Page): Promise<[number[], number][]> => page.evaluate(() => (window as unknown as { sent: [number[], number][] }).sent);

test('edits are kept, undone, carried to a write, and only that pattern changes', async ({ page }) => {
  await openEditor(page); await accessible(page); await expect(page.getByRole('slider', { name: /How busy/ })).toBeVisible(); const kept = page.locator('.title p');
  await expect(kept).toHaveText('The same as on the T-8.'); await page.getByRole('button', { name: 'New drums' }).click(); await page.getByRole('button', { name: 'New bass line' }).click(); await expect(kept).toContainText('Changed'); await accessible(page);
  await page.getByRole('button', { name: 'Undo' }).click(); await page.getByRole('button', { name: 'Undo' }).click(); await expect(kept).toHaveText('The same as on the T-8.'); await page.getByRole('button', { name: 'Redo' }).click(); await expect(kept).toContainText('Changed');
  await page.getByRole('button', { name: /^Kick, step 2/ }).click(); await page.getByLabel('Key').selectOption('D'); await page.getByLabel('Scale').selectOption('major'); await page.waitForTimeout(600); await page.reload(); await expect(kept).toContainText('Changed'); await expect(page.getByLabel('Key')).toHaveValue('2'); await expect(page.getByLabel('Scale')).toHaveValue('major');
  const before = patterns('t8'); await plugIn(page, 't8', before); await page.getByRole('button', { name: 'Write to the T-8' }).click(); await page.getByRole('button', { name: 'Choose the T-8 drive' }).click(); await expect(page.getByRole('heading', { name: '1 pattern will change' })).toBeVisible(); await page.getByRole('button', { name: 'Write to the T-8' }).click(); await expect(page.getByRole('heading', { name: 'press ACCENT' })).toBeVisible();
  const after = await restored(page, 't8'); expect([...before.keys()].filter((p) => after[p] !== Buffer.from(before.get(p)!).toString('latin1'))).toEqual(['RHYTHM/PTN_BANK01/T8_RHYTHM_PTN01_01.PRM']);
});
test('a hit, a note, its length and its accent can be set, and removing the change stops it waiting', async ({ page }) => {
  await openEditor(page); const cell = page.locator('[data-cell="0,2"]'), was = await cell.getAttribute('aria-pressed');
  await cell.click(); if (was === 'true') await cell.click(); expect(await cell.getAttribute('aria-pressed')).toBe(was === 'true' ? 'false' : 'true');
  const note = page.locator('.notes .cell[aria-pressed=false]').first(); const at = await note.getAttribute('data-cell'); await note.click(); const set = page.locator(`[data-cell="${at}"]`); await expect(set).toHaveAttribute('aria-pressed', 'true'); await page.getByRole('button', { name: 'Accent', exact: true }).click(); await expect(set).toHaveClass(/loud/); await page.getByRole('slider', { name: /Held for/ }).fill('2'); await expect(page.locator('.pick')).toContainText('3 steps');
  await expect(page.getByRole('link', { name: /1 unit with patterns waiting/ })).toBeVisible(); await page.getByRole('button', { name: 'Back to what' }).click(); await expect(page.getByRole('button', { name: 'Write to the T-8' })).toBeDisabled();
  await set.focus(); await page.keyboard.press('ArrowRight'); expect(await page.evaluate(() => document.activeElement?.getAttribute('data-cell'))).toBe(at!.replace(/\d+$/, (n) => String(Number(n) + 1)));
});
test('the first tap on a hit picks it, and every control in the panel changes what is sent', async ({ page }) => {
  await fakeMidi(page); await openEditor(page); await page.getByRole('button', { name: 'New drums' }).click(); const kick = page.locator('[data-cell="0,0"]'); if (await kick.getAttribute('aria-pressed') === 'false') { await kick.click(); await page.locator('[data-cell="1,1"]').click(); }
  await kick.click(); await expect(kick).toHaveAttribute('aria-pressed', 'true'); await page.getByRole('button', { name: 'T-8 sounds' }).click();
  const tapped = async (f: () => Promise<void>): Promise<number[]> => { await page.evaluate(() => { (window as unknown as { sent: unknown[] }).sent.length = 0; }); await f(); await page.waitForTimeout(50); return (await sent(page)).filter(([d]) => d[0] === 0x99 && d[1] === 36).map(([d]) => d[2]!); };
  const loud = page.getByRole('slider', { name: /Loudness/ }); expect(await tapped(() => loud.fill('10'))).toEqual([100]); expect(await tapped(() => loud.fill('3'))).toEqual([37]); expect(await tapped(() => loud.fill('0'))).toEqual([]); await expect(page.locator('.pick')).toContainText('silent'); await loud.fill('10');
  for (const [name, hits] of [['2', 2], ['3', 3], ['4', 4], ['Flam', 2], ['One', 1]] as const) expect(await tapped(() => page.getByRole('group', { name: 'Repeats' }).getByRole('button', { name, exact: true }).click())).toHaveLength(hits);
  await page.getByRole('slider', { name: /Chance/ }).fill('0'); await expect(page.locator('.pick')).toContainText('never plays'); await page.getByRole('button', { name: 'T-8 sequencer' }).click(); await expect(page.locator('.pick')).toContainText('hearing the stored pattern'); await page.getByRole('button', { name: 'Use T-8 sounds instead' }).click(); await expect(page.locator('.pick')).not.toContainText('hearing the stored pattern');
});
test('app sounds really make sound and stop', async ({ page }) => {
  await page.addInitScript(() => { const w = window as unknown as { level(): number }, real = AudioNode.prototype.connect as (n: AudioNode) => AudioNode; let a: AnalyserNode | undefined; AudioNode.prototype.connect = function (this: AudioNode, n: AudioNode) { if (n instanceof AudioDestinationNode) { a ??= new AnalyserNode(this.context, { fftSize: 8192 }); real.call(this, a); } return real.call(this, n); } as typeof AudioNode.prototype.connect; w.level = () => { if (!a) return -1; const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); return Math.max(...d.map(Math.abs)); }; });
  await openEditor(page); const level = (): Promise<number> => page.evaluate(() => (window as unknown as { level(): number }).level());
  await page.getByRole('button', { name: 'New drums' }).click(); await page.getByRole('button', { name: 'Play', exact: true }).click(); await expect.poll(level).toBeGreaterThan(0.05); expect(await level()).toBeLessThan(1.2); await expect(page.locator('.cell.now').first()).toBeVisible();
  await page.getByRole('button', { name: 'Stop', exact: true }).click(); await expect.poll(level).toBeLessThan(0.001); await expect(page.locator('.cell.now')).toHaveCount(0);
});
test('T-8 sounds sends notes on the right channels, evenly spaced, and silences them on stop', async ({ page }) => {
  await fakeMidi(page); await openEditor(page); await page.getByRole('button', { name: 'New drums' }).click(); await page.getByRole('slider', { name: /Swing/ }).fill('0'); await page.getByRole('button', { name: 'T-8 sounds' }).click(); await page.getByRole('button', { name: 'Play', exact: true }).click(); await page.waitForTimeout(2500); await page.getByRole('button', { name: 'Stop', exact: true }).click();
  const all = await sent(page), kicks = all.filter(([d]) => d[0] === 0x99 && d[1] === 36).map(([, t]) => t); expect(kicks.length).toBeGreaterThan(3); for (const [d] of all) expect([0x90, 0x80, 0x91, 0x81, 0x99, 0x89, 0xb1, 0xb9]).toContain(d[0]);
  for (let i = 1; i < kicks.length; i++) { const steps = (kicks[i]! - kicks[i - 1]!) / 125; expect(Math.abs(steps - Math.round(steps))).toBeLessThan(0.001); } expect(all.slice(-4).every(([d]) => d[0]! >> 4 === 0xb)).toBe(true);
});
test('picking a style sets its tempo, even while playing, and new drums leave your own tempo alone', async ({ page }) => {
  await fakeMidi(page); await openEditor(page); const tempo = page.getByRole('spinbutton', { name: 'Tempo' }), drums = page.getByRole('button', { name: 'New drums' });
  await page.getByRole('button', { name: 'T-8 sequencer' }).click(); await page.getByRole('button', { name: 'Play', exact: true }).click(); await page.getByRole('button', { name: /^Hip-hop/ }).click(); await expect(tempo).toHaveValue('90'); await page.waitForTimeout(900);
  const ticks = (await sent(page)).filter(([d]) => d[0] === 0xf8).map(([, t]) => t); expect(Math.abs(ticks.at(-1)! - ticks.at(-2)! - 60000 / 90 / 24)).toBeLessThan(0.01); await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await tempo.fill('97'); await tempo.blur(); await drums.click(); await expect(tempo).toHaveValue('97'); await page.getByRole('button', { name: /^Reggae/ }).click(); await expect(tempo).toHaveValue('75'); await accessible(page);
});
test('T-8 sequencer picks the pattern, then sends start, 24 ticks a beat, and stop', async ({ page }) => {
  await fakeMidi(page); await openEditor(page); await page.locator('.title select').selectOption({ label: '2-3' }); await page.getByRole('button', { name: 'T-8 sequencer' }).click(); await page.getByRole('button', { name: 'Play', exact: true }).click(); await page.waitForTimeout(1500); await page.getByRole('button', { name: 'Stop', exact: true }).click();
  const all = await sent(page), ticks = all.filter(([d]) => d[0] === 0xf8).map(([, t]) => t); expect(all[0]![0]).toEqual([0xcf, 18]); expect(all[1]![0]).toEqual([0xfa]); expect(all[1]![1]).toBeLessThan(ticks[0]!); expect(all.at(-1)![0]).toEqual([0xfc]); expect(all.at(-1)![1]).toBeGreaterThan(ticks.at(-1)!); for (let i = 1; i < ticks.length; i++) expect(Math.abs(ticks[i]! - ticks[i - 1]! - 125 / 6)).toBeLessThan(0.01);
});
test('says so when the T-8 isn’t there, and works at phone width', async ({ page }) => {
  await fakeMidi(page, 'Something else'); await page.setViewportSize({ width: 390, height: 844 }); await openEditor(page); await page.getByRole('button', { name: 'T-8 sounds' }).click(); await expect(page.getByRole('alert')).toContainText('No T-8 found'); await expect(page.getByRole('button', { name: 'App sounds' })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390); await accessible(page);
});
test('the pattern book plays without touching your pattern, and Use it is one undo', async ({ page }) => {
  await fakeMidi(page); await openEditor(page); const kept = page.locator('.title p'), tempo = page.getByRole('spinbutton', { name: 'Tempo' }); await page.getByRole('button', { name: 'T-8 sequencer' }).click(); await page.getByRole('button', { name: 'Open the pattern book' }).click(); await accessible(page);
  await page.getByRole('searchbox').fill('amen'); await page.getByRole('button', { name: 'Amen Break, A then B' }).click(); await page.waitForTimeout(900); const notes = (await sent(page)).filter(([d]) => d[0] === 0x99); expect(notes.length).toBeGreaterThan(3); expect((await sent(page)).some(([d]) => d[0] === 0x91)).toBe(false); await accessible(page);
  await page.getByRole('button', { name: 'Close', exact: true }).click(); await expect(kept).toHaveText('The same as on the T-8.'); await expect(tempo).toHaveValue('120');
  await page.getByRole('button', { name: 'Open the pattern book' }).click(); await page.getByRole('group', { name: 'Chapter' }).getByRole('button', { name: 'Drum And Bass' }).click(); await page.getByRole('button', { name: 'Drum And Bass 1, A then B' }).click(); await page.getByRole('button', { name: 'Use it' }).click();
  await expect(kept).toContainText('Changed'); await expect(tempo).toHaveValue('174'); await expect(page.getByRole('group', { name: 'Steps shown' })).toBeVisible(); await page.getByRole('button', { name: 'Undo' }).click(); await expect(kept).toHaveText('The same as on the T-8.');
  await page.setViewportSize({ width: 390, height: 844 }); await page.getByRole('button', { name: 'Open the pattern book' }).click(); await page.getByRole('searchbox').fill('rumba'); await page.getByRole('button', { name: /^Rumba/ }).click(); await expect(page.locator('.foot')).toContainText('rim is played by a quiet snare'); await accessible(page); expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
