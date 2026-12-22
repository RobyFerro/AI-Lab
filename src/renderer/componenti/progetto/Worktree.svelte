<script lang="ts">
  import type { CopiaDto, ProgettoDto, SessioneDto } from '../../../presentation/contracts/api';
  import Icona from '../Icona.svelte';
  import IconaStato from '../IconaStato.svelte';
  import { apri, apriMenuRami, ui } from '../../stato.svelte';
  import { frecce } from '../../frecce';
  import { apriMenuContesto, copiaTesto } from '../../menuContesto.svelte';
  import { quando } from '../../formati';
  import { t } from '../../i18n.svelte';

  let { progetto, sessioni, copie, letto = true }: { progetto: ProgettoDto; sessioni: SessioneDto[]; copie: CopiaDto[]; letto?: boolean } = $props();
  let scelta = $state<string | null>(null);
  const selezionata = $derived(copie.find((c) => c.percorso === scelta) ?? copie[0]);
  const principale = $derived(copie.find((c) => c.principale));
  const affollate = $derived(copie.filter((c) => c.sessioni.length >= 2));
  const nome = (id: string) => sessioni.find((s) => s.id === id);
  const corto = (p: string) => p.length > 42 ? '…' + p.slice(-41) : p;
  const somma = (c: CopiaDto) => c.modifiche.reduce((a, m) => ({ piu: a.piu + (m.aggiunte ?? 0), meno: a.meno + (m.rimozioni ?? 0) }), { piu: 0, meno: 0 });
  const ORIGINE = $derived({ principale: t('progetto:worktree.origine.principale'), ade: t('progetto:worktree.origine.ade'), claude: t('progetto:worktree.origine.claude'), altro: t('progetto:worktree.origine.altro') });

  function rispettoBase(c: CopiaDto): string {
    if (!c.base) return '';
    if (c.ramo === c.base) return t('progetto:worktree.base.eBase');
    if (c.unito) return t('progetto:worktree.base.unito', { base: c.base });
    if (c.avantiBase === 0 && c.dietroBase === 0) return t('progetto:worktree.base.pari', { base: c.base });
    if (c.avantiBase && c.dietroBase) return t('progetto:worktree.base.avantiIndietro', { count: c.avantiBase, indietro: c.dietroBase, base: c.base });
    if (c.avantiBase) return t('progetto:worktree.base.avanti', { count: c.avantiBase, base: c.base });
    return t('progetto:worktree.base.indietro', { count: c.dietroBase, base: c.base });
  }

  function menuCopia(e: MouseEvent, c: CopiaDto) {
    scelta = c.percorso;
    const riga = e.currentTarget as HTMLElement;
    apriMenuContesto(e, t('progetto:worktree.menu.etichetta', { nome: c.nome }), [
      { testo: t('progetto:worktree.nuovaSessioneQui'), esegui: () => (ui.dialogo = { tipo: 'sessione', idProgetto: progetto.id, cartella: c.percorso }) },
      { testo: t('progetto:worktree.menu.rami'), esegui: () => apriMenuRami(riga, progetto.id, c.percorso) },
      { testo: t('progetto:worktree.menu.copiaPercorso'), separa: true, esegui: () => copiaTesto(c.percorso) },
      ...(c.principale ? [] : [{ testo: t('progetto:worktree.rimuovi'), rossa: true, separa: true, esegui: () => (ui.dialogo = { tipo: 'rimuovi-worktree', idProgetto: progetto.id, percorso: c.percorso }) }]),
    ]);
  }

  function attivita(c: CopiaDto): string {
    const ss = c.sessioni.map(nome).filter((s) => s !== undefined);
    if (ss.some((s) => s.stato === 'al-lavoro' || s.stato === 'ti-aspetta')) return t('progetto:worktree.adesso');
    const date = [c.ultimoCommit, ...ss.map((s) => s.statoDal)].filter((x): x is string => !!x).sort();
    return date.length ? quando(date[date.length - 1]!, ui.adesso) : '';
  }

  function daSapere(c: CopiaDto): string[] {
    const out: string[] = [];
    if (c.sessioni.length >= 2) out.push(t('progetto:worktree.daSapere.stessaCartella', { count: c.sessioni.length }));
    const toccati = new Set(c.modifiche.map((m) => m.percorso));
    for (const altra of copie) {
      if (altra === c) continue;
      const comuni = altra.modifiche.filter((m) => toccati.has(m.percorso)).map((m) => m.percorso);
      if (comuni.length) out.push(comuni.length > 1 ? t('progetto:worktree.daSapere.fileComuniAltri', { file: comuni[0]!.split('/').pop(), count: comuni.length - 1, altra: altra.nome }) : t('progetto:worktree.daSapere.fileComune', { file: comuni[0]!.split('/').pop(), altra: altra.nome }));
    }
    if (c.principale) out.push(t('progetto:worktree.daSapere.principale'));
    else if (c.unito && c.modifiche.length === 0 && c.sessioni.length === 0) out.push(t('progetto:worktree.daSapere.rimovibile', { base: c.base }));
    return out;
  }
</script>

{#if !progetto.haGit}
  <div class="vuoto">
    <h2>{t('progetto:sezioni.worktree')}</h2>
    <p class="secondario">{t('progetto:worktree.senzaGit', { nome: progetto.nome })}</p>
  </div>
{:else}
  <div class="intesta">
    <h2>{t('progetto:sezioni.worktree')}</h2>
    <p class="secondario">{t('progetto:worktree.descrizione')}</p>
    <span class="spazio"></span>
    <button class="btn primario grande" onclick={() => (ui.dialogo = { tipo: 'worktree', idProgetto: progetto.id })}><Icona nome="piu" />{t('progetto:worktree.nuovo')}</button>
  </div>

  {#if principale && principale.sessioni.length >= 2}
    <div class="avviso" role="note">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M8 2 14.5 13.5h-13z"/><path d="M8 6.5v3.25M8 11.5v.25" stroke-linecap="round"/></svg>
      <span>{t('progetto:worktree.avviso', { nome: progetto.nome, count: principale.sessioni.length })}</span>
      <button class="btn piccolo" onclick={() => (ui.dialogo = { tipo: 'worktree', idProgetto: progetto.id, poiSessione: true })}>{t('progetto:worktree.nuovaSessioneWorktree')}</button>
    </div>
  {/if}

  {#if !letto && progetto.haGit}<p class="secondario riassunto" role="status">{t('progetto:worktree.lettura')}</p>{:else}
  <p class="secondario riassunto">{t('progetto:generale.copie', { count: copie.length })} · {affollate.length ? t('progetto:worktree.sessioniAffollate', { count: sessioni.length, stessa: affollate.reduce((n, c) => n + c.sessioni.length, 0) }) : t('progetto:generale.sessioni', { count: sessioni.length })}</p>
  {/if}

  <div class="tabella" role="table" aria-label={t('progetto:worktree.copieDiLavoro')} use:frecce={{ voci: 'button.riga', segui: true }}>
    <div class="riga testa" role="row"><span role="columnheader">{t('progetto:worktree.colonne.worktree')}</span><span role="columnheader">{t('progetto:worktree.colonne.ramo')}</span><span role="columnheader">{t('progetto:worktree.colonne.modifiche')}</span><span role="columnheader">{t('progetto:worktree.colonne.sessioni')}</span><span role="columnheader">{t('progetto:worktree.colonne.attivita')}</span></div>
    {#each copie as c (c.percorso)}
      {@const s = somma(c)}
      <button class="riga" class:sel={selezionata?.percorso === c.percorso} role="row" onclick={() => (scelta = c.percorso)} oncontextmenu={(e) => menuCopia(e, c)}>
        <span role="cell" class="col"><span class="nome"><span class="forte">{c.nome}</span><span class="badge">{ORIGINE[c.origine]}</span></span><span class="mono secondario" title={c.percorso}>{corto(c.percorso)}</span></span>
        <span role="cell" class="col"><span class="mono">{c.ramo}</span><span class="secondario piccolo">{rispettoBase(c)}</span></span>
        <span role="cell" class="col">{#if c.modifiche.length}<span>{t('progetto:worktree.file', { count: c.modifiche.length })}</span><span class="piccolo"><span class="verde">+{s.piu}</span> <span class="rosso">-{s.meno}</span></span>{:else}<span>{t('progetto:worktree.nessuna')}</span>{/if}</span>
        <span role="cell" class="col">{#each c.sessioni as id (id)}{@const x = nome(id)}{#if x}<span class="sess"><IconaStato stato={x.stato} dim={14} />{x.nome}</span>{/if}{:else}<span class="secondario">{t('progetto:worktree.nessuna')}</span>{/each}</span>
        <span role="cell" class="secondario">{attivita(c)}</span>
      </button>
    {/each}
  </div>

  {#if selezionata}
    {@const c = selezionata}
    <section class="dettaglio" aria-label={t('progetto:worktree.dettaglio', { nome: c.nome })}>
      <div class="dtesta">
        <h3>{c.nome}</h3><span class="mono secondario">{c.percorso}</span>
        <span class="spazio"></span>
        <button class="btn" onclick={() => (ui.dialogo = { tipo: 'sessione', idProgetto: progetto.id, cartella: c.percorso })}>{t('progetto:worktree.nuovaSessioneQui')}</button>
        {#if !c.principale}<button class="btn" onclick={() => (ui.dialogo = { tipo: 'rimuovi-worktree', idProgetto: progetto.id, percorso: c.percorso })}>{t('progetto:worktree.rimuovi')}</button>{/if}
      </div>
      <div class="colonne">
        <div>
          <h4>{c.base ? t('progetto:worktree.commitNonIn', { base: c.base }) : t('progetto:worktree.commitNonInBase')}</h4>
          {#each c.commit.slice(0, 5) as k (k.hash)}<p class="commit"><span class="mono secondario">{k.hash}</span><span class="tronca">{k.titolo}</span></p>{:else}<p class="secondario">{t('progetto:worktree.nessuno')}</p>{/each}
          {#if c.avantiBase > 5}<p class="secondario">{t('progetto:generale.altri', { count: c.avantiBase - 5 })}</p>{/if}
        </div>
        <div>
          <h4>{t('progetto:worktree.modificheNonInCommit')}</h4>
          {#each c.modifiche.slice(0, 8) as m (m.percorso)}
            {@const parti = m.percorso.split('/')}
            <p class="file"><span class="link">{parti.pop()}</span><span class="secondario tronca">{parti.join('/')}</span><span class="piccolo">{#if m.nuovo}<span class="verde">{t('progetto:worktree.nuovoFile')}</span>{:else}{#if m.aggiunte}<span class="verde">+{m.aggiunte}</span> {/if}{#if m.rimozioni}<span class="rosso">-{m.rimozioni}</span>{/if}{/if}</span></p>
          {:else}<p class="secondario">{t('progetto:worktree.nessuna')}</p>{/each}
          {#if c.modifiche.length > 8}<p class="secondario">{t('progetto:generale.altri', { count: c.modifiche.length - 8 })}</p>{/if}
        </div>
        <div>
          <h4>{t('progetto:worktree.daSapere.titolo')}</h4>
          <ul>{#each daSapere(c) as d, i (i)}<li>{d}</li>{:else}<li class="secondario">{t('progetto:worktree.daSapere.niente')}</li>{/each}</ul>
          {#each c.sessioni as id (id)}{@const x = nome(id)}{#if x}<button class="link-sess" onclick={() => apri(x.id)}><IconaStato stato={x.stato} dim={14} />{x.nome}</button>{/if}{/each}
        </div>
      </div>
    </section>
  {/if}
{/if}

<style>
  .intesta { display: flex; align-items: baseline; gap: 12px; }
  h2 { margin: 0; font-size: 16px; font-weight: 600; }
  .intesta p { margin: 0; }
  .spazio { flex: 1; }
  .grande { display: inline-flex; align-items: center; gap: 6px; align-self: center; }
  .avviso { display: flex; align-items: center; gap: 10px; margin-top: 12px; padding: 8px 12px; border-radius: 8px; background: var(--panel); }
  .avviso span { flex: 1; }
  .btn.piccolo { height: 24px; font-size: 12px; }
  .riassunto { margin: 12px 0 8px; font-size: 12px; }
  .tabella { border: 1px solid var(--line); border-radius: 8px; overflow: hidden; }
  .riga { display: grid; grid-template-columns: 2.2fr 2fr 1fr 2fr 1fr; gap: 12px; align-items: center; width: 100%; min-height: 56px; padding: 8px 12px; border: 0; border-top: 1px solid var(--line); background: var(--panel); text-align: left; cursor: pointer; position: relative; }
  .riga.testa { min-height: 32px; border-top: 0; cursor: default; color: var(--text2); font-size: 12px; background: var(--panel); }
  .riga:not(.testa):hover { background: var(--hover); }
  .riga.sel { background: var(--sel); box-shadow: inset 3px 0 0 var(--tab); }
  .col { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .nome { display: flex; align-items: center; gap: 8px; }
  .badge { padding: 0 6px; border: 1px solid var(--ctl); border-radius: 4px; font-size: 12px; color: var(--text2); white-space: nowrap; }
  .mono { font-family: var(--mono); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sess { display: flex; align-items: center; gap: 6px; }
  .verde { color: var(--green); }
  .rosso { color: var(--red); }
  .forte { font-weight: 600; }
  .piccolo { font-size: 12px; }
  .dettaglio { margin-top: 16px; padding: 16px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); }
  .dtesta { display: flex; align-items: center; gap: 12px; }
  h3 { margin: 0; font-size: 16px; }
  .colonne { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 24px; margin-top: 12px; }
  h4 { margin: 0 0 8px; font-size: 12px; color: var(--text2); font-weight: 600; }
  .colonne p { margin: 0 0 6px; }
  .commit, .file { display: flex; gap: 8px; align-items: baseline; min-width: 0; }
  .link { color: var(--blue); white-space: nowrap; }
  .tronca { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  ul { margin: 0 0 8px; padding-left: 16px; display: grid; gap: 6px; }
  .link-sess { display: flex; align-items: center; gap: 6px; border: 0; background: transparent; padding: 2px 0; cursor: pointer; color: var(--blue); }
  .vuoto { display: grid; gap: 8px; max-width: 640px; }
  .vuoto p { margin: 0; }
</style>
