<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { carica, esito, ui } from '../stato.svelte';

  let { idProgetto }: { idProgetto: string } = $props();
  const p = $derived(ui.progetti.find((x) => x.id === idProgetto));
  const n = $derived(ui.sessioni.filter((s) => s.idProgetto === idProgetto).length);
  const chiudi = () => (ui.dialogo = null);
  let annulla = $state<HTMLButtonElement>();
  $effect(() => annulla?.focus());

  async function conferma() {
    const r = esito(await window.ade.progetti.togli(idProgetto));
    if (r === undefined && ui.avviso) return;
    const via = new Set(ui.sessioni.filter((s) => s.idProgetto === idProgetto).map((s) => s.id));
    ui.aperte = ui.aperte.filter((id) => !via.has(id));
    ui.fileAperti = ui.fileAperti.filter((f) => !via.has(f.idSessione));
    if (ui.attiva && via.has(ui.attiva)) ui.attiva = ui.aperte[0] ?? null;
    ui.vista = { tipo: 'sessioni' };
    chiudi();
    await carica();
  }
</script>

<Dialogo titolo="Togliere «{p?.nome ?? ''}» dall’elenco?" {chiudi}>
  <p>AI Lab dimentica il progetto{n ? (n === 1 ? ' e la sua sessione salvata' : ` e le sue ${n} sessioni salvate`) : ''}. Sul disco non cambia nulla: cartella, worktree e conversazioni degli agenti restano dove sono, e puoi aggiungerlo di nuovo quando vuoi.</p>
  {#if ui.avviso}<p class="errore" role="alert">{ui.avviso.messaggio}</p>{/if}
  <div class="azioni">
    <button class="btn pericolo" onclick={conferma}>Togli dall’elenco</button>
    <button class="btn" bind:this={annulla} onclick={chiudi}>Annulla</button>
  </div>
</Dialogo>

<style>
  p { margin: 0 0 16px; }
  .errore { color: var(--red); }
  .azioni { display: flex; justify-content: flex-end; gap: 8px; }
  .pericolo { border-color: var(--red); color: var(--red); background: transparent; }
  .pericolo:hover { background: rgba(242, 123, 130, .1); }
</style>
