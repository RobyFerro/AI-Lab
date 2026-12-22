<script lang="ts">
  import type { ConsumiProgettoDto, CopiaDto, HarnessDto, ProgettoDto, SessioneDto, StatoSessioneDto } from '../../../presentation/contracts/api';
  import Icona from '../Icona.svelte';
  import IconaStato from '../IconaStato.svelte';
  import TesseraAgente from '../TesseraAgente.svelte';
  import { agente, apri, apriProgetto, apriVoce, caricaEsterne, etichettaStato, eViva, ui, type VoceSessione } from '../../stato.svelte';
  import { preparaAnteprima, ultimeRighe } from '../../anteprime';
  import { minuti, orario, percento, quando, token, trascorso } from '../../formati';
  import { t } from '../../i18n.svelte';

  let { progetto, sessioni, copie, consumi, harness }: { progetto: ProgettoDto; sessioni: VoceSessione[]; copie: CopiaDto[]; consumi: ConsumiProgettoDto | null; harness: HarnessDto | null } = $props();

  let filtro = $state<'tutte' | StatoSessioneDto>('tutte');

  // Comprende le conversazioni avviate da un terminale qualsiasi: si rileggono qui ogni 15 s.
  const idP = $derived(progetto.id);
  $effect(() => { const id = idP; void ui.sessioni.length; void caricaEsterne(id); const t = setInterval(() => void caricaEsterne(id), 15000); return () => clearInterval(t); });
  let battito = $state(0);

  const vive = $derived(sessioni.filter(eViva));
  const attese = $derived(sessioni.filter((s) => s.stato === 'ti-aspetta').sort((a, b) => a.statoDal.localeCompare(b.statoDal)));
  const ordinate = $derived([...sessioni].sort((a, b) => peso(a) - peso(b) || b.statoDal.localeCompare(a.statoDal)));
  const visibili = $derived(filtro === 'tutte' ? ordinate : ordinate.filter((s) => s.stato === filtro));
  const affollate = $derived(copie.filter((c) => c.sessioni.length >= 2));
  const daGuardare = $derived([
    ...sessioni.filter((s) => s.stato === 'errore').map((s) => ({ testo: t('progetto:riepilogo.terminataConErrore', { nome: s.nome }), azione: () => apri(s.id) })),
    ...affollate.map((c) => ({ testo: t('progetto:riepilogo.stessaCartella', { count: c.sessioni.length }), azione: () => apriProgetto(progetto.id, 'worktree') })),
    ...copie.filter((c) => !c.principale && c.unito && c.sessioni.length === 0 && c.modifiche.length === 0).map((c) => ({ testo: t('progetto:riepilogo.siPuoRimuovere', { nome: c.nome }), azione: () => apriProgetto(progetto.id, 'worktree') })),
  ]);

  function peso(s: SessioneDto) { return ({ 'ti-aspetta': 0, errore: 1, 'al-lavoro': 2, 'turno-concluso': 3, attiva: 4, 'da-riprendere': 5, 'mai-avviata': 6, chiusa: 7 } as Record<string, number>)[s.stato] ?? 9; }

  function riga(s: SessioneDto): string {
    const a = agente(s.agente).nome;
    if (s.stato === 'ti-aspetta' || s.stato === 'al-lavoro') return t('progetto:riepilogo.riga.statoDa', { stato: etichettaStato(s.stato), tempo: trascorso(s.statoDal, ui.adesso), agente: a });
    if (s.stato === 'turno-concluso') return t('progetto:riepilogo.riga.turnoConcluso', { ora: orario(s.statoDal), agente: a });
    if (s.stato === 'da-riprendere') return quando(s.statoDal, ui.adesso).includes(':') ? t('progetto:riepilogo.riga.daRiprendere', { quando: quando(s.statoDal, ui.adesso), agente: a }) : t('progetto:riepilogo.riga.daRiprendereAlle', { quando: quando(s.statoDal, ui.adesso), ora: orario(s.statoDal), agente: a });
    return `${etichettaStato(s.stato)} · ${a}`;
  }

  $effect(() => {
    for (const s of vive) void preparaAnteprima(s.id);
    const t = setInterval(() => battito++, 2000);
    return () => clearInterval(t);
  });

  const conta = (st: StatoSessioneDto) => sessioni.filter((s) => s.stato === st).length;
  const FILTRI = $derived<{ id: 'tutte' | StatoSessioneDto; nome: string }[]>([
    { id: 'tutte', nome: t('progetto:riepilogo.filtri.tutte') }, { id: 'ti-aspetta', nome: t('progetto:riepilogo.filtri.tiAspettano') }, { id: 'al-lavoro', nome: t('progetto:riepilogo.filtri.alLavoro') }, { id: 'errore', nome: t('progetto:riepilogo.filtri.conErrore') },
  ]);
  const principale = $derived(copie.find((c) => c.principale));
</script>

<div class="tessere">
  <div class="tessera"><span class="secondario">{t('progetto:riepilogo.tessere.aperte')}</span><span class="cifra">{vive.length}</span><span class="secondario">{t('progetto:riepilogo.tessere.di', { n: sessioni.length })}</span></div>
  <div class="tessera"><span class="secondario">{t('progetto:riepilogo.tessere.tiAspettano')}</span><span class="cifra">{attese.length}</span><span class="secondario">{attese.length ? t('progetto:riepilogo.tessere.da', { tempo: trascorso(attese[0]!.statoDal, ui.adesso) }) : t('progetto:riepilogo.tessere.nessuna')}</span></div>
  <div class="tessera"><span class="secondario">{t('progetto:riepilogo.tessere.tokenOggi')}</span><span class="cifra">{consumi ? token(consumi.oggi.token) : '…'}</span><span class="secondario">{consumi && consumi.oggi.cacheLetta ? t('progetto:riepilogo.tessere.piuCache', { token: token(consumi.oggi.cacheLetta) }) : t('progetto:riepilogo.tessere.soloLeggibili')}</span></div>
  <div class="tessera"><span class="secondario">{t('progetto:riepilogo.tessere.tempoAgenti')}</span><span class="cifra">{consumi ? minuti(Math.round(consumi.oggi.durata / 60000)) : '…'}</span><span class="secondario">{t('progetto:riepilogo.tessere.sommaOggi')}</span></div>
</div>

{#if daGuardare.length}
  <div class="guardare" role="note">
    <span class="etichetta"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M8 2 14.5 13.5h-13z"/><path d="M8 6.5v3.25M8 11.5v.25" stroke-linecap="round"/></svg>{t('progetto:generale.daGuardare')}</span>
    {#each daGuardare as g, i (i)}<button class="chip" onclick={g.azione}>{g.testo}</button>{/each}
  </div>
{/if}

<div class="collegamenti">
  <button class="collegamento" onclick={() => apriProgetto(progetto.id, 'harness')}>
    <span class="secondario">{t('progetto:sezioni.harness')}</span>
    <span class="forte">{harness ? t('progetto:riepilogo.harness.voci', { count: harness.voci.length, codex: harness.totaleAltro }) : t('progetto:generale.lettura')}</span>
    <span class="secondario piccolo">{harness ? t('progetto:riepilogo.harness.peso', { token: token(harness.peso.totale) }) : ''}</span>
    <span class="freccia" aria-hidden="true">›</span>
  </button>
  <button class="collegamento" onclick={() => apriProgetto(progetto.id, 'worktree')} disabled={!progetto.haGit}>
    <span class="secondario">{t('progetto:sezioni.worktree')}</span>
    <span class="forte">{progetto.haGit ? (principale ? t('progetto:riepilogo.worktree.copieRamo', { count: copie.length, ramo: principale.ramo }) : t('progetto:generale.copie', { count: copie.length })) : t('progetto:riepilogo.worktree.senzaGit')}</span>
    <span class="secondario piccolo">{affollate.length ? t('progetto:riepilogo.worktree.condividono', { count: affollate.reduce((n, c) => n + c.sessioni.length, 0) }) : t('progetto:riepilogo.worktree.ogniCopia')}</span>
    <span class="freccia" aria-hidden="true">›</span>
  </button>
  <button class="collegamento" onclick={() => (ui.dialogo = { tipo: 'sessione', idProgetto: progetto.id })}>
    <span class="secondario">{t('progetto:generale.nuoveSessioni')}</span>
    <span class="forte">{t('progetto:riepilogo.nuove.agente', { agente: agente(progetto.agentePredefinito).nome })}</span>
    <span class="secondario piccolo">{t('progetto:riepilogo.nuove.nota')}</span>
    <span class="freccia" aria-hidden="true">›</span>
  </button>
</div>


<div class="titolo-sez">
  <h2>{t('progetto:riepilogo.sessioni')}</h2>
  <div class="filtri" role="group" aria-label={t('progetto:riepilogo.filtra')}>
    {#each FILTRI as f (f.id)}
      <button class:sel={filtro === f.id} aria-pressed={filtro === f.id} onclick={() => (filtro = f.id)}>{#if filtro === f.id}✓ {/if}{f.nome} · {f.id === 'tutte' ? sessioni.length : conta(f.id)}</button>
    {/each}
  </div>
</div>

{#if sessioni.length === 0}
  <div class="vuoto">
    <p>{t('progetto:generale.nessunaSessione')}</p>
    <button class="btn primario" onclick={() => (ui.dialogo = { tipo: 'sessione', idProgetto: progetto.id })}>{t('progetto:generale.nuovaSessione')}</button>
  </div>
{:else}
  <div class="griglia">
    {#each visibili as s (s.id)}
      {@const k = consumi?.sessioni[s.id]}
      {@const righe = (void battito, eViva(s) ? ultimeRighe(s.id) : [])}
      <article class="scheda" class:attesa={s.stato === 'ti-aspetta'}>
        <div class="intesta"><IconaStato stato={s.stato} /><span class="tronca forte">{s.nome}</span><TesseraAgente id={s.agente} /></div>
        <p class="secondario piccolo sotto">{riga(s)}</p>
        <pre class="anteprima" aria-label={t('progetto:riepilogo.ultimeRighe')}>{eViva(s) ? (righe.join('\n') || ' ') : t('progetto:riepilogo.nonInEsecuzione')}</pre>
        <div class="piede">
          <span class="secondario piccolo">{k ? [t('progetto:generale.token', { token: token(k.token) }), minuti(Math.round(k.durata / 60000)), t('progetto:riepilogo.contesto', { p: percento(k.contesto, k.finestra) })].join('   ') : t('progetto:riepilogo.nessunDato')}</span>
          <span class="spazio"></span>
          {#if s.stato === 'ti-aspetta'}<button class="btn primario" onclick={() => apri(s.id)}>{t('progetto:riepilogo.rispondi')}</button>
          {:else if eViva(s)}<button class="btn" onclick={() => apri(s.id)}>{t('progetto:generale.apri')}</button>
          {:else}<button class="btn" onclick={() => apriVoce(s)}>{s.riprendibile ? t('progetto:generale.riprendi') : t('progetto:generale.apri')}</button>{/if}
        </div>
      </article>
    {/each}
  </div>
{/if}

<style>
  .titolo-sez { display: flex; align-items: center; gap: 12px; margin: 24px 0 12px; }
  .tessere { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
  .tessera { display: flex; flex-direction: column; gap: 4px; padding: 14px 16px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); font-size: 12px; }
  .cifra { font-size: 22px; line-height: 28px; font-weight: 600; color: var(--text); }
  .guardare { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 16px; padding: 8px 12px; border-radius: 8px; background: var(--panel); }
  .etichetta { display: flex; align-items: center; gap: 8px; font-weight: 600; margin-right: 4px; }
  .chip { height: 24px; padding: 0 8px; border: 1px solid var(--ctl); border-radius: 4px; background: transparent; cursor: pointer; font-size: 12px; }
  .chip:hover { background: var(--hover); }
  .collegamenti { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 16px; }
  .collegamento { position: relative; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: 12px 16px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); text-align: left; cursor: pointer; }
  .collegamento:hover:not(:disabled) { border-color: var(--ctl); }
  .collegamento:disabled { cursor: default; opacity: .7; }
  .collegamento .freccia { position: absolute; right: 16px; top: 10px; color: var(--text2); font-size: 18px; }
  h2 { margin: 0; font-size: 16px; font-weight: 600; flex: 1; }
  .filtri { display: flex; gap: 6px; }
  .filtri button { height: 28px; padding: 0 12px; border: 1px solid var(--ctl); border-radius: 6px; background: transparent; cursor: pointer; }
  .filtri button.sel { background: var(--sel); border-color: var(--tab); }
  .griglia { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; }
  .scheda { display: flex; flex-direction: column; gap: 8px; padding: 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); min-width: 0; }
  .scheda.attesa { border-color: var(--orange); }
  .intesta { display: flex; align-items: center; gap: 8px; }
  .sotto { margin: -4px 0 0; }
  .anteprima { margin: 0; height: 66px; padding: 8px 10px; border-radius: 6px; background: var(--bg); font: 12px/18px var(--mono); color: var(--text); overflow: hidden; white-space: pre; text-overflow: ellipsis; }
  .piede { display: flex; align-items: center; gap: 8px; white-space: pre; }
  .spazio { flex: 1; }
  .tronca { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .forte { font-weight: 600; }
  .piccolo { font-size: 12px; }
  .vuoto { display: grid; justify-items: start; gap: 8px; }
  .vuoto p { margin: 0; color: var(--text2); }
</style>
