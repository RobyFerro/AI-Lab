<script lang="ts">
  import type { ChiavePreferenzaDto } from '../../presentation/contracts/api';
  import Dialogo from './Dialogo.svelte';
  import TesseraAgente from './TesseraAgente.svelte';
  import AnteprimaTerminale from './AnteprimaTerminale.svelte';
  import { caratteriInstallati, TEMI, TERMINALE_PREDEFINITO } from '../temiTerminale';
  import type { TerminaleDto } from '../../presentation/contracts/api';
  import { untrack } from 'svelte';
  import { impostaPreferenza, ui } from '../stato.svelte';

  const chiudi = () => (ui.dialogo = null);
  const AGENTI = [
    { id: 'claude', nome: 'Claude Code', programma: 'claude' },
    { id: 'codex', nome: 'Codex', programma: 'codex' },
    { id: 'shell', nome: 'PowerShell', programma: 'powershell.exe' },
  ] as const;
  let errori = $state<Record<string, string>>({});
  const p = $derived(ui.preferenze);
  // La bozza segue gli spostamenti dei cursori per l'anteprima; si salva al rilascio (change), e si riallinea a ciò che è salvato.
  let bozza = $state<TerminaleDto>({ ...(ui.preferenze?.terminale ?? TERMINALE_PREDEFINITO) });
  $effect(() => { const t = ui.preferenze?.terminale; if (t) untrack(() => (bozza = { ...t })); });
  const installati = caratteriInstallati();
  const ID_TEMI = Object.keys(TEMI) as TerminaleDto['tema'][];
  async function salvaT<K extends keyof TerminaleDto>(k: K, v: TerminaleDto[K]) {
    bozza = { ...bozza, [k]: v };
    await imposta(`terminale.${k}`, typeof v === 'boolean' ? (v ? 'si' : 'no') : String(v));
  }
  async function predefiniti() {
    for (const k of Object.keys(TERMINALE_PREDEFINITO) as (keyof TerminaleDto)[]) await imposta(`terminale.${k}`, '');
  }

  async function imposta(chiave: ChiavePreferenzaDto, valore: string) {
    const e = await impostaPreferenza(chiave, valore);
    errori = { ...errori, [chiave]: e ?? '' };
  }
  async function sfoglia(id: 'claude' | 'codex' | 'shell', nome: string) {
    const f = await window.ade.sistema.scegliProgramma(`Dov'è ${nome}?`);
    if (f) await imposta(`percorso.${id}`, f);
  }
</script>

<Dialogo titolo="Impostazioni di AI Lab" {chiudi} largo>
  {#if p}
    <section aria-labelledby="pr-agenti">
      <h3 id="pr-agenti">Agenti</h3>
      <p class="nota">Di solito AI Lab trova i programmi nel PATH. Se un agente sta altrove, indica dove.</p>
      {#each AGENTI as a (a.id)}
        {@const scelto = p.percorsi[a.id]}
        {@const trovato = ui.agenti?.[a.id] ?? null}
        <div class="agente">
          <TesseraAgente id={a.id} />
          <div class="testo">
            <span class="forte">{a.nome}</span>
            <span class="mono secondario tronca" title={trovato ?? ''}>{scelto ? scelto : trovato ? `dal PATH: ${trovato}` : `${a.programma} non trovato nel PATH`}</span>
            {#if errori[`percorso.${a.id}`]}<span class="errore" role="alert">{errori[`percorso.${a.id}`]}</span>{/if}
          </div>
          <button class="btn" onclick={() => void sfoglia(a.id, a.nome)}>Scegli il percorso…</button>
          {#if scelto}<button class="btn" onclick={() => void imposta(`percorso.${a.id}`, '')}>Usa il PATH</button>{/if}
        </div>
      {/each}
    </section>
    <section aria-labelledby="pr-ambiente">
      <h3 id="pr-ambiente">Opzioni di Claude</h3>
      <p class="nota">Funzioni sperimentali, modello dei subagent, limiti e altre opzioni di Claude Code date con variabili d'ambiente. Valgono per tutte le sessioni; progetto e sessione possono cambiarle.</p>
      <button class="btn" onclick={() => (ui.dialogo = { tipo: 'ambiente', livello: { tipo: 'ailab' }, nome: 'tutto AI Lab' })}>Opzioni di Claude…</button>
    </section>
    <section aria-labelledby="pr-notifiche">
      <h3 id="pr-notifiche">Notifiche</h3>
      <label class="scelta"><input type="checkbox" checked={p.notifiche} onchange={(e) => void imposta('notifiche', e.currentTarget.checked ? 'si' : 'no')} /> <span>Notifica di Windows quando una sessione ti aspetta e AI Lab non è in primo piano</span></label>
    </section>
    <section aria-labelledby="pr-terminale">
      <div class="titolo-t"><h3 id="pr-terminale">Terminale</h3><button class="btn" onclick={() => void predefiniti()}>Ripristina i predefiniti</button></div>
      <AnteprimaTerminale profilo={bozza} />
      <div class="campi">
        <span class="etichetta">Tema</span>
        <div class="temi" role="radiogroup" aria-label="Tema colori">
          {#each ID_TEMI as id (id)}
            {@const t = TEMI[id]}
            <button class="tema" role="radio" aria-checked={bozza.tema === id} title={t.nome} onclick={() => void salvaT('tema', id)} style:background={t.sfondo} style:color={t.testo}>
              <span class="nome-tema">{t.nome}</span>
              <span class="campioni">{#each t.ansi.slice(1, 7) as c, i (i)}<i style:background={c}></i>{/each}</span>
            </button>
          {/each}
        </div>

        <label for="pr-carattere">Carattere</label>
        <div><input id="pr-carattere" list="pr-caratteri" bind:value={bozza.carattere} placeholder="JetBrains Mono, Consolas" onchange={() => void salvaT('carattere', bozza.carattere)} />
          <datalist id="pr-caratteri">{#each installati as c (c)}<option value={c}></option>{/each}</datalist>
          {#if errori['terminale.carattere']}<p class="errore" role="alert">{errori['terminale.carattere']}</p>{:else}<p class="nota">Vuoto: quello di AI Lab. L'elenco propone i caratteri a spaziatura fissa installati.</p>{/if}</div>

        <label for="pr-dimensione">Dimensione</label>
        <div class="cursore-num"><input id="pr-dimensione" type="range" min="9" max="24" step="1" bind:value={bozza.dimensione} onchange={() => void salvaT('dimensione', Number(bozza.dimensione))} /><span class="valore">{bozza.dimensione} pt</span></div>

        <span class="etichetta">Peso</span>
        <div class="segmenti" role="radiogroup" aria-label="Peso del carattere">
          {#each [['leggero', 'Leggero'], ['normale', 'Normale'], ['medio', 'Medio']] as [v, n] (v)}<button role="radio" aria-checked={bozza.peso === v} onclick={() => void salvaT('peso', v as TerminaleDto['peso'])}>{n}</button>{/each}
        </div>

        <label for="pr-interlinea">Interlinea</label>
        <div class="cursore-num"><input id="pr-interlinea" type="range" min="1" max="2" step="0.05" bind:value={bozza.interlinea} onchange={() => void salvaT('interlinea', Number(bozza.interlinea))} /><span class="valore">{Number(bozza.interlinea).toFixed(2)}×</span></div>

        <label for="pr-spaziatura">Spaziatura</label>
        <div class="cursore-num"><input id="pr-spaziatura" type="range" min="0" max="5" step="1" bind:value={bozza.spaziatura} onchange={() => void salvaT('spaziatura', Number(bozza.spaziatura))} /><span class="valore">{bozza.spaziatura} px</span></div>

        <span class="etichetta">Cursore</span>
        <div class="riga-opz">
          <div class="segmenti" role="radiogroup" aria-label="Forma del cursore">
            {#each [['blocco', 'Blocco'], ['barra', 'Barra'], ['sottolineato', 'Sottolineato']] as [v, n] (v)}<button role="radio" aria-checked={bozza.cursore === v} onclick={() => void salvaT('cursore', v as TerminaleDto['cursore'])}>{n}</button>{/each}
          </div>
          <label class="scelta"><input type="checkbox" checked={bozza.lampeggio} onchange={(e) => void salvaT('lampeggio', e.currentTarget.checked)} /> <span>Lampeggia</span></label>
        </div>

        <label for="pr-contrasto">Contrasto minimo</label>
        <div class="cursore-num"><input id="pr-contrasto" type="range" min="1" max="7" step="0.5" bind:value={bozza.contrasto} onchange={() => void salvaT('contrasto', Number(bozza.contrasto))} /><span class="valore">{Number(bozza.contrasto) === 1 ? 'spento' : bozza.contrasto + ':1'}</span></div>

        <label for="pr-storico">Storico</label>
        <div class="cursore-num"><input id="pr-storico" type="number" min="1000" max="100000" step="1000" bind:value={bozza.storico} onchange={() => void salvaT('storico', Number(bozza.storico))} /><span class="valore">righe</span>
          {#if errori['terminale.storico']}<p class="errore" role="alert">{errori['terminale.storico']}</p>{/if}</div>

        <span class="etichetta">Opzioni</span>
        <div class="colonna">
          <label class="scelta"><input type="checkbox" checked={bozza.copiaSelezione} onchange={(e) => void salvaT('copiaSelezione', e.currentTarget.checked)} /> <span>Copia negli appunti il testo selezionato</span></label>
          <label class="scelta"><input type="checkbox" checked={bozza.grassettoBrillante} onchange={(e) => void salvaT('grassettoBrillante', e.currentTarget.checked)} /> <span>Il grassetto usa i colori brillanti</span></label>
        </div>
      </div>
    </section>
    <p class="nota">Le modifiche si salvano da sole.</p>
  {:else}
    <p class="secondario">Leggo le impostazioni…</p>
  {/if}
</Dialogo>

<style>
  section { margin-bottom: 18px; }
  h3 { margin: 0 0 6px; font-size: 13px; font-weight: 600; }
  .nota { margin: 0 0 10px; font-size: 12px; color: var(--text2); }
  .agente { display: flex; align-items: center; gap: 10px; padding: 6px 0; }
  .testo { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .forte { font-weight: 500; }
  .mono { font-family: var(--mono); font-size: 12px; }
  .tronca { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .errore { color: var(--red); font-size: 12px; margin: 2px 0 0; }
  .scelta { display: flex; align-items: center; gap: 8px; }
  .campi { display: grid; grid-template-columns: 110px 1fr; gap: 10px 12px; align-items: start; }
  .campi label { padding-top: 5px; }
  .campi input { width: 100%; }
  .campi input[type='checkbox'] { width: auto; flex: none; }
  .titolo-t { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
  .titolo-t h3 { margin: 0; }
  .campi { margin-top: 12px; }
  .etichetta { padding-top: 5px; }
  .temi { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
  .tema { height: 46px; border-radius: 6px; border: 1px solid var(--line); padding: 5px 7px; display: flex; flex-direction: column; justify-content: space-between; align-items: flex-start; cursor: pointer; text-align: left; }
  .tema[aria-checked='true'] { outline: 2px solid var(--tab); outline-offset: 1px; }
  .nome-tema { font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
  .campioni { display: flex; gap: 2px; }
  .campioni i { width: 9px; height: 9px; border-radius: 2px; }
  .cursore-num { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .cursore-num input[type='range'] { flex: 1; width: auto; }
  .cursore-num input[type='number'] { width: 110px; }
  .valore { min-width: 64px; color: var(--text2); font-size: 12px; }
  .segmenti { display: inline-flex; border: 1px solid var(--line); border-radius: 6px; overflow: hidden; }
  .segmenti button { height: 26px; padding: 0 12px; border: 0; background: transparent; color: var(--text); cursor: pointer; }
  .segmenti button + button { border-left: 1px solid var(--line); }
  .segmenti button[aria-checked='true'] { background: var(--sel); font-weight: 500; }
  .riga-opz { display: flex; align-items: center; gap: 16px; }
  .colonna { display: flex; flex-direction: column; gap: 6px; padding-top: 4px; }
</style>
