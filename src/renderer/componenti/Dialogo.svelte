<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icona from './Icona.svelte';
  let { titolo, chiudi, children, largo = false }: { titolo: string; chiudi: () => void; children: Snippet; largo?: boolean } = $props();
  let d: HTMLDialogElement;
  $effect(() => { d.showModal(); });
</script>

<dialog bind:this={d} class:largo onclose={chiudi} aria-label={titolo}>
  <header><h2>{titolo}</h2><button class="x" aria-label="Chiudi" title="Chiudi (Esc)" onclick={chiudi}><Icona nome="chiudi" /></button></header>
  <div class="corpo">{@render children()}</div>
</dialog>

<style>
  dialog { background: var(--panel); color: var(--text); border: 1px solid var(--line); border-radius: 8px; padding: 0; width: 480px; box-shadow: 0 12px 32px rgba(0,0,0,.5); }
  dialog.largo { width: 660px; }
  dialog::backdrop { background: rgb(0 0 0 / .45); }
  header { display: flex; align-items: center; gap: 8px; padding: 12px 10px 12px 16px; border-bottom: 1px solid var(--line); }
  h2 { flex: 1; font-size: 13px; font-weight: 600; margin: 0; }
  .x { width: 24px; height: 24px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--text2); cursor: pointer; }
  .x:hover { background: var(--hover); color: var(--text); }
  .corpo { padding: 16px; }
</style>
