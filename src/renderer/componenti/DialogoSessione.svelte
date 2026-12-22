<script lang="ts">
  import { untrack } from 'svelte';
  import Dialogo from './Dialogo.svelte';
  import SceltaModello from './SceltaModello.svelte';
  import SceltaPartenza, { dalRemoto, leggiPartenza } from './SceltaPartenza.svelte';
  import Icona from './Icona.svelte';
  import TesseraAgente from './TesseraAgente.svelte';
  import { AGENTI, aggiornaSessione, apri, caricaCopie, ui } from '../stato.svelte';
  import { t } from '../i18n.svelte';

  let { idProgetto: idIniziale, cartella: cartellaIniziale = '', partiDa: partenzaChiesta }: { idProgetto: string; cartella?: string; partiDa?: { ramo: string; daRemoto: boolean } | undefined } = $props();
  const SEP = String.fromCharCode(92);
  // Il progetto parte da quello indicato; la select lo deve già trovare al primo disegno, o sceglierebbe il primo.
  // Fissati all'apertura: la lettura dei rami può finire a dialogo già chiuso, quando le prop non ci sono più.
  const ramoIniziale = untrack(() => partenzaChiesta), progettoIniziale = untrack(() => idIniziale);
  let idProgetto = $state(progettoIniziale);
  let nome = $state('');
  let agente = $state('claude');
  let dove = $state<'nuovo' | 'esistente' | 'principale'>('principale');
  let esistente = $state('');
  let sotto = $state('');
  let modello = $state('');
  let argomenti = $state('');
  let fase = $state<'' | 'worktree' | 'sessione'>('');
  let errore = $state('');
  let erroreSotto = $state('');
  let avvisoPrep = $state('');
  let avvisoRemoto = $state('');
  /** Da quale ramo nasce il worktree nuovo: si parte dal ramo di base, com'è in locale. */
  let partiDa = $state('');
  let datiRami = $state<import('../../presentation/contracts/api').ImpostazioniDto | null>(null);
  $effect(() => {
    const id = idProgetto;
    datiRami = null; partiDa = '';
    if (!ui.progetti.find((p) => p.id === id)?.haGit) return;
    void window.ade.progetti.impostazioni(id).then((r) => {
      if (!r.ok || id !== idProgetto) return;
      const b = r.valore.ramoBase ?? '';
      // Senza un ramo di base riconoscibile si parte da dove sta la cartella principale.
      const qui = (ui.copie[id] ?? []).find((c) => c.principale)?.ramo ?? '';
      if (ramoIniziale && id === progettoIniziale) partiDa = ramoIniziale.daRemoto ? dalRemoto(ramoIniziale.ramo) : ramoIniziale.ramo;
      else partiDa = r.valore.rami.includes(b) ? b : r.valore.soloRemoti.includes(b) ? dalRemoto(b) : r.valore.rami.includes(qui) ? qui : (r.valore.rami[0] ?? '');
      datiRami = r.valore;
    });
  });
  const partenza = $derived(leggiPartenza(partiDa));
  let campoSotto = $state<HTMLInputElement>();
  let campoNome = $state<HTMLInputElement>();

  const progetto = $derived(ui.progetti.find((p) => p.id === idProgetto));
  /** Senza nome, una sessione Claude Code in chat prende quello del primo messaggio (un worktree nuovo il nome lo usa per il ramo). */
  const nomeAutomatico = $derived(agente === 'claude' && ui.preferenze?.interfacciaClaude === 'chat' && dove !== 'nuovo');
  const copie = $derived(ui.copie[idProgetto] ?? []);
  const principale = $derived(copie.find((c) => c.principale));
  const altreCopie = $derived(copie.filter((c) => !c.principale));
  const sessioniIn = (percorso: string) => ui.sessioni.filter((s) => s.idProgetto === idProgetto && (s.cartella.toLowerCase() === percorso.toLowerCase() || s.cartella.toLowerCase().startsWith(percorso.toLowerCase() + SEP)));
  const slug = $derived(nome.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/-+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 60));

  // Valori iniziali: dalle impostazioni del progetto, o dalla copia da cui si è partiti.
  let iniziato = '';
  $effect.pre(() => {
    const chiave = idIniziale + '|' + cartellaIniziale;
    if (iniziato === chiave) return;
    iniziato = chiave;
    idProgetto = idIniziale;
    applicaProgetto();
    if (ramoIniziale) dove = 'nuovo';
    if (cartellaIniziale) {
      const c = (ui.copie[idIniziale] ?? []).find((x) => x.percorso.toLowerCase() === cartellaIniziale.toLowerCase());
      if (c && !c.principale) { dove = 'esistente'; esistente = c.percorso; } else dove = 'principale';
    }
  });
  function applicaProgetto() {
    const p = ui.progetti.find((x) => x.id === idProgetto);
    if (!p) return;
    agente = disponibile(p.agentePredefinito) ? p.agentePredefinito : (AGENTI.find((a) => disponibile(a.id))?.id ?? 'shell');
    modello = '';
    dove = p.haGit && p.doveLavorano === 'worktree' ? 'nuovo' : 'principale';
    esistente = (ui.copie[p.id] ?? []).find((c) => !c.principale)?.percorso ?? '';
  }
  function disponibile(id: string): boolean {
    const a = ui.agenti;
    if (!a) return true;
    return id === 'claude' ? !!a.claude : id === 'codex' ? !!a.codex : !!a.shell;
  }
  const base = $derived(dove === 'principale' ? (principale?.percorso ?? progetto?.cartella ?? '') : dove === 'esistente' ? esistente : progetto ? `${progetto.cartella}.worktrees${SEP}${slug || t('sessioni:nuova.segnapostoSlug')}` : '');
  const sottoPulita = $derived(sotto.trim().split(/[\\/]+/).filter(Boolean).join(SEP));
  const cartellaFinale = $derived(sottoPulita ? base + SEP + sottoPulita : base);
  const modelloProgetto = $derived(progetto && progetto.agentePredefinito === agente ? progetto.modello : '');
  const modelloEffettivo = $derived(agente === 'shell' ? '' : modello.trim() || modelloProgetto);
  const comando = $derived(agente === 'claude' ? ['claude', modelloEffettivo ? `--model ${modelloEffettivo}` : '', argomenti.trim()].filter(Boolean).join(' ')
    : agente === 'codex' ? ['codex', modelloEffettivo ? `-m ${modelloEffettivo}` : '', argomenti.trim()].filter(Boolean).join(' ')
    : ['powershell -NoLogo', argomenti.trim()].filter(Boolean).join(' '));

  const chiudi = () => (ui.dialogo = null);
  async function sfoglia() {
    const c = await window.ade.sistema.scegliCartella();
    if (!c) return;
    const b = base.toLowerCase();
    if (c.toLowerCase() === b) sotto = '';
    else if (c.toLowerCase().startsWith(b + SEP)) sotto = c.slice(base.length + 1);
    else { erroreSotto = dove === 'principale' ? t('sessioni:nuova.errore.fuoriProgetto', { cartella: c }) : t('sessioni:nuova.errore.fuoriCopia', { cartella: c }); campoSotto?.focus(); return; }
    erroreSotto = '';
  }

  async function salva(avvia: boolean) {
    errore = ''; erroreSotto = ''; avvisoPrep = ''; avvisoRemoto = '';
    if (!nome.trim() && !nomeAutomatico) { errore = t('sessioni:nuova.errore.nome'); campoNome?.focus(); return; }
    if (dove === 'nuovo' && !slug) { errore = t('sessioni:nuova.errore.slug'); campoNome?.focus(); return; }
    let cartella = dove === 'principale' && !sottoPulita ? '' : cartellaFinale;
    if (dove === 'nuovo') {
      fase = 'worktree';
      const w = await window.ade.versioni.creaWorktree(idProgetto, slug, '', partenza.ramo, true, undefined, partenza.daRemoto);
      if (!w.ok) { fase = ''; errore = w.errore.messaggio + (w.errore.descrizione ? ' ' + w.errore.descrizione : ''); return; }
      avvisoPrep = w.valore.avvisoPreparazione ?? ''; avvisoRemoto = w.valore.avvisoRemoto ?? '';
      cartella = sottoPulita ? w.valore.percorso + SEP + sottoPulita : w.valore.percorso;
      dove = 'esistente'; esistente = w.valore.percorso;
      await caricaCopie();
    }
    fase = 'sessione';
    const automatico = !nome.trim();
    const r = await window.ade.sessioni.crea(idProgetto, automatico ? t('sessioni:nuova.nomeProvvisorio') : nome, agente, cartella, modello.trim() ? modello.trim() : undefined, argomenti, automatico);
    fase = '';
    if (!r.ok) {
      if (r.errore.codice === 'SES_005') { erroreSotto = progetto ? t('sessioni:nuova.errore.cartellaInesistente', { progetto: progetto.nome }) : t('sessioni:nuova.errore.cartellaInesistenteQui'); campoSotto?.focus(); }
      else errore = r.errore.messaggio + (r.errore.descrizione ? ' ' + r.errore.descrizione : '');
      return;
    }
    aggiornaSessione(r.valore);
    if (avvia) ui.daAvviare[r.valore.id] = true;
    apri(r.valore.id);
    void caricaCopie();
    if (!avvisoPrep && !avvisoRemoto) chiudi();
  }
</script>

<Dialogo titolo={t('sessioni:nuova.titolo')} {chiudi} largo>
  <form class="griglia" class:esito={!!avvisoPrep || !!avvisoRemoto} onsubmit={(e) => { e.preventDefault(); void salva(true); }}>
    <label for="ns-progetto">{t('sessioni:nuova.progetto')}</label>
    <div>
      <div class="con-icona"><Icona nome="strati" /><select id="ns-progetto" onchange={(e) => { idProgetto = e.currentTarget.value; applicaProgetto(); }}>{#each ui.progetti as p (p.id)}<option value={p.id} selected={p.id === idProgetto}>{p.nome}</option>{/each}</select></div>
      <p class="nota">{t('sessioni:nuova.notaProgetto')}</p>
    </div>

    <label for="ns-nome">{t('sessioni:nuova.nome')}</label>
    <input id="ns-nome" bind:this={campoNome} bind:value={nome} placeholder={nomeAutomatico ? t('sessioni:nuova.segnapostoNomeAutomatico') : t('sessioni:nuova.segnapostoNome')} maxlength="80" />

    <span class="etichetta">{t('sessioni:nuova.agente')}</span>
    <div class="agenti" role="radiogroup" aria-label={t('sessioni:nuova.agente')}>
      {#each AGENTI as a (a.id)}
        {@const ok = disponibile(a.id)}
        <label class="agente" class:sel={agente === a.id} class:spento={!ok}>
          <input type="radio" name="ns-agente" value={a.id} bind:group={agente} disabled={!ok} onchange={() => (modello = '')} />
          <TesseraAgente id={a.id} />
          <span class="forte">{a.nome}</span>
          <span class="secondario piccolo">{ok ? t(`sessioni:nuova.trovato.${a.id}`) : t('sessioni:nuova.nonTrovato')}</span>
        </label>
      {/each}
    </div>

    {#if progetto?.haGit}
      <span class="etichetta">{t('sessioni:nuova.dove')}</span>
      <div class="scelte" role="radiogroup" aria-label={t('sessioni:nuova.dove')}>
        <label><input type="radio" name="ns-dove" value="nuovo" bind:group={dove} /><span><span>{t('sessioni:nuova.nuovoWorktree')}</span><span class="nota">{t('sessioni:nuova.nuovoWorktreeNota')}</span>
          {#if dove === 'nuovo'}<span class="partenza"><span>{t('git:worktree.partiDa')}</span><SceltaPartenza dati={datiRami} bind:valore={partiDa} etichetta={t('git:worktree.partiDa')} /></span>{/if}
        </span></label>
        <label class:spento={altreCopie.length === 0}><input type="radio" name="ns-dove" value="esistente" bind:group={dove} disabled={altreCopie.length === 0} /><span>
          <span>{t('sessioni:nuova.esistente')}</span>
          {#if altreCopie.length === 0}<span class="nota">{t('sessioni:nuova.nessuno')}</span>
          {:else if dove === 'esistente'}
            {@const accanto = sessioniIn(esistente)}
            <select aria-label={t('sessioni:nuova.worktreeAria')} bind:value={esistente}>{#each altreCopie as c (c.percorso)}<option value={c.percorso}>{c.nome} · {c.ramo}</option>{/each}</select>
            <span class="nota">{accanto.length ? t('sessioni:nuova.accanto', { elenco: accanto.map((s) => t('sessioni:nuova.nomeTraVirgolette', { nome: s.nome })).join(', ') }) : t('sessioni:nuova.nessunAltra')}</span>
          {:else}<span class="nota">{altreCopie.map((c) => t('sessioni:nuova.copiaRamo', { nome: c.nome, ramo: c.ramo })).join(' · ')}</span>{/if}
        </span></label>
        <label><input type="radio" name="ns-dove" value="principale" bind:group={dove} /><span><span>{t('sessioni:nuova.principale')}</span>
          {#if principale}{@const k = sessioniIn(principale.percorso).length}<span class="nota">{k ? t('sessioni:nuova.principaleCondivisa', { ramo: principale.ramo, count: k }) : t('sessioni:nuova.principaleRamo', { ramo: principale.ramo })}</span>{/if}
        </span></label>
      </div>
    {/if}

    <label for="ns-sotto">{t('sessioni:nuova.sottocartella')}</label>
    <div>
      <div class="riga"><input id="ns-sotto" class="mono" class:sbagliato={!!erroreSotto} bind:this={campoSotto} bind:value={sotto} aria-invalid={!!erroreSotto} aria-describedby="ns-sotto-nota" /><button type="button" class="btn" onclick={sfoglia}>{t('dialoghi:sfoglia')}</button></div>
      {#if erroreSotto}<p class="errore-campo" id="ns-sotto-nota" role="alert"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M8 2 14.5 13.5h-13z" stroke-linejoin="round"/><path d="M8 6.5v3.25M8 11.5v.25" stroke-linecap="round"/></svg>{erroreSotto}</p>
      {:else}<p class="nota" id="ns-sotto-nota">{t('sessioni:nuova.sottoNota')}</p>{/if}
    </div>

    {#if agente !== 'shell'}
      <label for="ns-modello">{t('sessioni:nuova.modello')}</label>
      {#key agente}<SceltaModello id="ns-modello" {agente} bind:valore={modello} predefinito={modelloProgetto ? t('sessioni:nuova.predefinitoModello', { modello: modelloProgetto }) : t('sessioni:nuova.predefinitoAgente')} />{/key}
    {/if}

    <label for="ns-arg">{t('sessioni:nuova.argomenti')}</label>
    <input id="ns-arg" class="mono" bind:value={argomenti} placeholder={t('sessioni:nuova.segnapostoArgomenti')} maxlength="300" />

    <span class="etichetta">{t('sessioni:nuova.eseguito')}</span>
    <div>
      <span class="mono forte">{comando}</span>
      <p class="nota">{dove !== 'nuovo' ? t('sessioni:nuova.in', { cartella: cartellaFinale })
        : progetto?.comandoPreparazione ? t('sessioni:nuova.inNuovoPrep', { partenza: partenza.ramo || '…', cartella: cartellaFinale, ramo: `ade/${slug || t('sessioni:nuova.segnapostoSlug')}`, comando: progetto.comandoPreparazione })
        : t('sessioni:nuova.inNuovo', { partenza: partenza.ramo || '…', cartella: cartellaFinale, ramo: `ade/${slug || t('sessioni:nuova.segnapostoSlug')}` })}</p>
    </div>

    {#if errore}<p class="errore" role="alert">{errore}</p>{/if}
    {#if avvisoRemoto}<div class="avviso" role="alert"><p class="forte">{t('git:worktree.creatoDaLocale')}</p><pre>{avvisoRemoto}</pre></div>{/if}
    {#if avvisoPrep}<div class="avviso" role="alert"><p class="forte">{t('sessioni:nuova.prepFallita')}</p><pre>{avvisoPrep}</pre></div>{/if}
    <div class="azioni">
      {#if avvisoPrep || avvisoRemoto}
        <button type="button" class="btn primario" onclick={chiudi}>{t('sessioni:nuova.hoCapito')}</button>
      {:else}
        <span class="secondario piccolo" role="status">{fase === 'worktree' ? (partenza.daRemoto ? t('git:worktree.attesa.remoto') : progetto?.comandoPreparazione ? t('sessioni:nuova.fase.worktreePrep') : t('sessioni:nuova.fase.worktree')) : fase === 'sessione' ? t('sessioni:nuova.fase.sessione') : ''}</span>
        <button type="submit" class="btn primario" disabled={!!fase}>{t('sessioni:nuova.salvaEAvvia')}</button>
        <button type="button" class="btn" disabled={!!fase} onclick={() => salva(false)}>{t('sessioni:nuova.salva')}</button>
        <button type="button" class="btn" onclick={chiudi}>{t('dialoghi:annulla')}</button>
      {/if}
    </div>
  </form>
</Dialogo>

<style>
  .griglia.esito > :not(.avviso):not(.azioni) { display: none; }
  .griglia { display: grid; grid-template-columns: 160px minmax(0, 1fr); gap: 12px 16px; align-items: start; }
  .griglia > label, .etichetta { padding-top: 5px; }
  .griglia input:not([type]), .griglia select { width: 100%; box-sizing: border-box; }
  .con-icona { display: flex; align-items: center; gap: 8px; padding-left: 8px; border: 1px solid var(--ctl); border-radius: 4px; }
  .con-icona select { border: 0; background-color: transparent; }
  .nota { margin: 4px 0 0; font-size: 12px; color: var(--text2); display: block; overflow-wrap: anywhere; }
  .piccolo { font-size: 12px; }
  .forte { font-weight: 600; }
  .mono { font-family: var(--mono); }
  .agenti { border: 1px solid var(--ctl); border-radius: 6px; padding: 4px; display: flex; flex-direction: column; gap: 2px; }
  .agente { display: grid; grid-template-columns: 18px 20px 110px minmax(0, 1fr); align-items: center; gap: 10px; padding: 8px 10px; border-radius: 4px; cursor: pointer; }
  .agente.sel { background: var(--sel); }
  .agente:not(.sel):not(.spento):hover { background: var(--hover); }
  .spento { opacity: .55; cursor: default; }
  .scelte { display: flex; flex-direction: column; gap: 10px; padding-top: 4px; }
  .scelte label { display: flex; gap: 8px; align-items: flex-start; cursor: pointer; }
  .scelte label > span { display: flex; flex-direction: column; gap: 4px; min-width: 0; flex: 1; }
  .scelte input { margin-top: 3px; }
  .partenza { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 8px; }
  .riga { display: flex; gap: 8px; }
  .riga input { flex: 1; }
  .sbagliato { border-color: var(--red) !important; }
  .errore-campo { display: flex; gap: 8px; align-items: flex-start; margin: 6px 0 0; color: var(--text); }
  .errore-campo svg { color: var(--red); flex: none; margin-top: 1px; }
  .errore { grid-column: 1 / -1; color: var(--red); margin: 0; }
  .avviso { grid-column: 1 / -1; padding: 8px 12px; border-radius: 6px; background: var(--fondo-avviso); }
  .avviso p { margin: 0 0 6px; }
  .avviso pre { margin: 0; white-space: pre-wrap; font: 12px/18px var(--mono); max-height: 140px; overflow: auto; }
  .azioni { grid-column: 1 / -1; display: flex; justify-content: flex-end; align-items: center; gap: 8px; margin-top: 4px; }
  .azioni [role='status'] { margin-right: auto; }
</style>
