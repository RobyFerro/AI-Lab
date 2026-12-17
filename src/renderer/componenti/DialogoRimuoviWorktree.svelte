<script lang="ts">
  import type { CopiaDto } from '../../presentation/contracts/api';
  import Dialogo from './Dialogo.svelte';
  import { caricaCopie, eViva, togliSessione, ui } from '../stato.svelte';

  let { idProgetto, percorso }: { idProgetto: string; percorso: string } = $props();
  // Le modifiche servono con il dettaglio: si rileggono qui, non si fidano della lettura leggera.
  let copia = $state<CopiaDto | null>(null);
  let errore = $state('');
  let invio = $state(false);
  let eliminaRamo = $state(false);
  let annulla = $state<HTMLButtonElement>();
  const chiudi = () => (ui.dialogo = null);
  const modifiche = $derived(copia?.modifiche ?? []);
  const sessioni = $derived(copia ? copia.sessioni.map((id) => ui.sessioni.find((s) => s.id === id)).filter((s) => s !== undefined) : []);
  const vive = $derived(sessioni.filter(eViva));
  // Le sessioni ferme restano nell'elenco ma senza cartella: non potranno più partire.
  const ferme = $derived(sessioni.filter((s) => !eViva(s)));
  let motivoRamo = $state('');
  let togliFerme = $state(true);
  let rimossa = $state(false);

  $effect(() => {
    void window.ade.versioni.copie(idProgetto, true).then((r) => { if (r.ok) copia = r.valore.find((c) => c.percorso === percorso) ?? null; else errore = r.errore.messaggio; });
  });
  $effect(() => { if (copia) annulla?.focus(); });

  async function rimuovi() {
    invio = true;
    const r = await window.ade.versioni.rimuoviWorktree(idProgetto, percorso, modifiche.length > 0, eliminaRamo);
    invio = false;
    if (!r.ok) { errore = r.errore.messaggio + (r.errore.descrizione ? ' ' + r.errore.descrizione : ''); return; }
    if (togliFerme) {
      const falliti = [];
      for (const s of ferme) { const e = await togliSessione(s.id); if (e) falliti.push(e); }
      // Il worktree è già rimosso: un errore qui si mostra senza tornare indietro.
      if (falliti.length) { void caricaCopie(); motivoRamo = ''; errore = 'Il worktree è rimosso, ma ' + falliti.join(' '); rimossa = true; return; }
    }
    void caricaCopie();
    if (r.valore.motivoRamo) { motivoRamo = r.valore.motivoRamo; return; }
    chiudi();
  }
</script>

<Dialogo titolo="Rimuovere «{copia?.nome ?? ''}»?" {chiudi}>
  {#if !copia && !errore}
    <p class="secondario">Controllo cosa c'è da perdere…</p>
  {:else if copia}
    {#if vive.length}
      <p>Ci lavora ancora {vive.map((s) => `«${s?.nome}»`).join(', ')}: va fermata prima di rimuovere il worktree.</p>
    {:else if modifiche.length}
      <p>{modifiche.length === 1 ? 'Un file ha modifiche' : `${modifiche.length} file hanno modifiche`} non ancora salvate in un commit: andranno perse e non si possono recuperare.</p>
      <div class="elenco">
        {#each modifiche.slice(0, 8) as m (m.percorso)}
          <div class="riga"><span class="tronca mono" title={m.percorso}>{m.percorso}</span>{#if m.nuovo}<span class="secondario piccolo">nuovo</span>{:else if m.aggiunte != null}<span class="conta"><span class="piu">+{m.aggiunte}</span> <span class="meno">-{m.rimozioni ?? 0}</span></span>{/if}</div>
        {/each}
        {#if modifiche.length > 8}<p class="secondario piccolo">e altri {modifiche.length - 8}</p>{/if}
      </div>
    {/if}
    <p class="secondario piccolo">Viene cancellata la cartella <span class="mono">{percorso}</span>. Il ramo <span class="mono">{copia.ramo}</span> resta{copia.commit.length ? `, con ${copia.commit.length === 1 ? 'il suo commit' : `i suoi ${copia.commit.length} commit`} non ancora nel ramo di base` : ''}.</p>
    {#if ferme.length && !vive.length}<label class="scelta"><input type="checkbox" bind:checked={togliFerme} /> Togli dall'elenco {ferme.length === 1 ? `la sessione «${ferme[0]!.nome}»` : `le sessioni ${ferme.map((s) => `«${s.nome}»`).join(', ')}`}: senza cartella non {ferme.length === 1 ? 'potrà' : 'potranno'} più partire</label>{/if}
    {#if copia.ramo && !vive.length}<label class="scelta"><input type="checkbox" bind:checked={eliminaRamo} /> Elimina anche il ramo <span class="mono">{copia.ramo}</span></label>{/if}
  {/if}
  {#if errore}<p class="errore" role="alert">{errore}</p>{/if}
  {#if motivoRamo}<p class="errore" role="alert">Il worktree è rimosso, ma il ramo no: {motivoRamo}</p>{/if}
  <div class="azioni">
    {#if motivoRamo || rimossa}<button class="btn primario" onclick={chiudi}>Chiudi</button>{:else if copia && !vive.length}<button class="btn pericolo" disabled={invio} onclick={rimuovi}>{invio ? 'Rimuovo…' : modifiche.length ? 'Rimuovi e perdi le modifiche' : 'Rimuovi il worktree'}</button>{/if}
    {#if !motivoRamo && !rimossa}<button class="btn" bind:this={annulla} onclick={chiudi}>Annulla</button>{/if}
  </div>
</Dialogo>

<style>
  p { margin: 0 0 12px; }
  .mono { font-family: var(--mono); font-size: 12px; overflow-wrap: anywhere; }
  .errore { color: var(--red); }
  .elenco { border: 1px solid var(--line); border-radius: 6px; padding: 6px 12px; margin-bottom: 12px; background: var(--bg); max-height: 200px; overflow: auto; }
  .elenco p { margin: 4px 0 0; }
  .riga { display: flex; align-items: center; gap: 8px; height: 24px; }
  .tronca { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .piccolo { font-size: 12px; }
  .conta { font: 12px var(--mono); white-space: nowrap; }
  .piu { color: #73bd79; }
  .meno { color: #e06c75; }
  .scelta { display: flex; align-items: center; gap: 8px; margin-bottom: 16px; }
  .azioni { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }
  .pericolo { border-color: var(--red); color: var(--red); background: transparent; }
  .pericolo:hover:not(:disabled) { background: rgba(242, 123, 130, .1); }
</style>
