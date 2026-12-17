<script lang="ts">
  import type { ConsumiProgettoDto, CopiaDto, HarnessDto, ProgettoDto, SessioneDto, StatoSessioneDto } from '../../../presentation/contracts/api';
  import Icona from '../Icona.svelte';
  import IconaStato from '../IconaStato.svelte';
  import TesseraAgente from '../TesseraAgente.svelte';
  import { agente, apri, apriProgetto, apriVoce, caricaEsterne, ETICHETTE, eViva, ui, type VoceSessione } from '../../stato.svelte';
  import { preparaAnteprima, ultimeRighe } from '../../anteprime';
  import { minuti, orario, percento, quando, token, trascorso } from '../../formati';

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
    ...sessioni.filter((s) => s.stato === 'errore').map((s) => ({ testo: `«${s.nome}» è terminata con errore`, azione: () => apri(s.id) })),
    ...affollate.map((c) => ({ testo: `${c.sessioni.length} sessioni nella stessa cartella`, azione: () => apriProgetto(progetto.id, 'worktree') })),
    ...copie.filter((c) => !c.principale && c.unito && c.sessioni.length === 0 && c.modifiche.length === 0).map((c) => ({ testo: `«${c.nome}» si può rimuovere`, azione: () => apriProgetto(progetto.id, 'worktree') })),
  ]);

  function peso(s: SessioneDto) { return ({ 'ti-aspetta': 0, errore: 1, 'al-lavoro': 2, 'turno-concluso': 3, attiva: 4, 'da-riprendere': 5, 'mai-avviata': 6, chiusa: 7 } as Record<string, number>)[s.stato] ?? 9; }

  function riga(s: SessioneDto): string {
    const a = agente(s.agente).nome;
    if (s.stato === 'ti-aspetta' || s.stato === 'al-lavoro') return `${ETICHETTE[s.stato]} da ${trascorso(s.statoDal, ui.adesso)} · ${a}`;
    if (s.stato === 'turno-concluso') return `Turno concluso alle ${orario(s.statoDal)} · ${a}`;
    if (s.stato === 'da-riprendere') return `Da riprendere · ${quando(s.statoDal, ui.adesso)} ${quando(s.statoDal, ui.adesso).includes(':') ? '' : 'alle ' + orario(s.statoDal)} · ${a}`;
    return `${ETICHETTE[s.stato]} · ${a}`;
  }

  $effect(() => {
    for (const s of vive) void preparaAnteprima(s.id);
    const t = setInterval(() => battito++, 2000);
    return () => clearInterval(t);
  });

  const conta = (st: StatoSessioneDto) => sessioni.filter((s) => s.stato === st).length;
  const FILTRI: { id: 'tutte' | StatoSessioneDto; nome: string }[] = [
    { id: 'tutte', nome: 'Tutte' }, { id: 'ti-aspetta', nome: 'Ti aspettano' }, { id: 'al-lavoro', nome: 'Al lavoro' }, { id: 'errore', nome: 'Con errore' },
  ];
  const principale = $derived(copie.find((c) => c.principale));
</script>

<div class="tessere">
  <div class="tessera"><span class="secondario">Sessioni aperte</span><span class="cifra">{vive.length}</span><span class="secondario">di {sessioni.length}</span></div>
  <div class="tessera"><span class="secondario">Ti aspettano</span><span class="cifra">{attese.length}</span><span class="secondario">{attese.length ? `da ${trascorso(attese[0]!.statoDal, ui.adesso)}` : 'nessuna'}</span></div>
  <div class="tessera"><span class="secondario">Token di oggi</span><span class="cifra">{consumi ? token(consumi.oggi.token) : '…'}</span><span class="secondario">{consumi && consumi.oggi.cacheLetta ? `più ${token(consumi.oggi.cacheLetta)} letti da cache` : 'solo sessioni con registro leggibile'}</span></div>
  <div class="tessera"><span class="secondario">Tempo degli agenti</span><span class="cifra">{consumi ? minuti(Math.round(consumi.oggi.durata / 60000)) : '…'}</span><span class="secondario">somma delle sessioni di oggi</span></div>
</div>

{#if daGuardare.length}
  <div class="guardare" role="note">
    <span class="etichetta"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M8 2 14.5 13.5h-13z"/><path d="M8 6.5v3.25M8 11.5v.25" stroke-linecap="round"/></svg>Da guardare</span>
    {#each daGuardare as g, i (i)}<button class="chip" onclick={g.azione}>{g.testo}</button>{/each}
  </div>
{/if}

<div class="collegamenti">
  <button class="collegamento" onclick={() => apriProgetto(progetto.id, 'harness')}>
    <span class="secondario">Harness</span>
    <span class="forte">{harness ? `Claude Code ${harness.voci.length} voci · Codex ${harness.totaleAltro}` : 'Lettura…'}</span>
    <span class="secondario piccolo">{harness ? `circa ${token(harness.peso.totale)} token a ogni avvio di Claude Code` : ''}</span>
    <span class="freccia" aria-hidden="true">›</span>
  </button>
  <button class="collegamento" onclick={() => apriProgetto(progetto.id, 'worktree')} disabled={!progetto.haGit}>
    <span class="secondario">Worktree</span>
    <span class="forte">{progetto.haGit ? `${copie.length} ${copie.length === 1 ? 'copia di lavoro' : 'copie di lavoro'}${principale ? ' · ramo ' + principale.ramo : ''}` : 'Senza Git: nessun worktree'}</span>
    <span class="secondario piccolo">{affollate.length ? `${affollate.reduce((n, c) => n + c.sessioni.length, 0)} sessioni condividono la stessa cartella` : 'ogni copia ha le sue sessioni'}</span>
    <span class="freccia" aria-hidden="true">›</span>
  </button>
  <button class="collegamento" onclick={() => (ui.dialogo = { tipo: 'sessione', idProgetto: progetto.id })}>
    <span class="secondario">Nuove sessioni</span>
    <span class="forte">{agente(progetto.agentePredefinito).nome} · nella cartella principale</span>
    <span class="secondario piccolo">scegli dove lavora quando la crei</span>
    <span class="freccia" aria-hidden="true">›</span>
  </button>
</div>


<div class="titolo-sez">
  <h2>Sessioni del progetto</h2>
  <div class="filtri" role="group" aria-label="Filtra le sessioni">
    {#each FILTRI as f (f.id)}
      <button class:sel={filtro === f.id} aria-pressed={filtro === f.id} onclick={() => (filtro = f.id)}>{#if filtro === f.id}✓ {/if}{f.nome} · {f.id === 'tutte' ? sessioni.length : conta(f.id)}</button>
    {/each}
  </div>
</div>

{#if sessioni.length === 0}
  <div class="vuoto">
    <p>Nessuna sessione in questo progetto.</p>
    <button class="btn primario" onclick={() => (ui.dialogo = { tipo: 'sessione', idProgetto: progetto.id })}>Nuova sessione</button>
  </div>
{:else}
  <div class="griglia">
    {#each visibili as s (s.id)}
      {@const k = consumi?.sessioni[s.id]}
      {@const righe = (void battito, eViva(s) ? ultimeRighe(s.id) : [])}
      <article class="scheda" class:attesa={s.stato === 'ti-aspetta'}>
        <div class="intesta"><IconaStato stato={s.stato} /><span class="tronca forte">{s.nome}</span><TesseraAgente id={s.agente} /></div>
        <p class="secondario piccolo sotto">{riga(s)}</p>
        <pre class="anteprima" aria-label="Ultime righe del terminale">{eViva(s) ? (righe.join('\n') || ' ') : 'Sessione non in esecuzione'}</pre>
        <div class="piede">
          <span class="secondario piccolo">{k ? [token(k.token) + ' token', minuti(Math.round(k.durata / 60000)), 'contesto ' + percento(k.contesto, k.finestra) + '%'].join('   ') : 'nessun dato'}</span>
          <span class="spazio"></span>
          {#if s.stato === 'ti-aspetta'}<button class="btn primario" onclick={() => apri(s.id)}>Rispondi</button>
          {:else if eViva(s)}<button class="btn" onclick={() => apri(s.id)}>Apri</button>
          {:else}<button class="btn" onclick={() => apriVoce(s)}>{s.riprendibile ? 'Riprendi' : 'Apri'}</button>{/if}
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
  .anteprima { margin: 0; height: 66px; padding: 8px 10px; border-radius: 6px; background: var(--bg); font: 12px/18px var(--mono); color: #c9ccd2; overflow: hidden; white-space: pre; text-overflow: ellipsis; }
  .piede { display: flex; align-items: center; gap: 8px; white-space: pre; }
  .spazio { flex: 1; }
  .tronca { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .forte { font-weight: 600; }
  .piccolo { font-size: 12px; }
  .vuoto { display: grid; justify-items: start; gap: 8px; }
  .vuoto p { margin: 0; color: var(--text2); }
</style>
