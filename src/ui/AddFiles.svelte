<script lang="ts">
  import { app } from './state.svelte.ts';
  let { solid = false }: { solid?: boolean } = $props();
  let zips: HTMLInputElement, folder: HTMLInputElement;
  async function take(el: HTMLInputElement): Promise<void> { const f = [...el.files ?? []]; el.value = ''; await app.addFiles(f); }
</script>
<button class="btn" class:solid onclick={() => zips.click()}>Add zip files</button>
<button class="btn" onclick={() => folder.click()}>Add a folder</button>
<input bind:this={zips} type="file" accept=".zip,application/zip" multiple hidden onchange={() => take(zips)}>
<input bind:this={folder} type="file" webkitdirectory hidden onchange={() => take(folder)}>
