<script lang="ts">
  import { tick } from 'svelte';
  import { describe, summarise } from '../core/summary.ts';
  import { PATTERNS, slotName, UNITS, UNIT_IDS } from '../core/units.ts';
  import Thumb from './Thumb.svelte';
  import UnitPicture from './UnitPicture.svelte';
  import { app, count, when } from './state.svelte.ts';

  const flow = $derived(app.flow);
  const unit = $derived(UNITS[flow?.unit ?? app.unit]);
  const twoModes = $derived(unit.backupHold !== unit.restoreHold);
  const order = $derived(flow?.mode === 'write' ? ['start', 'review', ...(twoModes ? ['restart'] : []), 'press', 'wait'] : ['start']);
  const at = $derived(flow ? order.indexOf(flow.stage) : -1);
  const plan = $derived(flow?.plan);
  const stay = $derived(plan ? Array.from({ length: PATTERNS }, (_, i) => i).filter((i) => plan.before.hasPattern(i) && !plan.changed.includes(i)).length : 0);
  const found = $derived(flow?.saved ? Array.from({ length: PATTERNS }, (_, i) => i).filter((i) => app.backup(flow.saved!).hasPattern(i)).length : 0);
  const eject = /Mac/.test(navigator.platform) ? `drag it to the Trash, or press the eject button beside it in Finder` : `right-click it in File Explorer and choose Eject`;

  // Move focus to the new heading at each step, so screen readers and keyboards follow along.
  let head = $state<HTMLElement>(); let seen = '';
  $effect(() => { const k = flow ? flow.mode + flow.stage : ''; if (k && seen && k !== seen) void tick().then(() => { head?.focus(); scrollTo(0, 0); }); seen = k; });
  let zip = $state<HTMLInputElement>(), folder = $state<HTMLInputElement>();
  async function hand(el: HTMLInputElement | undefined): Promise<void> { const f = [...el?.files ?? []]; if (el) el.value = ''; await app.readByHand(f); }
  const brief = (i: number): string => { if (!plan) return ''; if (!plan.before.hasPattern(i)) return 'New pattern in an empty slot'; const d = describe(plan.before, i, plan.after, i), n = summarise(plan.after, i); if (summarise(plan.before, i).empty) return 'New pattern in an empty slot'; if (n.empty) return 'Becomes empty'; return d.slice(0, 2).map((x) => x.detail && x.detail !== 'changed' ? `${x.name}, ${x.detail}` : x.name).join('. ') + (d.length > 2 ? `. ${count(d.length - 2, 'more difference')}` : ''); };
</script>

{#if !flow}
  <main class="home">
    <h1>Transfer</h1>
    <p>Connect one unit at a time. Jam always saves a backup before it writes anything.</p>
    <div class="cards">
      {#each UNIT_IDS as id}{@const last = app.of(id)[0]}{@const n = app.waiting[id]?.length ?? 0}
        <section class="on-color card" style:background={UNITS[id].color} aria-label={UNITS[id].name}>
          <h2>{UNITS[id].name}</h2>
          <p>{last ? `Last backup: ${when(last.takenAt)}` : 'No backups yet'}</p>
          {#if n}<p><strong>{count(n, 'pattern')} waiting</strong></p>{/if}
          <span class="gap"></span>
          {#if n}<button class="btn solid" onclick={() => app.begin(id, 'write')}>Write to the {UNITS[id].name}</button>{/if}
          {#if app.written[id]}<button class="btn" onclick={() => app.begin(id, 'check')}>Check the last write</button>{/if}
          <button class="btn" class:solid={!n} onclick={() => app.begin(id, 'back up')}>Back up the {UNITS[id].name}</button>
        </section>
      {/each}
    </div>
    <p>To choose patterns to write, open the <a href="#/library/{app.unit}">Library</a>.</p>
  </main>
{:else}
  <main class="on-color flow" style:background={unit.color}>
    <div class="bar">
      {#if flow.stage === 'done' || flow.stage === 'checked'}<span></span>{:else}<button class="btn plain" disabled={!!app.busy} onclick={() => app.quit()}>Cancel</button>{/if}
      {#if at >= 0 && order.length > 1}<p><strong>Step {at + 1} of {order.length}</strong></p>{/if}
    </div>
    {#if at >= 0 && order.length > 1}<div class="steps" aria-hidden="true">{#each order as s, i (s)}<i class:on={i <= at}></i>{/each}</div>{/if}

    <div class="body">
      {#if flow.stage === 'start'}
        <div class="say"><h1 tabindex="-1" bind:this={head}>Start the {unit.name} as a drive</h1>
          <p>Connect it by USB and switch it off. Hold {unit.backupHold} while you switch it on, then wait {unit.driveWait} for the lights to fill.</p>
          {#if unit.partialBackup}<p>The {unit.name} adds its pattern files one by one. Wait until its lights have stopped before you go on.</p>{/if}
          {@render trouble()}
          {#if app.direct}<button class="btn solid big" disabled={!!app.busy} onclick={() => app.readUnit()}>Choose the {unit.name} drive</button><p>Pick the drive called {unit.name} itself, not a folder inside it. Your browser will ask for permission.</p>
          {:else}<p>This browser can&rsquo;t open the drive directly, so pick its BACKUP folder. Chrome or Edge on a computer makes this easier.</p><div class="row"><button class="btn solid big" disabled={!!app.busy} onclick={() => folder?.click()}>Choose the BACKUP folder</button><button class="btn" disabled={!!app.busy} onclick={() => zip?.click()}>Choose a zip</button></div>
            <input bind:this={folder} type="file" webkitdirectory hidden onchange={() => hand(folder)}><input bind:this={zip} type="file" accept=".zip" hidden onchange={() => hand(zip)}>{/if}
        </div><UnitPicture color={unit.color} name={unit.name} press={unit.backupHold} filling />

      {:else if flow.stage === 'review' && plan}
        <div class="say"><h1 tabindex="-1" bind:this={head}>{plan.changed.length ? `${count(plan.changed.length, 'pattern')} will change` : 'Nothing needs to change'}</h1>
          <p class="tick"><svg aria-hidden="true" width="26" height="26" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 15L11 21L23 8" /></svg><span>A backup of the {unit.name} as it is now is saved in your library.</span></p>
          {#if unit.partialBackup}<p>It holds {count(found, 'pattern')}. If you expected more, wait for the {unit.name} to finish and read it again. <button class="btn plain" disabled={!!app.busy} onclick={() => app.direct ? app.readUnit(true) : app.set({ stage: 'start' })}>Read again</button></p>{/if}
          {#if plan.changed.length}<p>The other {count(stay, 'pattern')} on it will stay exactly as {stay === 1 ? 'it is' : 'they are'}.</p>
            {#if plan.movedOn.length}<p class="warn"><strong>Changed on the {unit.name} since your last backup:</strong> {plan.movedOn.map((i) => slotName(unit, i)).join(', ')}. This write replaces {plan.movedOn.length === 1 ? 'it' : 'them'}, but the new backup has {plan.movedOn.length === 1 ? 'that version' : 'those versions'}.</p>{/if}
            {#if plan.alreadyThere.length}<p>{count(plan.alreadyThere.length, 'chosen pattern')} already match{plan.alreadyThere.length === 1 ? 'es' : ''} what&rsquo;s there.</p>{/if}
            {@render trouble()}
            {#if !app.direct}
              {#if flow.handed}<ol><li>Unzip &ldquo;{unit.name} RESTORE.zip&rdquo;.</li>{#if twoModes}<li>Eject the {unit.name} drive. Switch it off, then hold {unit.restoreHold} while you switch it on.</li>{/if}<li>Copy everything inside the unzipped folder into the RESTORE folder on the {unit.name} drive.</li></ol><button class="btn solid big" onclick={() => app.set({ stage: 'press' })}>I copied the files</button>
              {:else}<button class="btn solid big" disabled={!!app.busy} onclick={() => app.writeByHand()}>Save the files to copy</button>{/if}
            {:else if twoModes}<button class="btn solid big" onclick={() => app.set({ stage: 'restart' })}>Next</button>
            {:else}<button class="btn solid big" disabled={!!app.busy} onclick={() => app.writeUnit()}>Write to the {unit.name}</button>{/if}
          {:else}<p>The {unit.name} already has every pattern you chose. You can eject it and switch it off.</p><button class="btn solid big" onclick={async () => { await app.unqueue(unit.id); app.quit(); app.go('library'); }}>Back to the library</button>{/if}
        </div>
        {#if plan.changed.length}<ul class="list">{#each plan.changed as i (i)}<li style:--c={unit.color}><strong class="num">{slotName(unit, i)}</strong><span class="pics"><span>{#if plan.before.hasPattern(i) && !summarise(plan.before, i).empty}<Thumb picture={summarise(plan.before, i).picture} height={40} />{:else}Empty{/if}</span><svg aria-hidden="true" width="18" height="14" viewBox="0 0 18 14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M1 7H16M11 2L16 7L11 12" /></svg><span>{#if !summarise(plan.after, i).empty}<Thumb picture={summarise(plan.after, i).picture} height={40} />{:else}Empty{/if}</span></span><span class="what">{brief(i)}</span></li>{/each}</ul>{/if}

      {:else if flow.stage === 'restart'}
        <div class="say"><h1 tabindex="-1" bind:this={head}>Restart it holding {unit.restoreHold}</h1><p>The {unit.name} takes new patterns in a different mode. Eject its drive: {eject}.</p><p>Switch the {unit.name} off. Hold {unit.restoreHold} while you switch it on, then wait for the drive to come back.</p>{@render trouble()}<button class="btn solid big" disabled={!!app.busy} onclick={() => app.writeUnit()}>Choose the drive and write</button></div><UnitPicture color={unit.color} name={unit.name} press={unit.restoreHold} />

      {:else if flow.stage === 'press'}
        <div class="say"><h1 tabindex="-1" bind:this={head}>Eject it, then press {unit.restorePress}</h1><p>{flow.handed ? 'Make sure the copying has finished.' : 'Every file was written, read back and compared.'}</p><p>Eject the {unit.name} drive first: {eject}. Once it&rsquo;s gone, press {unit.restorePress} on the {unit.name}.</p><button class="btn solid big" onclick={() => app.set({ stage: 'wait' })}>I pressed {unit.restorePress}</button><p>Changed your mind? Switch the {unit.name} off instead. Nothing on it changes until you press {unit.restorePress}.</p></div><UnitPicture color={unit.color} name={unit.name} press={unit.restorePress} />

      {:else if flow.stage === 'wait'}
        <div class="say"><h1 tabindex="-1" bind:this={head}>Don&rsquo;t switch it off yet</h1><p>The {unit.name} is storing your patterns.{unit.id === 'p6' ? ' This can take around five minutes.' : ''} Leave it on until {unit.finished}.</p><button class="btn solid big" onclick={() => app.finished()}>{unit.finishedWord ? `It says ${unit.finishedWord}` : 'The lights have stopped'}</button></div><UnitPicture color={unit.color} name={unit.name} display={unit.finishedWord ?? ''} filling={!unit.finishedWord} />

      {:else if flow.stage === 'done' && flow.mode === 'write'}
        <div class="say"><h1 tabindex="-1" bind:this={head}>Your patterns are on the {unit.name}</h1><p>Switch it off and on again to play them.</p><p>To be certain, Jam can read the {unit.name} once more and compare every pattern with what it sent.</p><div class="row"><button class="btn solid big" onclick={() => app.begin(unit.id, 'check')}>Check it</button><button class="btn big" onclick={() => { app.quit(); app.go('library'); }}>Back to the library</button></div></div><UnitPicture color={unit.color} name={unit.name} />

      {:else if flow.stage === 'done' && flow.saved}
        <div class="say"><h1 tabindex="-1" bind:this={head}>The {unit.name} is backed up</h1><p>{count(found, 'pattern')} saved, {when(flow.saved.takenAt)}. Eject the drive, then switch the {unit.name} off and on to play it again.</p>{#if unit.partialBackup}<p>The {unit.name} only includes patterns it has stored. If you expected more, wait for its lights to stop and read it again. Samples aren&rsquo;t part of this backup.</p>{/if}{@render trouble()}<div class="row"><button class="btn solid big" onclick={() => { app.quit(); app.go('library'); }}>See the patterns</button>{#if unit.partialBackup && app.direct}<button class="btn" disabled={!!app.busy} onclick={() => app.readUnit(true)}>Read again</button>{/if}</div></div><UnitPicture color={unit.color} name={unit.name} />

      {:else if flow.stage === 'checked'}
        <div class="say"><h1 tabindex="-1" bind:this={head}>{!flow.wrong ? 'Backed up' : flow.wrong.length ? `${count(flow.wrong.length, 'pattern')} ${flow.wrong.length === 1 ? 'isn’t' : 'aren’t'} as written` : 'Everything matches'}</h1>
          {#if flow.wrong?.length}<p>Different from what Jam sent: {flow.wrong.slice(0, 16).map((i) => slotName(unit, i)).join(', ')}{flow.wrong.length > 16 ? ` and ${flow.wrong.length - 16} more` : ''}. If you edited {flow.wrong.length === 1 ? 'it' : 'them'} on the {unit.name} since, that explains it. If not, your library still has the backup from before the write.</p>
          {:else if flow.wrong}<p>Every pattern on the {unit.name} is exactly what Jam sent.</p>{/if}
          <p>Eject the drive, then switch the {unit.name} off and on to play it.</p><button class="btn solid big" onclick={() => { app.quit(); app.go('library'); }}>Back to the library</button></div><UnitPicture color={unit.color} name={unit.name} />
      {/if}
    </div>
  </main>
{/if}

{#snippet trouble()}
  {#if app.busy}<div class="busy" role="status"><p><strong>{app.busy.what}</strong>{#if app.busy.total}<span class="num">{Math.round(app.busy.done / app.busy.total * 100)}%</span>{/if}</p><progress max={app.busy.total || 1} value={app.busy.total ? app.busy.done : undefined} aria-label={app.busy.what}></progress><p>Keep it connected.</p></div>{/if}
  {#if app.error}<p class="warn" role="alert">{app.error}</p>{/if}
{/snippet}

<style>
  .home { display: flex; flex-direction: column; gap: 16px; }
  .home h1 { font-size: 38px; }
  .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 12px; margin: 8px 0; }
  .card { display: flex; flex-direction: column; gap: 10px; min-height: 300px; padding: 18px; border-radius: 20px; }
  .card h2 { font-size: 38px; }
  .gap { flex: 1; }
  a { color: inherit; }
  .flow { flex: 1; display: flex; flex-direction: column; gap: 18px; padding: 20px 28px 32px; border-radius: 24px; }
  .bar { display: flex; justify-content: space-between; align-items: center; min-height: 44px; }
  .bar .btn { margin-left: -10px; }
  .steps { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 6px; }
  .steps i { height: 8px; border-radius: 4px; background: rgb(23 21 28 / 0.22); } .steps i.on { background: var(--ink); }
  .body { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 420px); gap: 32px 56px; align-items: start; max-width: 1120px; padding-top: 2vh; }
  .say { display: flex; flex-direction: column; align-items: flex-start; gap: 16px; font-size: 18px; }
  .say h1 { font-size: clamp(38px, 5vw, 60px); font-weight: 700; line-height: 1.02; }
  .say h1:focus { outline: none; }
  .say p { max-width: 56ch; }
  .say ol { margin: 0; padding-left: 24px; display: flex; flex-direction: column; gap: 6px; max-width: 56ch; }
  .tick { display: flex; gap: 12px; font-weight: 600; } .tick svg { flex: none; }
  .warn { padding: 14px 18px; border-radius: 14px; background: var(--ink); color: var(--light); }
  .busy { width: 100%; max-width: 440px; display: flex; flex-direction: column; gap: 8px; } .busy p { display: flex; justify-content: space-between; }
  progress { appearance: none; width: 100%; height: 12px; border: 0; border-radius: 6px; overflow: hidden; background: rgb(23 21 28 / 0.22); } progress::-webkit-progress-bar { background: transparent; } progress::-webkit-progress-value { background: var(--ink); } progress::-moz-progress-bar { background: var(--ink); }
  .list { display: flex; flex-direction: column; gap: 8px; max-height: 70dvh; overflow-y: auto; }
  .list li { display: grid; grid-template-columns: 58px minmax(0, 1fr); gap: 8px 12px; align-items: center; padding: 12px 14px; border-radius: 16px; background: var(--ink); color: var(--light); }
  .list strong { font-size: 24px; color: var(--c); }
  .pics { display: grid; grid-template-columns: 1fr 18px 1fr; align-items: center; gap: 12px; } .pics > span:last-child { color: var(--c); }
  .what { grid-column: 1 / -1; font-size: 15px; color: var(--soft); }
  @media (max-width: 860px) { .body { grid-template-columns: minmax(0, 1fr); } .flow { padding: 16px 18px 24px; } .card { min-height: 0; } .list { max-height: none; } }
</style>
