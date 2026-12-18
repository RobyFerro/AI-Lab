<script lang="ts">
  import type { CategoriaHarnessDto, HarnessDto, ProgettoDto, VoceHarnessDto } from '../../../presentation/contracts/api';
  import { esito } from '../../stato.svelte';
  import { quando, token } from '../../formati';
  import { ui } from '../../stato.svelte';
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
  const apri = (modo: 'file' | 'cartella') => scelta && void window.ade.harness.apri(progetto.id, agente, scelta.percorso, modo).then(esito);
  const dettaglioPeso = $derived(dati ? CATEGORIE.filter((c) => dati!.peso.perCategoria[c]).map((c) => t('progetto:harness.pesoCategoria', { categoria: NOMI[c].toLowerCase(), token: token(dati!.peso.perCategoria[c]!) })).join(' · ') : '');
</script>

<div class="intesta">
  <h2>{t('progetto:sezioni.harness')}</h2>
  <p class="secondario">{t('progetto:harness.descrizione')}</p>
  <span class="spazio"></span>
  <div class="agenti" role="group" aria-label={t('progetto:harness.agente')}>
    <button class:sel={agente === 'claude'} aria-pressed={agente === 'claude'} onclick={() => (agente = 'claude')}><span class="tessera c">C</span>Claude Code {#if dati}<span class="secondario">{agente === 'claude' ? dati.voci.length : dati.totaleAltro}</span>{/if}</button>
    <button class:sel={agente === 'codex'} aria-pressed={agente === 'codex'} onclick={() => (agente = 'codex')}><span class="tessera x">X</span>Codex {#if dati}<span class="secondario">{agente === 'codex' ? dati.voci.length : dati.totaleAltro}</span>{/if}</button>
  </div>
</div>

{#if !dati}
  <p class="secondario">{t('progetto:generale.lettura')}</p>
{:else}
  <div class="peso">
    <span>{t('progetto:harness.pesoStimato')}</span>
    <span class="forte">{t('progetto:harness.circaToken', { token: token(dati.peso.totale) })}</span>
    <span class="secondario">{dettaglioPeso}</span>
    <span class="spazio"></span>
    <span class="secondario">{t('progetto:harness.stima')}</span>
  </div>

  {#if doppi.length || dati.illeggibili.length}
    <div class="guardare" role="note">
      <span class="etichetta"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M8 2 14.5 13.5h-13z"/><path d="M8 6.5v3.25M8 11.5v.25" stroke-linecap="round"/></svg>{t('progetto:generale.daGuardare')}</span>
      {#each doppi as d (d)}<span class="chip">{d}</span>{/each}
      {#each dati.illeggibili as i (i.percorso)}<span class="chip" title={i.motivo}>{t('progetto:harness.illeggibile', { file: i.percorso.split(/[\\/]/).slice(-2).join('/') })}</span>{/each}
    </div>
  {/if}

  <div class="tre">
    <nav class="categorie" aria-label={t('progetto:harness.categorieEtichetta')}>
      {#each CATEGORIE as c (c)}
        <button class:sel={categoria === c} aria-current={categoria === c} onclick={() => { categoria = c; scelta = null; }}><span>{NOMI[c]}</span><span class="secondario">{dati.conteggi[c]}</span></button>
      {/each}
    </nav>
    <div class="elenco">
      {#each AMBITI as a (a.id)}
        {@const gruppo = voci.filter((v) => v.ambito === a.id)}
        {#if gruppo.length}
          <p class="gruppo"><span class="forte">{a.nome}</span> <span class="secondario">{a.nota}</span></p>
          {#each gruppo as v (v.percorso + v.nome)}
            <button class="voce" class:sel={scelta === v} onclick={() => scegli(v)}>
              <span class="riga1"><span class="forte5 tronca">{v.nome}</span>{#if v.doppio}<span class="badge">{t('progetto:harness.nomeDoppio')}</span>{/if}{#if v.token}<span class="secondario piccolo">{t('progetto:harness.tok', { token: token(v.token) })}</span>{/if}</span>
              {#if v.descrizione}<span class="secondario piccolo tronca">{v.descrizione}</span>{/if}
            </button>
          {/each}
        {/if}
      {:else}
        <p class="secondario vuoto">{t('progetto:harness.nessunaVoce', { categoria: NOMI[categoria], agente: agente === 'claude' ? 'Claude Code' : 'Codex' })}</p>
      {/each}
    </div>
    <aside class="dettaglio">
      {#if scelta}
        <p class="secondario piccolo">{NOMI[scelta.categoria]} · {AMBITI.find((a) => a.id === scelta!.ambito)?.nome.toLowerCase()}</p>
        <h3>{scelta.nome}</h3>
        {#if scelta.descrizione}<p>{scelta.descrizione}</p>{/if}
        <dl>
          <dt>{t('progetto:harness.doveSta')}</dt><dd class="mono">{scelta.percorso}</dd>
          {#if scelta.modificato}<dt>{t('progetto:harness.ultimaModifica')}</dt><dd>{quando(scelta.modificato, ui.adesso)}</dd>{/if}
          {#if scelta.token}<dt>{t('progetto:harness.allAvvio')}</dt><dd>{t('progetto:harness.circaToken', { token: token(scelta.token) })}</dd>{/if}
          {#if scelta.plugin}<dt>{t('progetto:harness.plugin')}</dt><dd>{scelta.plugin}</dd>{/if}
        </dl>
        {#if anteprima}<h4>{t('progetto:harness.cosaContiene')}</h4><pre>{anteprima}</pre>{/if}
        {#if conFile(scelta)}
          <div class="azioni"><button class="btn" onclick={() => apri('file')}>{t('progetto:harness.apriFile')}</button><button class="btn" onclick={() => apri('cartella')}>{t('progetto:generale.mostraNellaCartella')}</button></div>
        {/if}
      {:else}
        <p class="secondario">{t('progetto:harness.scegliVoce')}</p>
      {/if}
    </aside>
  </div>
{/if}

<style>
  .intesta { display: flex; align-items: baseline; gap: 12px; }
  h2 { margin: 0; font-size: 16px; font-weight: 600; }
  .intesta p { margin: 0; }
  .spazio { flex: 1; }
  .agenti { display: flex; gap: 0; border: 1px solid var(--ctl); border-radius: 6px; padding: 2px; align-self: center; }
  .agenti button { display: flex; align-items: center; gap: 6px; height: 26px; padding: 0 10px; border: 0; border-radius: 4px; background: transparent; cursor: pointer; }
  .agenti button.sel { background: var(--raised); }
  .tessera { width: 16px; height: 16px; border-radius: 4px; color: #1e1f22; font: 600 12px/16px var(--ui); text-align: center; }
  .tessera.c { background: #e0b49d; }
  .tessera.x { background: #a9c8f8; }
  .peso { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; margin-top: 12px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); font-size: 12px; }
  .forte { font-weight: 600; }
  .forte5 { font-weight: 500; }
  .guardare { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 12px; padding: 8px 12px; border-radius: 8px; background: var(--panel); }
  .etichetta { display: flex; align-items: center; gap: 8px; font-weight: 600; }
  .chip { padding: 2px 8px; border: 1px solid var(--ctl); border-radius: 4px; font-size: 12px; }
  .tre { display: grid; grid-template-columns: 180px 1fr 340px; gap: 12px; margin-top: 12px; min-height: 420px; }
  .categorie { display: flex; flex-direction: column; gap: 2px; }
  .categorie button { display: flex; justify-content: space-between; height: 28px; align-items: center; padding: 0 10px; border: 0; border-radius: 6px; background: transparent; cursor: pointer; text-align: left; }
  .categorie button:hover { background: var(--hover); }
  .categorie button.sel { background: var(--sel); }
  .elenco { border: 1px solid var(--line); border-radius: 8px; background: var(--panel); padding: 8px 0; overflow: auto; max-height: 560px; }
  .gruppo { margin: 8px 12px 4px; font-size: 12px; }
  .voce { width: 100%; display: flex; flex-direction: column; gap: 2px; padding: 6px 12px; border: 0; background: transparent; text-align: left; cursor: pointer; min-width: 0; }
  .voce:hover { background: var(--hover); }
  .voce.sel { background: var(--sel); box-shadow: inset 3px 0 0 var(--tab); }
  .riga1 { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .badge { padding: 0 6px; border: 1px solid var(--ctl); border-radius: 4px; font-size: 12px; white-space: nowrap; }
  .tronca { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .riga1 .tronca { flex: 1; }
  .piccolo { font-size: 12px; }
  .vuoto { margin: 8px 12px; }
  .dettaglio { border: 1px solid var(--line); border-radius: 8px; background: var(--panel); padding: 12px 16px; overflow: auto; max-height: 560px; min-width: 0; }
  .dettaglio p { margin: 0 0 8px; }
  h3 { margin: 0 0 8px; font-size: 16px; overflow-wrap: anywhere; }
  h4 { margin: 12px 0 6px; font-size: 12px; color: var(--text2); }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; margin: 8px 0; font-size: 12px; }
  dt { color: var(--text2); }
  dd { margin: 0; overflow-wrap: anywhere; }
  .mono { font-family: var(--mono); }
  pre { margin: 0; padding: 8px 10px; border-radius: 6px; background: var(--bg); font: 12px/18px var(--mono); white-space: pre-wrap; overflow-wrap: anywhere; max-height: 220px; overflow: auto; }
  .azioni { display: flex; gap: 8px; margin-top: 12px; }
</style>
