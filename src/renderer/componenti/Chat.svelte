<script lang="ts">
  import { onMount, setContext, tick, untrack } from 'svelte';
  import { ASPETTO_CHAT_PREDEFINITO, type ComandoSfondoChatDto, type DettaglioWorkflowChatDto, type InfoChatDto, type RifAgenteChatDto, type RispostaChatDto, type SessioneDto, type VoceChatDto } from '../../presentation/contracts/api';
  import { aggiornaSessione, esito, eViva, impostaPreferenza, infoChat, pannelloSessione, richiestaWorkflow, SESSIONE_CHAT, togliSessione, ui, workflowChat } from '../stato.svelte';
  import { t } from '../i18n.svelte';
  import Icona from './Icona.svelte';
  import CimaChat from './chat/CimaChat.svelte';
  import StatoChat from './chat/StatoChat.svelte';
  import Compositore from './chat/Compositore.svelte';
  import RichiestaChat from './chat/RichiestaChat.svelte';
  import TestoChat from './chat/TestoChat.svelte';
  import VoceChat from './chat/VoceChat.svelte';
  import LavoroChat from './chat/LavoroChat.svelte';
  import ModificheTurnoChat from './chat/ModificheTurnoChat.svelte';
  import IndiceChat from './chat/IndiceChat.svelte';
  import NastriChat from './chat/NastriChat.svelte';
  import { turniDa, type FileToccato } from '../chatTurni';
  import DettaglioWorkflow from './chat/DettaglioWorkflow.svelte';

  // La sessione Claude Code in chat: la stessa conversazione del terminale, disegnata da AI Lab.
  // Sopra scorre la conversazione; sotto, in ordine: ciò che Claude ti chiede, dove scrivi (con allegati, comandi e modalità), e lo stato (modello, contesto, consumi).
  // Dalla riga di un subagent o di un agente di workflow si entra nei suoi passi: la conversazione lascia il posto a quelli, e si torna indietro.
  let { sessione, visibile, attivo = visibile }: { sessione: SessioneDto; visibile: boolean; attivo?: boolean } = $props();
  // I link a file nei testi della chat si aprono nella cartella di questa sessione.
  setContext(SESSIONE_CHAT, () => sessione);

  type Richiesta = Extract<VoceChatDto, { tipo: 'permesso' | 'domanda' | 'piano' }>;

  let voci = $state<VoceChatDto[]>([]);
  let occupato = $state(false);
  /** Lavori che continuano in background (subagent, workflow) anche a turno concluso. */
  let inSfondo = $state(0);
  /** I comandi di shell che Claude ha lasciato in background: non tengono la sessione al lavoro, e si fermano uno per uno. */
  let comandiSfondo = $state.raw<ComandoSfondoChatDto[]>([]);
  /** Claude Code sta riassumendo la conversazione per fare spazio (/compact, o da solo quando il contesto è pieno). */
  let compatta = $state(false);
  /**
   * Dove si sta guardando quando non è la conversazione: i passi di un subagent, o di un agente di un workflow.
   * Si scende anche di più livelli (un subagent che ne lancia un altro); a schermo c'è l'ultimo.
   */
  interface Livello {
    rif: RifAgenteChatDto; titolo: string; /** Il workflow di cui l'agente fa parte; vuoto per un subagent. */ workflow: string; voci: VoceChatDto[]; caricato: boolean; /** Dov'era la vista di sotto quando si è entrati. */ scorri: number;
    /** Il workflow per intero (fasi, agenti, registro, risultato) invece dei passi di un agente: rif con idCorsa e senza idAgente. */
    panoramica?: boolean;
    dettaglio?: DettaglioWorkflowChatDto | null;
  }
  let dentro = $state<Livello[]>([]);
  let indietro = $state<HTMLButtonElement>();
  let info = $state<InfoChatDto | null>(null);
  let testo = $state('');
  let avviando = $state(false);
  let mancante = $state('');
  let soloCartella = $state(false);
  let erroreScelta = $state('');
  let elenco = $state<HTMLDivElement>();
  let compositore = $state<ReturnType<typeof Compositore>>();
  /** Si sta trascinando un file sopra la chat. */
  let trascinando = $state(false);
  /** L'utente è in fondo all'elenco: i messaggi nuovi lo tengono lì; se ha risalito, non lo si sposta. */
  let inFondo = true;
  let mcpAperto = $state(false);
  /** Caratteri, grandezza e larghezza scelti in Impostazioni › Aspetto della chat. */
  const aspetto = $derived(ui.preferenze?.chat ?? ASPETTO_CHAT_PREDEFINITO);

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
    // La pagina di un workflow non ha passi suoi: lo strumento sta nel livello di sotto che ne ha.
    const sotto = dentro.slice(0, -1).filter((l) => !l.panoramica).at(-1)?.voci ?? voci;
    const v = sotto.find((x) => x.id === cima.rif.idStrumento);
    return v?.tipo === 'strumento' ? v.attivita : undefined;
  });
  const agenteCima = $derived(cima?.rif.idCorsa && !cima.panoramica ? lancio?.agenti.find((a) => a.id === cima.rif.idAgente) : undefined);
  /** Gli altri agenti dello stesso workflow: da uno si passa all'altro senza tornare indietro. */
  const compagni = $derived(cima?.rif.idCorsa && !cima.panoramica ? (lancio?.agenti ?? []).filter((a) => a.id) : []);
  const statoCima = $derived(!cima ? undefined : cima.panoramica ? lancio?.stato ?? cima.dettaglio?.stato ?? undefined : cima.rif.idCorsa ? agenteCima?.stato : lancio?.stato);
  const inCorsoCima = $derived(statoCima === 'in-corso');
  /** Ciò che l'agente ha riportato: si mostra quando i suoi passi non si trovano più. */
  const riportato = $derived(!cima || cima.panoramica ? '' : cima.rif.idCorsa ? agenteCima?.anteprima ?? '' : lancio?.relazione ?? '');
  const inFila = $derived.by((): VoceChatDto[] => {
    if (!cima) return inVista(voci);
    if (cima.panoramica) return [];
    const lista = inVista(cima.voci);
    // Ciò che un subagent riporta alla fine arriva a Claude come risultato, e non sempre passa fra i suoi passi: va in fondo, se non c'è già.
    const inizio = riportato.trim().slice(0, 200);
    if (cima.rif.idCorsa || !lista.length || !inizio || lista.some((v) => v.tipo === 'assistente' && v.testo.trim().startsWith(inizio))) return lista;
    return [...lista, { tipo: 'assistente', id: 'a-riportato', testo: riportato, inCorso: false }];
  });

  const essenziale = $derived(aspetto.vista !== 'dettagliata');
  const turni = $derived(turniDa(inFila, essenziale));
  let altoPiede = $state(0);
  const progetto = $derived(ui.progetti.find((p) => p.id === sessione.idProgetto));
  const piatto = (p: string) => p.replace(/\\/g, '/');
  /** Un percorso detto dalla cartella della sessione in giù. */
  function breve(p: string): string {
    const base = piatto(sessione.cartella).replace(/\/+$/, '') + '/';
    return piatto(p).toLowerCase().startsWith(base.toLowerCase()) ? piatto(p).slice(base.length) : p;
  }
  function durata(ms: number): string {
    const s = Math.max(1, Math.round(ms / 1000));
    return s < 60 ? s + ' s' : s < 3600 ? Math.floor(s / 60) + ' min ' + (s % 60) + ' s' : Math.floor(s / 3600) + ' h ' + Math.floor((s % 3600) / 60) + ' min';
  }
  /** Porta al pannello Commit di questa sessione; con dei file, li trova già scelti (e solo quelli). */
  function vaiAlCommit(file?: readonly FileToccato[]) {
    ui.attiva = sessione.id;
    ui.daCommettere = file ? { idSessione: sessione.id, file: file.map((f) => f.file) } : null;
    if (ui.destro !== 'commit') pannelloSessione('commit');
  }

  // L'indice delle richieste sta nel margine: se la colonna lo riempie, non c'è posto e non si mostra.
  let larga = $state(0);
  let turnoVisto = $state('');
  const richieste = $derived(turni.filter((x) => x.richiesta).map((x) => ({ id: x.id, testo: x.richiesta })));
  const conIndice = $derived(!cima && richieste.length > 1 && larga >= Math.min(aspetto.larghezza, larga) + 110);
  function segnaTurno() {
    if (!elenco || !conIndice) return;
    const soglia = elenco.getBoundingClientRect().top + elenco.clientHeight / 3;
    let id = '';
    for (const x of elenco.querySelectorAll<HTMLElement>('[data-turno]')) { if (id && x.getBoundingClientRect().top > soglia) break; id = x.dataset['turno'] ?? ''; }
    turnoVisto = id;
  }
  $effect(() => { void conIndice; void richieste.length; queueMicrotask(segnaTurno); });
  function vaiAlTurno(id: string) { elenco?.querySelector('[data-turno="' + CSS.escape(id) + '"]')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }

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
    segnaTurno();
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
    comandiSfondo = s.comandi;
    compatta = s.compatta;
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
    compositore?.fuoco();
  }

  async function scegliPercorso() {
    const f = await window.ade.sistema.scegliProgramma(t('app-terminale:terminale.dove', { nome: 'Claude Code' }));
    if (!f) return;
    erroreScelta = (await impostaPreferenza('percorso.claude', f)) ?? '';
    if (!erroreScelta) void avvia();
  }

  function rispondi(idVoce: string, r: RispostaChatDto) {
    window.ade.chat.rispondi(sessione.id, idVoce, r);
    // La richiesta sparisce e il fuoco con lei: torna dove si stava (da dentro un agente, Esc deve ancora riportare indietro).
    if (dentro.length) indietro?.focus(); else compositore?.fuoco();
  }
  function ferma() { window.ade.chat.ferma(sessione.id); }

  // Un file trascinato sulla chat si allega al messaggio che si sta scrivendo (non mentre si guardano i passi di un agente: lì non si scrive).
  function sopra(e: DragEvent) {
    if (!viva || cima || !e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    trascinando = true;
  }
  function rilascia(e: DragEvent) {
    trascinando = false;
    const file = [...(e.dataTransfer?.files ?? [])];
    if (!file.length || !viva || cima) return;
    e.preventDefault();
    compositore?.aggiungi(file);
  }

  const chiave = (r: RifAgenteChatDto) => r.idStrumento + '|' + r.idCorsa + '|' + r.idAgente;
  /** Rilegge i passi dell'agente a schermo. inizio: appena entrati si va in fondo se lavora ancora, in cima se ha finito. */
  async function leggiCima(inizio = false) {
    const l = dentro.at(-1);
    if (!l) return;
    const k = chiave(l.rif);
    if (l.panoramica) {
      const d = await window.ade.chat.workflow(sessione.id, l.rif.idCorsa);
      const ora = dentro.at(-1);
      if (!ora || chiave(ora.rif) !== k) return;
      ora.dettaglio = d;
      ora.caricato = true;
      if (inizio) { await tick(); if (elenco) elenco.scrollTop = 0; suScorri(); }
      return;
    }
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
    const panoramica = !!rif.idCorsa && !rif.idAgente;
    const l: Livello = { rif, titolo, workflow, voci: [], caricato: false, scorri: elenco?.scrollTop ?? 0, panoramica, dettaglio: null };
    // Da un agente di un workflow a un suo compagno si cambia agente: non si scende di un altro livello (dalla pagina del workflow sì).
    if (sopra && !sopra.panoramica && !panoramica && rif.idCorsa && sopra.rif.idCorsa === rif.idCorsa && sopra.rif.idStrumento === rif.idStrumento) { l.scorri = sopra.scorri; dentro[dentro.length - 1] = l; }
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
    if (dentro.length) indietro?.focus(); else compositore?.fuoco();
  }

  function tastiArea(e: KeyboardEvent) {
    // Come in Claude Code: Ctrl+O mostra o raccoglie i passaggi.
    if (e.ctrlKey && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'o') { e.preventDefault(); void impostaPreferenza('chat.vista', essenziale ? 'dettagliata' : 'essenziale'); return; }
    if (e.key !== 'Escape') return;
    // Dentro un agente Esc torna indietro; nella conversazione ferma il turno (i lavori in background si fermano col tasto, non per sbaglio).
    if (dentro.length) { e.preventDefault(); void esci(); }
    else if (occupato) { e.preventDefault(); ferma(); }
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
    const via2 = window.ade.chat.suStato((id, s) => { if (id === sessione.id) { occupato = s.occupato; inSfondo = s.inSfondo; comandiSfondo = [...s.comandi]; compatta = s.compatta; } });
    const via3 = window.ade.chat.suInfo((id, i) => { if (id === sessione.id) mettiInfo(i); });
    // /clear: la conversazione ricomincia. Ciò che c'era a schermo (anche i passi di un agente) non è più di questa conversazione.
    const via4 = window.ade.chat.suAzzerata((id) => { if (id === sessione.id) { dentro = []; void ricarica(); } });
    // Lo spazio della conversazione cambia (una richiesta sotto, un avviso sopra, la finestra): chi era in fondo resta in fondo.
    const misura = new ResizeObserver(() => { if (inFondo && elenco) elenco.scrollTop = elenco.scrollHeight; });
    if (elenco) misura.observe(elenco);
    if (ui.daAvviare[sessione.id]) { delete ui.daAvviare[sessione.id]; void avvia(); }
    return () => { via1(); via2(); via3(); via4(); misura.disconnect(); delete infoChat.di[sessione.id]; };
  });

  // Fermata la sessione, non lavora più nessuno e Claude Code non dice più nulla di sé; riaperta altrove (es. riavvio), si rilegge lo storico.
  let eraViva = untrack(() => viva);
  $effect(() => {
    const v = viva;
    if (v === eraViva) return;
    eraViva = v;
    if (!v) { occupato = false; inSfondo = 0; comandiSfondo = []; compatta = false; mettiInfo(null); }
    else void ricarica();
  });
  $effect(() => { if (visibile && attivo) queueMicrotask(() => compositore?.fuoco()); });

  // I workflow di questa conversazione, per il pannello dei lavori in background: dal più recente.
  $effect(() => {
    const l = voci.flatMap((v) => (v.tipo === 'strumento' && v.attivita?.tipo === 'workflow' && v.attivita.rif ? [{ idStrumento: v.id, idCorsa: v.attivita.rif, nome: v.attivita.nome || v.nome, stato: v.attivita.stato, agenti: v.attivita.agenti.length }] : [])).reverse().slice(0, 20);
    if (l.length) workflowChat.di[sessione.id] = l; else delete workflowChat.di[sessione.id];
  });
  $effect(() => () => { delete workflowChat.di[sessione.id]; });
  // Dal pannello dei lavori in background si chiede di aprire la pagina di un workflow di questa sessione.
  $effect(() => {
    const r = richiestaWorkflow.di;
    if (!r || r.idSessione !== sessione.id) return;
    richiestaWorkflow.di = null;
    untrack(() => { dentro = []; entra({ idStrumento: r.idStrumento, idAgente: '', idCorsa: r.idCorsa }, r.nome, ''); });
  });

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
<div class="area" class:nascosta={!visibile} style:--ui={aspetto.carattere ? aspetto.carattere + ', var(--ui-base)' : undefined} style:--mono={aspetto.carattereCodice ? aspetto.carattereCodice + ', var(--mono-base)' : undefined} style:--chat-zoom={aspetto.dimensione / 100} style:--chat-larghezza="{aspetto.larghezza}px" tabindex="-1" role="region" aria-label={t('chat:etichetta', { nome: sessione.nome })} onkeydown={tastiArea} ondragover={sopra} ondragleave={() => (trascinando = false)} ondrop={rilascia}>
  {#if !cima && !turni.length}<NastriChat {visibile} sotto={Math.max(0, altoPiede - 24)} />{/if}
  {#if !cima}<CimaChat {sessione} {essenziale} {visibile} {occupato} commit={() => vaiAlCommit()} />{/if}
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
  {#if conIndice}<IndiceChat {richieste} corrente={turnoVisto} vai={vaiAlTurno} />{/if}
  <div class="elenco" bind:clientWidth={larga} bind:this={elenco} onscroll={suScorri} aria-busy={cima ? inCorsoCima : occupato}>
    <div class="colonna">
      {#if cima?.panoramica}
        <DettaglioWorkflow idStrumento={cima.rif.idStrumento} attivita={lancio} dettaglio={cima.dettaglio ?? null} caricato={cima.caricato} apri={entra} />
      {/if}
      {#snippet unaVoce(v: VoceChatDto)}
        <VoceChat voce={v} cartella={sessione.cartella} apri={entra} apriWorkflow={(id, corsa, nome) => entra({ idStrumento: id, idAgente: '', idCorsa: corsa }, nome, '')} {essenziale} breve={!!cima} sospeso={sospesi.has(v.id)} uscitaSfondo={cima ? undefined : (id) => window.ade.chat.uscitaComando(sessione.id, id)} />
      {/snippet}
      {#each turni as x, i (x.id)}
        <div class="turno" data-turno={x.id}>
          {#each x.blocchi as b (b.id)}
            {#if b.tipo === 'lavoro'}<LavoroChat lavoro={b} passo={unaVoce} {breve} />{:else}{@render unaVoce(b.voce)}{/if}
          {/each}
          <!-- A turno finito, non mentre Claude lavora ancora: cosa ha cambiato e quanto ci ha messo. -->
          {#if !cima && essenziale && !(occupato && i === turni.length - 1)}
            {#if x.file.length}<ModificheTurnoChat file={x.file} {breve} commit={() => vaiAlCommit(x.file)} />{/if}
            {#if x.durataMs >= 1000}<p class="fine-turno">{durata(x.durataMs)}</p>{/if}
          {/if}
        </div>
      {:else}
        {#if cima}
          {#if cima.panoramica}<!-- la pagina del workflow sta sopra -->
          {:else if !cima.caricato}<p class="nota secondario">{t('chat:dentro.carico')}</p>
          {:else if riportato}<p class="nota secondario">{t('chat:dentro.nonDisponibili')}</p><div class="riportato"><TestoChat testo={riportato} /></div>
          {:else if !inCorsoCima}<p class="nota secondario">{t('chat:dentro.vuoto')}</p>{/if}
        {:else if viva}
          <div class="vuota">
            <span class="marchio" aria-hidden="true">✻</span>
            <h2>{progetto ? t('chat:nuova.titolo', { nome: progetto.nome }) : t('chat:vuota')}</h2>
            <div class="spunti">
              {#each ['spiega', 'rivedi'] as k (k)}<button class="btn" onclick={() => { testo = t('chat:nuova.' + k + 'Testo'); compositore?.fuoco(); }}>{t('chat:nuova.' + k)}</button>{/each}
            </div>
          </div>
        {/if}
      {/each}
      {#if cima}
        {#if inCorsoCima && cima.caricato && !cima.panoramica}<div class="lavora"><span class="marchio gira" aria-hidden="true">✻</span><span role="status">{t('chat:dentro.lavora')}</span></div>{/if}
      {:else if !occupato && inSfondo > 0 && !richiesta}
        <div class="lavora"><span class="marchio gira" aria-hidden="true">✻</span><span role="status">{t('chat:inSfondo', { count: inSfondo })}</span>{#if daQuanto}<span class="tempo secondario" aria-hidden="true">{daQuanto}</span>{/if}</div>
      {:else if occupato && !scrive && !richiesta}
        <div class="lavora"><span class="marchio gira" aria-hidden="true">✻</span><span role="status">{compatta ? t('chat:compatta') : t('chat:lavora')}</span>{#if daQuanto}<span class="tempo secondario" aria-hidden="true">{daQuanto}</span>{/if}</div>
      {/if}
    </div>
  </div>

  <div class="piede" bind:clientHeight={altoPiede}>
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
        <Compositore bind:this={compositore} bind:testo bind:mcpAperto {sessione} {info} {occupato} {inSfondo} {comandiSfondo} {trascinando} {ferma} inviato={() => { inFondo = true; void scendi(true); }} />
        {#if info}<StatoChat {info} {mcpAperto} apriMcp={() => (mcpAperto = !mcpAperto)} />{/if}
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
    </div>
  </div>
</div>

<style>
  /* --claude: l'arancio di Claude, per ciò che è suo (il segno mentre lavora, il tasto per scrivergli). Il resto usa i colori di AI Lab. */
  /* font-family qui: il carattere scelto per la chat (--ui ridefinito sopra) vale anche per il testo che lo eredita. */
  .area { --chat-testo: 14px; position: absolute; inset: 0; isolation: isolate; display: flex; flex-direction: column; background: var(--bg); outline: none; font-family: var(--ui); }
  .nascosta { visibility: hidden; pointer-events: none; }
  .elenco { flex: 1; min-height: 0; overflow: auto; padding: 18px 24px 12px; scrollbar-gutter: stable; }
  /* La grandezza scelta scala tutto ciò che sta nella colonna; la larghezza resta quella scelta, in pixel veri. */
  .turno { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
  .turno + .turno { margin-top: 20px; }
  .turno > :global(*) { min-width: 0; }
  .fine-turno { margin: 0; font-size: 12px; color: var(--text2); }
  .vuota h2 { margin: 0; font-size: 20px; line-height: 26px; font-weight: 600; text-align: center; }
  .spunti { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
  .colonna { container-type: inline-size; display: flex; flex-direction: column; gap: 12px; max-width: calc(var(--chat-larghezza, 780px) / var(--chat-zoom, 1)); margin: 0 auto; zoom: var(--chat-zoom, 1); }
  .vuota { display: grid; justify-items: center; gap: 12px; margin-top: 16vh; }
  .marchio { color: var(--claude); font-size: 15px; line-height: 1; }
  .vuota .marchio { font-size: 32px; }
  .lavora { display: flex; align-items: baseline; gap: 8px; padding-left: 1px; }
  .gira { display: inline-block; width: 19px; text-align: center; animation: respira 1.6s ease-in-out infinite; }
  @keyframes respira { 0%, 100% { transform: rotate(0) scale(.8); opacity: .55; } 50% { transform: rotate(90deg) scale(1.1); opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .gira { animation: none; } }
  .tempo { font-size: 12px; font-variant-numeric: tabular-nums; }

  /* Dentro un agente: in alto dove ci si trova (e come si torna), con gli altri agenti dello stesso workflow a portata di mano. */
  .fascia { display: grid; gap: 6px; padding: 8px 24px; border-bottom: 1px solid var(--line); background: var(--panel); }
  .percorso, .compagni { display: flex; align-items: center; gap: 4px; width: 100%; max-width: var(--chat-larghezza, 780px); margin: 0 auto; min-width: 0; }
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
  .compagno { flex: none; display: inline-flex; align-items: center; gap: 6px; max-width: 220px; height: 24px; padding: 0 10px; border: 1px solid var(--line); border-radius: 6px; background: transparent; color: var(--text2); font-size: 12px; cursor: pointer; }
  .compagno:hover { background: var(--hover); }
  .compagno[aria-pressed='true'] { border-color: var(--ctl); background: var(--raised); color: var(--text); cursor: default; }
  .nome-compagno { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .punto { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--text2); }
  .finito .punto { background: var(--green); }
  .fallito .punto { background: var(--red); }
  .in-corso .punto { background: var(--claude); }
  .nota { margin: 0; font-size: 12px; }
  .riportato { padding: 10px 12px; border: 1px solid var(--line); border-radius: 6px; background: var(--panel); }

  .piede { position: relative; z-index: 6; min-width: 0; padding: 4px 36px 8px 24px; }
  .ritorno { display: flex; align-items: center; gap: 8px; min-height: 46px; padding: 8px 8px 8px 14px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); }
  .dove { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .piede .colonna { gap: 8px; min-width: 0; }
  .piede .colonna > :global(*) { min-width: 0; }
  .tondo { flex: none; display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 1px solid var(--ctl); border-radius: 50%; background: transparent; cursor: pointer; }
  .tondo:hover { background: var(--hover); }
  .ferma-scheda { display: grid; gap: 10px; justify-items: start; padding: 12px 14px; border: 1px solid var(--line); border-radius: 4px; background: var(--panel); }
  .ferma-scheda p { margin: 0; }
  .bottoni { display: flex; gap: 8px; }
  .errore { margin: 0; color: var(--red); overflow-wrap: anywhere; }
</style>
