<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { caricaCopie, esito, ui } from '../stato.svelte';
  import { t, tPezzi } from '../i18n.svelte';

  let { idProgetto, poi }: { idProgetto: string; poi?: (percorso: string, idProgetto: string) => void } = $props();
  const progetto = $derived(ui.progetti.find((p) => p.id === idProgetto));
  let nome = $state('');
  let ramo = $state('');
  let invio = $state(false);
  let partiDa = $state('');
  let copiaLocali = $state(true);
  let prepara = $state(false);
  let comando = $state('');
  let dati = $state<import('../../presentation/contracts/api').ImpostazioniDto | null>(null);
  $effect(() => {
    void window.ade.progetti.impostazioni(idProgetto).then((r) => {
      if (!r.ok) return;
      dati = r.valore; copiaLocali = r.valore.haWorktreeInclude;
      // Come nel prototipo: se il ramo di base è anche sul remoto, si parte dal suo stato aggiornato.
      const b = r.valore.ramoBase ?? '';
      partiDa = b && r.valore.ramiRemoti.includes(b) ? REMOTO + b : b;
      comando = r.valore.progetto.comandoPreparazione; prepara = comando !== '';
    });
  });
  const base = $derived(dati?.ramoBase ?? '');
  let avviso = $state('');
  let creato = '';
  let avvisoRemoto = $state('');
  // Le voci «aggiornato dal remoto» della tendina hanno questo prefisso nel valore.
  const REMOTO = 'remoto:';
  const daRemoto = $derived(partiDa.startsWith(REMOTO));
  const ramoPartenza = $derived(daRemoto ? partiDa.slice(REMOTO.length) : partiDa);
  const slug = $derived(nome.trim().toLowerCase().replace(/\s+/g, '-'));
  const chiudi = () => (ui.dialogo = null);
  /** Il testo di una chiave diviso nei suoi segnaposti, per dare a questi un markup proprio: l'ordine delle parole resta quello del catalogo. */

  async function crea(e: SubmitEvent) {
    e.preventDefault();
    invio = true;
    const r = esito(await window.ade.versioni.creaWorktree(idProgetto, nome, ramo, ramoPartenza === base ? '' : ramoPartenza, copiaLocali, prepara ? comando : '', daRemoto));
    invio = false;
    if (!r) return;
    await caricaCopie();
    if (r.avvisoPreparazione || r.avvisoRemoto) { avviso = r.avvisoPreparazione ?? ''; avvisoRemoto = r.avvisoRemoto ?? ''; creato = r.percorso; return; }
    // Le prop si leggono quando servono: vanno lette prima di chiudere, poi ui.dialogo è null.
    const dopo = poi, id = idProgetto;
    chiudi();
    dopo?.(r.percorso, id);
  }
</script>

<Dialogo titolo={t('git:worktree.titolo')} {chiudi}>
  <form onsubmit={crea}>
    <div class="campi">
      <label for="wt-nome">{t('git:worktree.nome')}</label>
      <input id="wt-nome" bind:value={nome} placeholder={t('git:worktree.nomeEsempio')} />
      <label for="wt-ramo">{t('git:worktree.ramo')}</label>
      <input id="wt-ramo" class="mono" bind:value={ramo} placeholder={slug ? 'ade/' + slug : t('git:worktree.ramoSegnaposto')} />
      <label for="wt-base">{t('git:worktree.partiDa')}</label>
      <select id="wt-base" bind:value={partiDa}>
        <!-- Come nel prototipo, la voce «aggiornato dal remoto» c'è solo per il ramo di base. -->
        {#if base && dati?.ramiRemoti.includes(base)}<option value={REMOTO + base}>{t('git:worktree.dalRemoto', { ramo: base })}</option>{/if}
        {#each dati?.rami ?? [] as r (r)}<option value={r}>{r === base ? (dati?.ramiRemoti.includes(r) ? t('git:worktree.ramoBaseLocale', { ramo: r }) : t('git:worktree.ramoBase', { ramo: r })) : r}</option>{/each}
      </select>
      <span class="etichetta">{t('git:worktree.cartella')}</span>
      <span class="mono secondario">{progetto && slug ? `${progetto.cartella}.worktrees\\${slug}` : '—'}</span>
    </div>
    <label class="scelta"><input type="checkbox" bind:checked={copiaLocali} disabled={!dati?.haWorktreeInclude} /> <span>{#each tPezzi('git:worktree.copiaLocali', { file: '.worktreeinclude' }, ['file']) as p, i (i)}{#if p.segnaposto}<span class="mono">{p.testo}</span>{:else}{p.testo}{/if}{/each}<span class="secondario nota blocco">{dati?.haWorktreeInclude ? (dati.fileDaCopiare.length ? (dati.fileDaCopiare.length > 3 ? t('git:worktree.fileDaCopiareAltri', { file: dati.fileDaCopiare.slice(0, 3).join(', '), n: dati.fileDaCopiare.length - 3 }) : t('git:worktree.fileDaCopiare', { file: dati.fileDaCopiare.join(', ') })) : t('git:worktree.includeVuoto')) : t('git:worktree.senzaInclude')}</span></span></label>
    <label class="scelta"><input type="checkbox" bind:checked={prepara} /> <span>{t('git:worktree.prepara')}<span class="secondario nota blocco">{t('git:worktree.preparaNota')}</span></span></label>
    {#if prepara}<input class="mono rientro" aria-label={t('git:worktree.comando')} bind:value={comando} placeholder="npm ci" />{/if}
    <p class="secondario nota">{ramoPartenza || base ? t('git:worktree.istruzioni', { ramo: ramoPartenza || base }) : t('git:worktree.istruzioniSenzaRamo')}{daRemoto ? ' ' + t('git:worktree.fetch') : ''}</p>
    {#if ui.avviso}<p class="errore" role="alert">{ui.avviso.messaggio}{ui.avviso.descrizione ? ' ' + ui.avviso.descrizione : ''}</p>{/if}
    {#if avvisoRemoto}<div class="avviso" role="alert"><p>{t('git:worktree.creatoDaLocale')}</p><pre>{avvisoRemoto}</pre></div>{/if}
    {#if avviso}<div class="avviso" role="alert"><p>{t('git:worktree.preparazioneFallita')}</p><pre>{avviso}</pre></div>{/if}
    <div class="azioni">
      {#if avviso || avvisoRemoto}
        <button type="button" class="btn primario" onclick={() => { const dopo = poi, id = idProgetto; chiudi(); dopo?.(creato, id); }}>{t('git:worktree.continua')}</button>
      {:else}
        {#if invio}<span class="secondario attesa" role="status">{daRemoto ? t('git:worktree.attesa.remoto') : prepara ? t('git:worktree.attesa.prepara') : t('git:worktree.attesa.crea')}</span>{/if}
        <button type="submit" class="btn primario" disabled={invio || !dati || slug === '' || (prepara && comando.trim() === '')}>{t('git:worktree.crea')}</button>
        <button type="button" class="btn" onclick={chiudi}>{t('git:annulla')}</button>
      {/if}
    </div>
  </form>
</Dialogo>

<style>
  form { display: grid; gap: 10px; }
  .campi { display: grid; grid-template-columns: 96px 1fr; gap: 8px 12px; align-items: center; }
  .etichetta { color: var(--text2); }
  .mono { font-family: var(--mono); font-size: 12px; overflow-wrap: anywhere; }
  .scelta { display: flex; gap: 8px; align-items: flex-start; }
  .scelta input { margin-top: 3px; }
  .blocco { display: block; }
  .rientro { margin-left: 24px; }
  .nota { margin: 4px 0 0; font-size: 12px; }
  .errore { color: var(--red); margin: 0; }
  .azioni { display: flex; justify-content: flex-end; align-items: center; gap: 8px; margin-top: 8px; }
  .attesa { margin-right: auto; font-size: 12px; }
  .avviso { padding: 8px 12px; border-radius: 6px; background: #3d3426; }
  .avviso p { margin: 0 0 6px; }
  .avviso pre { margin: 0; white-space: pre-wrap; font: 12px/18px var(--mono); max-height: 140px; overflow: auto; }
</style>
