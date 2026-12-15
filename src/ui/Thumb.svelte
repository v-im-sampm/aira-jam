<script lang="ts">
  import type { Picture } from '../core/summary.ts';
  let { picture, height = 34 }: { picture: Picture; height?: number } = $props();
  /** Runs of neighbouring steps become one bar, with a hair of space between steps at larger sizes. */
  const path = $derived(picture.cells.map(([x, y]) => `M${x + 0.08} ${y + 0.12}h.84v.76h-.84z`).join(''));
</script>
<svg aria-hidden="true" width="100%" {height} viewBox="0 0 {picture.cols} {picture.rows}" preserveAspectRatio="none"><path d={path} fill="currentColor" /></svg>
<style>svg { display: block; }</style>
