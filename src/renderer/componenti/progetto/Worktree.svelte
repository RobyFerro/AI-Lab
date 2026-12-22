<script lang="ts">
  import type { CopiaDto, ProgettoDto, SessioneDto } from '../../../presentation/contracts/api';
  import Divisore from '../Divisore.svelte';
  import Icona from '../Icona.svelte';
  import IconaAvviso from './IconaAvviso.svelte';
  import IconaStato from '../IconaStato.svelte';
  import { apri, apriMenuRami, ui } from '../../stato.svelte';
  import { frecce } from '../../frecce';
  import { apriMenuContesto, copiaTesto } from '../../menuContesto.svelte';
  import { misure } from '../../misure.svelte';
  import { quando } from '../../formati';
  import { t } from '../../i18n.svelte';

  let { progetto, sessioni, copie, letto = true, aggiorna }: { progetto: ProgettoDto; sessioni: SessioneDto[]; copie: CopiaDto[]; letto?: boolean; aggiorna: () => void } = $props();
  let scelta = $state<string | null>(null);
  const selezionata = $derived(copie.find((c) => c.percorso === scelta) ?? copie[0]);
  const principale = $derived(copie.find((c) => c.principale));
  const affollate = $derived(copie.filter((c) => c.sessioni.length >= 2));
  const nome = (id: string) => sessioni.find((s) => s.id === id);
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

  /** Lo stesso confronto, corto come vuole una colonna: la frase intera sta nel suggerimento. */
  function baseBreve(c: CopiaDto): string {
    if (!c.base) return '';
    if (c.ramo === c.base) return t('progetto:worktree.base.eBase');
    if (c.unito) return t('progetto:worktree.base.breve.unito');
    return [c.avantiBase ? t('progetto:worktree.base.breve.avanti', { n: c.avantiBase }) : '', c.dietroBase ? t('progetto:worktree.base.breve.indietro', { n: c.dietroBase }) : ''].filter(Boolean).join(', ') || t('progetto:worktree.base.breve.pari');
  }
  const base = $derived(copie.find((c) => c.base)?.base);
  const nuovo = () => (ui.dialogo = { tipo: 'worktree', idProgetto: progetto.id });
  const nuovaQui = (c: CopiaDto) => (ui.dialogo = { tipo: 'sessione', idProgetto: progetto.id, cartella: c.percorso });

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

{#snippet pulsante(nome: 'piu' | 'sessioni' | 'ramo' | 'aggiorna', testo: string, esegui: (e: MouseEvent) => void, spento = false)}
  <button class="icona" title={testo} aria-label={testo} disabled={spento} onclick={esegui}><Icona {nome} /></button>
{/snippet}

<div class="pagina worktree">
{#if !progetto.haGit}
  <div class="pagina-vuota"><p>{t('progetto:worktree.senzaGit', { nome: progetto.nome })}</p></div>
{:else}
  <div class="pagina-barra" role="toolbar" aria-label={t('progetto:sezioni.worktree')}>
    {@render pulsante('piu', t('progetto:worktree.nuovo'), nuovo)}
    {@render pulsante('sessioni', t('progetto:worktree.nuovaSessioneQui'), () => selezionata && nuovaQui(selezionata), !selezionata)}
    {@render pulsante('ramo', t('progetto:worktree.menu.rami'), (e) => selezionata && apriMenuRami(e.currentTarget as HTMLElement, progetto.id, selezionata.percorso), !selezionata)}
    {@render pulsante('aggiorna', t('progetto:generale.aggiorna'), aggiorna)}
    <span class="riempi"></span>
    <span class="fine" role="status">{!letto ? t('progetto:worktree.lettura') : `${t('progetto:generale.copie', { count: copie.length })}, ${affollate.length ? t('progetto:worktree.sessioniAffollate', { count: sessioni.length, stessa: affollate.reduce((n, c) => n + c.sessioni.length, 0) }) : t('progetto:generale.sessioni', { count: sessioni.length })}`}</span>
  </div>

  {#if principale && principale.sessioni.length >= 2}
    <div class="pagina-banda" role="note">
      <IconaAvviso />
      <span class="lunga">{t('progetto:worktree.avviso', { nome: progetto.nome, count: principale.sessioni.length })}</span>
      <button class="pagina-link" onclick={() => (ui.dialogo = { tipo: 'worktree', idProgetto: progetto.id, poiSessione: true })}>{t('progetto:worktree.nuovaSessioneWorktree')}</button>
    </div>
  {/if}

  <div class="pagina-elenco" role="table" aria-label={t('progetto:worktree.copieDiLavoro')} use:frecce={{ voci: 'button.elenco-riga', segui: true }}>
    <div class="elenco-testa" role="row"><span role="columnheader">{t('progetto:worktree.colonne.worktree')}</span><span role="columnheader">{t('progetto:worktree.colonne.ramo')}</span><span role="columnheader">{base ? t('progetto:worktree.colonne.rispetto', { base }) : ''}</span><span role="columnheader">{t('progetto:worktree.colonne.modifiche')}</span><span role="columnheader" class="se-largo">{t('progetto:worktree.colonne.sessioni')}</span><span role="columnheader">{t('progetto:worktree.colonne.attivita')}</span></div>
    {#each copie as c (c.percorso)}
      {@const s = somma(c)}
      {@const qui = c.sessioni.map(nome).filter((x) => x !== undefined)}
      <button class="elenco-riga" class:sel={selezionata?.percorso === c.percorso} role="row" onclick={() => (scelta = c.percorso)} ondblclick={() => nuovaQui(c)} onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); nuovaQui(c); } }} oncontextmenu={(e) => menuCopia(e, c)}>
        <span role="cell" title={c.percorso}>{c.nome} <span class="secondario piccolo">{ORIGINE[c.origine]}</span></span>
        <span role="cell" class="mono piccolo" title={c.ramo}>{c.ramo}</span>
        <span role="cell" class="secondario" title={rispettoBase(c)}>{baseBreve(c)}</span>
        <span role="cell">{#if c.modifiche.length}{t('progetto:worktree.file', { count: c.modifiche.length })} <span class="verde">+{s.piu}</span> <span class="rosso">-{s.meno}</span>{:else}<span class="secondario">{t('progetto:worktree.nessuna')}</span>{/if}</span>
        <span role="cell" class="icone secondario se-largo" title={qui.map((x) => x.nome).join('\n')}>{#each qui.slice(0, 6) as x (x.id)}<IconaStato stato={x.stato} dim={14} />{/each}<span>{qui.length === 1 ? qui[0]!.nome : qui.length || t('progetto:worktree.nessuna')}</span></span>
        <span role="cell" class="secondario">{attivita(c)}</span>
      </button>
    {/each}
  </div>

  {#if selezionata}
    {@const c = selezionata}
    <Divisore nome="dettaglio" verticale={false} verso={-1} etichetta={t('progetto:generale.altezzaDettaglio')} />
    <section class="pagina-dettaglio" style:height="{misure.dettaglio}px" aria-label={t('progetto:worktree.dettaglio', { nome: c.nome })}>
      <div class="dettaglio-testa">
        <h3>{c.nome}</h3><span class="mono resto" title={c.percorso}>{c.percorso}</span>
        <button class="btn" onclick={() => nuovaQui(c)}>{t('progetto:worktree.nuovaSessioneQui')}</button>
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
</div>

<style>
  .worktree { --colonne: minmax(150px, 3fr) minmax(110px, 3fr) 150px 140px minmax(0, 2fr) 90px; }
  @container (max-width: 760px) { .pagina-elenco { --colonne: minmax(0, 3fr) minmax(0, 3fr) 140px 130px 80px; } }
  .piccolo { font-size: 12px; }
  .verde { color: var(--green); }
  .rosso { color: var(--red); }
  .colonne { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); overflow: auto; }
  .colonne > div { padding: 8px 12px; }
  .colonne > div + div { border-left: 1px solid var(--line); }
  h4 { margin: 0 0 6px; font-size: 12px; font-weight: 400; color: var(--text2); }
  .colonne p { margin: 0 0 4px; }
  .commit, .file { display: flex; gap: 8px; align-items: baseline; min-width: 0; }
  .commit .mono { font-size: 12px; }
  .link { white-space: nowrap; }
  .file .piccolo { display: flex; gap: 4px; }
  .tronca { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  ul { margin: 0 0 8px; padding: 0; display: grid; gap: 4px; list-style: none; }
  .link-sess { display: flex; align-items: center; gap: 6px; max-width: 100%; padding: 2px 0; border: 0; background: transparent; color: var(--blue); text-align: left; cursor: pointer; }
</style>
