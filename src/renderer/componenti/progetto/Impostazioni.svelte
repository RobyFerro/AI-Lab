<script lang="ts">
  import type { DatiImpostazioniDto, ImpostazioniDto, ProgettoDto } from '../../../presentation/contracts/api';
  import SceltaModello from '../SceltaModello.svelte';
  import { AGENTI, ui } from '../../stato.svelte';

  let { progetto }: { progetto: ProgettoDto } = $props();
  let info = $state<ImpostazioniDto | null>(null);
  let d = $state<DatiImpostazioniDto>({ nome: '', agentePredefinito: 'claude', modello: '', doveLavorano: 'principale', comandoPreparazione: '', note: '' });
  let stato = $state<'' | 'salvataggio' | 'salvato'>('');
  let errore = $state('');


  async function carica(id: string) {
    const r = await window.ade.progetti.impostazioni(id);
    if (!r.ok) { errore = r.errore.messaggio; return; }
    info = r.valore;
    const p = r.valore.progetto;
    d = { nome: p.nome, agentePredefinito: p.agentePredefinito, modello: p.modello, doveLavorano: p.doveLavorano, comandoPreparazione: p.comandoPreparazione, note: p.note };
  }
  const idP = $derived(progetto.id);
  $effect(() => { void carica(idP); });

  let timer: ReturnType<typeof setTimeout> | undefined;
  /** Si salva da solo: subito per le scelte, dopo una pausa per ciò che si scrive. */
  function salva(dopo = 0) {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      stato = 'salvataggio';
      const r = await window.ade.progetti.imposta(progetto.id, { ...d });
      if (!r.ok) { errore = r.errore.messaggio; stato = ''; return; }
      errore = ''; stato = 'salvato';
      const i = ui.progetti.findIndex((p) => p.id === r.valore.id);
      if (i >= 0) ui.progetti[i] = r.valore;
      d.doveLavorano = r.valore.doveLavorano;
    }, dopo);
  }
  const apriCartella = () => void window.ade.progetti.mostraCartella(progetto.id);
</script>

<div class="intesta">
  <h2>Impostazioni</h2>
  <p class="secondario">Ciò che decidi tu per questo progetto: le nuove sessioni partono da qui.</p>
  <span class="spazio"></span>
  <span class="secondario piccolo" role="status">{stato === 'salvataggio' ? 'Salvataggio…' : stato === 'salvato' ? 'Salvato' : ''}</span>
</div>
{#if errore}<p class="errore" role="alert">{errore}</p>{/if}

{#if info}
  <div class="due">
    <div class="colonna">
      <section class="scheda">
        <h3>Progetto</h3>
        <div class="campo"><label for="imp-nome">Nome</label><input id="imp-nome" bind:value={d.nome} oninput={() => salva(600)} maxlength="80" /></div>
        <div class="campo"><span class="etichetta">Cartella</span><div class="riga"><span class="mono">{progetto.cartella}</span><button class="btn" onclick={apriCartella}>Mostra nella cartella</button></div></div>
        {#if progetto.haGit}
          <div class="campo"><span class="etichetta">Ramo di base</span><div><span class="mono">{info.ramoBase ?? 'non trovato'}</span><p class="nota">I nuovi worktree partono da qui; «avanti» e «indietro» si misurano rispetto a lui.</p></div></div>
        {:else}
          <div class="campo"><span class="etichetta">Git</span><p class="nota">La cartella non è un repository: niente worktree finché non lo diventa.</p></div>
        {/if}
      </section>

      <section class="scheda">
        <h3>Nuove sessioni</h3>
        <div class="campo"><label for="imp-agente">Agente predefinito</label>
          <select id="imp-agente" bind:value={d.agentePredefinito} onchange={() => { d.modello = ''; salva(); }}>
            {#each AGENTI as a (a.id)}<option value={a.id}>{a.nome}</option>{/each}
          </select>
        </div>
        {#if d.agentePredefinito !== 'shell'}
          <div class="campo"><label for="imp-modello">Modello</label>
            <div>{#key d.agentePredefinito}<SceltaModello id="imp-modello" agente={d.agentePredefinito} bind:valore={d.modello} predefinito="Predefinito dell’agente" cambiato={() => salva(800)} />{/key}
              <p class="nota">Vuoto: quello che l’agente usa di solito. Passato all’avvio con {d.agentePredefinito === 'claude' ? '--model' : '-m'}.</p></div>
          </div>
        {/if}
        <div class="campo"><span class="etichetta">Dove lavorano</span>
          <div class="scelte" role="radiogroup" aria-label="Dove lavorano le nuove sessioni">
            <label class:spento={!progetto.haGit}><input type="radio" name="dove" value="worktree" bind:group={d.doveLavorano} disabled={!progetto.haGit} onchange={() => salva()} /><span><span>In un worktree dedicato</span><span class="nota">Ogni nuova sessione ha la sua copia di lavoro e il suo ramo.</span></span></label>
            <label><input type="radio" name="dove" value="principale" bind:group={d.doveLavorano} onchange={() => salva()} /><span><span>Nella cartella principale</span><span class="nota">Le nuove sessioni condividono file, ramo e commit.</span></span></label>
          </div>
        </div>
        {#if progetto.haGit}
          <div class="campo"><span class="etichetta">Cartella dei worktree</span><span class="mono">{info.cartellaWorktree}</span></div>
          <div class="campo"><span class="etichetta">File locali da copiare</span>
            <div>
              {#if info.fileDaCopiare.length}<span class="mono">{info.fileDaCopiare.slice(0, 6).join(',  ')}{info.fileDaCopiare.length > 6 ? `  e altri ${info.fileDaCopiare.length - 6}` : ''}</span>{:else}<span class="secondario">{info.haWorktreeInclude ? 'Nessun file trovato' : 'Nessuno'}</span>{/if}
              <p class="nota">Sono quelli elencati in .worktreeinclude: non stanno nel repository, quindi un worktree nuovo non li avrebbe.</p>
            </div>
          </div>
          <div class="campo"><label for="imp-comando">Comando di preparazione</label>
            <div><input id="imp-comando" class="mono" placeholder="es. npm ci" bind:value={d.comandoPreparazione} oninput={() => salva(800)} maxlength="500" />
              <p class="nota">Eseguito in PowerShell in ogni worktree nuovo, prima di avviare l’agente.</p></div>
          </div>
        {/if}
      </section>
    </div>

    <div class="colonna">
      <section class="scheda">
        <h3>Note del progetto</h3>
        <textarea rows="6" aria-label="Note del progetto" bind:value={d.note} oninput={() => salva(800)} maxlength="4000"></textarea>
        <p class="nota">Restano in AI Lab: gli agenti non le leggono. Le istruzioni per gli agenti stanno nei loro file, che vedi in Harness.</p>
      </section>
      <section class="scheda">
        <h3>Opzioni di Claude</h3>
        <p class="nota">Variabili d'ambiente per le sessioni di Claude Code di questo progetto: cambiano quelle di AI Lab, e ogni sessione può cambiarle ancora.</p>
        <button class="btn" onclick={() => (ui.dialogo = { tipo: 'ambiente', livello: { tipo: 'progetto', id: progetto.id }, nome: progetto.nome })}>Opzioni di Claude…</button>
      </section>
      <section class="scheda">
        <h3>Dove stanno</h3>
        <p>In AI Lab, su questo PC. Nel repository non viene scritto nulla.</p>
      </section>
      <section class="scheda">
        <h3>Togliere il progetto</h3>
        <p class="nota">AI Lab dimentica il progetto e le sue sessioni salvate. Cartella, worktree e conversazioni degli agenti restano dove sono.</p>
        <button class="btn pericolo" onclick={() => (ui.dialogo = { tipo: 'togli-progetto', idProgetto: progetto.id })}>Togli dall’elenco…</button>
      </section>
    </div>
  </div>
{:else if !errore}
  <p class="secondario">Lettura…</p>
{/if}

<style>
  .intesta { display: flex; align-items: baseline; gap: 12px; }
  h2 { margin: 0; font-size: 16px; font-weight: 600; }
  .intesta p { margin: 0; }
  .spazio { flex: 1; }
  .piccolo { font-size: 12px; }
  .errore { color: var(--red); margin: 8px 0 0; }
  .due { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 16px; margin-top: 16px; align-items: start; }
  .colonna { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
  .scheda { padding: 12px 16px 16px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); }
  .scheda p { margin: 0; }
  h3 { margin: 0 0 12px; font-size: 12px; font-weight: 600; color: var(--text2); }
  .campo { display: grid; grid-template-columns: 200px minmax(0, 1fr); gap: 12px; align-items: start; margin-top: 10px; }
  .campo > label, .etichetta { padding-top: 4px; }
  .campo input:not([type]), .campo input.mono, .campo select { width: 100%; max-width: 320px; }
  .riga { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .mono { font-family: var(--mono); font-size: 13px; overflow-wrap: anywhere; padding-top: 4px; display: inline-block; }
  input.mono { padding-top: 0; }
  .nota { margin: 4px 0 0; font-size: 12px; color: var(--text2); display: block; }
  .scelte { display: flex; flex-direction: column; gap: 10px; padding-top: 4px; }
  .scelte label { display: flex; gap: 8px; align-items: flex-start; cursor: pointer; }
  .scelte label > span { display: flex; flex-direction: column; }
  .scelte input { margin-top: 3px; }
  .spento { opacity: .5; cursor: default; }
  textarea { width: 100%; box-sizing: border-box; resize: vertical; padding: 6px 8px; border: 1px solid var(--ctl); border-radius: 6px; background: var(--bg); color: var(--text); font: inherit; }
  .pericolo { margin-top: 12px; border-color: var(--red); color: var(--red); background: transparent; }
  .pericolo:hover { background: rgba(242, 123, 130, .1); }
</style>
