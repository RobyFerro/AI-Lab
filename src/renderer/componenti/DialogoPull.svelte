<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { ui } from '../stato.svelte';
  import { t } from '../i18n.svelte';

  let { ramo, altre, conferma }: { ramo: string; altre: readonly string[]; conferma: () => void } = $props();
  const chiudi = () => (ui.dialogo = null);
  let annulla = $state<HTMLButtonElement>();
  $effect(() => annulla?.focus());
</script>

<Dialogo titolo={t('git:dialogoPull.titolo')} {chiudi}>
  <p>{t('git:dialogoPull.testo', { ramo })}</p>
  {#if altre.length}<p class="avviso">{altre.length === 1 ? t('git:dialogoPull.altraAlLavoro', { nome: altre[0] }) : t('git:dialogoPull.altreAlLavoro', { count: altre.length })}</p>{/if}
  <div class="azioni">
    <button class="btn primario" onclick={() => { const c = conferma; chiudi(); c(); }}>{t('git:dialogoPull.conferma')}</button>
    <button class="btn" bind:this={annulla} onclick={chiudi}>{t('git:annulla')}</button>
  </div>
</Dialogo>

<style>
  p { margin: 0 0 16px; }
  .avviso { color: var(--text2); }
  .azioni { display: flex; justify-content: flex-end; gap: 8px; }
</style>
