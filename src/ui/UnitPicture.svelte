<script lang="ts">
  /** A simplified unit, with only the button the person needs lit. Not a drawing of the real panel. */
  let { color, name, press = '', display = '', filling = false }: { color: string; name: string; press?: string; display?: string; filling?: boolean } = $props();
</script>
<div class="unit" style:--c={color} role="img" aria-label={press ? `The ${name} with its ${press} button lit` : display ? `The ${name} display showing ${display}` : `The ${name}`}>
  <div class="head"><span class="display">{display}</span><span class="dials">{#each [1, 2, 3, 4] as d (d)}<i></i>{/each}</span></div>
  <div class="keys">{#each Array.from({ length: 16 }, (_, i) => i) as k (k)}<i class:on={filling} style:animation-delay="{k * 0.16}s"></i>{/each}</div>
  <div class="buttons"><b class:lit={press}>{press}</b><b></b><b></b></div>
</div>
<style>
  .unit { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 380px; padding: 18px; border-radius: 22px; background: #17151c; }
  .head { display: flex; justify-content: space-between; align-items: center; }
  .display { display: grid; place-items: center; width: 118px; height: 54px; border-radius: 8px; background: #2b2733; color: var(--c); font-size: 30px; font-weight: 700; letter-spacing: 0.05em; }
  .dials { display: flex; gap: 8px; } .dials i { width: 30px; height: 30px; border: 3px solid #57525f; border-radius: 50%; }
  .keys { display: grid; grid-template-columns: repeat(8, 1fr); gap: 6px; } .keys i { height: 38px; border-radius: 7px; background: #3d3945; }
  .buttons { display: flex; gap: 8px; } b { flex: 1; display: grid; place-items: center; height: 52px; border-radius: 10px; background: #57525f; color: #17151c; } b.lit { flex: 2; background: #fff; }
  .keys i.on { background: var(--c); }
  @media (prefers-reduced-motion: no-preference) { .keys i.on { animation: fill 3.6s infinite both; } @keyframes fill { 0% { background: #3d3945; } 6%, 82% { background: var(--c); } 90%, 100% { background: #3d3945; } } }
</style>
