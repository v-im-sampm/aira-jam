<script lang="ts" module>
  import chapters from '../../data/pocket-operations.json' with { type: 'json' };
  import type { Bar, Chapter, Song } from '../core/t8-book.ts';
  const BOOK = chapters as Chapter[];
</script>
<script lang="ts">
  import { setT8Bass } from '../core/meaning.ts';
  import { Prm } from '../core/prm.ts';
  import type { Picture } from '../core/summary.ts';
  import { bookTempo, standIns, useBars } from '../core/t8-book.ts';
  import type { T8Pattern } from '../core/t8-play.ts';
  import { player } from './player.svelte.ts';
  import Thumb from './Thumb.svelte';

  let { drums, bass, slot, onuse, onclose }: { drums: Prm; bass: Prm; slot: number; onuse: (bars: Bar[]) => void; onclose: () => void } = $props();
  let dialog = $state<HTMLDialogElement>(), chapter = $state(BOOK[0]!.title), find = $state('');
  let chosen = $state.raw<{ chapter: string; song: Song; bars: Bar[] } | undefined>();
  const before = player.bpm; let kept = false;
  $effect(() => { dialog?.showModal(); });

  const shown = $derived.by(() => { const q = find.trim().toLowerCase(); return BOOK.filter((c) => q || c.title === chapter).map((c) => ({ ...c, songs: q ? c.songs.filter((s) => `${s.title} ${c.title}`.toLowerCase().includes(q)) : c.songs })).filter((c) => c.songs.length); });
  const total = BOOK.reduce((n, c) => n + c.songs.length, 0);
  /** Ways to load a song: each bar, and each pair that fits the T-8's two bars. */
  const ways = (s: Song): { name: string; bars: Bar[] }[] => s.bars.length === 1 ? [{ name: s.bars[0]!.part ? `Bar ${s.bars[0]!.part}` : 'Play', bars: s.bars }] : [...s.bars.map((b, i) => ({ name: b.part ?? String(i + 1), bars: [b] })), ...s.bars.slice(1).map((b, i) => ({ name: `${s.bars[i]!.part} then ${b.part}`, bars: [s.bars[i]!, b] }))];

  // The same rows for every picture, so patterns can be compared at a glance.
  const ORDER = ['AC', 'CY', 'CB', 'SH', 'OH', 'CH', 'HT', 'MT', 'LT', 'CL', 'HC', 'RS', 'SN', 'BD'];
  const picture = (b: Bar): Picture => { const rows = ORDER.filter((d) => d in b.rows); return { cols: 16, rows: Math.max(4, rows.length), cells: rows.flatMap((d, y) => [...new Set(b.rows[d as keyof Bar['rows']]!.map((h) => Math.floor(Number(h)) - 1))].map((x): [number, number] => [x, y])) }; };

  let sample: T8Pattern | undefined;
  /** Plays a pattern on its own, without touching the one being edited. */
  function choose(c: string, song: Song, bars: Bar[]): void {
    const d = Prm.parse(drums.toString()), b = Prm.parse(bass.toString()); useBars(d, bars); for (let s = 1; s <= 32; s++) setT8Bass(b, s, { kind: 'rest' });
    sample = { drums: d, bass: b }; chosen = { chapter: c, song, bars }; player.setBpm(bookTempo(c, song.title) ?? before); if (!player.playing) void player.play(() => sample!, slot);
  }
  function listen(): void { if (player.playing) player.stop(); else if (sample) void player.play(() => sample!, slot); }
  function take(): void { if (!chosen) return; kept = true; player.stop(); onuse(chosen.bars); dialog?.close(); }
  function closed(): void { player.stop(); if (!kept) player.setBpm(before); onclose(); }
</script>

<dialog bind:this={dialog} onclose={closed} aria-labelledby="book">
  <div class="top"><h1 id="book">Pattern book</h1><label>Find <input class="field" type="search" bind:value={find} placeholder="Amen, dub, trap"></label><button class="btn" onclick={() => dialog?.close()}>Close</button></div>
  <p>{total} drum patterns. Tap one to hear it. Your own pattern stays as it is until you choose <strong>Use it</strong>.</p>
  <div class="mid">
    <div class="chapters" role="group" aria-label="Chapter">{#each BOOK as c (c.title)}<button aria-pressed={!find.trim() && chapter === c.title} onclick={() => { chapter = c.title; find = ''; }}>{c.title}</button>{/each}</div>
    <div class="list">
      {#each shown as c (c.title)}<h2>{c.title}</h2>
        <ul>{#each c.songs as s, i (`${s.title}${i}`)}<li class:on={chosen?.song === s}><h3>{s.title}</h3><div class="pics">{#each s.bars.slice(0, 2) as b}<Thumb picture={picture(b)} height={44} />{/each}</div>
          <div class="ways">{#each ways(s) as w (w.name)}<button aria-pressed={chosen?.song === s && chosen.bars.length === w.bars.length && chosen.bars.every((b, k) => b === w.bars[k])} aria-label="{s.title}, {w.name}" onclick={() => choose(c.title, s, w.bars)}>{w.name}</button>{/each}</div></li>{/each}</ul>
      {:else}<p>Nothing matches &ldquo;{find}&rdquo;.</p>{/each}
      <p class="credit">Patterns from <a href="https://shittyrecording.studio/" target="_blank" rel="noreferrer">Pocket Operations</a>, compiled by Paul Wenzel, 2019 edition, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">Creative Commons Attribution</a>. Typed up by Jan Forst for <a href="https://darosh.github.io/pocket-patterns/" target="_blank" rel="noreferrer">Pocket Patterns</a>. Adapted to the T-8&rsquo;s drums. Tempos are Jam&rsquo;s.</p>
    </div>
  </div>
  {#if player.trouble}<p class="note" role="alert">{player.trouble}</p>{/if}
  {#if chosen}<div class="foot on-color"><div role="status"><strong>{chosen.song.title}</strong>, {player.bpm} BPM{#each standIns(chosen.bars) as n}<br>{n}{/each}</div><span class="gap"></span><button class="btn" onclick={listen}>{player.playing ? 'Stop' : 'Listen'}</button><button class="btn solid" onclick={take}>Use it</button></div>{/if}
</dialog>

<style>
  dialog { width: min(1120px, calc(100vw - 24px)); height: min(860px, calc(100dvh - 24px)); margin: auto; padding: 22px; border: 0; border-radius: 24px; background: #211e28; color: var(--light); } dialog[open] { display: flex; flex-direction: column; gap: 14px; } dialog::backdrop { background: rgb(0 0 0 / 0.7); }
  .top { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; } h1 { flex: 1; font-size: 32px; } .top label { display: flex; align-items: center; gap: 8px; font-weight: 600; } .top input { width: 200px; }
  .mid { flex: 1; min-height: 0; display: grid; grid-template-columns: 190px minmax(0, 1fr); gap: 18px; }
  .chapters { display: flex; flex-direction: column; gap: 4px; overflow-y: auto; padding: 3px; } .chapters button { flex: none; min-height: 44px; padding: 0 14px; border: 0; border-radius: 12px; background: transparent; font-weight: 600; text-align: left; } .chapters button:hover { background: #3d3945; } .chapters button[aria-pressed='true'] { background: #ff7d5c; color: var(--ink); }
  .list { overflow-y: auto; padding: 3px; display: flex; flex-direction: column; gap: 12px; } h2 { font-size: 20px; }
  ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 10px; } li { display: flex; flex-direction: column; gap: 10px; padding: 14px; border-radius: 16px; background: var(--ground); } li.on { box-shadow: 0 0 0 3px #ff7d5c; } h3 { font-size: 17px; letter-spacing: 0; }
  .pics { flex: 1; display: flex; align-items: flex-start; gap: 8px; color: #ff7d5c; }
  .ways { display: flex; flex-wrap: wrap; gap: 6px; } .ways button { min-width: 44px; min-height: 44px; padding: 0 14px; border: 1.5px solid #8a8394; border-radius: 22px; background: transparent; font-weight: 600; } .ways button:hover { background: #3d3945; } .ways button[aria-pressed='true'] { border-color: #ff7d5c; background: #ff7d5c; color: var(--ink); }
  .credit { margin-top: 8px; font-size: 15px; color: var(--soft); max-width: 75ch; } a { color: inherit; }
  .note { padding: 12px 16px; border-radius: 12px; background: var(--light); color: var(--ink); }
  .foot { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 12px 14px 12px 18px; border-radius: 18px; background: #ff7d5c; } .gap { flex: 1; }
  @media (max-width: 760px) { dialog { padding: 16px; } .mid { display: flex; flex-direction: column; gap: 10px; } .chapters { flex: none; flex-direction: row; overflow-x: auto; } .chapters button { white-space: nowrap; background: var(--ground); } .list { flex: 1; min-height: 0; } h1 { font-size: 26px; } .top label { order: 3; width: 100%; } .top input { flex: 1; } }
</style>
