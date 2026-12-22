<script lang="ts">
  import type { DatiImpostazioniDto, ImpostazioniDto, ProgettoDto } from '../../../presentation/contracts/api';
  import SceltaModello from '../SceltaModello.svelte';
  import { AGENTI, ui } from '../../stato.svelte';
  import { t } from '../../i18n.svelte';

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
  <h2>{t('progetto:sezioni.impostazioni')}</h2>
  <p class="secondario">{t('progetto:impostazioni.descrizione')}</p>
  <span class="spazio"></span>
  <span class="secondario piccolo" role="status">{stato === 'salvataggio' ? t('progetto:impostazioni.salvataggio') : stato === 'salvato' ? t('progetto:impostazioni.salvato') : ''}</span>
</div>
{#if errore}<p class="errore" role="alert">{errore}</p>{/if}

{#if info}
  <div class="due">
    <div class="colonna">
      <section class="scheda">
        <h3>{t('progetto:impostazioni.progetto.titolo')}</h3>
        <div class="campo"><label for="imp-nome">{t('progetto:impostazioni.progetto.nome')}</label><input id="imp-nome" bind:value={d.nome} oninput={() => salva(600)} maxlength="80" /></div>
        <div class="campo"><span class="etichetta">{t('progetto:impostazioni.progetto.cartella')}</span><div class="riga"><span class="mono">{progetto.cartella}</span><button class="btn" onclick={apriCartella}>{t('progetto:generale.mostraNellaCartella')}</button></div></div>
        {#if progetto.haGit}
          <div class="campo"><span class="etichetta">{t('progetto:impostazioni.progetto.ramoBase')}</span><div><span class="mono">{info.ramoBase ?? t('progetto:impostazioni.progetto.nonTrovato')}</span><p class="nota">{t('progetto:impostazioni.progetto.notaRamoBase')}</p></div></div>
        {:else}
          <div class="campo"><span class="etichetta">Git</span><p class="nota">{t('progetto:impostazioni.progetto.senzaGit')}</p></div>
        {/if}
      </section>

      <section class="scheda">
        <h3>{t('progetto:generale.nuoveSessioni')}</h3>
        <div class="campo"><label for="imp-agente">{t('progetto:impostazioni.sessioni.agente')}</label>
          <select id="imp-agente" bind:value={d.agentePredefinito} onchange={() => { d.modello = ''; salva(); }}>
            {#each AGENTI as a (a.id)}<option value={a.id}>{a.nome}</option>{/each}
          </select>
        </div>
        {#if d.agentePredefinito !== 'shell'}
          <div class="campo"><label for="imp-modello">{t('progetto:impostazioni.sessioni.modello')}</label>
            <div>{#key d.agentePredefinito}<SceltaModello id="imp-modello" agente={d.agentePredefinito} bind:valore={d.modello} predefinito={t('progetto:impostazioni.sessioni.modelloPredefinito')} cambiato={() => salva(800)} />{/key}
              <p class="nota">{t('progetto:impostazioni.sessioni.notaModello', { opzione: d.agentePredefinito === 'claude' ? '--model' : '-m' })}</p></div>
          </div>
        {/if}
        <div class="campo"><span class="etichetta">{t('progetto:impostazioni.sessioni.doveLavorano')}</span>
          <div class="scelte" role="radiogroup" aria-label={t('progetto:impostazioni.sessioni.doveLavoranoEtichetta')}>
            <label class:spento={!progetto.haGit}><input type="radio" name="dove" value="worktree" bind:group={d.doveLavorano} disabled={!progetto.haGit} onchange={() => salva()} /><span><span>{t('progetto:impostazioni.sessioni.inWorktree')}</span><span class="nota">{t('progetto:impostazioni.sessioni.inWorktreeNota')}</span></span></label>
            <label><input type="radio" name="dove" value="principale" bind:group={d.doveLavorano} onchange={() => salva()} /><span><span>{t('progetto:impostazioni.sessioni.inPrincipale')}</span><span class="nota">{t('progetto:impostazioni.sessioni.inPrincipaleNota')}</span></span></label>
          </div>
        </div>
        {#if progetto.haGit}
          <div class="campo"><span class="etichetta">{t('progetto:impostazioni.sessioni.cartellaWorktree')}</span><span class="mono">{info.cartellaWorktree}</span></div>
          <div class="campo"><span class="etichetta">{t('progetto:impostazioni.sessioni.fileDaCopiare')}</span>
            <div>
              {#if info.fileDaCopiare.length}<span class="mono">{info.fileDaCopiare.slice(0, 6).join(',  ')}{info.fileDaCopiare.length > 6 ? `  ${t('progetto:generale.altri', { count: info.fileDaCopiare.length - 6 })}` : ''}</span>{:else}<span class="secondario">{info.haWorktreeInclude ? t('progetto:impostazioni.sessioni.nessunFileTrovato') : t('progetto:impostazioni.sessioni.nessuno')}</span>{/if}
              <p class="nota">{t('progetto:impostazioni.sessioni.notaFileDaCopiare', { file: '.worktreeinclude' })}</p>
            </div>
          </div>
          <div class="campo"><label for="imp-comando">{t('progetto:impostazioni.sessioni.comandoPreparazione')}</label>
            <div><input id="imp-comando" class="mono" placeholder={t('progetto:impostazioni.sessioni.esempioComando', { comando: 'npm ci' })} bind:value={d.comandoPreparazione} oninput={() => salva(800)} maxlength="500" />
              <p class="nota">{t('progetto:impostazioni.sessioni.notaComando')}</p></div>
          </div>
        {/if}
      </section>
    </div>

    <div class="colonna">
      <section class="scheda">
        <h3>{t('progetto:impostazioni.note.titolo')}</h3>
        <textarea rows="6" aria-label={t('progetto:impostazioni.note.titolo')} bind:value={d.note} oninput={() => salva(800)} maxlength="4000"></textarea>
        <p class="nota">{t('progetto:impostazioni.note.nota')}</p>
      </section>
      <section class="scheda">
        <h3>{t('progetto:impostazioni.claude.titolo')}</h3>
        <p class="nota">{t('progetto:impostazioni.claude.nota')}</p>
        <button class="btn" onclick={() => (ui.dialogo = { tipo: 'ambiente', livello: { tipo: 'progetto', id: progetto.id }, nome: progetto.nome })}>{t('progetto:impostazioni.claude.pulsante')}</button>
      </section>
      <section class="scheda">
        <h3>{t('progetto:impostazioni.doveStanno.titolo')}</h3>
        <p>{t('progetto:impostazioni.doveStanno.testo')}</p>
      </section>
      <section class="scheda">
        <h3>{t('progetto:impostazioni.togli.titolo')}</h3>
        <p class="nota">{t('progetto:impostazioni.togli.nota')}</p>
        <button class="btn pericolo" onclick={() => (ui.dialogo = { tipo: 'togli-progetto', idProgetto: progetto.id })}>{t('progetto:impostazioni.togli.pulsante')}</button>
      </section>
    </div>
  </div>
{:else if !errore}
  <p class="secondario">{t('progetto:generale.lettura')}</p>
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
  h3 { margin: 0 0 12px; font-size: 13px; font-weight: 600; color: var(--text2); }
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
  .pericolo:hover { background: color-mix(in srgb, var(--red) 10%, transparent); }
</style>
