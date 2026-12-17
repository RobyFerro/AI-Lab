<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { eViva, eliminaVoce, ui, voce } from '../stato.svelte';

  let { idSessione }: { idSessione: string } = $props();
  const s = $derived(voce(idSessione));
  const viva = $derived(!!s && !s.esterna && eViva(s));
  const chiudi = () => (ui.dialogo = null);
  let annulla = $state<HTMLButtonElement>();
  let errore = $state('');
  let lavoro = $state(false);
  $effect(() => annulla?.focus());

  async function conferma() {
    const v = s;
    if (!v) return;
    lavoro = true; errore = '';
    const e = await eliminaVoce(v);
    lavoro = false;
    if (e) { errore = e; return; }
    chiudi();
  }
</script>

<Dialogo titolo="Eliminare «{s?.nome ?? ''}»?" {chiudi}>
  <p>
    {#if viva}La sessione è in esecuzione: verrà fermata, e il turno in corso può restare a metà.{/if}
    La sessione esce da AI Lab e non ricompare.
    {#if s?.agente === 'shell'}Sul disco non cambia nulla.
    {:else}La conversazione dell’agente resta salvata sul disco{#if s?.agente === 'claude'}{' e si può ancora riprendere da un terminale con «claude --resume»'}{/if}. File e worktree non vengono toccati.{/if}
  </p>
  {#if errore}<p class="errore" role="alert">{errore}</p>{/if}
  <div class="azioni">
    <button class="btn pericolo" disabled={lavoro} onclick={conferma}>{viva ? 'Ferma ed elimina' : 'Elimina'}</button>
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
