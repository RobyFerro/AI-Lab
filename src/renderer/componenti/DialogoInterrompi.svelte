<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { esito, ui } from '../stato.svelte';
  import { t } from '../i18n.svelte';

  let { idSessione }: { idSessione: string } = $props();
  const s = $derived(ui.sessioni.find((x) => x.id === idSessione));
  const chiudi = () => (ui.dialogo = null);
  let annulla = $state<HTMLButtonElement>();
  $effect(() => annulla?.focus());

  async function conferma() {
    esito(await window.ade.sessioni.interrompi(idSessione));
    chiudi();
  }
</script>

<Dialogo titolo={t('dialoghi:interrompi.titolo', { nome: s?.nome ?? '' })} {chiudi}>
  <p>{s?.agente === 'shell'
    ? t('dialoghi:interrompi.shell')
    : t('dialoghi:interrompi.agente')}</p>
  <div class="azioni">
    <button class="btn pericolo" onclick={conferma}>{t('dialoghi:interrompi.pulsante')}</button>
    <button class="btn" bind:this={annulla} onclick={chiudi}>{t('dialoghi:annulla')}</button>
  </div>
</Dialogo>

<style>
  p { margin: 0 0 16px; }
  .azioni { display: flex; justify-content: flex-end; gap: 8px; }
  .pericolo { border-color: var(--red); color: var(--red); background: transparent; }
  .pericolo:hover { background: color-mix(in srgb, var(--red) 10%, transparent); }
</style>
