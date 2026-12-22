<script module lang="ts">
  /** Il dettaglio resta come lo si è lasciato, anche cambiando pagina. */
  const vista = $state({ dettaglio: true });
</script>

<script lang="ts">
  import { tick } from 'svelte';
  import type { ConsumiProgettoDto, CopiaDto, HarnessDto, ProgettoDto, StatoSessioneDto } from '../../../presentation/contracts/api';
  import Divisore from '../Divisore.svelte';
  import Icona from '../Icona.svelte';
  import IconaAvviso from './IconaAvviso.svelte';
  import IconaStato from '../IconaStato.svelte';
  import TesseraAgente from '../TesseraAgente.svelte';
  import { agente, apri, apriProgetto, apriVoce, archiviaVoce, caricaEsterne, copiaDi, eViva, infoChat, rinominaVoce, ui, type VoceSessione } from '../../stato.svelte';
  import { preparaAnteprima, ultimeRighe } from '../../anteprime';
  import { frecce } from '../../frecce';
  import { apriMenuContesto } from '../../menuContesto.svelte';
  import { minuti, percento, token, trascorso } from '../../formati';
  import { statoBreve } from '../../statoBreve';
  import { misure } from '../../misure.svelte';
  import { t } from '../../i18n.svelte';

  let { progetto, sessioni, copie, letto, consumi, harness }: { progetto: ProgettoDto; sessioni: VoceSessione[]; copie: CopiaDto[]; letto: boolean; consumi: ConsumiProgettoDto | null; harness: HarnessDto | null } = $props();

  let filtro = $state<'tutte' | StatoSessioneDto>('tutte');
  let cerca = $state('');
  let idScelta = $state<string | null>(null);
  let rinomina = $state<{ id: string; testo: string; errore: string } | null>(null);
  let campo = $state<HTMLInputElement>();
  let elenco = $state<HTMLElement>();

  // Comprende le conversazioni avviate da un terminale qualsiasi: si rileggono qui ogni 15 s.
  const idP = $derived(progetto.id);
  $effect(() => { const id = idP; void ui.sessioni.length; void caricaEsterne(id); const t = setInterval(() => void caricaEsterne(id), 15000); return () => clearInterval(t); });
  let battito = $state(0);

  const vive = $derived(sessioni.filter(eViva));
  const ordinate = $derived([...sessioni].sort((a, b) => peso(a) - peso(b) || b.statoDal.localeCompare(a.statoDal)));
  const cercato = $derived(cerca.trim().toLowerCase());
  const visibili = $derived(ordinate.filter((s) => (filtro === 'tutte' || s.stato === filtro) && (!cercato || s.nome.toLowerCase().includes(cercato))));
  const scelta = $derived(visibili.find((s) => s.id === idScelta) ?? visibili[0]);
  const affollate = $derived(copie.filter((c) => c.sessioni.length >= 2));
  const daGuardare = $derived([
    ...sessioni.filter((s) => s.stato === 'errore').map((s) => ({ testo: t('progetto:riepilogo.terminataConErrore', { nome: s.nome }), azione: () => apri(s.id) })),
    ...affollate.map((c) => ({ testo: t('progetto:riepilogo.stessaCartella', { count: c.sessioni.length }), azione: () => apriProgetto(progetto.id, 'worktree') })),
    ...copie.filter((c) => !c.principale && c.unito && c.sessioni.length === 0 && c.modifiche.length === 0).map((c) => ({ testo: t('progetto:riepilogo.siPuoRimuovere', { nome: c.nome }), azione: () => apriProgetto(progetto.id, 'worktree') })),
  ]);
  const principale = $derived(copie.find((c) => c.principale));

  function peso(s: VoceSessione) { return ({ 'ti-aspetta': 0, errore: 1, 'al-lavoro': 2, 'turno-concluso': 3, attiva: 4, 'da-riprendere': 5, 'mai-avviata': 6, chiusa: 7 } as Record<string, number>)[s.stato] ?? 9; }

  $effect(() => {
    for (const s of vive) void preparaAnteprima(s.id, s.agente === 'claude' && s.interfaccia === 'chat');
    const t = setInterval(() => battito++, 2000);
    return () => clearInterval(t);
  });
  const righe = (s: VoceSessione, quante: number) => (void battito, eViva(s) ? ultimeRighe(s.id, quante) : []);
  /** In chat lo dice Claude Code; altrimenti è la stima dal registro. */
  const contesto = (s: VoceSessione) => {
    const k = consumi?.sessioni[s.id];
    return (eViva(s) ? infoChat.di[s.id]?.contesto?.percento : undefined) ?? (k ? percento(k.contesto, k.finestra) : null);
  };
  const consumo = (s: VoceSessione) => {
    const k = consumi?.sessioni[s.id];
    return k ? [t('progetto:generale.token', { token: token(k.token) }), minuti(Math.round(k.durata / 60000)), t('progetto:riepilogo.contesto', { p: contesto(s) })].join(', ') : t('progetto:riepilogo.nessunDato');
  };
  const azione = (s: VoceSessione) => (s.stato === 'ti-aspetta' ? t('progetto:riepilogo.rispondi') : !eViva(s) && s.riprendibile ? t('progetto:generale.riprendi') : t('progetto:generale.apri'));
  const nuova = () => (ui.dialogo = { tipo: 'sessione', idProgetto: progetto.id });

  async function iniziaRinomina(s: VoceSessione) {
    rinomina = { id: s.id, testo: s.nome, errore: '' };
    await tick();
    campo?.focus(); campo?.select();
  }
  async function confermaRinomina() {
    const r = rinomina, s = r && sessioni.find((x) => x.id === r.id);
    if (!r || !s) { rinomina = null; return; }
    const errore = await rinominaVoce(s, r.testo);
    if (rinomina !== r) return;
    if (errore) { r.errore = errore; campo?.focus(); return; }
    await fineRinomina();
  }
  async function fineRinomina() {
    rinomina = null;
    await tick();
    elenco?.querySelector<HTMLElement>('.elenco-riga.sel')?.focus();
  }

  function tasti(e: KeyboardEvent, s: VoceSessione) {
    if (e.ctrlKey || e.altKey || e.shiftKey) return;
    if (e.key === 'Enter') { e.preventDefault(); apriVoce(s); }
    else if (e.key === 'F2') { e.preventDefault(); void iniziaRinomina(s); }
  }
  function menu(e: MouseEvent, s: VoceSessione) {
    idScelta = s.id;
    apriMenuContesto(e, t('sessioni:albero.menu.azioniSu', { nome: s.nome }), [
      { testo: azione(s), tasto: t('progetto:generale.invio'), esegui: () => apriVoce(s) },
      { testo: t('sessioni:albero.menu.rinomina'), tasto: 'F2', esegui: () => void iniziaRinomina(s) },
      { testo: t('progetto:riepilogo.mostraWorktree'), separa: true, spenta: !progetto.haGit, esegui: () => apriProgetto(progetto.id, 'worktree') },
      { testo: t('sessioni:albero.archivia'), esegui: () => void archiviaVoce(s, true) },
      { testo: t('sessioni:albero.elimina'), rossa: true, separa: true, esegui: () => (ui.dialogo = { tipo: 'elimina-sessione', idSessione: s.id }) },
    ]);
  }

  const conta = (st: StatoSessioneDto) => sessioni.filter((s) => s.stato === st).length;
  const FILTRI = $derived<{ id: 'tutte' | StatoSessioneDto; nome: string }[]>([
    { id: 'tutte', nome: t('progetto:riepilogo.filtri.tutte') }, { id: 'ti-aspetta', nome: t('progetto:riepilogo.filtri.tiAspettano') }, { id: 'al-lavoro', nome: t('progetto:riepilogo.filtri.alLavoro') }, { id: 'errore', nome: t('progetto:riepilogo.filtri.conErrore') },
  ]);
</script>

<div class="pagina riepilogo">
  <div class="pagina-barra" role="toolbar" aria-label={t('progetto:sezioni.riepilogo')}>
    <button class="icona" title={t('progetto:generale.nuovaSessione')} aria-label={t('progetto:generale.nuovaSessione')} onclick={nuova}><Icona nome="piu" /></button>
    <button class="icona" title={t('progetto:generale.apriORiprendi')} aria-label={t('progetto:generale.apriORiprendi')} disabled={!scelta} onclick={() => scelta && apriVoce(scelta)}><Icona nome="avvia" /></button>
    <span class="sep"></span>
    <div class="filtri" role="group" aria-label={t('progetto:riepilogo.filtra')}>
      {#each FILTRI as f (f.id)}
        <button class="pagina-filtro" class:sel={filtro === f.id} aria-pressed={filtro === f.id} onclick={() => (filtro = f.id)}>{f.nome} <span class="secondario">{f.id === 'tutte' ? sessioni.length : conta(f.id)}</span></button>
      {/each}
    </div>
    <span class="riempi"></span>
    <input bind:value={cerca} placeholder={t('progetto:riepilogo.cerca')} aria-label={t('progetto:riepilogo.cerca')} onkeydown={(e) => { if (e.key === 'Escape' && cerca) { e.stopPropagation(); cerca = ''; } }} />
    <button class="icona" aria-pressed={vista.dettaglio} title={t('progetto:riepilogo.mostraDettaglio')} aria-label={t('progetto:riepilogo.mostraDettaglio')} onclick={() => (vista.dettaglio = !vista.dettaglio)}><Icona nome="sfondo" /></button>
  </div>

  {#if daGuardare.length}
    <div class="pagina-banda" role="note" aria-label={t('progetto:generale.daGuardare')}>
      <IconaAvviso />
      {#each daGuardare as g, i (i)}<button class="pagina-link" onclick={g.azione}>{g.testo}</button>{/each}
    </div>
  {/if}

  {#if sessioni.length === 0}
    <div class="pagina-vuota"><p>{t('progetto:generale.nessunaSessione')}</p><button class="btn primario" onclick={nuova}>{t('progetto:generale.nuovaSessione')}</button></div>
  {:else}
    <div class="pagina-elenco" role="table" aria-label={t('progetto:riepilogo.sessioni')} bind:this={elenco} use:frecce={{ voci: 'button.elenco-riga', segui: true }}>
      <div class="elenco-testa" role="row"><span role="columnheader">{t('progetto:riepilogo.colonne.sessione')}</span><span role="columnheader">{t('progetto:riepilogo.colonne.stato')}</span><span role="columnheader" class="se-largo">{t('progetto:riepilogo.colonne.ultimaRiga')}</span><span role="columnheader" class="se-largo">{t('progetto:riepilogo.colonne.copia')}</span><span role="columnheader" class="num">{t('progetto:riepilogo.colonne.contesto')}</span></div>
      {#each visibili as s (s.id)}
        {@const quanto = contesto(s)}
        {#if rinomina?.id === s.id}
          <div class="elenco-riga sel rinomina" role="row">
            <span class="icone" role="cell"><IconaStato stato={s.stato} /><TesseraAgente id={s.agente} />
              <input bind:this={campo} bind:value={rinomina.testo} maxlength="80" aria-label={t('sessioni:albero.nuovoNome', { nome: s.nome })} aria-invalid={!!rinomina.errore}
                onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void confermaRinomina(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); void fineRinomina(); } }}
                onblur={() => void confermaRinomina()} />
            </span>
            {#if rinomina.errore}<span class="errore" role="alert">{rinomina.errore}</span>{/if}
          </div>
        {:else}
          <button class="elenco-riga" class:sel={scelta?.id === s.id} role="row" onclick={() => (idScelta = s.id)} ondblclick={() => apriVoce(s)} onkeydown={(e) => tasti(e, s)} oncontextmenu={(e) => menu(e, s)}>
            <span class="icone" role="cell" title={s.nome}><IconaStato stato={s.stato} /><TesseraAgente id={s.agente} /><span>{s.nome}</span></span>
            <span role="cell" class="secondario" class:attesa={s.stato === 'ti-aspetta'} class:rosso={s.stato === 'errore'}>{statoBreve(s, ui.adesso)}</span>
            <span role="cell" class="secondario mono piccolo se-largo">{(righe(s, 1)[0] ?? '').trim()}</span>
            <span role="cell" class="secondario se-largo">{copiaDi(s)?.nome ?? ''}</span>
            <span role="cell" class="secondario num">{quanto == null ? '—' : quanto + '%'}</span>
          </button>
        {/if}
      {:else}
        <p class="secondario niente">{t('progetto:riepilogo.nessunaConFiltro')}</p>
      {/each}
    </div>
    {#if scelta && vista.dettaglio}
      <Divisore nome="dettaglio" verticale={false} verso={-1} etichetta={t('progetto:generale.altezzaDettaglio')} />
      <section class="pagina-dettaglio" style:height="{misure.dettaglio}px" aria-label={t('progetto:worktree.dettaglio', { nome: scelta.nome })}>
        <div class="dettaglio-testa"><IconaStato stato={scelta.stato} /><h3>{scelta.nome}</h3><span class="resto" title={agente(scelta.agente).nome}>{consumo(scelta)}</span><button class="btn" class:primario={scelta.stato === 'ti-aspetta'} onclick={() => apriVoce(scelta)}>{azione(scelta)}</button></div>
        <pre aria-label={t('progetto:riepilogo.ultimeRighe')}>{eViva(scelta) ? righe(scelta, 30).join('\n') : t('progetto:riepilogo.nonInEsecuzione')}</pre>
      </section>
    {/if}
  {/if}

  <div class="pagina-stato">
    <span>{t('progetto:riepilogo.tessere.aperte')} <b>{vive.length}</b> {t('progetto:riepilogo.tessere.di', { n: sessioni.length })}</span>
    <span title={t('progetto:riepilogo.tessere.soloLeggibili')}>{t('progetto:riepilogo.tessere.tokenOggi')} <b>{consumi ? token(consumi.oggi.token) : '…'}</b>{#if consumi?.oggi.cacheLetta}, {t('progetto:riepilogo.tessere.piuCache', { token: token(consumi.oggi.cacheLetta) })}{/if}</span>
    <span title={t('progetto:riepilogo.tessere.sommaOggi')}>{t('progetto:riepilogo.tessere.tempoAgenti')} <b>{consumi ? minuti(Math.round(consumi.oggi.durata / 60000)) : '…'}</b></span>
    <button class="pagina-link" title={harness ? t('progetto:riepilogo.harness.voci', { count: harness.voci.length, codex: harness.totaleAltro }) : ''} onclick={() => apriProgetto(progetto.id, 'harness')}>{t('progetto:sezioni.harness')}: {harness ? t('progetto:riepilogo.harness.breve', { count: harness.voci.length, token: token(harness.peso.totale) }) : t('progetto:generale.lettura')}</button>
    <button class="pagina-link" disabled={!progetto.haGit} onclick={() => apriProgetto(progetto.id, 'worktree')}>{progetto.haGit ? (!letto && !copie.length ? `${t('progetto:sezioni.worktree')}: ${t('progetto:generale.lettura')}` : principale ? t('progetto:riepilogo.worktree.copieRamo', { count: copie.length, ramo: principale.ramo }) : t('progetto:generale.copie', { count: copie.length })) : t('progetto:riepilogo.worktree.senzaGit')}</button>
    <button class="pagina-link" onclick={() => apriProgetto(progetto.id, 'impostazioni')}>{t('progetto:riepilogo.nuoveCon', { agente: agente(progetto.agentePredefinito).nome })}</button>
  </div>
</div>

<style>
  .riepilogo { --colonne: minmax(160px, 3fr) 210px minmax(0, 4fr) 130px 76px; }
  @container (max-width: 760px) { .pagina-elenco { --colonne: minmax(0, 1fr) 190px 76px; } }
  .filtri { display: flex; min-width: 0; overflow: hidden; }
  .piccolo { font-size: 12px; }
  .attesa { color: var(--orange); }
  .rosso, .errore { color: var(--red); }
  .niente { margin: 8px 12px; }
  .rinomina input { flex: 1; min-width: 0; height: 22px; padding: 0 6px; }
  .rinomina .errore { grid-column: 2 / -1; font-size: 12px; }
  pre { flex: 1; min-height: 0; margin: 0; padding: 8px 12px; overflow: auto; font: 12px/18px var(--mono); }
</style>
