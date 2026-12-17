<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import IconaStato from './IconaStato.svelte';
  import { ETICHETTE, eViva, ui } from '../stato.svelte';

  const chiudi = () => (ui.dialogo = null);
  const vive = $derived(ui.sessioni.filter(eViva));
  // Prima quelle che stanno lavorando o aspettano una risposta: sono quelle che si perdono a metà.
  const ordine = (s: { stato: string }) => (s.stato === 'al-lavoro' ? 0 : s.stato === 'ti-aspetta' ? 1 : 2);
  const lavorano = $derived(vive.filter((s) => ordine(s) < 2).sort((a, b) => ordine(a) - ordine(b)));
  // Se nessuna lavora, si elencano quelle aperte; altrimenti le altre si contano soltanto.
  const elenco = $derived(lavorano.length ? lavorano.slice(0, 5) : vive.slice(0, 5));
  const resto = $derived(vive.length - elenco.length);
  const nonSalvati = $derived(ui.fileAperti.filter((f) => f.sporco));
  let annulla = $state<HTMLButtonElement>();
  $effect(() => annulla?.focus());
</script>

<Dialogo titolo="Chiudere AI Lab?" {chiudi}>
  {#if nonSalvati.length}<p>{nonSalvati.length === 1 ? `«${nonSalvati[0]!.percorso.split('/').pop()}» ha modifiche non salvate` : `${nonSalvati.length} file hanno modifiche non salvate`}: chiudendo vanno perse.</p>{/if}
  {#if vive.length}<p>{vive.length === 1 ? 'Una sessione è ancora aperta' : `${vive.length} sessioni sono ancora aperte`}. Chiudendo, gli agenti si fermano subito; le conversazioni restano salvate e si riprendono alla riapertura.</p>{/if}
  {#if vive.length}
    <div class="elenco">
      {#each elenco as s (s.id)}<div class="riga"><IconaStato stato={s.stato} /><span class="tronca">{s.nome}</span><span class="secondario piccolo">{ETICHETTE[s.stato].toLowerCase()}</span></div>{/each}
      {#if resto}<p class="secondario piccolo">e {resto === 1 ? "un'altra che non sta" : `altre ${resto} che non stanno`} lavorando</p>{/if}
    </div>
  {/if}
  <div class="azioni">
    <button class="btn pericolo" onclick={() => { chiudi(); window.ade.sistema.finestra('chiudi-confermato'); }}>{vive.length ? 'Chiudi e interrompi' : 'Chiudi senza salvare'}</button>
    <button class="btn" bind:this={annulla} onclick={chiudi}>Annulla</button>
  </div>
</Dialogo>

<style>
  p { margin: 0 0 12px; }
  .elenco { border: 1px solid var(--line); border-radius: 6px; padding: 8px 12px; margin-bottom: 16px; background: var(--bg); }
  .elenco p { margin: 4px 0 0; }
  .riga { display: flex; align-items: center; gap: 8px; height: 24px; }
  .tronca { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .piccolo { font-size: 12px; }
  .azioni { display: flex; justify-content: flex-end; gap: 8px; }
  .pericolo { border-color: var(--red); color: var(--red); background: transparent; }
  .pericolo:hover { background: rgba(242, 123, 130, .1); }
</style>
