<script lang="ts">
  import type { CopiaDto, ProgettoDto, SessioneDto } from '../../../presentation/contracts/api';
  import Icona from '../Icona.svelte';
  import IconaStato from '../IconaStato.svelte';
  import { apri, ui } from '../../stato.svelte';
  import { quando } from '../../formati';

  let { progetto, sessioni, copie, letto = true }: { progetto: ProgettoDto; sessioni: SessioneDto[]; copie: CopiaDto[]; letto?: boolean } = $props();
  let scelta = $state<string | null>(null);
  const selezionata = $derived(copie.find((c) => c.percorso === scelta) ?? copie[0]);
  const principale = $derived(copie.find((c) => c.principale));
  const affollate = $derived(copie.filter((c) => c.sessioni.length >= 2));
  const nome = (id: string) => sessioni.find((s) => s.id === id);
  const corto = (p: string) => p.length > 42 ? '…' + p.slice(-41) : p;
  const somma = (c: CopiaDto) => c.modifiche.reduce((a, m) => ({ piu: a.piu + (m.aggiunte ?? 0), meno: a.meno + (m.rimozioni ?? 0) }), { piu: 0, meno: 0 });
  const ORIGINE = { principale: 'principale', ade: 'creato da AI Lab', claude: 'creato da Claude Code', altro: 'worktree' } as const;

  function rispettoBase(c: CopiaDto): string {
    if (!c.base) return '';
    if (c.ramo === c.base) return 'è il ramo di base';
    if (c.unito) return `già unito in ${c.base}`;
    if (c.avantiBase === 0 && c.dietroBase === 0) return `pari a ${c.base}`;
    const parti = [];
    if (c.avantiBase) parti.push(`${c.avantiBase} ${c.avantiBase === 1 ? 'commit' : 'commit'} avanti`);
    if (c.dietroBase) parti.push(`${c.dietroBase} indietro`);
    return `${parti.join(', ')} rispetto a ${c.base}`;
  }

  function attivita(c: CopiaDto): string {
    const ss = c.sessioni.map(nome).filter((s) => s !== undefined);
    if (ss.some((s) => s.stato === 'al-lavoro' || s.stato === 'ti-aspetta')) return 'adesso';
    const date = [c.ultimoCommit, ...ss.map((s) => s.statoDal)].filter((x): x is string => !!x).sort();
    return date.length ? quando(date[date.length - 1]!, ui.adesso) : '';
  }

  function daSapere(c: CopiaDto): string[] {
    const out: string[] = [];
    if (c.sessioni.length >= 2) out.push(`${c.sessioni.length} sessioni lavorano in questa cartella: vedono gli stessi file e lo stesso ramo, e i loro commit si mescolano.`);
    const toccati = new Set(c.modifiche.map((m) => m.percorso));
    for (const altra of copie) {
      if (altra === c) continue;
      const comuni = altra.modifiche.filter((m) => toccati.has(m.percorso)).map((m) => m.percorso);
      if (comuni.length) out.push(`«${comuni[0]!.split('/').pop()}»${comuni.length > 1 ? ` e altri ${comuni.length - 1}` : ''} ${comuni.length > 1 ? 'sono modificati' : 'è modificato'} anche in «${altra.nome}»: quando i due rami si uniranno potrebbe servire una correzione a mano.`);
    }
    if (c.principale) out.push('È la cartella da cui nascono gli altri worktree: da qui non si rimuove.');
    else if (c.unito && c.modifiche.length === 0 && c.sessioni.length === 0) out.push(`Il ramo è già in ${c.base} e non ci sono modifiche: si può rimuovere.`);
    return out;
  }
</script>

{#if !progetto.haGit}
  <div class="vuoto">
    <h2>Worktree</h2>
    <p class="secondario">«{progetto.nome}» non è un repository Git: le sessioni lavorano tutte nella sua cartella. Per avere copie di lavoro separate inizializza Git nella cartella, poi torna qui.</p>
  </div>
{:else}
  <div class="intesta">
    <h2>Worktree</h2>
    <p class="secondario">Copie di lavoro del repository, ognuna sul suo ramo e con le sue sessioni.</p>
    <span class="spazio"></span>
    <button class="btn primario grande" onclick={() => (ui.dialogo = { tipo: 'worktree', idProgetto: progetto.id })}><Icona nome="piu" />Nuovo worktree…</button>
  </div>

  {#if principale && principale.sessioni.length >= 2}
    <div class="avviso" role="note">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M8 2 14.5 13.5h-13z"/><path d="M8 6.5v3.25M8 11.5v.25" stroke-linecap="round"/></svg>
      <span>«{progetto.nome}» ospita {principale.sessioni.length} sessioni nella stessa cartella. Per tenerle separate, avvia le prossime in un worktree dedicato.</span>
      <button class="btn piccolo" onclick={() => (ui.dialogo = { tipo: 'worktree', idProgetto: progetto.id, poiSessione: true })}>Nuova sessione in un worktree</button>
    </div>
  {/if}

  {#if !letto && progetto.haGit}<p class="secondario riassunto" role="status">Leggo le copie di lavoro e le loro modifiche…</p>{:else}
  <p class="secondario riassunto">{copie.length} {copie.length === 1 ? 'copia di lavoro' : 'copie di lavoro'} · {sessioni.length} {sessioni.length === 1 ? 'sessione' : 'sessioni'}{affollate.length ? `, ${affollate.reduce((n, c) => n + c.sessioni.length, 0)} nella stessa cartella` : ''}</p>
  {/if}

  <div class="tabella" role="table" aria-label="Copie di lavoro">
    <div class="riga testa" role="row"><span role="columnheader">Worktree</span><span role="columnheader">Ramo</span><span role="columnheader">Modifiche</span><span role="columnheader">Sessioni</span><span role="columnheader">Attività</span></div>
    {#each copie as c (c.percorso)}
      {@const s = somma(c)}
      <button class="riga" class:sel={selezionata?.percorso === c.percorso} role="row" onclick={() => (scelta = c.percorso)}>
        <span role="cell" class="col"><span class="nome"><span class="forte">{c.nome}</span><span class="badge">{ORIGINE[c.origine]}</span></span><span class="mono secondario" title={c.percorso}>{corto(c.percorso)}</span></span>
        <span role="cell" class="col"><span class="mono">{c.ramo}</span><span class="secondario piccolo">{rispettoBase(c)}</span></span>
        <span role="cell" class="col">{#if c.modifiche.length}<span>{c.modifiche.length} {c.modifiche.length === 1 ? 'file' : 'file'}</span><span class="piccolo"><span class="verde">+{s.piu}</span> <span class="rosso">-{s.meno}</span></span>{:else}<span>nessuna</span>{/if}</span>
        <span role="cell" class="col">{#each c.sessioni as id (id)}{@const x = nome(id)}{#if x}<span class="sess"><IconaStato stato={x.stato} dim={14} />{x.nome}</span>{/if}{:else}<span class="secondario">nessuna</span>{/each}</span>
        <span role="cell" class="secondario">{attivita(c)}</span>
      </button>
    {/each}
  </div>

  {#if selezionata}
    {@const c = selezionata}
    <section class="dettaglio" aria-label="Dettaglio di {c.nome}">
      <div class="dtesta">
        <h3>{c.nome}</h3><span class="mono secondario">{c.percorso}</span>
        <span class="spazio"></span>
        <button class="btn" onclick={() => (ui.dialogo = { tipo: 'sessione', idProgetto: progetto.id, cartella: c.percorso })}>Nuova sessione qui</button>
        {#if !c.principale}<button class="btn" onclick={() => (ui.dialogo = { tipo: 'rimuovi-worktree', idProgetto: progetto.id, percorso: c.percorso })}>Rimuovi…</button>{/if}
      </div>
      <div class="colonne">
        <div>
          <h4>Commit non ancora in {c.base ?? 'base'}</h4>
          {#each c.commit.slice(0, 5) as k (k.hash)}<p class="commit"><span class="mono secondario">{k.hash}</span><span class="tronca">{k.titolo}</span></p>{:else}<p class="secondario">nessuno</p>{/each}
          {#if c.avantiBase > 5}<p class="secondario">e altri {c.avantiBase - 5}</p>{/if}
        </div>
        <div>
          <h4>Modifiche non ancora in un commit</h4>
          {#each c.modifiche.slice(0, 8) as m (m.percorso)}
            {@const parti = m.percorso.split('/')}
            <p class="file"><span class="link">{parti.pop()}</span><span class="secondario tronca">{parti.join('/')}</span><span class="piccolo">{#if m.nuovo}<span class="verde">nuovo</span>{:else}{#if m.aggiunte}<span class="verde">+{m.aggiunte}</span> {/if}{#if m.rimozioni}<span class="rosso">-{m.rimozioni}</span>{/if}{/if}</span></p>
          {:else}<p class="secondario">nessuna</p>{/each}
          {#if c.modifiche.length > 8}<p class="secondario">e altri {c.modifiche.length - 8}</p>{/if}
        </div>
        <div>
          <h4>Da sapere</h4>
          <ul>{#each daSapere(c) as d, i (i)}<li>{d}</li>{:else}<li class="secondario">Niente da segnalare.</li>{/each}</ul>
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
