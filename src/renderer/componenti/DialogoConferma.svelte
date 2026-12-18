<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { ui } from '../stato.svelte';
  import { t } from '../i18n.svelte';

  let { titolo, testo, pulsante, conferma }: { titolo: string; testo: string; pulsante: string; conferma: () => void } = $props();
  const chiudi = () => (ui.dialogo = null);
  let annulla = $state<HTMLButtonElement>();
  $effect(() => annulla?.focus());
  // La funzione si prende prima di chiudere: dopo, il dialogo (e le sue prop) non c'è più.
  function ok() { const f = conferma; chiudi(); f(); }
</script>

<Dialogo {titolo} {chiudi}>
  <p>{testo}</p>
  <div class="azioni">
    <button class="btn primario" onclick={ok}>{pulsante}</button>
    <button class="btn" bind:this={annulla} onclick={chiudi}>{t('dialoghi:annulla')}</button>
  </div>
</Dialogo>

<style>
  p { margin: 0 0 16px; }
  .azioni { display: flex; justify-content: flex-end; gap: 8px; }
</style>
