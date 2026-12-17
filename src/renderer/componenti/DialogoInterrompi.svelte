<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { esito, ui } from '../stato.svelte';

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

<Dialogo titolo="Interrompere «{s?.nome ?? ''}»?" {chiudi}>
  <p>{s?.agente === 'shell'
    ? 'La shell si chiude subito, e con lei ogni comando in corso.'
    : 'L’agente si ferma subito: il turno in corso può restare a metà, con modifiche ai file già scritte. La conversazione resta salvata e la puoi riprendere.'}</p>
  <div class="azioni">
    <button class="btn pericolo" onclick={conferma}>Interrompi</button>
    <button class="btn" bind:this={annulla} onclick={chiudi}>Annulla</button>
  </div>
</Dialogo>

<style>
  p { margin: 0 0 16px; }
  .azioni { display: flex; justify-content: flex-end; gap: 8px; }
  .pericolo { border-color: var(--red); color: var(--red); background: transparent; }
  .pericolo:hover { background: rgba(242, 123, 130, .1); }
</style>
