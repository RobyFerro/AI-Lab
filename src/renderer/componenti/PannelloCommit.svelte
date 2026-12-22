<script lang="ts">
  import { misure } from '../misure.svelte';
  import type { BersaglioDto, ModificheDto, ModificaSessioneDto } from '../../presentation/contracts/api';
  import Icona from './Icona.svelte';
  import IconaStato from './IconaStato.svelte';
  import TesseraAgente from './TesseraAgente.svelte';
  import { apriFile, apriMenuRami, caricaCopie, esito, ui } from '../stato.svelte';
  import { giornoLocale } from '../formati';
  import { frecce } from '../frecce';
  import { apriMenuContesto, copiaTesto } from '../menuContesto.svelte';
  import { onDestroy, untrack } from 'svelte';
  import { t } from '../i18n.svelte';

  /** copia: la pagina Git del progetto lavora su una copia di lavoro, senza sessione; suFile mostra le differenze lì accanto. */
  let { copia, suFile }: { copia?: { idProgetto: string; percorso: string }; suFile?: (percorso: string, modo: 'file' | 'differenze') => void } = $props();
  const s = $derived(copia ? undefined : ui.sessioni.find((x) => x.id === ui.attiva));
  const bersaglio = $derived<BersaglioDto | undefined>(copia ? { idProgetto: copia.idProgetto, percorso: copia.percorso } : s?.id);
  /** Cambia quando cambia ciò che si guarda: una lettura arrivata tardi per il bersaglio di prima si butta. */
  const chiave = $derived(copia ? copia.idProgetto + '|' + copia.percorso : s?.id);
  let mod = $state<ModificheDto | null>(null);
  let motivo = $state('');
  let ambito = $state<'sessione' | 'cartella'>('sessione');
  $effect(() => { if (copia) ambito = 'cartella'; });
  let scelti = $state<Record<string, boolean>>({});
  let messaggio = $state('');
  let correggi = $state(false);
  let lavoro = $state(false);
  let fatto = $state('');
  let avvisoInvio = $state('');

  // La risposta può arrivare a pannello già chiuso: allora non si legge più nulla del componente.
  let chiuso = false;
  onDestroy(() => (chiuso = true));
  async function carica(k: string, b: BersaglioDto) {
    const r = await window.ade.versioni.modifiche($state.snapshot(b), giornoLocale());
    if (chiuso || chiave !== k) return;
    // Su un altro ramo l'elenco è un altro: le spunte e «correggi» di prima non valgono più.
    if (r.ok && mod && mod.ramo !== r.valore.ramo) { scelti = {}; correggi = false; fatto = ''; }
    mod = r.ok ? r.valore : null; motivo = r.ok ? '' : r.errore.messaggio;
    if (mod) for (const m of mod.modifiche) if (scelti[m.percorso] === undefined) scelti[m.percorso] = m.stato !== 'U';
  }
  // Dalla chat si arriva coi file di un turno: scelti quelli, e solo quelli (finché non si cambiano le spunte).
  $effect(() => {
    const d = ui.daCommettere, m = mod;
    if (!d || !m || copia || d.idSessione !== s?.id) return;
    ui.daCommettere = null;
    const piatto = (p: string) => p.replace(/\\/g, '/').toLowerCase();
    const voluti = new Set(d.file.map(piatto)), radice = piatto(m.radice).replace(/\/+$/, '') + '/';
    untrack(() => { ambito = 'sessione'; scelti = Object.fromEntries(m.modifiche.map((x) => [x.percorso, voluti.has(radice + piatto(x.percorso))])); });
  });
  const ricarica = () => { if (chiave && bersaglio) void carica(chiave, bersaglio); };
  $effect(() => {
    // Riparte solo quando cambia ciò che si guarda (la chiave), non a ogni nuovo oggetto uguale passato dal genitore.
    const k = chiave, b = untrack(() => bersaglio); mod = null; scelti = {}; fatto = ''; avvisoInvio = '';
    if (!k || !b) return;
    void carica(k, b);
    const t = setInterval(() => void carica(k, b), 5000);
    return () => clearInterval(t);
  });
  const dellaSessione = $derived(mod ? mod.modifiche.filter((m) => m.dellaSessione) : []);
  const visibili = $derived(mod ? (ambito === 'sessione' ? dellaSessione : mod.modifiche) : []);
  const versionati = $derived(visibili.filter((m) => m.stato !== 'U'));
  const nuovi = $derived(visibili.filter((m) => m.stato === 'U'));
  const scelte = $derived(visibili.filter((m) => scelti[m.percorso]).map((m) => m.percorso));
  const altreAlLavoro = $derived(mod ? mod.sessioni.filter((x) => x.id !== s?.id && ui.sessioni.find((y) => y.id === x.id)?.stato === 'al-lavoro') : []);
  /** Chiunque stia scrivendo in questa cartella, anche la sessione stessa: solo allora il pull chiede conferma. */
  const alLavoroQui = $derived(mod ? mod.sessioni.filter((x) => ui.sessioni.find((y) => y.id === x.id)?.stato === 'al-lavoro').map((x) => x.nome) : []);
  const altreNellaCopia = $derived(mod ? mod.sessioni.filter((x) => x.id !== s?.id).length : 0);
  const puo = $derived(!lavoro && messaggio.trim().length > 0 && (scelte.length > 0 || correggi));

  /** Dopo un'operazione che cambia rami o commit: si rileggono cronologia, elenco delle copie e modifiche. */
  function cambiato(messaggio: string) { ui.versioneGit++; fatto = messaggio; avvisoInvio = ''; ricarica(); void caricaCopie(); }
  async function conRemoto(azione: 'aggiorna' | 'scarica') {
    if (!bersaglio) return;
    const k = chiave;
    lavoro = true; fatto = ''; avvisoInvio = '';
    const r = await window.ade.versioni[azione]($state.snapshot(bersaglio));
    lavoro = false;
    // Il remoto può metterci molto: se intanto si guarda altro, l'esito non va scritto lì.
    if (chiuso || chiave !== k) { ui.versioneGit++; void caricaCopie(); return; }
    if (r.ok) cambiato(azione === 'aggiorna' ? t('git:commit.aggiornato') : t('git:commit.scaricato'));
    else avvisoInvio = r.errore.messaggio + (r.errore.descrizione ? ' ' + r.errore.descrizione : '');
  }
  function pull() {
    if (alLavoroQui.length) ui.dialogo = { tipo: 'pull', ramo: mod?.ramo || 'HEAD', altre: alLavoroQui, conferma: () => void conRemoto('aggiorna') };
    else void conRemoto('aggiorna');
  }
  // Il menu dei rami (o un altro pannello) ha cambiato qualcosa: si rilegge subito, senza aspettare il giro.
  $effect(() => { void ui.versioneGit; untrack(ricarica); });

  async function esegui(invia: boolean) {
    if (!bersaglio) return;
    lavoro = true;
    const r = esito(await window.ade.versioni.commit($state.snapshot(bersaglio), scelte, messaggio, correggi, invia));
    lavoro = false;
    if (r) { ui.versioneGit++; avvisoInvio = r.motivoInvio ? t('git:commit.invioFallito', { hash: r.hash, motivo: r.motivoInvio }) : ''; fatto = r.motivoInvio ? '' : r.inviato ? t('git:commit.fattoInviato', { hash: r.hash }) : t('git:commit.fatto', { hash: r.hash }); messaggio = ''; correggi = false; scelti = {}; ricarica(); }
  }
  function commit(invia: boolean) {
    if (!bersaglio || !puo) return;
    const altra = altreAlLavoro[0];
    if (altra) ui.dialogo = { tipo: 'commit', nome: altra.nome, file: scelte.length, conferma: () => void esegui(invia) };
    else void esegui(invia);
  }
  function ripristina(quali: readonly ModificaSessioneDto[]) {
    if (!bersaglio || quali.length === 0 || lavoro) return;
    const b = $state.snapshot(bersaglio);
    const file = quali.map((m) => ({ percorso: m.percorso, aggiunte: m.aggiunte, rimozioni: m.rimozioni, nuovo: m.stato === 'U' }));
    ui.dialogo = { tipo: 'ripristina', idSessione: typeof b === 'string' ? b : '', file, conferma: async () => {
      lavoro = true;
      const r = await window.ade.versioni.ripristina(b, file.map((f) => f.percorso));
      lavoro = false;
      esito(r);
      if (r.ok) { ui.versioneGit++; fatto = t('git:commit.ripristinati', { count: file.length }); scelti = {}; ricarica(); }
    } };
  }
  const nome = (p: string) => p.split('/').pop() ?? p;
  const cartella = (p: string) => p.split('/').slice(0, -1).join('/');
  const modoDi = (m: ModificaSessioneDto) => (m.stato === 'U' ? 'file' : 'differenze');
  function mostra(m: ModificaSessioneDto, modo: 'file' | 'differenze') { if (suFile) suFile(m.percorso, modo); else if (s) apriFile(s.id, m.percorso, true, modo); }
  const inverti = (m: ModificaSessioneDto) => (scelti[m.percorso] = !scelti[m.percorso]);
  function menuFile(e: MouseEvent, m: ModificaSessioneDto) {
    const radice = mod?.radice ?? '';
    apriMenuContesto(e, t('git:menu.file', { nome: nome(m.percorso) }), [
      { testo: t('git:menu.differenze'), spenta: m.stato === 'U', esegui: () => mostra(m, 'differenze') },
      { testo: t('git:menu.apri'), spenta: m.stato === 'D', esegui: () => mostra(m, 'file') },
      { testo: scelti[m.percorso] ? t('git:menu.escludi') : t('git:menu.includi'), tasto: t('git:menu.spazio'), separa: true, esegui: () => inverti(m) },
      { testo: t('git:menu.copiaPercorso'), separa: true, esegui: () => copiaTesto((radice.replace(/[\\/]+$/, '') + '/' + m.percorso).replaceAll('/', '\\')) },
      { testo: t('git:menu.copiaRelativo'), esegui: () => copiaTesto(m.percorso) },
      { testo: m.stato === 'U' ? t('git:menu.cancella') : t('git:menu.ripristina'), rossa: true, separa: true, spenta: lavoro, esegui: () => ripristina([m]) },
    ]);
  }
</script>

{#snippet riga(m: ModificaSessioneDto)}
  <div class="riga" role="presentation" oncontextmenu={(e) => menuFile(e, m)}>
    <input type="checkbox" tabindex="-1" aria-label={t('git:commit.includi', { percorso: m.percorso })} bind:checked={scelti[m.percorso]} />
    <button class="file" title={m.percorso} aria-keyshortcuts="Space" onclick={() => mostra(m, modoDi(m))} onkeydown={(e) => { if (e.key === ' ') { e.preventDefault(); if (!e.repeat) inverti(m); } }}>
      <span class="nome stato-{m.stato}">{nome(m.percorso)}</span><span class="secondario piccolo tronca">{cartella(m.percorso)}</span>
    </button>
    {#if m.aggiunte != null}<span class="conta"><span class="piu">+{m.aggiunte}</span>{#if m.rimozioni}<span class="meno"> -{m.rimozioni}</span>{/if}</span>{/if}
    {#if m.dellaSessione && s}<span class="tocco" title={t('git:commit.toccatoDallaSessione')}><TesseraAgente id={s.agente} titolo={t('git:commit.toccatoDallaSessione')} /></span>{/if}
    <span class="lettera stato-{m.stato}">{m.stato}</span>
  </div>
{/snippet}

<aside data-pannello class="pannello" class:incorporato={!!copia} aria-label={t('git:commit.etichetta')} style:width="{copia ? misure.gitCommit : misure.destro}px">
  <header>
    <h2>{copia ? t('git:commit.titoloCopia') : t('git:commit.titolo')}</h2>
    {#if s}<span class="secondario tronca piccolo">{s.nome}</span>{/if}
    <span class="spazio"></span>
    {#if !copia}<button class="icona" aria-label={t('git:commit.nascondi')} title={t('git:commit.nascondiSpiegazione')} onclick={() => (ui.destro = null)}><Icona nome="nascondi" /></button>{/if}
  </header>
  {#if !bersaglio}
    <p class="secondario vuoto">{t('git:commit.scegliSessione')}</p>
  {:else if !mod}
    <p class="secondario vuoto">{motivo || t('git:lettura')}</p>
  {:else}
    <div class="corpo" use:frecce={{ voci: 'button.file' }}>
      <div class="ramo">
        <button class="cambia" title={t('git:rami.titolo')} aria-haspopup="dialog" disabled={lavoro} onclick={(e) => { const p = copia?.idProgetto ?? s?.idProgetto; if (p && mod) apriMenuRami(e.currentTarget, p, mod.radice); }}><Icona nome="ramo" /><span class="forte tronca">{mod.ramo || t('git:commit.headStaccato')}</span><svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5"/></svg></button><span class="spazio"></span>
        <button class="icona" aria-label={t('git:commit.ricarica')} title={t('git:commit.ricarica')} onclick={ricarica}><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.5-3.55M13 2.5v2.5h-2.5"/></svg></button>
        {#if mod.avanti}<span class="secondario" title={t('git:commit.nonInviati')}>↑{mod.avanti}</span>{/if}
        <button class="strumento" title={t('git:commit.fetchSpiegazione')} disabled={lavoro} onclick={() => void conRemoto('scarica')}>Fetch</button>
        <button class="strumento" title={t('git:commit.pull')} disabled={lavoro} onclick={pull}>Pull{#if mod.indietro}<span class="secondario">↓{mod.indietro}</span>{/if}</button>
      </div>
      <p class="secondario piccolo percorso" title={mod.radice}><span class="tronca">{mod.radice}</span>{#if altreNellaCopia}<span class="fisso"> · {t('git:commit.sessioniSuCartella', { count: altreNellaCopia + (s ? 1 : 0) })}</span>{/if}</p>
      {#each altreAlLavoro as a (a.id)}
        <div class="avviso" role="note"><IconaStato stato="al-lavoro" /><span>{t('git:commit.altraAlLavoro', { nome: a.nome })}</span></div>
      {/each}
      {#if s}<div class="ambito" role="group" aria-label={t('git:commit.ambito.etichetta')}>
        <button class:sel={ambito === 'sessione'} aria-pressed={ambito === 'sessione'} onclick={() => (ambito = 'sessione')}>{t('git:commit.ambito.sessione', { n: dellaSessione.length })}</button>
        <button class:sel={ambito === 'cartella'} aria-pressed={ambito === 'cartella'} onclick={() => (ambito = 'cartella')}>{t('git:commit.ambito.cartella', { n: mod.modifiche.length })}</button>
      </div>{/if}
      {#if visibili.length === 0}
        <p class="secondario">{ambito === 'sessione' && s ? (s.agente === 'claude' ? t('git:commit.vuoto.sessione') : t('git:commit.vuoto.senzaTraccia')) : t('git:commit.vuoto.cartella')}</p>
      {/if}
      {#if versionati.length}<h3>{t('git:commit.modifiche')} <span class="secondario">{versionati.length}</span></h3>{#each versionati as m (m.percorso)}{@render riga(m)}{/each}{/if}
      {#if nuovi.length}<h3>{t('git:commit.nonVersionati')} <span class="secondario">{nuovi.length}</span></h3>{#each nuovi as m (m.percorso)}{@render riga(m)}{/each}{/if}
    </div>
    <div class="piede">
      {#if fatto}<p class="ok piccolo" role="status">{fatto}</p>{/if}
      {#if avvisoInvio}<p class="male piccolo" role="alert">{avvisoInvio}</p>{/if}
      <textarea rows="3" placeholder={t('git:commit.messaggio')} aria-label={t('git:commit.messaggio')} bind:value={messaggio}></textarea>
      <div class="bottoni">
        <button class="btn primario" disabled={!puo} onclick={() => commit(false)}>{t('git:commit.commit')}</button>
        <button class="btn" disabled={!puo} onclick={() => commit(true)}>{t('git:commit.commitPush')}</button>
        <span class="spazio"></span>
        <button class="icona" aria-label={t('git:commit.ripristina')} title={t('git:commit.ripristinaSpiegazione')} disabled={scelte.length === 0 || lavoro} onclick={() => ripristina(visibili.filter((m) => scelti[m.percorso]))}><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4.5h6.5a3.5 3.5 0 0 1 0 7H6"/><path d="M5.5 2 3 4.5 5.5 7"/></svg></button>
      </div>
      <div class="riga-piede"><label><input type="checkbox" bind:checked={correggi} /> {t('git:commit.correggi')}</label><span class="secondario piccolo">{t('git:commit.scelti', { count: scelte.length })}</span></div>
    </div>
  {/if}
</aside>

<style>
  .pannello { flex: none; background: var(--panel); border-left: 1px solid var(--line); display: flex; flex-direction: column; min-height: 0; }
  .pannello.incorporato { border-left: 0; border-right: 1px solid var(--line); }
  header { height: 36px; flex: none; display: flex; align-items: center; gap: 8px; padding: 0 6px 0 12px; }
  h2 { margin: 0; font-size: 13px; font-weight: 600; }
  h3 { margin: 12px 0 4px; font-size: 13px; font-weight: 600; color: var(--text2); }
  .spazio { flex: 1; }
  .corpo { flex: 1; min-height: 0; overflow: auto; padding: 0 12px 12px; }
  .vuoto { margin: 4px 12px; }
  .ramo { display: flex; align-items: center; gap: 6px; height: 28px; }
  .cambia { display: flex; align-items: center; gap: 6px; min-width: 0; height: 26px; margin-left: -6px; padding: 0 6px; border: 0; border-radius: 6px; background: transparent; color: var(--text); font: inherit; cursor: pointer; }
  .cambia:hover:not(:disabled) { background: var(--hover); }
  .cambia svg { flex: none; }
  /* Pulsanti da barra strumenti: niente bordo, sfondo solo al passaggio. */
  .strumento { display: inline-flex; align-items: center; gap: 4px; flex: none; height: 26px; padding: 0 7px; border: 0; border-radius: 6px; background: transparent; color: var(--text); cursor: pointer; }
  .strumento:hover:not(:disabled) { background: var(--hover); }
  .strumento:disabled { opacity: .5; cursor: default; }
  .percorso { margin: 0 0 8px; display: flex; min-width: 0; }
  .fisso { flex: none; white-space: nowrap; }
  .avviso { display: flex; gap: 8px; align-items: flex-start; padding: 8px 10px; margin-bottom: 8px; border-radius: 6px; background: var(--raised); }
  .ambito { display: flex; border: 1px solid var(--ctl); border-radius: 6px; padding: 2px; margin: 4px 0 4px; }
  .ambito button { flex: 1; height: 24px; border: 0; border-radius: 4px; background: transparent; cursor: pointer; font-size: 12px; white-space: nowrap; }
  .ambito button.sel { background: var(--raised); }
  .riga { display: flex; align-items: center; gap: 6px; height: 24px; }
  .file { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 6px; padding: 0 4px; border: 0; border-radius: 4px; background: transparent; text-align: left; cursor: pointer; }
  .file:hover { background: var(--hover); }
  .nome { flex: none; max-width: 60%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tronca { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .piccolo { font-size: 12px; }
  .conta { font: 12px var(--mono); white-space: nowrap; }
  .piu { color: var(--green); }
  .meno { color: var(--red); }
  .tocco { display: grid; flex: none; }
  .lettera { width: 12px; font-weight: 600; font-size: 12px; text-align: center; }
  .stato-M, .stato-R { color: var(--blue); }
  .stato-A, .stato-U { color: var(--green); }
  .stato-D { color: var(--red); }
  .forte { font-weight: 600; }
  .piede { flex: none; padding: 8px 12px 12px; border-top: 1px solid var(--line); display: flex; flex-direction: column; gap: 8px; }
  textarea { resize: vertical; min-height: 56px; padding: 6px 8px; border: 1px solid var(--ctl); border-radius: 6px; background: var(--bg); color: var(--text); font: inherit; }
  .bottoni { display: flex; gap: 8px; }
  .riga-piede { display: flex; align-items: center; justify-content: space-between; }
  label { display: flex; align-items: center; gap: 6px; }
  .ok { margin: 0; color: var(--green); }
  .male { margin: 0; color: var(--orange); overflow-wrap: anywhere; max-height: 80px; overflow: auto; }
</style>
