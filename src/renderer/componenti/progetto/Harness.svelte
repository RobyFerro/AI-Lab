<script lang="ts">
  import Divisore from '../Divisore.svelte';
  import Icona from '../Icona.svelte';
  import IconaAvviso from './IconaAvviso.svelte';
  import TesseraAgente from '../TesseraAgente.svelte';
  import type { CategoriaHarnessDto, HarnessDto, ProgettoDto, VoceHarnessDto } from '../../../presentation/contracts/api';
  import { esito } from '../../stato.svelte';
  import { quando, token } from '../../formati';
  import { ui } from '../../stato.svelte';
  import { frecce } from '../../frecce';
  import { apriMenuContesto, copiaTesto } from '../../menuContesto.svelte';
  import { misure } from '../../misure.svelte';
  import { t } from '../../i18n.svelte';

  let { progetto }: { progetto: ProgettoDto } = $props();
  let agente = $state<'claude' | 'codex'>('claude');
  let dati = $state<HarnessDto | null>(null);
  let categoria = $state<CategoriaHarnessDto>('istruzioni');
  let scelta = $state<VoceHarnessDto | null>(null);
  let anteprima = $state('');

  const CATEGORIE: CategoriaHarnessDto[] = ['istruzioni', 'skill', 'agenti', 'comandi', 'hook', 'mcp', 'permessi', 'plugin'];
  const NOMI = $derived(Object.fromEntries(CATEGORIE.map((c) => [c, t(`progetto:harness.categorie.${c}`)])) as Record<CategoriaHarnessDto, string>);
  const AMBITI = $derived((['progetto', 'locale', 'superiore', 'plugin', 'personale'] as const).map((id) => ({ id, nome: t(`progetto:harness.ambiti.${id}.nome`), nota: t(`progetto:harness.ambiti.${id}.nota`) })));

  async function carica() {
    const r = await window.ade.harness.leggi(progetto.id, agente);
    dati = esito(r) ?? null;
    scelta = null; anteprima = '';
    if (dati && dati.conteggi[categoria] === 0) categoria = CATEGORIE.find((c) => dati!.conteggi[c] > 0) ?? 'istruzioni';
  }
  $effect(() => { void progetto.id; void agente; void carica(); });

  const voci = $derived(dati ? dati.voci.filter((v) => v.categoria === categoria) : []);
  const doppi = $derived(dati ? [...new Set(dati.voci.filter((v) => v.doppio).map((v) => t('progetto:harness.nomeDoppioDi', { nome: v.nome })))] : []);
  const altro = $derived(agente === 'claude' ? 'codex' : 'claude');
  const conFile = (v: VoceHarnessDto) => v.categoria !== 'hook' && v.categoria !== 'permessi' && v.categoria !== 'mcp';

  async function scegli(v: VoceHarnessDto) {
    scelta = v; anteprima = '';
    if (conFile(v) && v.categoria !== 'plugin') { const r = await window.ade.harness.anteprima(progetto.id, agente, v.percorso); anteprima = r.ok ? r.valore : ''; }
  }
  const apribile = $derived(!!scelta && conFile(scelta));
  const apri = (modo: 'file' | 'cartella') => scelta && conFile(scelta) && void window.ade.harness.apri(progetto.id, agente, scelta.percorso, modo).then(esito);
  function menu(e: MouseEvent, v: VoceHarnessDto) {
    void scegli(v);
    apriMenuContesto(e, v.nome, [
      { testo: t('progetto:harness.apriFile'), tasto: t('progetto:generale.invio'), spenta: !conFile(v), esegui: () => apri('file') },
      { testo: t('progetto:generale.mostraNellaCartella'), spenta: !conFile(v), esegui: () => apri('cartella') },
      { testo: t('progetto:worktree.menu.copiaPercorso'), separa: true, esegui: () => copiaTesto(v.percorso) },
    ]);
  }
  const dettaglioPeso = $derived(dati ? CATEGORIE.filter((c) => dati!.peso.perCategoria[c]).map((c) => t('progetto:harness.pesoCategoria', { categoria: NOMI[c].toLowerCase(), token: token(dati!.peso.perCategoria[c]!) })).join(', ') : '');
</script>

<div class="pagina harness">
  <div class="pagina-barra" role="toolbar" aria-label={t('progetto:sezioni.harness')}>
    <div class="agenti" role="group" aria-label={t('progetto:harness.agente')}>
      <button class="pagina-filtro" class:sel={agente === 'claude'} aria-pressed={agente === 'claude'} onclick={() => (agente = 'claude')}><TesseraAgente id="claude" />Claude Code {#if dati}<span class="secondario">{dati.agente === 'claude' ? dati.voci.length : dati.totaleAltro}</span>{/if}</button>
      <button class="pagina-filtro" class:sel={agente === 'codex'} aria-pressed={agente === 'codex'} onclick={() => (agente = 'codex')}><TesseraAgente id="codex" />Codex {#if dati}<span class="secondario">{dati.agente === 'codex' ? dati.voci.length : dati.totaleAltro}</span>{/if}</button>
    </div>
    <span class="sep"></span>
    <button class="icona" title={t('progetto:harness.apriFile')} aria-label={t('progetto:harness.apriFile')} disabled={!apribile} onclick={() => apri('file')}><Icona nome="file" /></button>
    <button class="icona" title={t('progetto:generale.mostraNellaCartella')} aria-label={t('progetto:generale.mostraNellaCartella')} disabled={!apribile} onclick={() => apri('cartella')}><Icona nome="cartella" /></button>
    <button class="icona" title={t('progetto:generale.aggiorna')} aria-label={t('progetto:generale.aggiorna')} onclick={() => void carica()}><Icona nome="aggiorna" /></button>
  </div>

  {#if !dati}
    <div class="pagina-vuota"><p role="status">{t('progetto:generale.lettura')}</p></div>
  {:else}
    {#if doppi.length || dati.illeggibili.length}
      <div class="pagina-banda" role="note" aria-label={t('progetto:generale.daGuardare')}>
        <IconaAvviso />
        {#each doppi as d (d)}<span>{d}</span>{/each}
        {#each dati.illeggibili as i (i.percorso)}<span title={i.motivo}>{t('progetto:harness.illeggibile', { file: i.percorso.split(/[\\/]/).slice(-2).join('/') })}</span>{/each}
      </div>
    {/if}
    <div class="pagina-affianco con-categorie">
      <nav class="categorie" aria-label={t('progetto:harness.categorieEtichetta')} use:frecce={{ voci: 'button', segui: true }}>
        {#each CATEGORIE as c (c)}
          <button class:sel={categoria === c} aria-current={categoria === c} onclick={() => { if (categoria !== c) { categoria = c; scelta = null; anteprima = ''; } }}><span>{NOMI[c]}</span><span class="secondario">{dati.conteggi[c]}</span></button>
        {/each}
      </nav>
      <div class="pagina-elenco" role="table" aria-label={NOMI[categoria]} use:frecce={{ voci: 'button.elenco-riga', segui: true }}>
        <div class="elenco-testa" role="row"><span role="columnheader">{t('progetto:harness.colonne.nome')}</span><span role="columnheader" class="se-largo">{t('progetto:harness.colonne.descrizione')}</span><span role="columnheader" class="num">{t('progetto:harness.colonne.token')}</span></div>
        {#each AMBITI as a (a.id)}
          {@const gruppo = voci.filter((v) => v.ambito === a.id)}
          {#if gruppo.length}
            <p class="gruppo secondario">{a.nome}, {a.nota}</p>
            {#each gruppo as v (v.percorso + v.nome)}
              <button class="elenco-riga" class:sel={scelta === v} role="row" onclick={() => { if (scelta !== v) void scegli(v); }} ondblclick={() => apri('file')} onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (scelta === v) apri('file'); else void scegli(v); } }} oncontextmenu={(e) => menu(e, v)}>
                <span role="cell" class="rientro" title={v.nome}>{v.nome}{#if v.doppio} <span class="doppio">{t('progetto:harness.nomeDoppio')}</span>{/if}</span>
                <span role="cell" class="secondario se-largo" title={v.descrizione}>{v.descrizione}</span>
                <span role="cell" class="secondario num">{v.token ? token(v.token) : ''}</span>
              </button>
            {/each}
          {/if}
        {/each}
        {#if !voci.length}<p class="secondario niente">{t('progetto:harness.nessunaVoce', { categoria: NOMI[categoria], agente: agente === 'claude' ? 'Claude Code' : 'Codex' })}</p>{/if}
      </div>
      <Divisore nome="laterale" verso={-1} etichetta={t('progetto:generale.larghezzaLato')} />
      <aside class="pagina-lato" style:width="{misure.laterale}px">
        {#if scelta}
          <p class="lato-titolo"><span>{NOMI[scelta.categoria]}, {AMBITI.find((a) => a.id === scelta!.ambito)?.nome.toLowerCase()}</span></p>
          <div class="scheda">
            <h3>{scelta.nome}</h3>
            {#if scelta.descrizione}<p>{scelta.descrizione}</p>{/if}
            <dl>
              <dt>{t('progetto:harness.doveSta')}</dt><dd class="mono">{scelta.percorso}</dd>
              {#if scelta.modificato}<dt>{t('progetto:harness.ultimaModifica')}</dt><dd>{quando(scelta.modificato, ui.adesso)}</dd>{/if}
              {#if scelta.token}<dt>{t('progetto:harness.allAvvio')}</dt><dd>{t('progetto:harness.circaToken', { token: token(scelta.token) })}</dd>{/if}
              {#if scelta.plugin}<dt>{t('progetto:harness.plugin')}</dt><dd>{scelta.plugin}</dd>{/if}
            </dl>
            {#if anteprima}<h4>{t('progetto:harness.cosaContiene')}</h4><pre>{anteprima}</pre>{/if}
          </div>
        {:else}
          <p class="secondario niente">{t('progetto:harness.scegliVoce')}</p>
        {/if}
      </aside>
    </div>
    <div class="pagina-stato" title={t('progetto:harness.stima')}><span>{t('progetto:harness.pesoStimato')}: <b>{t('progetto:harness.circaToken', { token: token(dati.peso.totale) })}</b></span><span>{dettaglioPeso}</span></div>
  {/if}
</div>

<style>
  .harness { --colonne: minmax(140px, 2fr) minmax(0, 3fr) 76px; }
  @container (max-width: 760px) { .pagina-elenco { --colonne: minmax(0, 1fr) 76px; } }
  .agenti { display: flex; }
  .categorie { flex: none; width: 160px; padding: 4px; overflow: auto; border-right: 1px solid var(--line); }
  @container (max-width: 760px) { .categorie { width: auto; } }
  .categorie button { display: flex; justify-content: space-between; align-items: center; width: 100%; height: 26px; padding: 0 8px; border: 0; border-radius: 4px; background: transparent; text-align: left; cursor: pointer; }
  .categorie button:hover { background: var(--hover); }
  .categorie button.sel { background: var(--raised); }
  .categorie:focus-within button.sel { background: var(--sel); }
  .gruppo { margin: 0; padding: 0 12px; font-size: 12px; line-height: 26px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rientro { padding-left: 20px; }
  .doppio { color: var(--orange); font-size: 12px; }
  .niente { margin: 8px 12px; }
  .scheda { padding: 12px; }
  .scheda p { margin: 0 0 8px; }
  .scheda h3 { margin: 0 0 8px; font-size: 13px; font-weight: 600; overflow-wrap: anywhere; }
  h4 { margin: 12px 0 6px; font-size: 12px; font-weight: 400; color: var(--text2); }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; margin: 8px 0; font-size: 12px; }
  dt { color: var(--text2); }
  dd { margin: 0; overflow-wrap: anywhere; }
  pre { margin: 0; font: 12px/18px var(--mono); color: var(--text2); white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
