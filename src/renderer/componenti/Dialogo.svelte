<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icona from './Icona.svelte';
  import { t } from '../i18n.svelte';
  let { titolo, chiudi, children, largo = false, impostazioni = false, trattieni }: {
    titolo: string; chiudi: () => void; children: Snippet; largo?: boolean;
    /** Finestra grande a pannelli, come le impostazioni degli IDE: il corpo non ha margini. */
    impostazioni?: boolean;
    /** Se restituisce true, Esc e la X non chiudono (chi ospita mostra il perché). */
    trattieni?: () => boolean;
  } = $props();
  let d: HTMLDialogElement;
  $effect(() => { d.showModal(); });
  function prova() { if (!trattieni?.()) chiudi(); }
</script>

<dialog bind:this={d} class:largo class:impostazioni onclose={chiudi} oncancel={(e) => { if (trattieni?.()) e.preventDefault(); }} aria-label={titolo}>
  <header><h2>{titolo}</h2><button class="x" aria-label={t('dialoghi:chiudi')} title={t('dialoghi:chiudiEsc')} onclick={prova}><Icona nome="chiudi" /></button></header>
  <div class="corpo">{@render children()}</div>
</dialog>

<style>
  dialog { background: var(--panel); color: var(--text); border: 1px solid var(--line); border-radius: 8px; padding: 0; width: 480px; box-shadow: 0 12px 32px rgba(0,0,0,.5); }
  dialog.largo { width: 660px; }
  dialog.impostazioni { width: min(980px, 92vw); height: min(700px, 88vh); max-height: none; }
  dialog.impostazioni[open] { display: flex; flex-direction: column; }
  dialog::backdrop { background: rgb(0 0 0 / .45); }
  header { display: flex; align-items: center; gap: 8px; padding: 12px 10px 12px 16px; border-bottom: 1px solid var(--line); }
  h2 { flex: 1; font-size: 13px; font-weight: 600; margin: 0; }
  .x { width: 24px; height: 24px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--text2); cursor: pointer; }
  .x:hover { background: var(--hover); color: var(--text); }
  .corpo { padding: 16px; }
  .impostazioni .corpo { padding: 0; flex: 1; min-height: 0; display: flex; flex-direction: column; }
</style>
