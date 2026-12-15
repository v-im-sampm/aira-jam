<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { noteName, setT8Bass, setT8Hit, t8Bass, t8Hit, type T8Bass, type T8Drum, type T8Hit } from '../core/meaning.ts';
  import { Prm } from '../core/prm.ts';
  import { hitSounds } from '../core/t8-play.ts';
  import { generateBass, generateDrums, inKey, styleTempo, varyDrums, STYLE_NAMES, type Key, type Style } from '../core/t8-generate.ts';
  import { samePattern } from '../core/summary.ts';
  import { Backup } from '../core/backup.ts';
  import { changeAsFiles } from '../core/transfer.ts';
  import { PATTERNS, slotName, UNITS } from '../core/units.ts';
  import { useBars } from '../core/t8-book.ts';
  import PatternBook from './PatternBook.svelte';
  import { player, type Mode } from './player.svelte.ts';
  import { app } from './state.svelte.ts';

  const unit = UNITS.t8, ALL = Array.from({ length: PATTERNS }, (_, i) => i), KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const ROWS: [T8Drum, string][] = [['BD', 'Kick'], ['SD', 'Snare'], ['LT', 'Tom'], ['HT', 'Clap'], ['CH', 'Closed hat'], ['OH', 'Open hat'], ['AC', 'Accent']];
  const MODES: [Mode, string, string][] = [['app', 'App sounds', 'Nothing needs to be plugged in. These are stand-in sounds, not the T-8’s.'], ['notes', 'T-8 sounds', 'The T-8 plays this pattern with its own sounds, including changes you haven’t written yet.'], ['clock', 'T-8 sequencer', 'The T-8 plays the pattern it has stored, in time with Jam. Changes you haven’t written aren’t in it.']];
  const saved = $derived(app.of('t8')[0]);
  const base = $derived(saved && app.backup(saved));

  let drums = $state.raw<Prm | undefined>(), bass = $state.raw<Prm | undefined>();
  let past = $state.raw<[string, string][]>([]), future = $state.raw<[string, string][]>([]);
  /** Step 0 means nothing is picked yet, so the first tap never removes anything. */
  let sel = $state<{ row: T8Drum | 'bass'; step: number }>({ row: 'BD', step: 0 });
  /** The bass grid shows notes from `low` up to `low + span`. */
  let low = $state(33), span = $state(24);
  let page = $state(0), style = $state<Style>('House'), busy = $state(60);
  let key = $state<Key>(rememberedKey());
  function rememberedKey(): Key { try { const k = JSON.parse(localStorage.getItem('jam-key') ?? '') as Key; if (KEYS[k.root] && (k.scale === 'minor' || k.scale === 'major')) return { root: k.root, scale: k.scale }; } catch { /* first visit, or storage is blocked */ } return { root: 9, scale: 'minor' }; }
  $effect(() => { const k = JSON.stringify(key); try { localStorage.setItem('jam-key', k); } catch { /* it just won't be remembered */ } });
  let book = $state(false);
  /** Patterns in the book can only be heard if Jam plays the notes, so the T-8's own sequencer steps aside. */
  async function openBook(): Promise<void> { player.stop(); if (player.mode === 'clock') await player.setMode('notes'); book = true; }
  let lastEdit = { what: '', at: 0 };

  // Open the slot: unsaved work if there is any, otherwise what's on the unit.
  let opened = '';
  $effect(() => { const id = `${app.slot} ${saved?.id}`; if (base && id !== opened) { opened = id; untrack(() => load(app.slot)); } });
  function load(i: number): void {
    const w = app.waiting.t8?.find((c) => c.to === i); drums = w ? Prm.parse(w.files.rhythm!) : base!.read(i, 'rhythm'); bass = w ? Prm.parse(w.files.bass!) : base!.read(i, 'bass');
    past = []; future = []; page = 0; sel = { row: 'BD', step: 0 }; fit();
  }
  /** Puts the bass notes in view. */
  function fit(): void { const n = Array.from({ length: 32 }, (_, i) => t8Bass(bass!, i + 1)).flatMap((b) => b.kind === 'note' ? [b.note] : []); low = n.length ? Math.max(12, Math.min(...n) - ((Math.min(...n) - key.root) % 12 + 12) % 12) : 24 + key.root; span = Math.max(24, n.length ? Math.max(...n) - low : 0); }

  const long = $derived(drums?.int('LENGTH') ?? 16), bassLong = $derived(bass?.int('LENGTH') ?? 16), steps = $derived(Math.max(long, bassLong));
  const cols = $derived(Array.from({ length: 16 }, (_, i) => page * 16 + i + 1));
  const changed = $derived.by(() => { if (!base || !drums || !bass) return false; return base.read(app.slot, 'rhythm').toString() !== drums.toString() || base.read(app.slot, 'bass').toString() !== bass.toString(); });
  const noteRows = $derived.by(() => { if (!bass) return []; const used = new Set(Array.from({ length: 32 }, (_, i) => t8Bass(bass!, i + 1)).flatMap((b) => b.kind === 'note' ? [b.note] : [])); return Array.from({ length: span + 1 }, (_, i) => low + span - i).filter((n) => n <= 96 && (inKey(n, key) || used.has(n))); });
  const hidden = $derived(bass ? Array.from({ length: bassLong }, (_, i) => t8Bass(bass!, i + 1)).filter((b) => b.kind === 'note' && (b.note < low || b.note > low + span)).length : 0);
  /** The note sounding at each step, so holds can be drawn as one long bar. */
  const line = $derived.by(() => { let n: number | undefined; return Array.from({ length: 32 }, (_, i) => { const b: T8Bass = bass ? t8Bass(bass, i + 1) : { kind: 'rest' }; if (b.kind === 'note') n = b.note; else if (b.kind === 'rest') n = undefined; return { b, n }; }); });
  const hit = $derived(drums && sel.step && sel.row !== 'bass' ? t8Hit(drums, sel.step, sel.row) : undefined), picked = $derived(bass && sel.row === 'bass' ? t8Bass(bass, sel.step) : undefined);
  const now = $derived(player.step < 0 ? 0 : player.step % long + 1), bassNow = $derived(player.step < 0 ? 0 : player.step % bassLong + 1);

  /** Every change goes through here. Edits to the same thing in quick succession undo together. */
  function edit(what: string, f: (d: Prm, b: Prm) => void): void {
    if (!drums || !bass) return; const d = drums.clone(), b = bass.clone(); f(d, b); if (d.toString() === drums.toString() && b.toString() === bass.toString()) return;
    const t = performance.now(); if (what !== lastEdit.what || t - lastEdit.at > 700) past = [...past.slice(-99), [drums.toString(), bass.toString()]]; lastEdit = { what, at: t };
    future = []; drums = d; bass = b; later();
  }
  function travel(from: 'past' | 'future'): void {
    const list = from === 'past' ? past : future, to = list.at(-1); if (!to || !drums || !bass) return; const here: [string, string] = [drums.toString(), bass.toString()];
    if (from === 'past') { past = list.slice(0, -1); future = [...future, here]; } else { future = list.slice(0, -1); past = [...past, here]; }
    drums = Prm.parse(to[0]); bass = Prm.parse(to[1]); lastEdit = { what: '', at: 0 }; later();
  }
  // Keep work as it's made: an edited pattern waits for the next write, and one put back to how it was doesn't.
  let timer: ReturnType<typeof setTimeout> | undefined;
  function later(): void { clearTimeout(timer); timer = setTimeout(() => void keep(), 350); }
  async function keep(): Promise<void> {
    clearTimeout(timer); timer = undefined; if (!drums || !bass || !base || !saved) return; const slot = app.slot, c = { to: slot, from: slot, takenAt: saved.takenAt, files: { rhythm: drums.toBytes(), bass: bass.toBytes() } };
    if (samePattern(new Backup('t8', changeAsFiles(unit, c), true), slot, base, slot)) await app.unqueue('t8', slot); else await app.queue('t8', [c]);
  }
  async function open(i: number): Promise<void> { if (timer) await keep(); app.slot = i; }
  onDestroy(() => { if (timer) void keep(); player.stop(); });

  const OFF: T8Hit = { on: false, velocity: 0, subStep: 'off', chance: 100, subChance: 100 };
  function drum(row: T8Drum, step: number): void {
    const h = t8Hit(drums!, step, row), again = sel.row === row && sel.step === step; sel = { row, step };
    if (h.on && !again) return hear(h); edit(`${row}${step}`, (d) => setT8Hit(d, step, row, h.on ? OFF : { ...OFF, on: true, velocity: 80 })); if (!h.on) hear({ ...OFF, on: true, velocity: 80 });
  }
  function hear(h: T8Hit): void { if (sel.row !== 'bass' && sel.row !== 'AC') for (const e of hitSounds(sel.row, { ...h, chance: 100 }, { flam: drums!.int('FLAM') / 200 })) void player.tap(e); }
  /** Plays the hit once a slider is let go, so a change is heard without starting the whole pattern. */
  const heard = (): void => { if (hit) hear(hit); };
  const change = (x: Partial<T8Hit>): void => { const { row, step } = sel; if (row !== 'bass' && hit) edit(`${row}${step}${Object.keys(x)}`, (d) => setT8Hit(d, step, row, { ...hit, ...x })); };
  function note(n: number, step: number): void {
    const b = t8Bass(bass!, step), same = b.kind === 'note' && b.note === n, again = sel.row === 'bass' && sel.step === step; sel = { row: 'bass', step };
    if (same && !again) { void player.tap({ kind: 'bass', note: n, velocity: 90, at: 0, length: 1, slide: false }); return; }
    edit(`bass${step}`, (_, p) => setT8Bass(p, step, same ? { kind: 'rest' } : { kind: 'note', note: n, accent: b.kind === 'note' && b.accent, slide: b.kind === 'note' && b.slide })); if (!same) void player.tap({ kind: 'bass', note: n, velocity: 90, at: 0, length: 1, slide: false });
  }
  const tune = (x: Partial<Extract<T8Bass, { kind: 'note' }>>): void => { if (picked?.kind === 'note') edit(`bass${sel.step}${Object.keys(x)}`, (_, p) => setT8Bass(p, sel.step, { ...picked, ...x })); };
  const held = $derived.by(() => { let n = 0; while (sel.step + n + 1 <= bassLong && line[sel.step + n]?.b.kind === 'hold') n++; return n; });
  /** Stretches the picked note over the following steps, or lets them go. */
  function hold(n: number): void { edit(`hold${sel.step}`, (_, p) => { for (let k = 1; sel.step + k <= bassLong; k++) { const s = sel.step + k, b = t8Bass(p, s); if (k <= n) setT8Bass(p, s, { kind: 'hold' }); else if (b.kind === 'hold') setT8Bass(p, s, { kind: 'rest' }); else break; } }); }
  function keys(e: KeyboardEvent): void {
    const el = e.target as HTMLElement, typing = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && (el as HTMLInputElement).type !== 'range';
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing && !book) { e.preventDefault(); travel(e.shiftKey ? 'future' : 'past'); }
    else if (e.key === ' ' && !book && !typing && el.tagName !== 'BUTTON') { e.preventDefault(); start(); }
    else if (el.dataset.cell && e.key.startsWith('Arrow')) { const [r, c] = el.dataset.cell.split(',').map(Number) as [number, number], to = { ArrowRight: [r, c + 1], ArrowLeft: [r, c - 1], ArrowDown: [r + 1, c], ArrowUp: [r - 1, c] }[e.key]; const next = to && document.querySelector<HTMLElement>(`[data-cell="${to[0]},${to[1]}"]`); if (next) { e.preventDefault(); next.focus(); } }
  }
  const start = (): void => { void player.play(() => ({ drums: drums!, bass: bass! }), app.slot); };
  const lengths = Array.from({ length: 32 }, (_, i) => i + 1);
</script>

<svelte:window onkeydown={keys} />
{#if !base || !drums || !bass}
  <main class="on-color none" style:background={unit.color}><h1>Back up your T-8 first</h1><p>The editor starts from the patterns on your T-8, so Jam needs one backup of it.</p><div class="row"><button class="btn solid big" onclick={() => app.begin('t8', 'back up')}>Back up the T-8</button><button class="btn big" onclick={() => app.go('library', 't8')}>Add a backup I have</button></div></main>
{:else}
  <main>
    <div class="head">
      <div class="title"><h1>T-8 <label><span class="sr">Pattern</span><select class="field num" value={app.slot} onchange={(e) => open(Number(e.currentTarget.value))}>{#each ALL as i}<option value={i}>{slotName(unit, i)}{app.waiting.t8?.some((c) => c.to === i) ? ', changed' : ''}</option>{/each}</select></label></h1><p role="status">{changed ? 'Changed. It’s kept here until you write it to the T-8.' : 'The same as on the T-8.'}</p></div>
      <div class="row"><button class="btn" disabled={!past.length} onclick={() => travel('past')}>Undo</button><button class="btn" disabled={!future.length} onclick={() => travel('future')}>Redo</button></div>
      <span class="gap"></span>
      <label class="tempo">Tempo <input class="field num" type="number" min="40" max="240" value={player.bpm} onchange={(e) => { player.setBpm(e.currentTarget.valueAsNumber); e.currentTarget.value = String(player.bpm); }}></label>
      <button class="btn solid play" onclick={start}>{player.playing ? 'Stop' : 'Play'}</button>
    </div>
    <div class="through"><div class="seg" role="group" aria-label="Play through">{#each MODES as [m, name] (m)}<button aria-pressed={player.mode === m} onclick={() => player.setMode(m)}>{name}</button>{/each}</div><p>{MODES.find(([m]) => m === player.mode)![2]}</p></div>
    {#if player.trouble}<p class="trouble" role="alert">{player.trouble}</p>{/if}
    <div class="cols">
      <section class="on-color grid" style:background={unit.color} aria-label="Pattern">
        <div class="bar"><h2>Drums</h2><label>Steps <select class="field num" value={long} onchange={(e) => edit('LENGTH', (d) => d.set('LENGTH', Number(e.currentTarget.value)))}>{#each lengths as n}<option>{n}</option>{/each}</select></label><span class="gap"></span>
          {#if steps > 16}<div class="pages" role="group" aria-label="Steps shown">{#each [0, 1] as p}<button aria-pressed={page === p} onclick={() => { page = p; }}>{p ? '17 to 32' : '1 to 16'}</button>{/each}</div>{/if}</div>
        <div class="scroll"><div class="cells">
          {#each ROWS as [row, name], r (row)}<span class="name">{name}</span>
            {#each cols as s, c (s)}{@const h = t8Hit(drums, s, row)}<button class="cell" class:beat={c % 4 === 0} class:on={h.on} class:now={s === now} class:past={s > long} class:sel={sel.row === row && sel.step === s} data-cell="{r},{c}" aria-pressed={h.on} aria-label="{name}, step {s}{h.on ? `, loudness ${h.velocity / 10}${h.chance < 100 ? `, ${h.chance}% chance` : ''}` : ''}" onclick={() => drum(row, s)}><i style:height="{h.on ? Math.max(14, h.velocity) : 0}%"></i>{#if h.on && h.subStep !== 'off'}<b aria-hidden="true">{h.subStep === 'flam' ? 'f' : h.subStep[2]}</b>{/if}</button>{/each}{/each}
        </div></div>
        <div class="bar"><h2>Bass</h2><label>Steps <select class="field num" value={bassLong} onchange={(e) => edit('BASSLENGTH', (_, b) => b.set('LENGTH', Number(e.currentTarget.value)))}>{#each lengths as n}<option>{n}</option>{/each}</select></label>
          <label>Key <select class="field" bind:value={key.root}>{#each KEYS as k, i}<option value={i}>{k}</option>{/each}</select></label><label><span class="sr">Scale</span><select class="field" bind:value={key.scale}><option value="minor">minor</option><option value="major">major</option></select></label><span class="gap"></span>
          <button class="btn" disabled={low <= 12} onclick={() => { low = Math.max(12, low - 12); }}>Lower</button><button class="btn" disabled={low >= 72} onclick={() => { low = Math.min(72, low + 12); }}>Higher</button></div>
        {#if hidden}<p>{hidden === 1 ? '1 note is' : `${hidden} notes are`} out of view. <button class="btn plain" onclick={fit}>Show them</button></p>{/if}
        <div class="scroll"><div class="cells notes">
          {#each noteRows as n, r (n)}<span class="name" class:root={n % 12 === key.root}>{noteName(n)}{#if !inKey(n, key)}<em> out of key</em>{/if}</span>
            {#each cols as s, c (s)}{@const x = line[s - 1]!}{@const on = x.b.kind === 'note' && x.n === n}{@const tail = x.b.kind === 'hold' && x.n === n}<button class="cell" class:beat={c % 4 === 0} class:full={on} class:tail class:slide={(on || tail) && x.b.kind === 'note' && x.b.slide} class:loud={on && x.b.kind === 'note' && x.b.accent} class:now={s === bassNow} class:past={s > bassLong} class:sel={on && sel.row === 'bass' && sel.step === s} data-cell="{r + 20},{c}" aria-pressed={on} aria-label="{noteName(n)}, step {s}{tail ? ', held' : ''}" onclick={() => note(n, s)}></button>{/each}{/each}
        </div></div>
      </section>

      <aside>
        <section class="on-color pick" aria-label="Selected step">
          {#if player.mode === 'clock' && changed}<div class="notyet"><p><strong>You&rsquo;re hearing the stored pattern.</strong> The T-8&rsquo;s sequencer can&rsquo;t play changes until you write them.</p><button class="btn solid" onclick={() => player.setMode('notes')}>Use T-8 sounds instead</button></div>{/if}
          {#if !sel.step}<h2>Pick a step</h2><p>Tap a hit or a note to change it. Tap an empty square to add one.</p>
          {:else if sel.row !== 'bass' && hit}<h2>{ROWS.find(([r]) => r === sel.row)![1]}, step {sel.step}</h2>
            {#if !hit.on}<p>Tap an empty square to add a hit. Tap a hit to pick it, and again to remove it.</p>
            {:else if sel.row === 'AC'}<p>Everything on this step plays louder.</p>
            {:else}
              <label><span>Loudness <b class="val">{hit.velocity / 10} of 10</b></span><input type="range" min="0" max="10" value={hit.velocity / 10} oninput={(e) => change({ velocity: e.currentTarget.valueAsNumber * 10 })} onchange={heard}></label>
              <label><span>Chance <b class="val">{hit.chance}%</b></span><input type="range" min="0" max="10" value={hit.chance / 10} oninput={(e) => change({ chance: e.currentTarget.valueAsNumber * 10 })}></label>
              <p>{hit.velocity === 0 ? 'At loudness 0 this hit is silent.' : hit.chance === 0 ? 'At 0% this hit never plays, and neither do its repeats.' : 'How often this hit plays. Lower it on a hi-hat to make a loop feel less mechanical.'}</p>
              <div><h3>Repeats</h3><div class="opts" role="group" aria-label="Repeats">{#each [['off', 'One'], ['1/2', '2'], ['1/3', '3'], ['1/4', '4'], ['flam', 'Flam']] as const as [v, name]}<button aria-pressed={hit.subStep === v} onclick={() => { change({ subStep: v }); heard(); }}>{name}</button>{/each}</div></div>
              {#if hit.subStep !== 'off' && hit.subStep !== 'flam'}<label><span>Chance of each repeat <b class="val">{hit.subChance}%</b></span><input type="range" min="0" max="10" value={hit.subChance / 10} oninput={(e) => change({ subChance: e.currentTarget.valueAsNumber * 10 })}></label>{/if}
            {/if}
          {:else if picked}<h2>Bass, step {sel.step}</h2>
            {#if picked.kind !== 'note'}<p>Tap a square to add a note. Tap a note to pick it, and again to remove it.</p>
            {:else}<p class="big">{noteName(picked.note)}</p>
              <label><span>Held for <b class="val">{held + 1} {held ? 'steps' : 'step'}</b></span><input type="range" min="0" max={Math.max(1, bassLong - sel.step)} value={held} disabled={sel.step >= bassLong} oninput={(e) => hold(e.currentTarget.valueAsNumber)}></label>
              <div class="opts"><button aria-pressed={picked.accent} onclick={() => tune({ accent: !picked.accent })}>Accent</button><button aria-pressed={picked.slide} onclick={() => tune({ slide: !picked.slide })}>Slide</button></div>
              <p>An accent makes the note louder and brighter. A slide glides into the next note.</p>{/if}
          {/if}
        </section>
        <section class="make"><h2>Make me a pattern</h2>
          <label><span>How busy <b class="val">{busy}%</b></span><input type="range" min="0" max="100" step="10" bind:value={busy}></label>
          <div class="styles" role="group" aria-label="Drum style">{#each STYLE_NAMES as s}<button aria-pressed={style === s} onclick={() => { style = s; player.setBpm(styleTempo(s)); }}>{s} <small class="num">{styleTempo(s)}<span class="sr"> BPM</span></small></button>{/each}</div>
          <button class="btn gen" onclick={() => edit(`gen${performance.now()}`, (d) => generateDrums(d, style, busy / 100))}>New drums</button>
          <button class="btn" onclick={() => edit(`vary${performance.now()}`, (d) => varyDrums(d))}>Change the drums a little</button>
          <button class="btn" onclick={openBook}>Open the pattern book</button>
          <button class="btn gen" onclick={() => { edit(`gen${performance.now()}`, (_, b) => generateBass(b, key, busy / 100)); fit(); }}>New bass line</button>
          <label><span>Swing <b class="val">{Math.round(drums.int('SHUFFLE') / 2)}%</b></span><input type="range" min="0" max="200" step="20" value={drums.int('SHUFFLE')} oninput={(e) => edit('SHUFFLE', (d) => d.set('SHUFFLE', e.currentTarget.valueAsNumber))}></label>
        </section>
        {#if changed}<button class="btn" onclick={() => edit(`back${performance.now()}`, (d, b) => { for (const [p, part] of [[d, 'rhythm'], [b, 'bass']] as const) { const o = base.read(app.slot, part); for (const k of o.keys) p.set(k, o.raw(k)); } })}>Back to what&rsquo;s on the T-8</button>{/if}
        <button class="btn solid big" disabled={!app.waiting.t8?.length} onclick={async () => { if (timer) await keep(); app.begin('t8', 'write'); }}>Write to the T-8</button>
      </aside>
    </div>
  </main>
{/if}

{#if book && drums && bass}<PatternBook {drums} {bass} slot={app.slot} onuse={(bars) => { edit(`book${performance.now()}`, (d) => useBars(d, bars)); page = 0; sel = { row: 'BD', step: 0 }; }} onclose={() => { book = false; }} />{/if}

<style>
  main { display: flex; flex-direction: column; gap: 14px; }
  .none { align-items: flex-start; gap: 18px; padding: 40px 28px; border-radius: 24px; font-size: 18px; } .none h1 { font-size: clamp(38px, 5vw, 60px); }
  .head { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 20px; } .head h1 { display: flex; align-items: center; gap: 12px; font-size: 30px; } .head h1 .field { font-size: 24px; font-weight: 700; } .title p { margin-top: 4px; color: var(--soft); }
  .gap { flex: 1; }
  .tempo { display: flex; align-items: center; gap: 8px; font-weight: 600; } .tempo input { width: 84px; }
  .play { width: 116px; min-height: 52px; border-radius: 26px; font-size: 17px; font-weight: 700; }
  .through { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; color: var(--soft); }
  .seg { display: flex; flex-wrap: wrap; gap: 4px; padding: 4px; border-radius: 26px; background: var(--raised); color: var(--light); } .seg button { min-height: 44px; padding: 0 16px; border: 0; border-radius: 22px; background: transparent; font-weight: 600; } .seg button:hover { background: #3d3945; } .seg button[aria-pressed='true'] { background: #ff7d5c; color: var(--ink); }
  .trouble { padding: 14px 18px; border-radius: 14px; background: var(--light); color: var(--ink); font-weight: 500; }
  .cols { display: grid; grid-template-columns: minmax(0, 1fr) 310px; gap: 14px; align-items: start; }
  .grid { display: flex; flex-direction: column; gap: 14px; min-width: 0; padding: 20px; border-radius: 20px; }
  h2 { font-size: 22px; } h3 { margin-bottom: 8px; font-size: 16px; letter-spacing: 0; }
  .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; } .bar label { display: flex; align-items: center; gap: 8px; font-weight: 600; }
  .pages { display: flex; gap: 4px; } .pages button { min-height: 44px; padding: 0 14px; border: 0; border-bottom: 4px solid rgb(23 21 28 / 0.2); background: transparent; font-weight: 600; } .pages button[aria-pressed='true'] { border-color: var(--ink); font-weight: 700; }
  .scroll { overflow-x: auto; margin: -5px; padding: 5px; }
  .cells { display: grid; grid-template-columns: 112px repeat(16, minmax(0, 1fr)); gap: 5px; min-width: 836px; } .notes { gap: 3px 5px; }
  .name { display: flex; align-items: center; font-weight: 600; } .notes .name { gap: 5px; font-weight: 500; } .notes .root { font-weight: 700; } em { font-size: 13px; font-style: normal; white-space: nowrap; }
  .cell { position: relative; height: 44px; padding: 0; border: 0; border-radius: 9px; overflow: hidden; background: rgb(23 21 28 / 0.11); } .cell.beat { background: rgb(23 21 28 / 0.2); } .cell:hover { background: rgb(23 21 28 / 0.3); }
  .notes .cell { height: 28px; border-radius: 7px; background: rgb(23 21 28 / 0.07); } .notes .cell.beat { background: rgb(23 21 28 / 0.14); } .notes .cell:hover { background: rgb(23 21 28 / 0.26); }
  .cell i { position: absolute; inset: auto 0 0; background: var(--ink); } .cell b { position: absolute; inset: auto 0 3px; color: #fff; font-size: 14px; }
  .cell.on { background: rgb(23 21 28 / 0.3); } .cell.past { opacity: 0.35; }
  .cell.now { background: rgb(255 255 255 / 0.75); }
  .notes .cell.full, .notes .cell.tail { background: var(--ink); } .notes .cell.tail { margin-left: -6px; border-radius: 0 7px 7px 0; } .notes .cell.slide { margin-right: -6px; border-radius: 7px 0 0 7px; } .notes .cell.loud { box-shadow: inset 0 5px 0 #fff; } .notes .cell.full.now, .notes .cell.tail.now { background: #fff; }
  .cell.sel { outline: 3px solid #fff; outline-offset: 0; } .cell:focus-visible { outline: 3px solid var(--ink); outline-offset: 2px; z-index: 1; }
  aside { display: flex; flex-direction: column; gap: 12px; }
  aside section { display: flex; flex-direction: column; gap: 12px; padding: 20px; border-radius: 20px; } .pick { background: var(--light); min-height: 160px; } .make { background: var(--raised); }
  aside label { display: flex; flex-direction: column; gap: 4px; font-weight: 600; } aside label span { display: flex; justify-content: space-between; } .val { font-variant-numeric: tabular-nums; }
  input[type='range'] { width: 100%; height: 28px; margin: 0; accent-color: currentColor; }
  .big { font-size: 34px; } p.big { font-weight: 700; line-height: 1; } aside .btn.big { font-size: 18px; }
  .opts, .styles { display: flex; flex-wrap: wrap; gap: 6px; } .opts button { flex: 1; min-height: 44px; padding: 0 8px; border: 1.5px solid var(--ink); border-radius: 12px; background: transparent; font-weight: 600; } .opts button[aria-pressed='true'] { background: var(--ink); color: #fff; }
  .styles { display: grid; grid-template-columns: 1fr 1fr; } .styles button { min-height: 44px; border: 0; border-radius: 12px; background: #3d3945; font-weight: 600; } .styles button:hover { background: #4b4654; } .styles button[aria-pressed='true'] { background: var(--light); color: var(--ink); }
  .notyet { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; padding: 14px; border-radius: 14px; background: #e4dfea; }
  .styles small { font-size: 14px; font-weight: 500; }
  .btn.gen { border-color: #ff7d5c; background: #ff7d5c; color: var(--ink); font-weight: 700; } .btn.gen:hover:not(:disabled) { background: #ff9276; }
  @media (max-width: 1000px) { .cols { grid-template-columns: minmax(0, 1fr); } aside .pick { order: -1; } }
  @media (max-width: 640px) { .grid { padding: 16px; } .cells { grid-template-columns: 76px repeat(16, 44px); min-width: 0; width: max-content; } em { display: none; } .name { position: sticky; left: -5px; z-index: 2; padding-left: 5px; background: #ff7d5c; font-size: 15px; } }
</style>
