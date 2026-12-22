<script lang="ts">
  import { misure } from '../misure.svelte';
  import type { BersaglioDto, CommitLogDto, ModificaDto } from '../../presentation/contracts/api';
  import Icona from './Icona.svelte';
  import TesseraAgente from './TesseraAgente.svelte';
  import { quando } from '../formati';
  import { apri, ui } from '../stato.svelte';
  import { frecce } from '../frecce';
  import { apriMenuContesto, copiaTesto } from '../menuContesto.svelte';
  import { onDestroy, untrack } from 'svelte';
  import { t } from '../i18n.svelte';

  /** copia: nella pagina Git del progetto la cronologia è quella di una copia di lavoro, senza sessione. */
  let { copia, intero = false }: { copia?: { idProgetto: string; percorso: string }; intero?: boolean } = $props();
  const s = $derived(copia ? undefined : ui.sessioni.find((x) => x.id === ui.attiva));
  const progetto = $derived(ui.progetti.find((p) => p.id === (copia?.idProgetto ?? s?.idProgetto)));
  const bersaglio = $derived<BersaglioDto | undefined>(copia ? { idProgetto: copia.idProgetto, percorso: copia.percorso } : s?.id);
  const chiave = $derived(copia ? copia.idProgetto + '|' + copia.percorso : s?.id);
  let dati = $state<{ radice: string; ramo: string; commit: CommitLogDto[] } | null>(null);
  let motivo = $state('');
  let scelto = $state<CommitLogDto | null>(null);
  let file = $state<ModificaDto[]>([]);
  let soloSessione = $state(false);
  /** Tutti i rami (locali, remoti, tag) o solo la storia del ramo corrente. Nella pagina Git del progetto si parte da tutti. */
  let tutti = $state(untrack(() => !!copia));
  // Il grafo ha senso sulla storia intera: filtrando per sessione resta il punto semplice.
  const mostraGrafo = $derived(!soloSessione);
  const COLORI = ['#6e9ff5', '#73bd79', '#e5a64a', '#c678dd', '#e06c75', '#56b6c2'];
  const col = (j: number) => COLORI[j % COLORI.length];
  const x = (j: number) => 8 + j * 12;
  const largGrafo = $derived(Math.min(16 + Math.max(1, ...(dati?.commit ?? []).map((c) => c.grafo.larghezza)) * 12, 220));
  const elenco = $derived(dati ? (soloSessione ? dati.commit.filter((c) => c.sessione?.id === s?.id) : dati.commit) : []);
  const origine = (o: 'ade' | 'registro') => t(`git:cronologia.origine.${o}`);
  const autoreSessione = (c: CommitLogDto) => (c.sessione ? ui.sessioni.find((x) => x.id === c.sessione!.id) : undefined);

  // La risposta può arrivare a pannello già chiuso: allora non si legge più nulla del componente.
  let chiuso = false;
  onDestroy(() => (chiuso = true));
  async function carica(k: string, b: BersaglioDto) {
    const r = await window.ade.versioni.cronologia($state.snapshot(b), 300, tutti);
    if (chiuso || chiave !== k) return;
    dati = r.ok ? r.valore : null; motivo = r.ok ? '' : r.errore.messaggio;
    if (dati && scelto && !dati.commit.some((c) => c.hash === scelto!.hash)) scelto = null;
  }
  $effect(() => { void ui.versioneGit; void tutti; const k = chiave, b = untrack(() => bersaglio); if (!k || !b) { dati = null; return; } scelto = null; void carica(k, b); const t = setInterval(() => void carica(k, b), 10000); return () => clearInterval(t); });
  async function scegli(c: CommitLogDto) {
    scelto = c; file = [];
    // Scorrendo con le frecce si leggono solo i file del commit su cui ci si ferma.
    await new Promise((r) => setTimeout(r, 120));
    if (chiuso || !bersaglio || scelto?.hash !== c.hash) return;
    const r = await window.ade.versioni.fileDelCommit($state.snapshot(bersaglio), c.hash);
    if (r.ok && scelto?.hash === c.hash) file = r.valore;
  }
  function menuCommit(e: MouseEvent, c: CommitLogDto) {
    if (scelto?.hash !== c.hash) void scegli(c);
    const di = autoreSessione(c);
    apriMenuContesto(e, t('git:menu.commit', { hash: c.hashCorto }), [
      { testo: t('git:menu.copiaHash'), esegui: () => copiaTesto(c.hash) },
      { testo: t('git:menu.copiaMessaggio'), esegui: () => copiaTesto(c.titolo) },
      ...(di ? [{ testo: t('git:menu.vaiSessione', { nome: di.nome }), separa: true, esegui: () => apri(di.id) }] : []),
    ]);
  }
</script>

<section data-pannello class="cronologia" class:incorporata={!!copia} class:intera={intero} aria-label={t('git:cronologia.etichetta')} style:height={intero ? null : `${copia ? misure.gitCronologia : misure.cronologia}px`}>
  <header>
    <h2>{copia ? t('git:cronologia.titoloCopia') : t('git:cronologia.titolo')}</h2>
    {#if dati}<span class="secondario piccolo">{progetto?.nome} · {dati.ramo}</span>{/if}
    <span class="spazio"></span>
    <button class="filtro" class:sel={tutti} aria-pressed={tutti} title={t('git:cronologia.tuttiRamiSpiegazione')} onclick={() => (tutti = !tutti)}>{t('git:cronologia.tuttiRami')}</button>
    {#if s}<button class="filtro" class:sel={soloSessione} aria-pressed={soloSessione} onclick={() => (soloSessione = !soloSessione)}>{t('git:cronologia.soloSessione')}</button>{/if}
    {#if !copia}<button class="icona" aria-label={t('git:cronologia.nascondi')} title={t('git:cronologia.nascondiSpiegazione')} onclick={() => (ui.cronologia = false)}><Icona nome="nascondi" /></button>{/if}
  </header>
  {#if !bersaglio}
    <p class="secondario vuoto">{t('git:cronologia.scegliSessione')}</p>
  {:else if !dati}
    <p class="secondario vuoto">{motivo || t('git:lettura')}</p>
  {:else}
    <div class="due">
      <div class="elenco" role="listbox" aria-label={t('git:cronologia.elenco')} use:frecce={{ voci: 'button.commit', segui: true }}>
        {#if elenco.length === 0}<p class="secondario vuoto">{soloSessione ? t('git:cronologia.nessunoDellaSessione') : t('git:cronologia.nessuno')}</p>{/if}
        {#each elenco as c (c.hash)}
          {@const di = autoreSessione(c)}
          <button class="commit" class:sel={scelto?.hash === c.hash} role="option" aria-selected={scelto?.hash === c.hash} onclick={() => scegli(c)} oncontextmenu={(e) => menuCommit(e, c)}>
            {#if mostraGrafo}
              <svg class="grafo" width={largGrafo} height="24" aria-hidden="true">
                {#each c.grafo.sopra as t, i (i)}<path d="M{x(t.da)} 0 C{x(t.da)} 7 {x(t.a)} 5 {x(t.a)} 12" stroke={col(t.da)} />{/each}
                {#each c.grafo.sotto as t, i (i)}<path d="M{x(t.da)} 12 C{x(t.da)} 19 {x(t.a)} 17 {x(t.a)} 24" stroke={col(t.a)} />{/each}
                <circle cx={x(c.grafo.colonna)} cy="12" r={c.genitori.length > 1 ? 3 : 4} fill={c.genitori.length > 1 ? 'var(--panel)' : col(c.grafo.colonna)} stroke={c.genitori.length > 1 ? col(c.grafo.colonna) : 'var(--panel)'} stroke-width="2" />
              </svg>
            {:else}<span class="punto" aria-hidden="true"></span>{/if}
            <span class="titolo tronca">{c.titolo}</span>
            {#if c.riferimenti[0]}<span class="rif" class:remoto={c.riferimenti[0].includes('/')} title={c.riferimenti.join(', ')}>{c.riferimenti[0].replace(/^tag: /, '')}</span>{/if}
            {#if c.riferimenti.length > 1}<span class="secondario piccolo" title={c.riferimenti.join(', ')}>+{c.riferimenti.length - 1}</span>{/if}
            {#if c.nonInviato}<span class="secondario" title={t('git:cronologia.nonInviato')}>↑</span>{/if}
            {#if di && c.sessione}<span class="di" title={t('git:cronologia.fattoDaCon', { nome: di.nome, origine: origine(c.sessione.origine) })}><TesseraAgente id={di.agente} /></span>{/if}
            <span class="autore tronca secondario">{c.autore}</span>
            <span class="data secondario">{quando(c.data, ui.adesso)}</span>
            <span class="hash secondario">{c.hashCorto}</span>
          </button>
        {/each}
      </div>
      <div class="dettaglio">
        {#if scelto}
          <p class="forte">{scelto.titolo}</p>
          <p class="secondario piccolo">{scelto.hashCorto} · {scelto.autore} · {quando(scelto.data, ui.adesso)}</p>
          {#if scelto.sessione}{@const di = autoreSessione(scelto)}<p class="piccolo">{di ? t('git:cronologia.fattoDa', { nome: di.nome }) : t('git:cronologia.fattoDaTolta')} <span class="secondario">({origine(scelto.sessione.origine)})</span></p>{/if}
          {#if scelto.nonInviato}<span class="rif">{t('git:cronologia.nonInviato')}</span>{/if}
          <ul>
            {#each file as f (f.percorso)}<li><span class="tronca mono">{f.percorso}</span><span class="mono">{#if f.aggiunte != null}<span class="piu">+{f.aggiunte}</span> <span class="meno">-{f.rimozioni}</span>{/if}</span></li>{/each}
          </ul>
        {:else}
          <p class="secondario">{t('git:cronologia.scegliCommit')}</p>
        {/if}
      </div>
    </div>
  {/if}
</section>

<style>

  .cronologia.intera { flex: 1; height: auto; min-height: 0; border-top: 0; }
  .cronologia { flex: none; display: flex; flex-direction: column; border-top: 1px solid var(--line); background: var(--panel); }
  header { height: 32px; flex: none; display: flex; align-items: center; gap: 8px; padding: 0 6px 0 12px; }
  h2 { margin: 0; font-size: 13px; font-weight: 600; }
  .spazio { flex: 1; }
  .piccolo { font-size: 12px; }
  .vuoto { margin: 4px 12px; }
  .due { flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr minmax(240px, 32%); }
  .elenco { overflow-y: auto; overflow-x: hidden; padding: 0 4px 8px; min-width: 0; }
  .grafo { flex: none; margin-left: -4px; overflow: visible; }
  .grafo path { fill: none; stroke-width: 2; }
  .commit { width: 100%; height: 24px; display: flex; align-items: center; gap: 8px; padding: 0 8px; border: 0; border-radius: 4px; background: transparent; text-align: left; cursor: pointer; white-space: nowrap; min-width: 0; }
  .commit:hover { background: var(--hover); }
  .commit.sel { background: var(--sel); }
  .punto { width: 8px; height: 8px; flex: none; border-radius: 50%; background: var(--blue); box-shadow: 0 0 0 2px var(--panel); }
  .titolo { flex: 1 1 auto; min-width: 120px; }
  .tronca { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rif { flex: none; max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 6px; border: 1px solid var(--blue); border-radius: 4px; font-size: 12px; line-height: 16px; }
  .rif.remoto { border-color: var(--ctl); }
  .autore { width: 96px; flex: none; }
  .di { flex: none; display: flex; }
  .filtro { height: 22px; padding: 0 8px; border: 1px solid var(--ctl); border-radius: 4px; background: transparent; font-size: 12px; cursor: pointer; }
  .filtro.sel { background: var(--sel); border-color: var(--blue); }
  .data { width: 64px; flex: none; }
  .hash { width: 64px; flex: none; font-family: var(--mono); font-size: 12px; }
  .dettaglio { overflow: auto; padding: 0 12px 8px; border-left: 1px solid var(--line); }
  .dettaglio p { margin: 4px 0; }
  .forte { font-weight: 600; }
  ul { list-style: none; margin: 8px 0 0; padding: 0; }
  li { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; line-height: 20px; }
  .mono { font-family: var(--mono); }
  .piu { color: var(--green); }
  .meno { color: var(--red); }
</style>
