<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { ui } from '../stato.svelte';
  import { t } from '../i18n.svelte';
  const chiudi = () => (ui.dialogo = null);
  let versione = $state('');
  $effect(() => { void window.ade.sistema.versione().then((v) => (versione = v)); });
</script>

<Dialogo titolo={t('app:informazioni.titolo')} {chiudi}>
  <p class="forte">AI Lab</p>
  <p class="secondario">{t('app:informazioni.versione', { versione: versione || '…' })}</p>
  <p>{t('app:informazioni.testo')}</p>
  <div class="azioni"><button class="btn primario" onclick={chiudi}>{t('app:informazioni.chiudi')}</button></div>
</Dialogo>

<style>
  p { margin: 0 0 10px; }
  .forte { font-weight: 600; }
  .azioni { display: flex; justify-content: flex-end; }
</style>
