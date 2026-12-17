<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { eViva, eliminaVoce, ui, voce, type VoceSessione } from '../stato.svelte';

  let { ids, fatto }: { ids: string[]; fatto?: () => void } = $props();
  const voci = $derived(ids.map((id) => voce(id)).filter((v): v is VoceSessione => !!v));
  const vive = $derived(voci.filter((v) => !v.esterna && eViva(v)).length);
  const chiudi = () => (ui.dialogo = null);
  let annulla = $state<HTMLButtonElement>();
  let errori = $state<string[]>([]);
  let lavoro = $state(false);
  let fatte = $state(0);
  $effect(() => annulla?.focus());

  async function conferma() {
    lavoro = true; errori = []; fatte = 0;
    const falliti: string[] = [];
    for (const v of [...voci]) {
      const e = await eliminaVoce(v);
      if (e) falliti.push(`«${v.nome}»: ${e}`); else fatte++;
    }
    lavoro = false;
    fatto?.();
    if (falliti.length) { errori = falliti; return; }
    chiudi();
  }
</script>

<Dialogo titolo="Eliminare {voci.length} {voci.length === 1 ? 'sessione' : 'sessioni'}?" {chiudi}>
  <p>
    {#if vive}{vive === 1 ? 'Una è in esecuzione: verrà fermata' : `${vive} sono in esecuzione: verranno fermate`}, e il turno in corso può restare a metà.{/if}
    Le sessioni escono da AI Lab e non ricompaiono. Le conversazioni degli agenti restano salvate sul disco; file e worktree non vengono toccati.
  </p>
  <ul class="elenco">
    {#each voci.slice(0, 8) as v (v.id)}<li class="tronca">{v.nome}{#if !v.esterna && eViva(v)}<span class="secondario"> — in esecuzione</span>{/if}</li>{/each}
    {#if voci.length > 8}<li class="secondario">e altre {voci.length - 8}</li>{/if}
  </ul>
  {#if errori.length}
    <div class="errore" role="alert"><p>{fatte ? `Eliminate ${fatte}; ` : ''}non eliminate {errori.length}:</p>{#each errori as e, i (i)}<p class="tronca" title={e}>{e}</p>{/each}</div>
  {/if}
  <div class="azioni">
    <button class="btn pericolo" disabled={lavoro || !voci.length} onclick={conferma}>{lavoro ? 'Elimino…' : vive ? 'Ferma ed elimina' : 'Elimina'}</button>
    <button class="btn" bind:this={annulla} onclick={chiudi}>{errori.length ? 'Chiudi' : 'Annulla'}</button>
  </div>
</Dialogo>

<style>
  p { margin: 0 0 12px; }
  .elenco { margin: 0 0 16px; padding: 6px 12px 6px 28px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); max-height: 200px; overflow: auto; }
  .elenco li { margin: 2px 0; }
  .tronca { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .errore { color: var(--red); margin-bottom: 12px; }
  .errore p { margin: 0 0 4px; }
  .azioni { display: flex; justify-content: flex-end; gap: 8px; }
  .pericolo { border-color: var(--red); color: var(--red); background: transparent; }
  .pericolo:hover { background: rgba(242, 123, 130, .1); }
</style>
