<script lang="ts">
  import type { CopiaDto } from '../../presentation/contracts/api';
  import Dialogo from './Dialogo.svelte';
  import { caricaCopie, eViva, togliSessione, ui } from '../stato.svelte';
  import { t, tPezzi } from '../i18n.svelte';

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
  const citati = (nomi: string[]) => nomi.map((nome) => t('git:citato', { nome })).join(', ');
  /** Il testo di una chiave diviso nei suoi segnaposti, per dare a questi un markup proprio: l'ordine delle parole resta quello del catalogo. */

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
      if (falliti.length) { void caricaCopie(); motivoRamo = ''; errore = t('git:rimuoviWorktree.rimossoMa', { errori: falliti.join(' ') }); rimossa = true; return; }
    }
    void caricaCopie();
    if (r.valore.motivoRamo) { motivoRamo = r.valore.motivoRamo; return; }
    chiudi();
  }
</script>

<Dialogo titolo={t('git:rimuoviWorktree.titolo', { nome: copia?.nome ?? '' })} {chiudi}>
  {#if !copia && !errore}
    <p class="secondario">{t('git:rimuoviWorktree.controllo')}</p>
  {:else if copia}
    {#if vive.length}
      <p>{t('git:rimuoviWorktree.alLavoro', { count: vive.length, sessioni: citati(vive.map((s) => s?.nome ?? '')) })}</p>
    {:else if modifiche.length}
      <p>{t('git:rimuoviWorktree.modifiche', { count: modifiche.length })}</p>
      <div class="elenco">
        {#each modifiche.slice(0, 8) as m (m.percorso)}
          <div class="riga"><span class="tronca mono" title={m.percorso}>{m.percorso}</span>{#if m.nuovo}<span class="secondario piccolo">{t('git:nuovo')}</span>{:else if m.aggiunte != null}<span class="conta"><span class="piu">+{m.aggiunte}</span> <span class="meno">-{m.rimozioni ?? 0}</span></span>{/if}</div>
        {/each}
        {#if modifiche.length > 8}<p class="secondario piccolo">{t('git:eAltri', { n: modifiche.length - 8 })}</p>{/if}
      </div>
    {/if}
    <p class="secondario piccolo">{#each tPezzi('git:rimuoviWorktree.cartella', { percorso }, ['percorso']) as p, i (i)}{#if p.segnaposto}<span class="mono">{p.testo}</span>{:else}{p.testo}{/if}{/each} {#each copia.commit.length ? tPezzi('git:rimuoviWorktree.ramoRestaCommit', { ramo: copia.ramo, count: copia.commit.length }, ['ramo']) : tPezzi('git:rimuoviWorktree.ramoResta', { ramo: copia.ramo }, ['ramo']) as p, i (i)}{#if p.segnaposto}<span class="mono">{p.testo}</span>{:else}{p.testo}{/if}{/each}</p>
    {#if ferme.length && !vive.length}<label class="scelta"><input type="checkbox" bind:checked={togliFerme} /> {t('git:rimuoviWorktree.togliFerme', { count: ferme.length, sessioni: citati(ferme.map((s) => s.nome)) })}</label>{/if}
    {#if copia.ramo && !vive.length}<label class="scelta"><input type="checkbox" bind:checked={eliminaRamo} /> <span>{#each tPezzi('git:rimuoviWorktree.eliminaRamo', { ramo: copia.ramo }, ['ramo']) as p, i (i)}{#if p.segnaposto}<span class="mono">{p.testo}</span>{:else}{p.testo}{/if}{/each}</span></label>{/if}
  {/if}
  {#if errore}<p class="errore" role="alert">{errore}</p>{/if}
  {#if motivoRamo}<p class="errore" role="alert">{t('git:rimuoviWorktree.ramoNo', { motivo: motivoRamo })}</p>{/if}
  <div class="azioni">
    {#if motivoRamo || rimossa}<button class="btn primario" onclick={chiudi}>{t('git:chiudi')}</button>{:else if copia && !vive.length}<button class="btn pericolo" disabled={invio} onclick={rimuovi}>{invio ? t('git:rimuoviWorktree.rimuovo') : modifiche.length ? t('git:rimuoviWorktree.rimuoviPerdendo') : t('git:rimuoviWorktree.rimuovi')}</button>{/if}
    {#if !motivoRamo && !rimossa}<button class="btn" bind:this={annulla} onclick={chiudi}>{t('git:annulla')}</button>{/if}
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
  .piu { color: var(--green); }
  .meno { color: var(--red); }
  .scelta { display: flex; align-items: center; gap: 8px; margin-bottom: 16px; }
  .azioni { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }
  .pericolo { border-color: var(--red); color: var(--red); background: transparent; }
  .pericolo:hover:not(:disabled) { background: color-mix(in srgb, var(--red) 10%, transparent); }
</style>
