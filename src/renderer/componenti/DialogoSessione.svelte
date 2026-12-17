<script lang="ts">
  import { untrack } from 'svelte';
  import Dialogo from './Dialogo.svelte';
  import SceltaModello from './SceltaModello.svelte';
  import Icona from './Icona.svelte';
  import { AGENTI, aggiornaSessione, apri, caricaCopie, ui } from '../stato.svelte';

  let { idProgetto: idIniziale, cartella: cartellaIniziale = '' }: { idProgetto: string; cartella?: string } = $props();
  const SEP = String.fromCharCode(92);
  // Il progetto parte da quello indicato; la select lo deve già trovare al primo disegno, o sceglierebbe il primo.
  let idProgetto = $state(untrack(() => idIniziale));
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
  let campoSotto = $state<HTMLInputElement>();
  let campoNome = $state<HTMLInputElement>();

  const progetto = $derived(ui.progetti.find((p) => p.id === idProgetto));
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
  const NOTE: Record<string, string> = { claude: 'riporta stato, token e contesto', codex: 'riporta se è acceso; token non ancora letti', shell: 'solo terminale, senza report' };

  const base = $derived(dove === 'principale' ? (principale?.percorso ?? progetto?.cartella ?? '') : dove === 'esistente' ? esistente : progetto ? `${progetto.cartella}.worktrees${SEP}${slug || '<nome>'}` : '');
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
    else { erroreSotto = `«${c}» non è dentro ${dove === 'principale' ? 'la cartella del progetto' : 'questa copia di lavoro'}.`; campoSotto?.focus(); return; }
    erroreSotto = '';
  }

  async function salva(avvia: boolean) {
    errore = ''; erroreSotto = ''; avvisoPrep = '';
    if (!nome.trim()) { errore = 'Dai un nome alla sessione.'; campoNome?.focus(); return; }
    if (dove === 'nuovo' && !slug) { errore = 'Dal nome non si ricava un nome di worktree valido: usa lettere o cifre.'; campoNome?.focus(); return; }
    let cartella = dove === 'principale' && !sottoPulita ? '' : cartellaFinale;
    if (dove === 'nuovo') {
      fase = 'worktree';
      const w = await window.ade.versioni.creaWorktree(idProgetto, slug, '');
      if (!w.ok) { fase = ''; errore = w.errore.messaggio + (w.errore.descrizione ? ' ' + w.errore.descrizione : ''); return; }
      if (w.valore.avvisoPreparazione) avvisoPrep = w.valore.avvisoPreparazione;
      cartella = sottoPulita ? w.valore.percorso + SEP + sottoPulita : w.valore.percorso;
      dove = 'esistente'; esistente = w.valore.percorso;
      await caricaCopie();
    }
    fase = 'sessione';
    const r = await window.ade.sessioni.crea(idProgetto, nome, agente, cartella, modello.trim() ? modello.trim() : undefined, argomenti);
    fase = '';
    if (!r.ok) {
      if (r.errore.codice === 'SES_005') { erroreSotto = `In ${progetto?.nome ?? 'questo progetto'} questa cartella non esiste. Correggi il nome o scegline una con «Sfoglia…».`; campoSotto?.focus(); }
      else errore = r.errore.messaggio + (r.errore.descrizione ? ' ' + r.errore.descrizione : '');
      return;
    }
    aggiornaSessione(r.valore);
    if (avvia) ui.daAvviare[r.valore.id] = true;
    apri(r.valore.id);
    void caricaCopie();
    if (!avvisoPrep) chiudi();
  }
</script>

<Dialogo titolo="Nuova sessione" {chiudi} largo>
  <form class="griglia" class:esito={!!avvisoPrep} onsubmit={(e) => { e.preventDefault(); void salva(true); }}>
    <label for="ns-progetto">Progetto</label>
    <div>
      <div class="con-icona"><Icona nome="strati" /><select id="ns-progetto" onchange={(e) => { idProgetto = e.currentTarget.value; applicaProgetto(); }}>{#each ui.progetti as p (p.id)}<option value={p.id} selected={p.id === idProgetto}>{p.nome}</option>{/each}</select></div>
      <p class="nota">Agente, modello e dove lavora partono dalle impostazioni del progetto.</p>
    </div>

    <label for="ns-nome">Nome</label>
    <input id="ns-nome" bind:this={campoNome} bind:value={nome} placeholder="es. area Ordini" maxlength="80" />

    <span class="etichetta">Agente</span>
    <div class="agenti" role="radiogroup" aria-label="Agente">
      {#each AGENTI as a (a.id)}
        {@const ok = disponibile(a.id)}
        <label class="agente" class:sel={agente === a.id} class:spento={!ok}>
          <input type="radio" name="ns-agente" value={a.id} bind:group={agente} disabled={!ok} onchange={() => (modello = '')} />
          <span class="tessera" style="background: {a.colore}">{a.lettera}</span>
          <span class="forte">{a.nome}</span>
          <span class="secondario piccolo">{ok ? `Trovato · ${NOTE[a.id]}` : 'Non trovato nel PATH: installalo o aggiungilo al PATH'}</span>
        </label>
      {/each}
    </div>

    {#if progetto?.haGit}
      <span class="etichetta">Dove lavora</span>
      <div class="scelte" role="radiogroup" aria-label="Dove lavora">
        <label><input type="radio" name="ns-dove" value="nuovo" bind:group={dove} /><span><span>In un worktree dedicato (consigliato)</span><span class="nota">Copia di lavoro e ramo propri: le modifiche non si mescolano con quelle delle altre sessioni.</span></span></label>
        <label class:spento={altreCopie.length === 0}><input type="radio" name="ns-dove" value="esistente" bind:group={dove} disabled={altreCopie.length === 0} /><span>
          <span>In un worktree che esiste già</span>
          {#if altreCopie.length === 0}<span class="nota">Nessuno, per ora.</span>
          {:else if dove === 'esistente'}
            {@const accanto = sessioniIn(esistente)}
            <select aria-label="Worktree" bind:value={esistente}>{#each altreCopie as c (c.percorso)}<option value={c.percorso}>{c.nome} · {c.ramo}</option>{/each}</select>
            <span class="nota">{accanto.length ? `accanto a ${accanto.map((s) => `«${s.nome}»`).join(', ')}` : 'Nessun’altra sessione ci lavora.'}</span>
          {:else}<span class="nota">{altreCopie.map((c) => `${c.nome}, sul ramo ${c.ramo}`).join(' · ')}</span>{/if}
        </span></label>
        <label><input type="radio" name="ns-dove" value="principale" bind:group={dove} /><span><span>Nella cartella principale</span>
          {#if principale}<span class="nota">Sul ramo {principale.ramo}{sessioniIn(principale.percorso).length ? `: condivide file, ramo e commit con ${sessioniIn(principale.percorso).length === 1 ? 'un’altra sessione' : `le altre ${sessioniIn(principale.percorso).length} sessioni`}` : ''}.</span>{/if}
        </span></label>
      </div>
    {/if}

    <label for="ns-sotto">Sottocartella</label>
    <div>
      <div class="riga"><input id="ns-sotto" class="mono" class:sbagliato={!!erroreSotto} bind:this={campoSotto} bind:value={sotto} aria-invalid={!!erroreSotto} aria-describedby="ns-sotto-nota" /><button type="button" class="btn" onclick={sfoglia}>Sfoglia…</button></div>
      {#if erroreSotto}<p class="errore-campo" id="ns-sotto-nota" role="alert"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M8 2 14.5 13.5h-13z" stroke-linejoin="round"/><path d="M8 6.5v3.25M8 11.5v.25" stroke-linecap="round"/></svg>{erroreSotto}</p>
      {:else}<p class="nota" id="ns-sotto-nota">Facoltativa, dentro il progetto: l’agente parte da lì. Vuota, parte dalla radice.</p>{/if}
    </div>

    {#if agente !== 'shell'}
      <label for="ns-modello">Modello</label>
      {#key agente}<SceltaModello id="ns-modello" {agente} bind:valore={modello} predefinito={modelloProgetto ? `Predefinito del progetto: ${modelloProgetto}` : 'Predefinito del progetto: quello dell’agente'} />{/key}
    {/if}

    <label for="ns-arg">Argomenti di avvio</label>
    <input id="ns-arg" class="mono" bind:value={argomenti} placeholder="facoltativi" maxlength="300" />

    <span class="etichetta">Verrà eseguito</span>
    <div>
      <span class="mono forte">{comando}</span>
      <p class="nota">in {cartellaFinale}{dove === 'nuovo' ? ` — AI Lab crea il worktree sul nuovo ramo ade/${slug || '<nome>'}${progetto?.comandoPreparazione ? ` ed esegue «${progetto.comandoPreparazione}»` : ''}` : ''}</p>
    </div>

    {#if errore}<p class="errore" role="alert">{errore}</p>{/if}
    {#if avvisoPrep}<div class="avviso" role="alert"><p class="forte">La sessione è creata, ma la preparazione del worktree non è riuscita.</p><pre>{avvisoPrep}</pre></div>{/if}
    <div class="azioni">
      {#if avvisoPrep}
        <button type="button" class="btn primario" onclick={chiudi}>Ho capito</button>
      {:else}
        <span class="secondario piccolo" role="status">{fase === 'worktree' ? (progetto?.comandoPreparazione ? 'Creo e preparo il worktree…' : 'Creo il worktree…') : fase === 'sessione' ? 'Creo la sessione…' : ''}</span>
        <button type="submit" class="btn primario" disabled={!!fase}>Salva e avvia</button>
        <button type="button" class="btn" disabled={!!fase} onclick={() => salva(false)}>Salva</button>
        <button type="button" class="btn" onclick={chiudi}>Annulla</button>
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
  .con-icona select { border: 0; background: transparent; }
  .nota { margin: 4px 0 0; font-size: 12px; color: var(--text2); display: block; overflow-wrap: anywhere; }
  .piccolo { font-size: 12px; }
  .forte { font-weight: 600; }
  .mono { font-family: var(--mono); }
  .agenti { border: 1px solid var(--ctl); border-radius: 6px; padding: 4px; display: flex; flex-direction: column; gap: 2px; }
  .agente { display: grid; grid-template-columns: 18px 20px 110px minmax(0, 1fr); align-items: center; gap: 10px; padding: 8px 10px; border-radius: 4px; cursor: pointer; }
  .agente.sel { background: var(--sel); }
  .agente:not(.sel):not(.spento):hover { background: var(--hover); }
  .tessera { width: 18px; height: 18px; border-radius: 4px; color: #1e1f22; font: 600 12px/18px var(--ui); text-align: center; }
  .spento { opacity: .55; cursor: default; }
  .scelte { display: flex; flex-direction: column; gap: 10px; padding-top: 4px; }
  .scelte label { display: flex; gap: 8px; align-items: flex-start; cursor: pointer; }
  .scelte label > span { display: flex; flex-direction: column; gap: 4px; min-width: 0; flex: 1; }
  .scelte input { margin-top: 3px; }
  .riga { display: flex; gap: 8px; }
  .riga input { flex: 1; }
  .sbagliato { border-color: var(--red) !important; }
  .errore-campo { display: flex; gap: 8px; align-items: flex-start; margin: 6px 0 0; color: var(--text); }
  .errore-campo svg { color: var(--red); flex: none; margin-top: 1px; }
  .errore { grid-column: 1 / -1; color: var(--red); margin: 0; }
  .avviso { grid-column: 1 / -1; padding: 8px 12px; border-radius: 6px; background: #3d3426; }
  .avviso p { margin: 0 0 6px; }
  .avviso pre { margin: 0; white-space: pre-wrap; font: 12px/18px var(--mono); max-height: 140px; overflow: auto; }
  .azioni { grid-column: 1 / -1; display: flex; justify-content: flex-end; align-items: center; gap: 8px; margin-top: 4px; }
  .azioni [role='status'] { margin-right: auto; }
</style>
