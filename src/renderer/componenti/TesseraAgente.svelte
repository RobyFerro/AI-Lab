<script lang="ts">
  import { agente } from '../stato.svelte';
  let { id, titolo }: { id: string; titolo?: string } = $props();
  const a = $derived(agente(id));
  // Il segno di ogni agente al posto della lettera: la scintilla di Claude, il nodo di Codex, il prompt della shell.
  const RAGGI = Array.from({ length: 10 }, (_, k) => {
    const ang = ((k * 36 - 90) * Math.PI) / 180, L = k % 2 ? 5.4 : 6.8, r0 = 1.1;
    return `M${(8 + r0 * Math.cos(ang)).toFixed(2)} ${(8 + r0 * Math.sin(ang)).toFixed(2)}L${(8 + L * Math.cos(ang)).toFixed(2)} ${(8 + L * Math.sin(ang)).toFixed(2)}`;
  }).join('');
</script>

<span class="tessera" title={titolo ?? a.nome} aria-hidden="true">
  {#if id === 'claude'}
    <svg viewBox="0 0 16 16" width="16" height="16"><path d={RAGGI} stroke="#D97757" stroke-width="1.9" stroke-linecap="round" fill="none" /></svg>
  {:else if id === 'codex'}
    <svg viewBox="0 0 16 16" width="16" height="16"><g fill="none" stroke="currentColor" stroke-width="1.25">{#each [0, 60, 120, 180, 240, 300] as r (r)}<rect x="7.6" y="1.4" width="3.8" height="7.4" rx="1.9" transform="rotate({r} 8 8)" />{/each}</g></svg>
  {:else if id === 'shell'}
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><rect x="1.5" y="2.5" width="13" height="11" rx="2.5" /><path d="M4.5 6l2 2-2 2M8 10.5h3.5" /></svg>
  {:else}
    <span class="lettera" style:background={a.colore}>{a.lettera}</span>
  {/if}
</span>

<style>
  .tessera { flex: none; width: 16px; height: 16px; display: inline-grid; place-items: center; color: var(--text); }
  .tessera svg { display: block; }
  .lettera { width: 16px; height: 16px; border-radius: 4px; color: var(--bg); font: 600 12px/16px var(--ui); text-align: center; }
</style>
