<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { aggiornamento, chiediAggiornamento, ui } from '../stato.svelte';
  import { t } from '../i18n.svelte';
  const chiudi = () => (ui.dialogo = null);
  let versione = $state('');
  $effect(() => { void window.ade.sistema.versione().then((v) => (versione = v)); });
  const s = $derived(aggiornamento.stato);
  // Durante il controllo e lo scarico il tasto non serve: il lavoro è già in corso.
  const occupato = $derived(s?.fase === 'controllo' || s?.fase === 'scarico');
  const frase = $derived.by(() => {
    switch (s?.fase) {
      case 'controllo': return t('app:aggiornamento.statoControllo');
      case 'aggiornato': return t('app:aggiornamento.statoAggiornato');
      case 'scarico': return t('app:aggiornamento.scarico', { versione: s.versione, percento: s.percento });
      case 'pronto': return t('app:aggiornamento.pronto', { versione: s.versione });
      case 'errore': return t('app:aggiornamento.statoErrore', { errore: s.errore });
      case 'non-disponibile': return t('app:aggiornamento.statoSviluppo');
      default: return '';
    }
  });
  async function controlla() { aggiornamento.stato = await window.ade.aggiornamenti.controlla(); }
</script>

<Dialogo titolo={t('app:informazioni.titolo')} {chiudi}>
  <p class="forte">AI Lab</p>
  <p class="secondario">{t('app:informazioni.versione', { versione: versione || '…' })}</p>
  <p>{t('app:informazioni.testo')}</p>
  {#if frase}<p class="secondario" class:errore={s?.fase === 'errore'}>{frase}</p>{/if}
  <div class="azioni">
    {#if s?.fase === 'pronto'}
      <button class="btn" onclick={chiediAggiornamento}>{t('app:aggiornamento.installa')}</button>
    {:else if s && s.fase !== 'non-disponibile'}
      <button class="btn" disabled={occupato} onclick={() => void controlla()}>{t('app:aggiornamento.controlla')}</button>
    {/if}
    <button class="btn primario" onclick={chiudi}>{t('app:informazioni.chiudi')}</button>
  </div>
</Dialogo>

<style>
  p { margin: 0 0 10px; }
  .forte { font-weight: 600; }
  .errore { color: var(--red); overflow-wrap: anywhere; }
  .azioni { display: flex; justify-content: flex-end; gap: 8px; }
</style>
