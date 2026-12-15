<script lang="ts">
  import { onMount } from 'svelte';
  import Library from './Library.svelte';
  import EditorT8 from './EditorT8.svelte';
  import Transfer from './Transfer.svelte';
  import { app, count } from './state.svelte.ts';
  onMount(() => { void app.start(); });
  const waiting = $derived(Object.values(app.waiting).filter((w) => w?.length).length);
  let over = $state(0);
  const hasFiles = (e: DragEvent): boolean => !!e.dataTransfer?.types.includes('Files') && !app.flow && app.ready;
  async function drop(e: DragEvent): Promise<void> {
    if (!e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); over = 0; if (app.flow || app.busy || !app.ready) return;
    await app.addFiles([...e.dataTransfer.files]);
  }
</script>
<svelte:window ondragenter={(e) => { if (hasFiles(e)) over++; }} ondragleave={(e) => { if (hasFiles(e)) over = Math.max(0, over - 1); }} ondragover={(e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); }} ondrop={drop} />
<div class="app">
  <header>
    <span class="name">Jam</span>
    <nav aria-label="Main">
      <a href="#/library/{app.unit}" aria-current={app.screen === 'library' ? 'page' : undefined}>Library</a>
      <a href="#/edit/t8" aria-current={app.screen === 'edit' ? 'page' : undefined}>T-8 editor</a>
      <a href="#/transfer/{app.unit}" aria-current={app.screen === 'transfer' ? 'page' : undefined}>Transfer{#if waiting}<span class="badge num" aria-hidden="true">{waiting}</span><span class="sr">, {count(waiting, 'unit')} with patterns waiting</span>{/if}</a>
    </nav>
  </header>
  {#if app.broken}<main><h1>Jam can&rsquo;t start here</h1><p class="lead">{app.broken} Private windows often block storage, so try a normal window in Chrome or Edge.</p></main>
  {:else if app.ready}
    <div class="says" role="status">{#if app.notice}<p>{app.notice} <button class="btn plain" onclick={() => { app.notice = ''; }}>Dismiss</button></p>{/if}</div>
    {#if app.screen === 'library'}<Library />{:else if app.screen === 'edit'}<EditorT8 />{:else}<Transfer />{/if}
  {/if}
</div>
{#if over}<div class="drop" aria-hidden="true"><h2>Drop your backups to add them</h2></div>{/if}
<style>
  .app { max-width: 1440px; min-height: 100dvh; margin: 0 auto; padding: 20px; display: flex; flex-direction: column; gap: 16px; }
  header { display: flex; align-items: center; gap: 20px; }
  .name { font-size: 26px; font-weight: 700; letter-spacing: -0.03em; }
  nav { display: flex; gap: 4px; }
  nav a { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 16px; border-radius: 22px; color: inherit; font-weight: 500; text-decoration: none; }
  nav a:hover { background: var(--raised); }
  nav a[aria-current] { background: var(--light); color: var(--ink); font-weight: 600; }
  @media (max-width: 480px) { header { gap: 8px; } nav a { padding: 0 12px; white-space: nowrap; } }
  .badge { min-width: 24px; padding: 1px 6px; border-radius: 12px; background: var(--light); color: var(--ink); font-size: 14px; font-weight: 700; text-align: center; }
  a[aria-current] .badge { background: var(--ink); color: var(--light); }
  .says:empty { display: none; }
  .says p { display: flex; align-items: center; gap: 8px; }
  .lead { margin-top: 12px; max-width: 60ch; }
  .drop { position: fixed; inset: 12px; display: grid; place-items: center; border: 3px dashed var(--light); border-radius: 24px; background: rgb(23 21 28 / 0.9); pointer-events: none; font-size: 22px; }
</style>
