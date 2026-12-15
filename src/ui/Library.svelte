<script lang="ts">
  import { samePattern, summarise, describe } from '../core/summary.ts';
  import { Backup } from '../core/backup.ts';
  import { changeAsFiles, takeChange } from '../core/transfer.ts';
  import { fileName, packAll, type Saved } from '../core/library.ts';
  import { PATTERNS, slotName, UNITS, UNIT_IDS } from '../core/units.ts';
  import AddFiles from './AddFiles.svelte';
  import Thumb from './Thumb.svelte';
  import { app, count, download, when } from './state.svelte.ts';

  const ALL = Array.from({ length: PATTERNS }, (_, i) => i);
  const unit = $derived(UNITS[app.unit]);
  const list = $derived(app.of(app.unit));
  const shown = $derived(list.find((s) => s.id === app.showing[app.unit]) ?? list[0]);
  const newest = $derived(list[0]);
  const isNewest = $derived(shown === newest);
  const b = $derived(shown && app.backup(shown));
  const now = $derived(newest && app.backup(newest));

  // What to compare with: the person's choice, or the newest backup when looking at an old one, or the one before the newest.
  let chosen = $state<string | undefined>();
  const other = $derived(chosen === '' ? undefined : list.find((s) => s.id === chosen && s !== shown) ?? (isNewest ? list[1] : newest));
  const o = $derived(other && app.backup(other));
  const differs = $derived(b && o ? new Set(ALL.filter((i) => !samePattern(b, i, o, i))) : new Set<number>());
  const tiles = $derived(b ? ALL.map((i) => ({ i, name: slotName(unit, i), sum: b.hasPattern(i) ? summarise(b, i) : undefined })) : []);
  const queue = $derived(app.waiting[app.unit] ?? []);
  const newer = $derived(now ? queue.filter((c) => { try { return !samePattern(new Backup(unit.id, changeAsFiles(unit, c), true), c.to, now, c.to); } catch { return true; } }).length : 0);
  const queued = $derived(new Set(queue.map((c) => c.to)));

  let picked = $state<number | undefined>();
  /** The slot to copy into. Undefined until chosen when the pattern is already where it would go. */
  let into = $state<number | undefined>();
  let sure = $state(false);
  let detail = $state<HTMLElement>();
  $effect(() => { void app.unit; picked = undefined; chosen = undefined; sure = false; });
  $effect(() => { void shown?.id; sure = false; });
  const tile = $derived(picked === undefined ? undefined : tiles[picked]);
  const changes = $derived(picked !== undefined && b && o?.hasPattern(picked) && b.hasPattern(picked) ? describe(o, picked, b, picked) : undefined);
  const pointless = $derived(!!b && !!now && picked !== undefined && into !== undefined && samePattern(b, picked, now, into));
  const replaced = $derived(into !== undefined && now?.hasPattern(into) ? summarise(now, into) : undefined);

  function pick(i: number): void { picked = picked === i ? undefined : i; into = b && now && samePattern(b, i, now, i) ? undefined : i; if (picked !== undefined && matchMedia('(max-width: 1099px)').matches) requestAnimationFrame(() => detail?.scrollIntoView({ block: 'nearest' })); }
  function arrows(e: KeyboardEvent, i: number): void {
    const cols = getComputedStyle((e.currentTarget as HTMLElement).parentElement!).gridTemplateColumns.split(' ').length;
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + cols, ArrowUp: i - cols }[e.key]; if (to === undefined || to < 0 || to >= PATTERNS) return;
    e.preventDefault(); document.getElementById(`tile-${to}`)?.focus();
  }
  const from = (s: Saved): string => ({ drive: 'Read from the unit', file: 'Added from a file', 'before write': 'Saved before a write', 'after write': 'Written by Jam' })[s.from];
  const label = (s: Saved): string => when(s.takenAt) + (s.note ? `, ${s.note}` : '');
  async function wholeBackup(s: Saved): Promise<void> { await app.queueAll(s); }
</script>

{#if app.error}<p class="error" role="alert">{app.error}</p>{/if}
{#if !app.saved.length}
  <main class="first">
    <h1>Start with a backup</h1>
    <p>A backup is a copy of every pattern on a unit. Once Jam has one, you can look through your patterns, compare dates and put old ones back.</p>
    <div class="starts">{#each UNIT_IDS as id}<button class="on-color" style:background={UNITS[id].color} onclick={() => app.begin(id, 'back up')}><strong>{UNITS[id].name}</strong><span>Back it up</span></button>{/each}</div>
    <p>Already have backups? Drop the zip files anywhere on this page, or choose them.</p>
    <div class="row"><AddFiles /></div>
  </main>
{:else}
  <main>
    <h1 class="sr">Library</h1>
    <div class="tabs" role="group" aria-label="Unit">
      {#each UNIT_IDS as id}{@const last = app.of(id)[0]}
        <button class="on-color" style:background={UNITS[id].color} aria-pressed={app.unit === id} onclick={() => app.go('library', id)}><strong>{UNITS[id].name}</strong><span>{last ? when(last.takenAt) : 'No backups yet'}</span></button>
      {/each}
    </div>
    <div class="cols" class:with={tile && shown}>
      <aside>
        <h2>{unit.name} backups</h2>
        <ul>{#each list as s (s.id)}<li><button class="date" aria-pressed={s === shown} style:--c={unit.color} onclick={() => { app.showing = { ...app.showing, [app.unit]: s.id }; }}><strong>{when(s.takenAt)}</strong>{#if s.note}<span>{s.note}</span>{/if}<span class="quiet">{from(s)}</span></button></li>{/each}</ul>
        <div class="row"><button class="btn solid" onclick={() => app.begin(app.unit, 'back up')}>Back up the {unit.name}</button><AddFiles /></div>
        <div class="keep"><p>Backups are kept in this browser, on this computer. Save a copy elsewhere too.</p><button class="btn" onclick={() => download('Jam library.zip', packAll(app.saved))}>Save everything as a zip</button></div>
      </aside>

      {#if b && shown}
        <section class="on-color panel" style:background={unit.color} aria-label="Patterns in this backup">
          <div class="top">
            <div><h2>{when(shown.takenAt)}</h2><p>{isNewest ? `Newest backup of the ${unit.name}` : `Older backup of the ${unit.name}`}{#if b.unit.partialBackup}, {count(tiles.filter((t) => t.sum).length, 'pattern')}. Samples aren&rsquo;t included{/if}.</p></div>
            <div class="row">
              {#if !isNewest}<button class="btn solid" onclick={() => wholeBackup(shown)}>Put this whole backup back</button>{/if}
              <button class="btn" onclick={() => download(fileName(shown), shown.zip)}>Save as zip</button>
              {#if sure}<button class="btn" onclick={async () => { await app.remove(shown); }}>Yes, delete it</button><button class="btn plain" onclick={() => { sure = false; }}>Keep it</button>{:else}<button class="btn" onclick={() => { sure = true; }}>Delete</button>{/if}
            </div>
          </div>
          <div class="row tools">
            <label class="note">Note <input class="field" value={shown.note} maxlength="200" onchange={(e) => app.note(shown, e.currentTarget.value)}></label>
            {#if list.length > 1}<label>Compare with <select class="field" value={other?.id ?? ''} onchange={(e) => { chosen = e.currentTarget.value; }}><option value="">Nothing</option>{#each list.filter((s) => s !== shown) as s}<option value={s.id}>{label(s)}</option>{/each}</select></label>
              {#if other}<p><strong>{differs.size ? `${count(differs.size, 'pattern')} ${differs.size === 1 ? 'is' : 'are'} different` : 'Every pattern is the same'}</strong></p>{/if}{/if}
          </div>
          <div class="grid">
            {#each tiles as t (t.i)}
              {#if t.i % unit.perBank === 0}<h3>Bank {t.i / unit.perBank + 1}</h3>{/if}
              <button id="tile-{t.i}" class="tile" class:differs={differs.has(t.i)} class:empty={!t.sum || t.sum.empty} aria-pressed={picked === t.i} style:--c={unit.color} onclick={() => pick(t.i)} onkeydown={(e) => arrows(e, t.i)}
                aria-label="Pattern {t.name}{!t.sum ? ', not in this backup' : t.sum.empty ? ', empty' : ''}{differs.has(t.i) ? ', different' : ''}{queued.has(t.i) ? ', waiting to be replaced' : ''}">
                <span class="no num">{t.name}{#if differs.has(t.i)}<b class="mark">Changed</b>{/if}{#if queued.has(t.i)}<b class="mark">Waiting</b>{/if}</span>
                {#if t.sum && !t.sum.empty}<Thumb picture={t.sum.picture} />{:else}<span class="none">{t.sum ? 'Empty' : 'None'}</span>{/if}
              </button>
            {/each}
          </div>
        </section>
        {#if tile && picked !== undefined}
          <section class="detail on-color" bind:this={detail} aria-label="Pattern {tile.name}">
            <div class="top"><h2 class="num">{tile.name}</h2><button class="btn plain" onclick={() => { picked = undefined; }}>Close</button></div>
            {#if !tile.sum}<p>This slot isn&rsquo;t in the backup. The {unit.name} only includes patterns it has stored.</p>
            {:else}
              <p>{tile.sum.empty ? 'Empty' : `${count(tile.sum.steps, 'step')}${tile.sum.bpm ? `, ${tile.sum.bpm} BPM` : ''}`}</p>
              {#if !tile.sum.empty}<div class="pic" style:background={unit.color}><Thumb picture={tile.sum.picture} height={120} /></div>{/if}
              {#if app.unit === 't8' && isNewest}<button class="btn solid" onclick={() => { app.slot = picked!; app.go('edit', 't8'); }}>Play and edit it</button>{/if}
              {#if other}<div><h3>Compared with {when(other.takenAt)}</h3>
                {#if changes?.length}<ul class="diff">{#each changes.slice(0, 12) as d}<li><span>{d.name}</span><span class="num">{#if d.to !== undefined}{d.from} &rarr; {d.to}{:else}{d.detail}{/if}</span></li>{/each}</ul>{#if changes.length > 12}<p>And {changes.length - 12} more settings.</p>{/if}
                {:else}<p>{changes ? 'The same in both.' : 'It isn’t in that backup.'}</p>{/if}</div>{/if}
              <div class="put"><h3>{into === picked ? `Put it back on the ${unit.name}` : 'Copy it to another slot'}</h3>
                <label>Slot <select class="field num" bind:value={into}><option value={undefined}>Choose</option>{#each ALL as i}<option value={i}>{slotName(unit, i)}</option>{/each}</select></label>
                {#if into === undefined}<p>Nothing changes on the {unit.name} until you write it in Transfer.</p>
                {:else if pointless}<p>{slotName(unit, into)} already has this pattern. Choose another slot.</p>
                {:else}<p>{replaced && !replaced.empty ? `This replaces what’s in ${slotName(unit, into)} now:` : `${slotName(unit, into)} is empty now.`}</p>{#if replaced && !replaced.empty}<div class="pic small"><Thumb picture={replaced.picture} /></div>{/if}{/if}
                <button class="btn solid" disabled={pointless || into === undefined} onclick={() => { if (into !== undefined) void app.queue(app.unit, [takeChange(b, picked!, into, shown.takenAt)]); }}>Add to the next write</button>
              </div>
            {/if}
          </section>
        {/if}
      {:else}
        <section class="on-color panel none-yet" style:background={unit.color}><h2>No {unit.name} backups yet</h2><p>Connect the {unit.name} by USB and Jam will walk you through it.</p><button class="btn solid big" onclick={() => app.begin(app.unit, 'back up')}>Back up the {unit.name}</button></section>
      {/if}
    </div>
    {#if queue.length}
      <div class="tray" role="region" aria-label="Waiting for the {unit.name}">
        <p><strong>{count(queue.length, 'pattern')} waiting for the {unit.name}</strong>{#if queue.length > 8 && now}<br>{newer} of them {newer === 1 ? 'is' : 'are'} different from your newest backup{/if}</p>
        {#if queue.length <= 8}<ul>{#each queue as c (c.to)}<li class="num"><span>{c.from === c.to ? slotName(unit, c.to) : `${slotName(unit, c.from)} into ${slotName(unit, c.to)}`}</span><button aria-label="Remove the change to {slotName(unit, c.to)}" onclick={() => app.unqueue(app.unit, c.to)}><svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 2L10 10M10 2L2 10" /></svg></button></li>{/each}</ul>{/if}
        <span class="gap"></span>
        <button class="btn plain" onclick={() => app.unqueue(app.unit)}>Clear</button>
        <button class="btn solid" onclick={() => app.begin(app.unit, 'write')}>Write to the {unit.name}</button>
      </div>
    {/if}
  </main>
{/if}

<style>
  main { display: flex; flex-direction: column; gap: 16px; }
  .error { padding: 14px 18px; border-radius: 14px; background: var(--light); color: var(--ink); font-weight: 500; }
  .first { max-width: 900px; gap: 24px; padding-top: 4vh; }
  .first h1 { font-size: clamp(38px, 6vw, 64px); font-weight: 700; }
  .first p { max-width: 60ch; font-size: 18px; }
  .starts, .tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
  .starts button, .tabs button { display: flex; flex-direction: column; align-items: flex-start; border: 0; text-align: left; }
  .starts button { gap: 40px; padding: 18px; border-radius: 20px; font-weight: 600; }
  .starts strong { font-size: 38px; line-height: 1; letter-spacing: -0.02em; }
  .starts button:hover, .tabs button:hover { filter: brightness(1.07); }
  .starts button:focus-visible, .tabs button:focus-visible { outline-color: #fff; }
  .tabs button { gap: 2px; padding: 12px 16px; border-radius: 16px; font-size: 15px; font-weight: 500; }
  .tabs strong { font-size: 24px; line-height: 1.1; letter-spacing: -0.02em; }
  .tabs button[aria-pressed='false'] { background: var(--raised) !important; color: var(--light); }
  .cols { display: grid; grid-template-columns: 270px minmax(0, 1fr); gap: 16px; align-items: start; }
  .cols.with { grid-template-columns: 250px minmax(0, 1fr) 330px; }
  aside { display: flex; flex-direction: column; gap: 14px; }
  aside h2 { font-size: 20px; }
  aside ul { display: flex; flex-direction: column; gap: 6px; max-height: 420px; overflow-y: auto; margin: -4px; padding: 4px; }
  .date { display: flex; flex-direction: column; width: 100%; min-height: 56px; padding: 10px 14px; border: 0; border-radius: 14px; background: var(--raised); text-align: left; overflow-wrap: anywhere; }
  .date:hover { background: #332f3c; }
  .date[aria-pressed='true'] { background: var(--c); color: var(--ink); }
  .quiet { font-size: 14px; color: var(--soft); }
  .date[aria-pressed='true'] .quiet { color: inherit; }
  .keep { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; padding-top: 14px; border-top: 1.5px solid #3a3643; font-size: 15px; color: var(--soft); }
  .panel { display: flex; flex-direction: column; gap: 16px; min-width: 0; padding: 20px; border-radius: 20px; container-type: inline-size; }
  .top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 12px; }
  .panel h2 { font-size: 30px; }
  .tools { gap: 10px 20px; }
  .tools label { display: flex; align-items: center; gap: 8px; font-weight: 600; min-width: 0; }
  .tools .field { font-weight: 500; min-width: 0; max-width: 260px; }
  .grid { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 6px; }
  .grid h3 { grid-column: 1 / -1; margin-top: 8px; font-size: 16px; letter-spacing: 0; }
  .tile { display: flex; flex-direction: column; justify-content: space-between; gap: 6px; min-height: 74px; padding: 8px; border: 0; border-radius: 10px; background: rgb(23 21 28 / 0.1); text-align: left; overflow: hidden; }
  .tile:hover { background: rgb(23 21 28 / 0.18); }
  .tile.empty { background: transparent; box-shadow: inset 0 0 0 1.5px rgb(23 21 28 / 0.28); }
  .tile.differs { box-shadow: inset 0 0 0 2.5px var(--ink); }
  .tile[aria-pressed='true'] { background: var(--ink); color: var(--c); }
  .no { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 6px; font-size: 15px; font-weight: 700; line-height: 1.2; }
  .mark { font-size: 13px; font-weight: 600; }
  .none { font-size: 14px; }
  .none-yet { align-items: flex-start; padding: 40px 28px; }
  .detail { position: sticky; top: 16px; display: flex; flex-direction: column; gap: 14px; padding: 18px; border-radius: 20px; background: var(--light); max-height: calc(100dvh - 32px); overflow-y: auto; }
  .detail h2 { font-size: 40px; }
  .detail h3 { margin-bottom: 8px; font-size: 17px; }
  .pic { padding: 12px; border-radius: 12px; }
  .pic.small { background: #e4dfea; }
  .diff li { display: flex; justify-content: space-between; gap: 14px; padding: 6px 0; border-bottom: 1px solid #d3cdda; font-size: 15px; }
  .diff li span:last-child { text-align: right; font-weight: 600; }
  .put { display: flex; flex-direction: column; gap: 10px; }
  .put h3 { margin: 0; }
  .put label { display: flex; align-items: center; gap: 10px; font-weight: 600; }
  .tray { position: sticky; bottom: 12px; display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; padding: 12px 14px 12px 20px; border-radius: 20px; background: #3a3643; box-shadow: 0 8px 30px rgb(0 0 0 / 0.5); }
  .tray ul { display: flex; flex-wrap: wrap; gap: 6px; }
  .tray li { display: flex; align-items: center; padding-left: 12px; border-radius: 16px; background: var(--ground); font-size: 15px; }
  .tray li button { display: grid; place-items: center; width: 36px; height: 36px; border: 0; border-radius: 18px; background: transparent; }
  .gap { flex: 1; }
  @container (max-width: 640px) { .grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
  @media (max-width: 1099px) { .cols, .cols.with { grid-template-columns: minmax(0, 1fr); } .panel { order: 1; } .detail { order: 2; position: fixed; inset: auto 8px 8px; z-index: 3; max-height: 72dvh; box-shadow: 0 -8px 40px rgb(0 0 0 / 0.55); } aside { order: 3; } aside ul { max-height: none; } }
  @media (max-width: 640px) { .tabs button { padding: 10px; } .tabs span { display: none; } .tabs strong { font-size: 20px; } .starts { grid-template-columns: repeat(2, minmax(0, 1fr)); } .tools label { width: 100%; } .tools .field { flex: 1; max-width: none; } .panel { padding: 16px; } }
</style>
