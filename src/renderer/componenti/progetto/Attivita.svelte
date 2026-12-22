<script lang="ts">
  import type { AttivitaDto, ProgettoDto, SessioneDto } from '../../../presentation/contracts/api';
  import Divisore from '../Divisore.svelte';
  import Icona from '../Icona.svelte';
  import IconaStato from '../IconaStato.svelte';
  import TesseraAgente from '../TesseraAgente.svelte';
  import { agente, apri, ui } from '../../stato.svelte';
  import { giornoLocale, minuti, quando, token } from '../../formati';
  import { frecce } from '../../frecce';
  import { apriMenuContesto } from '../../menuContesto.svelte';
  import { misure } from '../../misure.svelte';
  import { statoBreve } from '../../statoBreve';
  import { t } from '../../i18n.svelte';

  let { progetto, sessioni }: { progetto: ProgettoDto; sessioni: SessioneDto[] } = $props();
  let dati = $state<AttivitaDto | null>(null);
  const idP = $derived(progetto.id);

  async function carica(id: string) {
    const r = await window.ade.consumi.attivita(id, giornoLocale());
    if (r.ok && id === progetto.id) dati = r.valore;
  }
  $effect(() => { const id = idP; dati = null; void carica(id); const t = setInterval(() => void carica(id), 10000); return () => clearInterval(t); });

  const riga = (id: string) => dati?.oggi.find((r) => r.idSessione === id);
  const ordinate = $derived([...sessioni].sort((a, b) => (riga(b.id)?.token ?? -1) - (riga(a.id)?.token ?? -1) || b.statoDal.localeCompare(a.statoDal)));
  const picco = $derived(dati ? Math.max(1, ...dati.settimana.map((g) => g.token)) : 1);
  const totaleSettimana = $derived(dati ? dati.settimana.reduce((a, g) => a + g.token, 0) : 0);
  const daRiprendere = $derived(sessioni.filter(daRiprendereOra));
  const oggi = giornoLocale();
  const etichettaGiorno = (g: string) => (g === oggi ? t('progetto:attivita.oggiBreve') : String(Number(g.slice(8))));
  const durata = (ms: number | null) => (ms == null ? '—' : ms >= 3_600_000 ? t('formati.oreMinuti', { h: Math.floor(ms / 3_600_000), m: Math.round((ms % 3_600_000) / 60000) }) : minuti(Math.round(ms / 60000)));
  function riprendi(s: SessioneDto) { ui.daAvviare[s.id] = true; apri(s.id); }
  let idScelta = $state<string | null>(null);
  const scelta = $derived(ordinate.find((s) => s.id === idScelta) ?? ordinate[0]);
  const daRiprendereOra = (s: SessioneDto) => s.stato === 'da-riprendere' && s.riprendibile;
  function menu(e: MouseEvent, s: SessioneDto) {
    idScelta = s.id;
    apriMenuContesto(e, t('sessioni:albero.menu.azioniSu', { nome: s.nome }), [
      { testo: t('progetto:generale.apri'), tasto: t('progetto:generale.invio'), esegui: () => apri(s.id) },
      ...(daRiprendereOra(s) ? [{ testo: t('progetto:generale.riprendi'), esegui: () => riprendi(s) }] : []),
    ]);
  }
</script>

<div class="pagina attivita">
  {#if !dati}
    <div class="pagina-vuota"><p role="status">{t('progetto:attivita.lettura')}</p></div>
  {:else}
    <div class="pagina-barra" role="toolbar" aria-label={t('progetto:sezioni.attivita')}>
      <button class="icona" title={t('progetto:generale.apriORiprendi')} aria-label={t('progetto:generale.apriORiprendi')} disabled={!scelta} onclick={() => scelta && (daRiprendereOra(scelta) ? riprendi(scelta) : apri(scelta.id))}><Icona nome="avvia" /></button>
      <button class="icona" title={t('progetto:generale.aggiorna')} aria-label={t('progetto:generale.aggiorna')} onclick={() => void carica(idP)}><Icona nome="aggiorna" /></button>
      <span class="riempi"></span>
      <span class="fine">{t('progetto:attivita.oggi')}, {t('progetto:attivita.unaRigaPerSessione')}</span>
    </div>
    <div class="pagina-affianco">
      <div class="pagina-elenco" role="table" aria-label={t('progetto:sezioni.attivita')} use:frecce={{ voci: 'button.elenco-riga', segui: true }}>
        <div class="elenco-testa" role="row"><span role="columnheader">{t('progetto:attivita.colonne.sessione')}</span><span role="columnheader" class="se-largo">{t('progetto:riepilogo.colonne.stato')}</span><span role="columnheader" class="num">{t('progetto:attivita.colonne.turni')}</span><span role="columnheader" class="num">{t('progetto:attivita.colonne.tempo')}</span><span role="columnheader" class="num">{t('progetto:attivita.colonne.token')}</span><span role="columnheader" class="num">{t('progetto:attivita.colonne.daCache')}</span></div>
        {#each ordinate as s (s.id)}
          {@const r = riga(s.id)}
          <button class="elenco-riga" class:sel={scelta?.id === s.id} role="row" onclick={() => (idScelta = s.id)} ondblclick={() => apri(s.id)} onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); apri(s.id); } }} oncontextmenu={(e) => menu(e, s)}>
            <span class="icone" role="cell" title={s.nome}><IconaStato stato={s.stato} /><TesseraAgente id={s.agente} /><span>{s.nome}</span></span>
            <span role="cell" class="secondario se-largo">{statoBreve(s, ui.adesso)}</span>
            <span role="cell" class="num">{r?.turni ?? '—'}</span>
            <span role="cell" class="num">{durata(r?.durata ?? null)}</span>
            <span role="cell" class="num">{r?.token != null ? token(r.token) : '—'}</span>
            <span role="cell" class="num secondario">{r?.cacheLetta != null ? token(r.cacheLetta) : '—'}</span>
          </button>
        {:else}
          <p class="secondario niente">{t('progetto:generale.nessunaSessione')}</p>
        {/each}
        <div class="elenco-fine" role="row"><span role="cell">{t('progetto:attivita.totaleOggi')}</span><span role="cell" class="se-largo"></span><span role="cell" class="num">{dati.totale.turni}</span><span role="cell" class="num">{durata(dati.totale.durata)}</span><span role="cell" class="num">{token(dati.totale.token)}</span><span role="cell" class="num">{token(dati.totale.cacheLetta)}</span></div>
      </div>
      <Divisore nome="laterale" verso={-1} etichetta={t('progetto:generale.larghezzaLato')} />
      <div class="pagina-lato" style:width="{misure.laterale}px">
        <h3 class="lato-titolo"><span>{t('progetto:attivita.ultimi7Giorni')}</span><span>{t('progetto:generale.token', { token: token(totaleSettimana) })}</span></h3>
        <div class="grafico" role="img" aria-label={t('progetto:attivita.grafico', { valori: dati.settimana.map((g) => `${etichettaGiorno(g.giorno)} ${token(g.token)}`).join(', ') })}>
          {#each dati.settimana as g (g.giorno)}
            <div class="col" title={t('progetto:attivita.colonnaGiorno', { giorno: g.giorno, token: token(g.token) })}><div class="barra" class:oggi={g.giorno === oggi} style="height: {Math.max(g.token ? 4 : 1, (g.token / picco) * 64)}px"></div><span class="secondario piccolo">{etichettaGiorno(g.giorno)}</span></div>
          {/each}
        </div>
        <h3 class="lato-titolo">{t('progetto:attivita.perAgente')}</h3>
        {#each dati.perAgente as p (p.agente)}
          <div class="voce"><TesseraAgente id={p.agente} /><span class="tronca">{agente(p.agente).nome} <span class="secondario piccolo">{t('progetto:generale.sessioni', { count: p.sessioni })}</span></span><span>{p.token != null ? token(p.token) : '—'}</span></div>
        {/each}
        {#if daRiprendere.length}
          <h3 class="lato-titolo">{t('progetto:attivita.conversazioniDaRiprendere')}</h3>
          {#each daRiprendere as s (s.id)}
            <div class="voce"><span class="tronca" title={s.nome}>{s.nome} <span class="secondario piccolo">{quando(s.statoDal, ui.adesso)}</span></span><button class="pagina-link" onclick={() => riprendi(s)}>{t('progetto:generale.riprendi')}</button></div>
          {/each}
        {/if}
      </div>
    </div>
    <div class="pagina-stato">{t('progetto:attivita.nota')}</div>
  {/if}
</div>

<style>
  .attivita { --colonne: minmax(120px, 1fr) 190px 64px 84px 84px 84px; }
  @container (max-width: 760px) { .pagina-elenco { --colonne: minmax(0, 1fr) 60px 80px 76px 80px; } }
  .piccolo { font-size: 12px; }
  .niente { margin: 8px 12px; }
  .grafico { display: flex; align-items: flex-end; gap: 8px; height: 104px; padding: 10px 12px 6px; }
  .col { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px; }
  .barra { width: 100%; background: var(--raised); border-radius: 2px 2px 0 0; }
  .barra.oggi { background: var(--tab); }
  .voce { display: flex; align-items: center; gap: 8px; height: 26px; padding: 0 12px; }
  .tronca { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
