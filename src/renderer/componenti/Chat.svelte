<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import type { InfoChatDto, RifAgenteChatDto, RispostaChatDto, SessioneDto, VoceChatDto } from '../../presentation/contracts/api';
  import { aggiornaSessione, esito, eViva, impostaPreferenza, infoChat, togliSessione, ui } from '../stato.svelte';
  import { t } from '../i18n.svelte';
  import Icona from './Icona.svelte';
  import BarraChat from './chat/BarraChat.svelte';
  import RichiestaChat from './chat/RichiestaChat.svelte';
  import TestoChat from './chat/TestoChat.svelte';
  import VoceChat from './chat/VoceChat.svelte';

  // La sessione Claude Code in chat: la stessa conversazione del terminale, disegnata da AI Lab.
  // Sopra scorre la conversazione; sotto, in ordine: ciò che Claude ti chiede, dove scrivi, e lo stato (modello, contesto, consumi).
  // Dalla riga di un subagent o di un agente di workflow si entra nei suoi passi: la conversazione lascia il posto a quelli, e si torna indietro.
  let { sessione, visibile, attivo = visibile }: { sessione: SessioneDto; visibile: boolean; attivo?: boolean } = $props();

  type Richiesta = Extract<VoceChatDto, { tipo: 'permesso' | 'domanda' | 'piano' }>;
  const MODALITA = ['default', 'acceptEdits', 'plan', 'auto', 'bypassPermissions', 'dontAsk'];

  let voci = $state<VoceChatDto[]>([]);
  let occupato = $state(false);
  /** Lavori che continuano in background (subagent, workflow) anche a turno concluso. */
  let inSfondo = $state(0);
  /**
   * Dove si sta guardando quando non è la conversazione: i passi di un subagent, o di un agente di un workflow.
   * Si scende anche di più livelli (un subagent che ne lancia un altro); a schermo c'è l'ultimo.
   */
  interface Livello { rif: RifAgenteChatDto; titolo: string; /** Il workflow di cui l'agente fa parte; vuoto per un subagent. */ workflow: string; voci: VoceChatDto[]; caricato: boolean; /** Dov'era la vista di sotto quando si è entrati. */ scorri: number }
  let dentro = $state<Livello[]>([]);
  let indietro = $state<HTMLButtonElement>();
  let info = $state<InfoChatDto | null>(null);
  let testo = $state('');
  let avviando = $state(false);
  let mancante = $state('');
  let soloCartella = $state(false);
  let erroreScelta = $state('');
  let elenco = $state<HTMLDivElement>();
  let campo = $state<HTMLTextAreaElement>();
  /** L'utente è in fondo all'elenco: i messaggi nuovi lo tengono lì; se ha risalito, non lo si sposta. */
  let inFondo = true;

  const viva = $derived(eViva(sessione));
  const ultima = $derived(voci.at(-1));
  const scrive = $derived(ultima?.tipo === 'assistente' && ultima.inCorso);
  const eRichiesta = (v: VoceChatDto): v is Richiesta => v.tipo === 'permesso' || v.tipo === 'domanda' || v.tipo === 'piano';
  /** Ciò che Claude ha chiesto e aspetta: una per volta, sopra il campo dove si scrive. */
  const inAttesa = $derived(viva ? voci.filter((v): v is Richiesta => eRichiesta(v) && v.stato === 'in-attesa') : []);
  const richiesta = $derived(inAttesa[0]);
  // Gli strumenti che aspettano un permesso: ciò che farebbero lo mostra la richiesta, nella conversazione resta la riga sola.
  const sospesi = $derived(new Set(inAttesa.flatMap((v) => (v.tipo === 'permesso' && v.idStrumento ? [v.idStrumento] : []))));
  function inVista(lista: VoceChatDto[]): VoceChatDto[] {
    // Una domanda o un piano dicono già tutto: la riga dello strumento che li ha chiesti sarebbe un doppione.
    const assorbiti = new Set(lista.flatMap((v) => ((v.tipo === 'domanda' || v.tipo === 'piano') && v.idStrumento ? [v.idStrumento] : [])));
    // I permessi no (com'è andata lo dice lo strumento), le richieste in attesa nemmeno (stanno sotto).
    return lista.filter((v) => (v.tipo === 'permesso' ? false : v.tipo === 'strumento' ? !assorbiti.has(v.id) : !(viva && eRichiesta(v) && v.stato === 'in-attesa')));
  }
  const cima = $derived(dentro.at(-1));
  /** Il lavoro di cui fa parte l'agente a schermo: lo dice lo strumento che l'ha lanciato, nella vista di sotto. */
  const lancio = $derived.by(() => {
    if (!cima) return undefined;
    const v = (dentro.length > 1 ? dentro[dentro.length - 2]!.voci : voci).find((x) => x.id === cima.rif.idStrumento);
    return v?.tipo === 'strumento' ? v.attivita : undefined;
  });
  const agenteCima = $derived(cima?.rif.idCorsa ? lancio?.agenti.find((a) => a.id === cima.rif.idAgente) : undefined);
  /** Gli altri agenti dello stesso workflow: da uno si passa all'altro senza tornare indietro. */
  const compagni = $derived(cima?.rif.idCorsa ? (lancio?.agenti ?? []).filter((a) => a.id) : []);
  const statoCima = $derived(!cima ? undefined : cima.rif.idCorsa ? agenteCima?.stato : lancio?.stato);
  const inCorsoCima = $derived(statoCima === 'in-corso');
  /** Ciò che l'agente ha riportato: si mostra quando i suoi passi non si trovano più. */
  const riportato = $derived(!cima ? '' : cima.rif.idCorsa ? agenteCima?.anteprima ?? '' : lancio?.relazione ?? '');
  const inFila = $derived.by((): VoceChatDto[] => {
    if (!cima) return inVista(voci);
    const lista = inVista(cima.voci);
    // Ciò che un subagent riporta alla fine arriva a Claude come risultato, e non sempre passa fra i suoi passi: va in fondo, se non c'è già.
    const inizio = riportato.trim().slice(0, 200);
    if (cima.rif.idCorsa || !lista.length || !inizio || lista.some((v) => v.tipo === 'assistente' && v.testo.trim().startsWith(inizio))) return lista;
    return [...lista, { tipo: 'assistente', id: 'a-riportato', testo: riportato, inCorso: false }];
  });

  // Da quanto Claude lavora: lo dice lo stato della sessione, così il conto regge anche se la scheda si riapre.
  let adesso = $state(Date.now());
  $effect(() => {
    if (!occupato && inSfondo === 0) return;
    const tic = setInterval(() => (adesso = Date.now()), 1000);
    return () => clearInterval(tic);
  });
  const daQuanto = $derived.by(() => {
    if (sessione.stato !== 'al-lavoro') return '';
    const s = Math.max(0, Math.floor((adesso - Date.parse(sessione.statoDal)) / 1000));
    return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + (s % 60) + ' s';
  });

  function metti(v: VoceChatDto) {
    const i = voci.findIndex((x) => x.id === v.id);
    if (i >= 0) voci[i] = v; else voci.push(v);
    void scendi();
  }
  async function scendi(forza = false) {
    if (!forza && !inFondo) return;
    await tick();
    if (elenco) elenco.scrollTop = elenco.scrollHeight;
  }
  function suScorri() {
    if (elenco) inFondo = elenco.scrollHeight - elenco.scrollTop - elenco.clientHeight < 40;
  }
  function mettiInfo(i: InfoChatDto | null) {
    info = i;
    if (i) infoChat.di[sessione.id] = i; else delete infoChat.di[sessione.id];
  }

  async function ricarica() {
    const s = await window.ade.chat.storico(sessione.id);
    voci = s.voci;
    occupato = s.occupato;
    inSfondo = s.inSfondo;
    mettiInfo(s.info);
    void scendi(true);
  }

  async function avvia(daCapo = false) {
    if (avviando) return;
    avviando = true;
    const r = await window.ade.sessioni.avvia(sessione.id, 100, 30, daCapo);
    avviando = false;
    mancante = !r.ok && (r.errore.codice === 'SES_004' || r.errore.codice === 'SES_008') ? r.errore.messaggio : '';
    soloCartella = !r.ok && r.errore.codice === 'SES_008';
    if (!r.ok && r.errore.codice === 'SES_007') {
      ui.dialogo = { tipo: 'non-riprendibile', nome: sessione.nome, conferma: () => void avvia(true) };
      return;
    }
    if (!r.ok && mancante) return;
    const s = esito(r);
    if (s) aggiornaSessione(s);
    await ricarica();
    campo?.focus();
  }

  async function scegliPercorso() {
    const f = await window.ade.sistema.scegliProgramma(t('app-terminale:terminale.dove', { nome: 'Claude Code' }));
    if (!f) return;
    erroreScelta = (await impostaPreferenza('percorso.claude', f)) ?? '';
    if (!erroreScelta) void avvia();
  }

  async function invia() {
    const x = testo;
    if (!x.trim() || !viva) return;
    testo = '';
    inFondo = true;
    const ok = await window.ade.chat.invia(sessione.id, x);
    if (!ok) testo = x;
    adattaCampo();
  }
  function rispondi(idVoce: string, r: RispostaChatDto) {
    window.ade.chat.rispondi(sessione.id, idVoce, r);
    // La richiesta sparisce e il fuoco con lei: torna dove si stava (da dentro un agente, Esc deve ancora riportare indietro).
    if (dentro.length) indietro?.focus(); else campo?.focus();
  }
  function ferma() { window.ade.chat.ferma(sessione.id); }

  const chiave = (r: RifAgenteChatDto) => r.idStrumento + '|' + r.idCorsa + '|' + r.idAgente;
  /** Rilegge i passi dell'agente a schermo. inizio: appena entrati si va in fondo se lavora ancora, in cima se ha finito. */
  async function leggiCima(inizio = false) {
    const l = dentro.at(-1);
    if (!l) return;
    const k = chiave(l.rif);
    const letti = await window.ade.chat.agente(sessione.id, $state.snapshot(l.rif));
    const ora = dentro.at(-1);
    if (!ora || chiave(ora.rif) !== k) return;
    ora.voci = letti;
    ora.caricato = true;
    if (!inizio) { void scendi(); return; }
    await tick();
    if (elenco) elenco.scrollTop = inCorsoCima ? elenco.scrollHeight : 0;
    suScorri();
  }
  function entra(rif: RifAgenteChatDto, titolo: string, workflow: string) {
    const sopra = dentro.at(-1);
    const l: Livello = { rif, titolo, workflow, voci: [], caricato: false, scorri: elenco?.scrollTop ?? 0 };
    // Da un agente di un workflow a un suo compagno si cambia agente: non si scende di un altro livello.
    if (sopra && rif.idCorsa && sopra.rif.idCorsa === rif.idCorsa && sopra.rif.idStrumento === rif.idStrumento) { l.scorri = sopra.scorri; dentro[dentro.length - 1] = l; }
    else dentro.push(l);
    void leggiCima(true);
    void tick().then(() => indietro?.focus());
  }
  /** Torna indietro di un livello, o fino a lasciarne «restano» (zero: alla conversazione), là dove si era. */
  async function esci(restano = dentro.length - 1) {
    const l = dentro[restano];
    if (!l) return;
    const scorri = l.scorri;
    dentro.splice(restano);
    if (dentro.length) await leggiCima();
    await tick();
    if (elenco) elenco.scrollTop = scorri;
    suScorri();
    if (dentro.length) indietro?.focus(); else campo?.focus();
  }

  function tasti(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); void invia(); }
  }
  function tastiArea(e: KeyboardEvent) {
    if (e.key !== 'Escape') return;
    // Dentro un agente Esc torna indietro; nella conversazione ferma il turno (i lavori in background si fermano col tasto, non per sbaglio).
    if (dentro.length) { e.preventDefault(); void esci(); }
    else if (occupato) { e.preventDefault(); ferma(); }
  }
  function adattaCampo() {
    if (!campo) return;
    campo.style.height = 'auto';
    campo.style.height = Math.min(campo.scrollHeight, 240) + 'px';
  }

  onMount(() => {
    void ricarica();
    const via1 = window.ade.chat.suVoce((id, v, padre) => {
      if (id !== sessione.id) return;
      if (!padre) { metti(v); return; }
      // Un passo del subagent che si sta guardando (di quelli di un workflow non ne arrivano: si rileggono).
      const l = dentro.find((x) => !x.rif.idCorsa && x.rif.idStrumento === padre);
      if (!l?.caricato) return;
      const i = l.voci.findIndex((x) => x.id === v.id);
      if (i >= 0) l.voci[i] = v; else l.voci.push(v);
      void scendi();
    });
    const via2 = window.ade.chat.suStato((id, s) => { if (id === sessione.id) { occupato = s.occupato; inSfondo = s.inSfondo; } });
    const via3 = window.ade.chat.suInfo((id, i) => { if (id === sessione.id) mettiInfo(i); });
    // Lo spazio della conversazione cambia (una richiesta sotto, un avviso sopra, la finestra): chi era in fondo resta in fondo.
    const misura = new ResizeObserver(() => { if (inFondo && elenco) elenco.scrollTop = elenco.scrollHeight; });
    if (elenco) misura.observe(elenco);
    if (ui.daAvviare[sessione.id]) { delete ui.daAvviare[sessione.id]; void avvia(); }
    return () => { via1(); via2(); via3(); misura.disconnect(); delete infoChat.di[sessione.id]; };
  });

  // Fermata la sessione, non lavora più nessuno e Claude Code non dice più nulla di sé; riaperta altrove (es. riavvio), si rilegge lo storico.
  let eraViva = untrack(() => viva);
  $effect(() => {
    const v = viva;
    if (v === eraViva) return;
    eraViva = v;
    if (!v) { occupato = false; inSfondo = 0; mettiInfo(null); }
    else void ricarica();
  });
  $effect(() => { if (visibile && attivo) queueMicrotask(() => campo?.focus()); });

  // I passi di un agente al lavoro si rileggono ogni tanto (quelli di un workflow stanno solo nel suo registro), e una volta ancora quando finisce.
  let seguito = '';
  $effect(() => {
    const l = cima;
    if (!l || !visibile) return;
    const k = chiave(l.rif);
    if (!inCorsoCima) {
      if (seguito === k) { seguito = ''; untrack(() => void leggiCima()); }
      return;
    }
    seguito = k;
    const tic = setInterval(() => void leggiCima(), 2000);
    return () => clearInterval(tic);
  });

</script>

<!-- Il fuoco resta nell'area anche con un clic sulla conversazione: così Esc funziona senza dover prima scegliere un comando. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex -->
<div class="area" class:nascosta={!visibile} tabindex="-1" role="region" aria-label={t('chat:etichetta', { nome: sessione.nome })} onkeydown={tastiArea}>
  {#if cima}
    <div class="fascia">
      <nav class="percorso" aria-label={t('chat:dentro.percorso')}>
        <button class="tondo" bind:this={indietro} aria-label={t('chat:dentro.indietro')} title={t('chat:dentro.indietro')} onclick={() => void esci()}><span class="verso" aria-hidden="true"><Icona nome="freccia" dim={14} /></span></button>
        <button class="briciola" onclick={() => void esci(0)}>{t('chat:dentro.conversazione')}</button>
        {#each dentro as l, i (i)}
          {#if l.workflow}<span class="sep" aria-hidden="true">›</span><span class="briciola">{l.workflow}</span>{/if}
          <span class="sep" aria-hidden="true">›</span>
          {#if i < dentro.length - 1}<button class="briciola" onclick={() => void esci(i + 1)}>{l.titolo}</button>
          {:else}<span class="briciola qui" aria-current="page">{l.titolo}</span>{/if}
        {/each}
        {#if statoCima}<span class="stato-cima {statoCima}">{t('chat:attivita.stato.' + statoCima)}</span>{/if}
      </nav>
      {#if compagni.length > 1}
        <div class="compagni" role="group" aria-label={t('chat:dentro.compagni', { nome: cima.workflow })}>
          {#each compagni as a (a.indice)}
            <button class="compagno {a.stato}" aria-pressed={a.id === cima.rif.idAgente} title={a.fase || undefined} onclick={() => { if (a.id !== cima.rif.idAgente) entra({ idStrumento: cima.rif.idStrumento, idAgente: a.id, idCorsa: cima.rif.idCorsa }, a.etichetta || t('chat:attivita.agente', { numero: a.indice }), cima.workflow); }}>
              <span class="punto" aria-hidden="true"></span><span class="nome-compagno">{a.etichetta || t('chat:attivita.agente', { numero: a.indice })}</span>
            </button>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
  <div class="elenco" bind:this={elenco} onscroll={suScorri} aria-busy={cima ? inCorsoCima : occupato}>
    <div class="colonna">
      {#each inFila as v (v.id)}
        <VoceChat voce={v} cartella={sessione.cartella} apri={entra} breve={!!cima} sospeso={sospesi.has(v.id)} />
      {:else}
        {#if cima}
          {#if !cima.caricato}<p class="nota secondario">{t('chat:dentro.carico')}</p>
          {:else if riportato}<p class="nota secondario">{t('chat:dentro.nonDisponibili')}</p><div class="riportato"><TestoChat testo={riportato} /></div>
          {:else if !inCorsoCima}<p class="nota secondario">{t('chat:dentro.vuoto')}</p>{/if}
        {:else if viva}<div class="vuota"><span class="marchio" aria-hidden="true">✻</span><p class="secondario">{t('chat:vuota')}</p></div>{/if}
      {/each}
      {#if cima}
        {#if inCorsoCima && cima.caricato}<div class="lavora"><span class="marchio gira" aria-hidden="true">✻</span><span role="status">{t('chat:dentro.lavora')}</span></div>{/if}
      {:else if !occupato && inSfondo > 0 && !richiesta}
        <div class="lavora"><span class="marchio gira" aria-hidden="true">✻</span><span role="status">{t('chat:inSfondo', { count: inSfondo })}</span>{#if daQuanto}<span class="tempo secondario" aria-hidden="true">{daQuanto}</span>{/if}</div>
      {:else if occupato && !scrive && !richiesta}
        <div class="lavora"><span class="marchio gira" aria-hidden="true">✻</span><span role="status">{t('chat:lavora')}</span>{#if daQuanto}<span class="tempo secondario" aria-hidden="true">{daQuanto}</span>{/if}</div>
      {/if}
    </div>
  </div>

  <div class="piede">
    <div class="colonna">
      {#if richiesta}
        {#key richiesta.id}<RichiestaChat voce={richiesta} altre={inAttesa.length - 1} fuoco={!testo.trim()} {rispondi} />{/key}
      {/if}
      {#if cima}
        <div class="ritorno">
          <span class="dove secondario">{t('chat:dentro.guardi', { nome: cima.titolo })}</span>
          {#if viva && (occupato || inSfondo > 0)}<button class="tondo" aria-label={t('chat:ferma')} title={occupato ? t('chat:fermaAiuto') : t('chat:fermaSfondoAiuto')} onclick={ferma}><Icona nome="ferma" dim={14} /></button>{/if}
          <button class="btn" onclick={() => void esci(0)}>{t('chat:dentro.torna')}</button>
        </div>
      {:else if viva}
        <div class="compositore">
          <textarea bind:this={campo} bind:value={testo} rows="1" placeholder={occupato ? t('chat:scriviInCoda') : t('chat:scrivi')} aria-label={t('chat:scrivi')} onkeydown={tasti} oninput={adattaCampo}></textarea>
          <div class="riga">
            {#if info?.modalita}<span class="modalita secondario" title={t('chat:modalita.titolo')}>{MODALITA.includes(info.modalita) ? t('chat:modalita.' + info.modalita) : info.modalita}</span>{/if}
            <span class="spazio"></span>
            {#if occupato || inSfondo > 0}<button class="tondo" aria-label={t('chat:ferma')} title={occupato ? t('chat:fermaAiuto') : t('chat:fermaSfondoAiuto')} onclick={ferma}><Icona nome="ferma" dim={14} /></button>{/if}
            <button class="tondo invia" aria-label={t('chat:invia')} title={t('chat:inviaAiuto')} disabled={!testo.trim()} onclick={() => void invia()}><Icona nome="invia" dim={15} /></button>
          </div>
        </div>
      {:else}
        <div class="ferma-scheda">
          <p>
            {#if avviando}{sessione.riprendibile ? t('chat:riprendo') : t('chat:avvio')}
            {:else if sessione.stato === 'errore'}{t('chat:stato.errore')}
            {:else if sessione.stato === 'da-riprendere'}{t('chat:stato.daRiprendere')}
            {:else if sessione.stato === 'chiusa'}{t('chat:stato.chiusa')}
            {:else}{t('chat:stato.maiAvviata')}{/if}
          </p>
          {#if mancante}
            <div class="errore" role="alert">{mancante}</div>
            <div class="bottoni">
              {#if !soloCartella}<button class="btn" onclick={() => void scegliPercorso()}>{t('app-terminale:terminale.scegliPercorso')}</button>
                <button class="btn" disabled={avviando} onclick={() => void avvia()}>{t('app-terminale:terminale.riprova')}</button>
              {:else}<button class="btn" onclick={() => void togliSessione(sessione.id)}>{t('app-terminale:terminale.togli')}</button>{/if}
            </div>
            {#if erroreScelta}<p class="errore" role="alert">{erroreScelta}</p>{/if}
          {:else}
            <button class="btn primario" disabled={avviando} onclick={() => void avvia()}>{sessione.riprendibile ? t('chat:riprendi') : t('chat:avvia')}</button>
          {/if}
        </div>
      {/if}
      <BarraChat {sessione} info={viva ? info : null} />
    </div>
  </div>
</div>

<style>
  /* --claude: l'arancio di Claude, per ciò che è suo (il segno mentre lavora, il tasto per scrivergli). Il resto usa i colori di AI Lab. */
  .area { --claude: #d97757; position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--bg); outline: none; }
  .nascosta { visibility: hidden; pointer-events: none; }
  .elenco { flex: 1; min-height: 0; overflow: auto; padding: 18px 24px 12px; scrollbar-gutter: stable; }
  .colonna { display: flex; flex-direction: column; gap: 12px; max-width: 780px; margin: 0 auto; }
  .vuota { display: grid; justify-items: center; gap: 12px; margin-top: 16vh; }
  .vuota p { margin: 0; }
  .marchio { color: var(--claude); font-size: 15px; line-height: 1; }
  .vuota .marchio { font-size: 32px; }
  .lavora { display: flex; align-items: baseline; gap: 8px; padding-left: 1px; }
  .gira { display: inline-block; width: 19px; text-align: center; animation: respira 1.6s ease-in-out infinite; }
  @keyframes respira { 0%, 100% { transform: rotate(0) scale(.8); opacity: .55; } 50% { transform: rotate(90deg) scale(1.1); opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .gira { animation: none; } }
  .tempo { font-size: 12px; font-variant-numeric: tabular-nums; }

  /* Dentro un agente: in alto dove ci si trova (e come si torna), con gli altri agenti dello stesso workflow a portata di mano. */
  .fascia { display: grid; gap: 6px; padding: 8px 24px; border-bottom: 1px solid var(--line); background: var(--panel); }
  .percorso, .compagni { display: flex; align-items: center; gap: 4px; width: 100%; max-width: 780px; margin: 0 auto; min-width: 0; }
  .verso { display: grid; transform: rotate(90deg); }
  .percorso .tondo { margin-right: 4px; }
  .briciola { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 2px 5px; border: 0; border-radius: 4px; background: none; color: var(--text2); font: inherit; }
  button.briciola { cursor: pointer; }
  button.briciola:hover { background: var(--hover); color: var(--text); }
  .briciola.qui { flex: 0 2 auto; color: var(--text); font-weight: 600; }
  .sep { flex: none; color: var(--text2); }
  .stato-cima { flex: none; margin-left: auto; padding-left: 8px; font-size: 12px; color: var(--text2); }
  .stato-cima.in-corso { color: var(--claude); }
  .stato-cima.fallito { color: var(--red); }
  .compagni { gap: 6px; overflow-x: auto; padding-bottom: 1px; }
  .compagno { flex: none; display: inline-flex; align-items: center; gap: 6px; max-width: 220px; height: 24px; padding: 0 10px; border: 1px solid var(--line); border-radius: 12px; background: transparent; color: var(--text2); font-size: 12px; cursor: pointer; }
  .compagno:hover { background: var(--hover); }
  .compagno[aria-pressed='true'] { border-color: var(--ctl); background: var(--raised); color: var(--text); cursor: default; }
  .nome-compagno { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .punto { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--text2); }
  .finito .punto { background: var(--green); }
  .fallito .punto { background: var(--red); }
  .in-corso .punto { background: var(--claude); }
  .nota { margin: 0; font-size: 12.5px; }
  .riportato { padding: 10px 12px; border: 1px solid var(--line); border-radius: 6px; background: var(--panel); }

  .piede { padding: 4px 24px 8px; scrollbar-gutter: stable; }
  .ritorno { display: flex; align-items: center; gap: 8px; min-height: 46px; padding: 8px 8px 8px 14px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); }
  .dove { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .piede .colonna { gap: 8px; }
  .compositore { display: grid; gap: 2px; padding: 10px 8px 8px 14px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); }
  .compositore:focus-within { border-color: var(--claude); }
  textarea { min-height: 22px; max-height: 240px; padding: 2px 6px 2px 0; border: 0; outline: none; resize: none; background: transparent; color: var(--text); font: 13.5px/1.5 var(--ui); }
  textarea::placeholder { color: var(--text2); }
  .riga { display: flex; align-items: center; gap: 8px; min-height: 28px; }
  .modalita { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
  .spazio { flex: 1; }
  .tondo { flex: none; display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 1px solid var(--ctl); border-radius: 50%; background: transparent; cursor: pointer; }
  .tondo:hover { background: var(--hover); }
  .tondo.invia { border-color: var(--claude); background: var(--claude); color: #fff; }
  .tondo.invia:hover { filter: brightness(1.1); }
  .tondo.invia:disabled { border-color: var(--raised); background: var(--raised); color: var(--text2); filter: none; cursor: default; }
  .ferma-scheda { display: grid; gap: 10px; justify-items: start; padding: 12px 14px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); }
  .ferma-scheda p { margin: 0; }
  .bottoni { display: flex; gap: 8px; }
  .errore { margin: 0; color: var(--red); overflow-wrap: anywhere; }
</style>
