<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { ui } from '../stato.svelte';
  import { t } from '../i18n.svelte';

  let { nome, file, conferma }: { nome: string; file: number; conferma: () => void } = $props();
  const chiudi = () => (ui.dialogo = null);
  let annulla = $state<HTMLButtonElement>();
  $effect(() => annulla?.focus());
</script>

<Dialogo titolo={t('git:dialogoCommit.titolo')} {chiudi}>
  <p>{t('git:dialogoCommit.testo', { nome, count: file })}</p>
  <div class="azioni">
    <button class="btn primario" onclick={() => { const c = conferma; chiudi(); c(); }}>{t('git:dialogoCommit.conferma')}</button>
    <button class="btn" bind:this={annulla} onclick={chiudi}>{t('git:annulla')}</button>
  </div>
</Dialogo>

<style>
  p { margin: 0 0 16px; }
  .azioni { display: flex; justify-content: flex-end; gap: 8px; }
</style>
