<script lang="ts">
  import Divisore from './componenti/Divisore.svelte';
  import { onMount, tick } from 'svelte';
  import AlberoProgetti from './componenti/AlberoProgetti.svelte';
  import BarraTitolo from './componenti/BarraTitolo.svelte';
  import CasaProgetto from './componenti/CasaProgetto.svelte';
  import DialogoRimuoviWorktree from './componenti/DialogoRimuoviWorktree.svelte';
  import DialogoWorktree from './componenti/DialogoWorktree.svelte';
  import DialogoInterrompi from './componenti/DialogoInterrompi.svelte';
  import DialogoEliminaSessione from './componenti/DialogoEliminaSessione.svelte';
  import DialogoEliminaSessioni from './componenti/DialogoEliminaSessioni.svelte';
  import DialogoProgetto from './componenti/DialogoProgetto.svelte';
  import DialogoSessione from './componenti/DialogoSessione.svelte';
  import Icona from './componenti/Icona.svelte';
  import IconaStato from './componenti/IconaStato.svelte';
  import Palette from './componenti/Palette.svelte';
  import RichiesteEstensioni from './componenti/RichiesteEstensioni.svelte';
  import type { VoceStatoDto } from '../presentation/contracts/api';
  import { eseguiComandoEstensione, estensioni, seguiEstensioni } from './estensioni.svelte';
  import PannelloReport from './componenti/PannelloReport.svelte';
  import PannelloFile from './componenti/PannelloFile.svelte';
  import PannelloCommit from './componenti/PannelloCommit.svelte';
  import PannelloSfondo from './componenti/PannelloSfondo.svelte';
  import PannelloNote from './componenti/PannelloNote.svelte';
  import PannelloMargine from './componenti/PannelloMargine.svelte';
  import { caricaMargine, margine, seguiMargine, vistaMargine } from './margine.svelte';
  import { conta } from './margineChat';
  import PannelloCronologia from './componenti/PannelloCronologia.svelte';
  import VistaFile from './componenti/VistaFile.svelte';
  import DialogoAmbiente from './componenti/DialogoAmbiente.svelte';
  import DialogoCommit from './componenti/DialogoCommit.svelte';
  import MenuRami from './componenti/MenuRami.svelte';
  import MenuContesto from './componenti/MenuContesto.svelte';
  import { menuContesto } from './menuContesto.svelte';
  import DialogoPull from './componenti/DialogoPull.svelte';
  import DialogoTogliProgetto from './componenti/DialogoTogliProgetto.svelte';
  import DialogoChiusura from './componenti/DialogoChiusura.svelte';
  import DialogoRipristina from './componenti/DialogoRipristina.svelte';
  import DialogoNonRiprendibile from './componenti/DialogoNonRiprendibile.svelte';
  import DialogoConferma from './componenti/DialogoConferma.svelte';
  import DialogoPreferenze from './componenti/DialogoPreferenze.svelte';
  import DialogoScorciatoie from './componenti/DialogoScorciatoie.svelte';
  import DialogoInformazioni from './componenti/DialogoInformazioni.svelte';
  import Terminale from './componenti/Terminale.svelte';
  import Chat from './componenti/Chat.svelte';
  import PannelloBrowser from './componenti/PannelloBrowser.svelte';
  import { misure } from './misure.svelte';
  import { pannelloSessione, aggiornamento, chiediAggiornamento, sfondoChat, agente, aggiornaSessione, apri, apriProgetto, carica, caricaConsumi, caricaCopie, chiudiFile, chiudiScheda, copiaDi, etichettaStato, eViva, prossimaIn, ui, divisione, affianca, togliPannello, chiudiDivisione, noteNonSalvate, puoAffiancare, spostaSessione, spostaFile, spostaDiUno, browser , ripristinaSchede, salvaSchede, ricordaSessioniVive, inChat, infoChat, SOLO, staccaSessione, svuotaNote } from './stato.svelte';
  import TesseraAgente from './componenti/TesseraAgente.svelte';
  import { percento, token, trascorso } from './formati';
  import { t } from './i18n.svelte';

  let palette = $state(false);
  let guida = $state('');

  const aperte = $derived(ui.aperte.map((id) => ui.sessioni.find((s) => s.id === id)).filter((s) => s !== undefined));
  const attiva = $derived(ui.sessioni.find((s) => s.id === ui.attiva));
  const copia = $derived(attiva ? copiaDi(attiva) : undefined);
  const inStato = (stato: string) => ui.sessioni.filter((s) => s.stato === stato).sort((a, b) => a.statoDal.localeCompare(b.statoDal));
  const attese = $derived(inStato('ti-aspetta'));
  const alLavoro = $derived(inStato('al-lavoro'));
  const errori = $derived(inStato('errore'));
  const fumetto = $derived(ui.fumetto ? ui.sessioni.find((s) => s.id === ui.fumetto) : undefined);
  const report = $derived(attiva && ui.report && ui.report.disponibile ? ui.report : null);
  // In chat il contesto lo dice Claude Code stesso; dal registro è una stima (la finestra del modello non si legge dal nome).
  const chatViva = $derived(!!attiva && inChat(attiva) && eViva(attiva));
  const contestoChat = $derived(attiva && chatViva ? infoChat.di[attiva.id]?.contesto?.percento : undefined);
  // In chat il modello si cambia a sessione aperta: vale quello che dice Claude Code ora, non l'ultimo scritto nel registro.
  const modelloInUso = $derived((attiva && chatViva ? infoChat.di[attiva.id]?.nomeModello : '') || report?.modello || '');

  /** Quanti lavori in background hanno le sessioni vive: il numero sul tasto del pannello. */
  /** Le chat a margine della sessione in vista con una risposta da leggere, o in corso: si vedono anche a pannello chiuso. */
  const aMargine = $derived.by(() => {
    if (!attiva) return { daLeggere: 0, inCorso: 0 };
    // Quella aperta non si conta, se la si sta davvero guardando qui: non nella casa del progetto, né se la sessione sta in un'altra finestra.
    const v = ui.destro === 'margine' && ui.vista.tipo === 'sessioni' && !ui.staccate[attiva.id] ? vistaMargine(attiva.id) : null;
    return conta(margine.di[attiva.id] ?? [], v?.tipo === 'chat' ? v.id : null);
  });
  const quanteMargine = $derived(aMargine.daLeggere || aMargine.inCorso);
  $effect(() => { if (attiva) void caricaMargine(attiva.id); });
  // Come il pannello: i lavori in background della sessione attiva.
  const quantiSfondo = $derived.by(() => { const s = attiva, l = s && eViva(s) ? sfondoChat.di[s.id] : undefined; return l ? l.comandi.length + l.agenti : 0; });
  /** Nella casa del progetto i pannelli della sessione non si vedono: i loro tasti non risultano premuti. */
  const inCasa = $derived(ui.vista.tipo === 'progetto');
  function destro(p: NonNullable<typeof ui.destro>) { pannelloSessione(p); }
  const fileAttivo = $derived(ui.fileAperti.find((f) => f.chiave === ui.fileAttivo));
  // Il processo principale chiede conferma alla chiusura anche se ci sono file non salvati.
  $effect(() => window.ade.sistema.nonSalvati(ui.fileAperti.filter((f) => f.sporco).length + noteNonSalvate.n));

  /** Alla richiesta di chiusura: prima si salvano le note in sospeso; se poi non resta nulla da perdere, si chiude senza chiedere. */
  let altreNonSalvate = $state(0);
  async function chiusuraRichiesta(altre: number, vive: number) {
    const note = svuotaNote.f ? await svuotaNote.f() : noteNonSalvate.n;
    if (!vive && !altre && !note && !ui.fileAperti.some((f) => f.sporco)) { window.ade.sistema.finestra('chiudi-confermato'); return; }
    altreNonSalvate = altre;
    ui.dialogo = { tipo: 'chiusura' };
  }

  // La finestra staccata si chiude da sé se la sua sessione sparisce o viene archiviata.
  let caricate = $state(false);
  $effect(() => {
    if (!SOLO || !caricate) return;
    const s = ui.sessioni.find((x) => x.id === SOLO);
    if (!s || s.archiviata) window.ade.sistema.finestra('chiudi');
  });

  function vaiAllaPrima() { const s = attese[0]; if (s) apri(s.id); }

  /** F6 / Maiusc+F6: il fuoco passa al pannello successivo / precedente (albero, centro, cronologia, pannello destro). */
  function cambiaPannello(indietro: boolean) {
    const pannelli = [...document.querySelectorAll<HTMLElement>('[data-pannello]')].filter((p) => p.offsetParent !== null);
    if (!pannelli.length) return;
    const ora = pannelli.findIndex((p) => p.contains(document.activeElement));
    const prossimo = pannelli[(ora + (indietro ? -1 : 1) + pannelli.length) % pannelli.length]!;
    // Al centro conta il terminale visibile; altrove la voce scelta, poi il primo controllo.
    const bersaglio = prossimo.querySelector<HTMLElement>('.area:not(.nascosta) .xterm-helper-textarea')
      ?? prossimo.querySelector<HTMLElement>('[aria-selected="true"], [role="tab"][aria-selected="true"]')
      ?? prossimo.querySelector<HTMLElement>('button:not(:disabled), input:not(:disabled), select, textarea, a[href], [tabindex="0"], [tabindex="-1"]');
    if (bersaglio) bersaglio.focus();
    else { prossimo.tabIndex = -1; prossimo.focus(); }
  }

  // Alt premuto e rilasciato da solo apre il menu principale, come nelle app Windows.
  let altoSolo = false;
  function rilascio(e: KeyboardEvent) {
    if (e.key === 'Alt' && altoSolo && !ui.dialogo) { e.preventDefault(); ui.menuAperto = !ui.menuAperto; }
    altoSolo = false;
  }

  function tasti(e: KeyboardEvent) {
    const k = e.key.toLowerCase();
    // In cattura e fermato qui: il terminale non deve ricevere F6 come sequenza per il programma.
    if (e.key === 'F6' && !e.ctrlKey && !e.altKey) { e.preventDefault(); e.stopPropagation(); cambiaPannello(e.shiftKey); return; }
    altoSolo = e.key === 'Alt';
    if (e.ctrlKey && e.altKey && k === 's') { e.preventDefault(); ui.dialogo = { tipo: 'preferenze' }; return; }
    // La finestra staccata mostra una sessione sola: niente altre sessioni, progetti nuovi, albero, divisione né browser.
    if (SOLO && ((e.ctrlKey && e.shiftKey && ['a', 'p', 'o', 'n', 'b'].includes(k)) || (e.altKey && !e.ctrlKey && e.key === '1') || (e.ctrlKey && e.key === '\\'))) { e.preventDefault(); return; }
    if (e.ctrlKey && e.shiftKey && k === 'a') { e.preventDefault(); vaiAllaPrima(); }
    else if (e.ctrlKey && e.shiftKey && k === 'p') { e.preventDefault(); palette = true; }
    else if (e.ctrlKey && e.shiftKey && k === 'o') { e.preventDefault(); ui.dialogo = { tipo: 'progetto' }; }
    else if (e.ctrlKey && e.shiftKey && k === 'n') { e.preventDefault(); const p = ui.vista.tipo === 'progetto' ? ui.vista.id : attiva?.idProgetto ?? ui.progetti[0]?.id; if (p) ui.dialogo = { tipo: 'sessione', idProgetto: p }; }
    else if (e.altKey && !e.ctrlKey && ['0', '3', '5', '6', '7', '8'].includes(e.key)) { e.preventDefault(); const p = ui.vista.tipo === 'progetto' ? ui.vista.id : attiva?.idProgetto ?? ui.progetti[0]?.id; const sez = ({ '0': 'riepilogo', '3': 'git', '5': 'harness', '6': 'worktree', '7': 'attivita', '8': 'impostazioni' } as const)[e.key as '0']; if (p) apriProgetto(p, sez); }
    else if (e.altKey && !e.ctrlKey && e.key === '1') { e.preventDefault(); ui.sinistro = !ui.sinistro; }
    else if (e.altKey && !e.ctrlKey && e.key === '4') { e.preventDefault(); destro('report'); }
    else if (e.altKey && !e.ctrlKey && e.key === '2') { e.preventDefault(); destro('file'); }
    else if (e.altKey && !e.ctrlKey && e.key === '9') { e.preventDefault(); pannelloSessione('cronologia'); }
    else if (e.ctrlKey && !e.shiftKey && !e.altKey && e.key === '\\') { e.preventDefault(); dividi(); }
    else if (e.ctrlKey && e.shiftKey && !e.altKey && (e.key === 'PageUp' || e.key === 'PageDown')) {
      // Sposta di un posto la scheda in primo piano (come in VS Code). Fermato qui: il terminale scorrerebbe di una pagina.
      e.preventDefault(); e.stopPropagation();
      const verso = e.key === 'PageUp' ? -1 : 1;
      if (ui.fileAttivo) spostaDiUno('file', ui.fileAttivo, verso);
      else if (ui.attiva && ui.vista.tipo !== 'progetto') spostaDiUno('sessione', ui.attiva, verso);
    }
    else if (e.ctrlKey && e.shiftKey && k === 'b' && attiva && !ui.staccate[attiva.id]) { e.preventDefault(); browser.aperti[attiva.id] = !browser.aperti[attiva.id]; }
    else if (e.ctrlKey && !e.shiftKey && k === 'k' && !(e.target instanceof Element && e.target.closest('.xterm'))) { e.preventDefault(); destro('commit'); }
    else if (e.key === 'Escape' && ui.notificheAperte) ui.notificheAperte = false;
  }

  onMount(() => {
    void carica().then(() => { ripristinaSchede(); caricate = true; return caricaConsumi(); });
    // Il browser della sessione è una vista nativa: se ha preso la tastiera, un clic su AI Lab la riprende.
    const suPremi = () => { if (!document.hasFocus()) window.ade.sistema.riprendiFuoco(); };
    window.addEventListener('pointerdown', suPremi, true);
    window.addEventListener('beforeunload', ricordaSessioniVive);
    const via = [
      window.ade.sessioni.suCambio((s) => { aggiornaSessione(s); void caricaCopie(); }),
      window.ade.sessioni.suVai((id) => apri(id)),
      window.ade.sistema.suMassimizzata((m) => (ui.massimizzata = m)),
      window.ade.sistema.suChiusuraRichiesta((altre, vive) => void chiusuraRichiesta(altre, vive)),
      window.ade.sistema.suSessioneTornata((id) => { delete ui.staccate[id]; }),
      window.ade.browser.suStato((id, s) => (browser.stati[id] = s)),
      window.ade.browser.suRichiesta((id) => (browser.aperti[id] = true)),
      window.ade.aggiornamenti.suStato((s) => (aggiornamento.stato = s)),
      window.ade.chat.suStato((id, s) => { if (s.comandi.length || s.inSfondo) sfondoChat.di[id] = { comandi: [...s.comandi], agenti: s.inSfondo }; else delete sfondoChat.di[id]; }),
    ];
    void window.ade.aggiornamenti.leggi().then((s) => (aggiornamento.stato ??= s));
    via.push(seguiEstensioni());
    via.push(seguiMargine());
    const orologio = setInterval(() => (ui.adesso = Date.now()), 15_000);
    const consumi = setInterval(() => void caricaConsumi(), 4_000);
    const copie = setInterval(() => void caricaCopie(), 15_000);
    window.addEventListener('keydown', tasti, true);
    window.addEventListener('keyup', rilascio, true);
    const azzeraAlt = () => (altoSolo = false);
    window.addEventListener('blur', azzeraAlt);
    return () => { via.forEach((f) => f()); clearInterval(orologio); clearInterval(consumi); clearInterval(copie); window.removeEventListener('keydown', tasti, true); window.removeEventListener('keyup', rilascio, true); window.removeEventListener('blur', azzeraAlt); window.removeEventListener('pointerdown', suPremi, true); window.removeEventListener('beforeunload', ricordaSessioniVive); };
  });
  $effect(() => { void ui.attiva; void ui.aperte.length; void [...ui.aperte]; salvaSchede(); });

  $effect(() => { void ui.attiva; ui.report = null; void caricaConsumi(); });

  // Vista divisa. Aprire una sessione che non è nei pannelli la mette al posto di quella attiva (come un gruppo di VS Code).
  // Le voci delle estensioni nella barra di stato: priorità più alta più a sinistra, come in VS Code.
  const vociEstensioni = (lato: VoceStatoDto['allineamento']) => estensioni.voci.filter((v) => v.allineamento === lato).sort((a, b) => b.priorita - a.priorita);
  const diviso = $derived(divisione.pannelli.length >= 2);
  let pannelloFocale = 0;
  $effect(() => {
    const id = ui.attiva;
    if (!id || divisione.pannelli.length < 2) return;
    const i = divisione.pannelli.indexOf(id);
    if (i >= 0) { pannelloFocale = i; return; }
    const nuovi = [...divisione.pannelli]; nuovi[Math.min(pannelloFocale, nuovi.length - 1)] = id; divisione.pannelli = nuovi;
  });
  function stileSlot(i: number): string {
    const inizio = divisione.quote.slice(0, i).reduce((a, b) => a + b, 0) * 100, q = (divisione.quote[i] ?? 0) * 100;
    return divisione.verso === 'colonne' ? `left:${inizio}%;width:${q}%;top:0;bottom:0` : `top:${inizio}%;height:${q}%;left:0;right:0`;
  }
  let areaTerminali = $state<HTMLDivElement>();
  /** Trascina il bordo fra il pannello i e il successivo. */
  function trascinaBordo(e: PointerEvent, i: number) {
    if (e.button !== 0 || !areaTerminali) return;
    e.preventDefault();
    const el = e.currentTarget as HTMLElement; el.setPointerCapture(e.pointerId);
    const r = areaTerminali.getBoundingClientRect(), colonne = divisione.verso === 'colonne';
    const tot = colonne ? r.width : r.height, base = [...divisione.quote], inizio = colonne ? e.clientX : e.clientY;
    const minimo = 160 / tot;
    const muovi = (m: PointerEvent) => {
      const d = ((colonne ? m.clientX : m.clientY) - inizio) / tot, coppia = base[i]! + base[i + 1]!;
      const a = Math.min(coppia - minimo, Math.max(minimo, base[i]! + d));
      const q = [...base]; q[i] = a; q[i + 1] = coppia - a; divisione.quote = q;
    };
    const su = () => { el.removeEventListener('pointermove', muovi); el.removeEventListener('pointerup', su); };
    el.addEventListener('pointermove', muovi); el.addEventListener('pointerup', su);
  }
  // Schede: oltre lo spazio scorrono di lato (rotella), la scelta resta in vista, e un menu le elenca tutte.
  let elencoSchede = $state<HTMLDivElement>();
  let trabocca = $state(false);
  function misuraSchede() { if (elencoSchede) trabocca = elencoSchede.scrollWidth > elencoSchede.clientWidth + 1; }
  function rotellaSchede(e: WheelEvent) {
    if (!elencoSchede || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    e.preventDefault(); elencoSchede.scrollLeft += e.deltaY;
  }
  $effect(() => {
    void ui.attiva; void ui.fileAttivo; void aperte.length; void ui.fileAperti.length;
    const el = elencoSchede; if (!el) return;
    requestAnimationFrame(() => { misuraSchede(); el.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.closest<HTMLElement>('.scheda')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
  });
  $effect(() => {
    const el = elencoSchede; if (!el) return;
    const ro = new ResizeObserver(misuraSchede); ro.observe(el);
    return () => ro.disconnect();
  });
  /** Due file con lo stesso nome: accanto al nome si mostra la cartella che li distingue. */
  const nomeScheda = (f: { percorso: string }) => f.percorso.split('/').pop() ?? f.percorso;
  function cartellaScheda(f: { chiave: string; percorso: string }): string {
    const n = nomeScheda(f).toLowerCase();
    const altri = ui.fileAperti.filter((g) => g.chiave !== f.chiave && nomeScheda(g).toLowerCase() === n);
    if (!altri.length) return '';
    const parti = f.percorso.split('/').slice(0, -1);
    for (let k = 1; k <= parti.length; k++) {
      const coda = parti.slice(-k).join('/');
      if (altri.every((g) => g.percorso.split('/').slice(0, -1).slice(-k).join('/') !== coda)) return coda;
    }
    return parti.join('/') || '.';
  }
  let menuSchede = $state<{ y: number; destra: number; ritorno: HTMLElement } | null>(null);
  let menuSchedeEl = $state<HTMLDivElement>();
  async function apriMenuSchede(e: MouseEvent) {
    const el = e.currentTarget as HTMLElement, r = el.getBoundingClientRect();
    menuSchede = { y: r.bottom + 2, destra: Math.max(8, window.innerWidth - r.right), ritorno: el };
    await tick();
    (menuSchedeEl?.querySelector<HTMLElement>('button.sel') ?? menuSchedeEl?.querySelector<HTMLElement>('button'))?.focus();
  }
  function tastiMenuSchede(e: KeyboardEvent) {
    const voci = [...(menuSchedeEl?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
    const i = voci.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') { e.preventDefault(); const r = menuSchede?.ritorno; menuSchede = null; r?.focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); voci[(i + 1) % voci.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); voci[(i - 1 + voci.length) % voci.length]?.focus(); }
    else if (e.key === 'Tab') { e.preventDefault(); menuSchede = null; }
  }

  // Riordino col trascinamento. Il tipo è proprio: chat e terminale accettano solo «Files», quindi non lo scambiano per un allegato.
  const TIPO_SCHEDA = 'application/x-ailab-scheda';
  const LATI = ['sinistra', 'destra'] as const;
  type TipoScheda = 'sessione' | 'file';
  let trascinata = $state<{ tipo: TipoScheda; chiave: string; nome: string } | null>(null);
  let mira = $state<{ chiave: string; dopo: boolean } | null>(null);
  let latoRilascio = $state<'sinistra' | 'destra' | null>(null);
  let avvioTrascina: ReturnType<typeof setTimeout> | undefined;
  function iniziaTrascina(e: DragEvent, tipo: TipoScheda, chiave: string, nome: string) {
    if (!e.dataTransfer) return;
    e.dataTransfer.setData(TIPO_SCHEDA, chiave);
    e.dataTransfer.effectAllowed = 'move';
    // Dopo l'avvio: cambiare la pagina dentro dragstart può far annullare il trascinamento a Chromium.
    clearTimeout(avvioTrascina);
    avvioTrascina = setTimeout(() => (trascinata = { tipo, chiave, nome }));
  }
  const mia = (e: DragEvent) => !!e.dataTransfer?.types.includes(TIPO_SCHEDA);
  function sopraScheda(e: DragEvent, tipo: TipoScheda, chiave: string) {
    if (!trascinata || trascinata.tipo !== tipo || !mia(e)) return;
    e.preventDefault(); e.dataTransfer!.dropEffect = 'move';
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    mira = { chiave, dopo: e.clientX > r.left + r.width / 2 };
  }
  function rilasciaScheda(e: DragEvent, tipo: TipoScheda, chiave: string) {
    if (!trascinata || trascinata.tipo !== tipo || !mira || !mia(e)) return;
    e.preventDefault();
    const fila = tipo === 'sessione' ? ui.aperte : ui.fileAperti.map((f) => f.chiave);
    const i = fila.indexOf(chiave);
    if (i >= 0) { const a = i + (mira.dopo ? 1 : 0); if (tipo === 'sessione') spostaSessione(trascinata.chiave, a); else spostaFile(trascinata.chiave, a); }
    fineTrascina();
  }
  function sopraLato(e: DragEvent, lato: 'sinistra' | 'destra') {
    if (trascinata?.tipo !== 'sessione' || !mia(e)) return;
    e.preventDefault(); e.dataTransfer!.dropEffect = 'move';
    latoRilascio = lato;
  }
  function rilasciaLato(e: DragEvent, lato: 'sinistra' | 'destra') {
    if (trascinata?.tipo !== 'sessione' || !mia(e)) return;
    e.preventDefault();
    affianca(trascinata.chiave, lato);
    fineTrascina();
  }
  function fineTrascina() { clearTimeout(avvioTrascina); trascinata = null; mira = null; latoRilascio = null; }

  // Menu della scheda (tasto destro o tasto Menu): spostare, affiancare, chiudere.
  let menuScheda = $state<{ tipo: TipoScheda; chiave: string; nome: string; x: number; y: number; ritorno: HTMLElement } | null>(null);
  let menuSchedaEl = $state<HTMLDivElement>();
  async function apriMenuScheda(e: MouseEvent, tipo: TipoScheda, chiave: string, nome: string) {
    e.preventDefault();
    if (SOLO) return;
    const scheda = e.currentTarget as HTMLElement, ritorno = scheda.querySelector<HTMLElement>('[role="tab"]') ?? scheda;
    let x = e.clientX, y = e.clientY;
    // Dalla tastiera il menu arriva senza coordinate: si apre sotto la scheda.
    if (!x && !y) { const r = scheda.getBoundingClientRect(); x = r.left; y = r.bottom + 2; }
    menuScheda = { tipo, chiave, nome, x: Math.max(8, Math.min(x, window.innerWidth - 248)), y: Math.min(y, window.innerHeight - 220), ritorno };
    await tick();
    menuSchedaEl?.querySelector<HTMLElement>('button:not(:disabled)')?.focus();
  }
  function chiudiMenuScheda(rimetti = true) { const r = menuScheda?.ritorno; menuScheda = null; if (rimetti && r?.isConnected) r.focus(); }
  function voceMenuScheda(fai: () => void) { fai(); chiudiMenuScheda(); }
  function tastiMenuScheda(e: KeyboardEvent) {
    const voci = [...(menuSchedaEl?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
    const i = voci.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') { e.preventDefault(); chiudiMenuScheda(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); voci[(i + 1) % voci.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); voci[(i - 1 + voci.length) % voci.length]?.focus(); }
    else if (e.key === 'Tab') { e.preventDefault(); chiudiMenuScheda(false); }
  }

  function dividi() {
    if (diviso) { chiudiDivisione(); return; }
    const altra = aperte.find((s) => s.id !== ui.attiva);
    if (altra) affianca(altra.id);
  }
</script>

<div class="finestra">
  <BarraTitolo apriPalette={() => (palette = true)} />

  <div class="corpo">
    {#if !SOLO}
    <nav class="striscia sx" aria-label={t('app:finestra.strisciaSinistra')}>
      <button class="strumento" class:premuto={ui.sinistro} aria-pressed={ui.sinistro} aria-label={t('app:finestra.progettiSessioni')} title={t('app:finestra.progettiSessioniTitolo')} onclick={() => (ui.sinistro = !ui.sinistro)}>
        <Icona nome="sessioni" dim={20} />
        {#if attese.length}<span class="pallino" aria-hidden="true">{attese.length}</span>{/if}
      </button>
      <span class="spazio"></span>
      <button class="strumento" class:premuto={ui.cronologia && !inCasa} aria-pressed={ui.cronologia && !inCasa} aria-label={t('app:finestra.cronologiaGit')} title={t('app:finestra.cronologiaGitTitolo')} onclick={() => pannelloSessione('cronologia')}><Icona nome="cronologia" dim={20} /></button>
    </nav>

    {#if ui.sinistro}<AlberoProgetti /><Divisore nome="albero" etichetta={t('app:finestra.larghezzaAlbero')} />{/if}
    {/if}

    <main class="centro" data-pannello>
      {#if ui.vista.tipo === 'progetto'}
        <CasaProgetto id={ui.vista.id} sezione={ui.vista.sezione} />
      {/if}
      {#if ui.progetti.length === 0}
        <section class="benvenuto">
          <h1>{t('app:benvenuto.titolo')}</h1>
          <p class="secondario">{t('app:benvenuto.testo')}</p>
          <div class="riga-btn"><button class="btn primario" onclick={() => (ui.dialogo = { tipo: 'progetto' })}><Icona nome="piu" />{t('app:benvenuto.aggiungi')}</button><kbd>Ctrl+Shift+O</kbd></div>
          {#if ui.agenti}
            {@const ag = ui.agenti}
            <div class="agenti-pc" role="group" aria-label={t('app:benvenuto.agentiPc')}>
              <p class="forte piccolo">{t('app:benvenuto.agentiPc')}</p>
              {#each [{ id: 'claude', trovato: ag.claude, guida: 'npm install -g @anthropic-ai/claude-code' }, { id: 'codex', trovato: ag.codex, guida: 'npm install -g @openai/codex' }, { id: 'shell', trovato: ag.shell, guida: '' }] as r (r.id)}
                {@const a = agente(r.id)}
                <div class="agente-pc">
                  <TesseraAgente id={r.id} /><span>{a.nome}</span>
                  {#if r.trovato}<span class="ok">✓</span><span class="secondario" title={r.trovato}>{t('app:benvenuto.trovato')}</span><span></span>
                  {:else}<span class="male">!</span><span class="secondario">{t('app:benvenuto.nonTrovato')}</span><button class="link" onclick={() => (guida = guida === r.id ? '' : r.id)}>{t('app:benvenuto.comeInstallarlo')}</button>{/if}
                </div>
                {#if guida === r.id && r.guida}<p class="guida secondario">{t('app:benvenuto.guidaPrima')} <code>{r.guida}</code>{t('app:benvenuto.guidaDopo')}</p>{/if}
              {/each}
              {#if ag.claude && !ag.node}<p class="guida secondario">{t('app:benvenuto.mancaNode')}</p>{/if}
            </div>
          {/if}
        </section>
      {:else}
        <div class="schede" class:nascosto={ui.vista.tipo === 'progetto'}>
          <div class="elenco" role="tablist" aria-label={t('app:schede.aperte')} bind:this={elencoSchede} onwheel={rotellaSchede} onscroll={misuraSchede}>
            {#each aperte as s (s.id)}
              {@const sel = ui.attiva === s.id && !ui.fileAttivo}
              <div class="scheda" class:sel role="presentation" draggable={!SOLO} class:trascinata={trascinata?.chiave === s.id} class:mira-prima={mira?.chiave === s.id && !mira.dopo && trascinata?.chiave !== s.id} class:mira-dopo={mira?.chiave === s.id && mira.dopo && trascinata?.chiave !== s.id}
                ondragstart={(e) => iniziaTrascina(e, 'sessione', s.id, s.nome)} ondragover={(e) => sopraScheda(e, 'sessione', s.id)} ondrop={(e) => rilasciaScheda(e, 'sessione', s.id)} ondragend={fineTrascina} oncontextmenu={(e) => apriMenuScheda(e, 'sessione', s.id, s.nome)}>
                <button role="tab" aria-selected={sel} title="{s.nome} — {etichettaStato(s.stato)}" onmousedown={(e) => { if (e.button === 1) e.preventDefault(); }} onauxclick={(e) => { if (e.button === 1) { e.preventDefault(); chiudiScheda(s.id); } }} onclick={() => { ui.attiva = s.id; ui.fileAttivo = null; }}>
                  <IconaStato stato={s.stato} /><span class="tronca">{s.nome}</span>
                </button>
                <button class="chiudi" aria-label={t('app:schede.chiudiScheda', { nome: s.nome })} title={t('app:schede.chiudiSchedaTitolo')} onclick={() => chiudiScheda(s.id)}><Icona nome="chiudi" /></button>
              </div>
            {/each}
            {#each ui.fileAperti as f (f.chiave)}
              {@const sel = ui.fileAttivo === f.chiave}
              <div class="scheda" class:sel role="presentation" draggable={!SOLO} class:trascinata={trascinata?.chiave === f.chiave} class:mira-prima={mira?.chiave === f.chiave && !mira.dopo && trascinata?.chiave !== f.chiave} class:mira-dopo={mira?.chiave === f.chiave && mira.dopo && trascinata?.chiave !== f.chiave}
                ondragstart={(e) => iniziaTrascina(e, 'file', f.chiave, nomeScheda(f))} ondragover={(e) => sopraScheda(e, 'file', f.chiave)} ondrop={(e) => rilasciaScheda(e, 'file', f.chiave)} ondragend={fineTrascina} oncontextmenu={(e) => apriMenuScheda(e, 'file', f.chiave, nomeScheda(f))}>
                <button role="tab" aria-selected={sel} title={f.percorso} onmousedown={(e) => { if (e.button === 1) e.preventDefault(); }} onauxclick={(e) => { if (e.button === 1) { e.preventDefault(); chiudiFile(f.chiave); } }} onclick={() => { ui.fileAttivo = f.chiave; ui.attiva = f.idSessione; }}>
                  <Icona nome="file" /><span class="tronca">{nomeScheda(f)}{#if cartellaScheda(f)}<span class="cartella-scheda"> · {cartellaScheda(f)}</span>{/if}</span>{#if f.sporco}<span class="sporco" title={t('app:schede.modificheNonSalvate')} aria-label={t('app:schede.modificheNonSalvateEtichetta')}>●</span>{/if}
                </button>
                <button class="chiudi" aria-label={t('app:schede.chiudiFile', { percorso: f.percorso })} title={t('app:schede.chiudiFileTitolo')} onclick={() => chiudiFile(f.chiave)}><Icona nome="chiudi" /></button>
              </div>
            {/each}
          </div>
          {#if trabocca}
            <button class="icona tutte-schede" aria-label={t('app:schede.tutte')} aria-haspopup="menu" aria-expanded={!!menuSchede} title={t('app:schede.tutteTitolo', { n: aperte.length + ui.fileAperti.length })} onclick={apriMenuSchede}><span class="conta-schede">{aperte.length + ui.fileAperti.length}</span><span class="freccia-giu">▾</span></button>
          {/if}
          {#if attiva}
            <div class="azioni-scheda">
              {#if diviso}
                <button class="icona" aria-label={divisione.verso === 'colonne' ? t('app:schede.disponiRighe') : t('app:schede.disponiColonne')} title={divisione.verso === 'colonne' ? t('app:schede.disponiRigheTitolo') : t('app:schede.disponiColonneTitolo')} onclick={() => (divisione.verso = divisione.verso === 'colonne' ? 'righe' : 'colonne')}><span style:display="flex" style:transform={divisione.verso === 'colonne' ? 'rotate(90deg)' : ''}><Icona nome="affianca" /></span></button>
              {/if}
              {#if !SOLO && !ui.staccate[attiva.id]}
              <button class="icona" class:attivo={diviso} aria-pressed={diviso} disabled={!diviso && aperte.length < 2} aria-label={diviso ? t('app:schede.chiudiDivisa') : t('app:schede.dividi')} title={diviso ? t('app:schede.chiudiDivisaTitolo') : aperte.length < 2 ? t('app:schede.dividiNonPossibile') : t('app:schede.dividiTitolo')} onclick={dividi}><Icona nome="affianca" /></button>
              <button class="icona" class:attivo={browser.aperti[attiva.id]} aria-pressed={!!browser.aperti[attiva.id]} aria-label={t('app:schede.browser')} title={t('app:schede.browserTitolo')} onclick={() => (browser.aperti[attiva.id] = !browser.aperti[attiva.id])}><Icona nome="globo" /></button>
              {/if}
              {#if eViva(attiva)}
                <button class="icona" aria-label={t('app:schede.interrompi')} title={t('app:schede.interrompi')} onclick={() => (ui.dialogo = { tipo: 'interrompi', idSessione: attiva.id })}><Icona nome="ferma" /></button>
              {/if}
            </div>
          {/if}
        </div>
        {#if ui.vista.tipo === 'progetto' || fileAttivo}{:else if attiva?.stato === 'ti-aspetta'}
          <div class="banner attesa" role="note"><IconaStato stato="ti-aspetta" /><span>{attiva.motivo ?? t('app:banner.tiAspetta')}</span></div>
        {:else if attiva?.stato === 'errore'}
          <div class="banner errore" role="note"><IconaStato stato="errore" /><span>{t(attiva.interfaccia === 'chat' ? 'app:banner.erroreChat' : 'app:banner.errore')}</span></div>
        {/if}
        <div class="terminali" class:nascosto={ui.vista.tipo === 'progetto'} bind:this={areaTerminali}>
          {#if trascinata?.tipo === 'sessione' && !fileAttivo && ui.vista.tipo !== 'progetto' && puoAffiancare(trascinata.chiave)}
            <!-- Rilasciando una scheda di sessione su un lato dell'area la si affianca da quella parte. -->
            {#each LATI as lato (lato)}
              <div class="zona-affianca {lato}" class:mira={latoRilascio === lato} role="region" aria-label={t('app:schede.rilascia', { nome: trascinata.nome })} ondragover={(e) => sopraLato(e, lato)} ondragleave={() => { if (latoRilascio === lato) latoRilascio = null; }} ondrop={(e) => rilasciaLato(e, lato)}>
                {#if latoRilascio === lato}<span>{lato === 'sinistra' ? t('app:schede.affiancaSinistra') : t('app:schede.affiancaDestra')}</span>{/if}
              </div>
            {/each}
          {/if}
          <!-- Ogni terminale resta sempre lo stesso: nella vista divisa cambia solo dove sta, così non si perde ciò che mostra. -->
          {#each aperte as s (s.id)}
            {@const i = divisione.pannelli.indexOf(s.id)}
            {@const inDivisione = diviso && i >= 0}
            {@const mostrato = inDivisione || (!diviso && ui.attiva === s.id)}
            {@const visto = !fileAttivo && ui.vista.tipo !== 'progetto' && mostrato}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div class="slot" class:celato={!mostrato} class:diviso={inDivisione} class:focale={inDivisione && ui.attiva === s.id} style={inDivisione ? stileSlot(i) : ''} onpointerdowncapture={() => { if (inDivisione && ui.attiva !== s.id) { ui.attiva = s.id; ui.fileAttivo = null; } }}>
              {#if inDivisione}
                <div class="testa-slot">
                  <IconaStato stato={s.stato} /><span class="tronca">{s.nome}</span><TesseraAgente id={s.agente} />
                  <span class="spazio"></span>
                  <button class="chiudi-slot" aria-label={t('app:divisa.togli', { nome: s.nome })} title={t('app:divisa.togliTitolo')} onclick={() => togliPannello(s.id)}><Icona nome="chiudi" dim={14} /></button>
                </div>
              {/if}
              <div class="corpo-slot">
                <div class="posto-terminale">{#if ui.staccate[s.id]}
                  <div class="staccata">
                    <h3>{t('app:staccata.titolo', { nome: s.nome })}</h3>
                    <p class="secondario">{t('app:staccata.testo')}</p>
                    <div class="bottoni">
                      <button class="btn primario" onclick={() => window.ade.sistema.stacca(s.id)}>{t('app:staccata.mostra')}</button>
                      <button class="btn" onclick={() => window.ade.sistema.riporta(s.id)}>{t('app:staccata.riporta')}</button>
                    </div>
                  </div>
                {:else if inChat(s)}<Chat sessione={s} visibile={!fileAttivo && (inDivisione || (!diviso && ui.attiva === s.id))} attivo={ui.attiva === s.id && !fileAttivo} />{:else}<Terminale sessione={s} visibile={!fileAttivo && (inDivisione || (!diviso && ui.attiva === s.id))} attivo={ui.attiva === s.id && !fileAttivo} />{/if}</div>
                {#if browser.aperti[s.id]}
                  <Divisore nome="browser" verso={-1} etichetta={t('app:finestra.larghezzaBrowser')} />
                  <div class="posto-browser" style:width="min({misure.browser}px, 75%)"><PannelloBrowser sessione={s} visibile={visto} /></div>
                {/if}
              </div>
            </div>
          {/each}
          {#if diviso && !fileAttivo}
            {#each divisione.pannelli.slice(0, -1) as _, i (i)}
              {@const fine = divisione.quote.slice(0, i + 1).reduce((a, b) => a + b, 0) * 100}
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <div class="bordo-slot" class:righe={divisione.verso === 'righe'} style={divisione.verso === 'colonne' ? `left:${fine}%` : `top:${fine}%`} onpointerdown={(e) => trascinaBordo(e, i)} ondblclick={() => (divisione.quote = divisione.pannelli.map(() => 1 / divisione.pannelli.length))} title={t('app:divisa.bordo')}></div>
            {/each}
          {/if}
          {#if fileAttivo}{#key fileAttivo.chiave}<VistaFile f={fileAttivo} />{/key}{/if}
          {#if aperte.length === 0 && !fileAttivo}
            <div class="nessuna">
              <h3>{t('app:nessunaSessione.titolo')}</h3>
              <p class="secondario">{t('app:nessunaSessione.testo')}</p>
              <div class="bottoni">
                <button class="btn primario" onclick={() => { const p = attiva?.idProgetto ?? ui.progetti[0]?.id; if (p) ui.dialogo = { tipo: 'sessione', idProgetto: p }; }}>{t('app:nessunaSessione.nuova')}</button>
                <button class="btn" onclick={() => (palette = true)}>{t('app:nessunaSessione.cerca')}</button>
              </div>
            </div>
          {/if}
        </div>
        {#if ui.cronologia && ui.vista.tipo === 'sessioni'}<Divisore nome="cronologia" verticale={false} verso={-1} etichetta={t('app:finestra.altezzaCronologia')} /><PannelloCronologia />{/if}
      {/if}
    </main>

    {#if ui.vista.tipo === 'sessioni'}
      {#if ui.destro}<Divisore nome="destro" verso={-1} etichetta={t('app:finestra.larghezzaDestro')} />{/if}
      {#if ui.destro === 'report'}<PannelloReport />{:else if ui.destro === 'file'}<PannelloFile />{:else if ui.destro === 'commit'}<PannelloCommit />{:else if ui.destro === 'sfondo'}<PannelloSfondo />{:else if ui.destro === 'note'}<PannelloNote />{:else if ui.destro === 'margine'}<PannelloMargine />{/if}
    {/if}

    <nav class="striscia dx" aria-label={t('app:finestra.strisciaDestra')}>
      <button class="strumento" class:premuto={!inCasa && ui.destro === 'report'} aria-pressed={!inCasa && ui.destro === 'report'} aria-label={t('app:finestra.reportSessione')} title={t('app:finestra.reportSessioneTitolo')} onclick={() => destro('report')}><Icona nome="report" dim={20} /></button>
      <button class="strumento" class:premuto={!inCasa && ui.destro === 'file'} aria-pressed={!inCasa && ui.destro === 'file'} aria-label={t('app:finestra.fileSessione')} title={t('app:finestra.fileSessioneTitolo')} onclick={() => destro('file')}><Icona nome="file" dim={20} /></button>
      <button class="strumento" class:premuto={!inCasa && ui.destro === 'commit'} aria-pressed={!inCasa && ui.destro === 'commit'} aria-label={t('app:finestra.commit')} title={t('app:finestra.commitTitolo')} onclick={() => destro('commit')}><Icona nome="commit" dim={20} /></button>
      <button class="strumento" class:premuto={!inCasa && ui.destro === 'sfondo'} aria-pressed={!inCasa && ui.destro === 'sfondo'} aria-label={quantiSfondo ? t('app:finestra.sfondo') + ' (' + quantiSfondo + ')' : t('app:finestra.sfondo')} title={t('app:finestra.sfondoTitolo')} onclick={() => destro('sfondo')}><Icona nome="sfondo" dim={20} />{#if quantiSfondo}<span class="pallino" aria-hidden="true">{quantiSfondo}</span>{/if}</button>
      <button class="strumento" class:premuto={!inCasa && ui.destro === 'note'} aria-pressed={!inCasa && ui.destro === 'note'} aria-label={t('app:finestra.note')} title={t('app:finestra.noteTitolo')} onclick={() => destro('note')}><Icona nome="nota" dim={20} /></button>
      <button class="strumento" class:premuto={!inCasa && ui.destro === 'margine'} aria-pressed={!inCasa && ui.destro === 'margine'} aria-label={quanteMargine ? `${t('app:finestra.margine')} (${aMargine.daLeggere ? t('app:finestra.margineDaLeggere', { count: aMargine.daLeggere }) : t('app:finestra.margineInCorso', { count: aMargine.inCorso })})` : t('app:finestra.margine')} title={t('app:finestra.margineTitolo')} onclick={() => destro('margine')}><Icona nome="margine" dim={20} />{#if quanteMargine}<span class="pallino" class:novita={aMargine.daLeggere > 0} aria-hidden="true">{quanteMargine}</span>{/if}</button>
    </nav>
  </div>

  <footer class="barra">
    <div class="contatori" class:nascosto={!!SOLO}>
      {#if attese.length}
        <button title={t('app:barraStato.vaiAttesa')} onclick={() => prossimaIn('ti-aspetta')}><IconaStato stato="ti-aspetta" />{trascorso(attese[0]!.statoDal, ui.adesso) === t('formati.ora') ? t('app:barraStato.attesePoco', { count: attese.length }) : t('app:barraStato.attese', { count: attese.length, tempo: trascorso(attese[0]!.statoDal, ui.adesso) })}</button>
      {/if}
      {#if alLavoro.length}
        <button title={t('app:barraStato.vaiAlLavoro')} onclick={() => prossimaIn('al-lavoro')}><IconaStato stato="al-lavoro" />{t('app:barraStato.alLavoro', { count: alLavoro.length })}</button>
      {/if}
      {#if errori.length}
        <button title={t('app:barraStato.vaiErrore')} onclick={() => prossimaIn('errore')}><IconaStato stato="errore" />{t('app:barraStato.errori', { count: errori.length })}</button>
      {/if}
    </div>
    {#each vociEstensioni('sinistra') as v (v.chiave)}{@render voceEstensione(v)}{/each}
    <span class="spazio"></span>
    {#each vociEstensioni('destra') as v (v.chiave)}{@render voceEstensione(v)}{/each}
    {#if aggiornamento.stato?.fase === 'pronto'}
      <button class="aggiorna" title={t('app:aggiornamento.prontoTitolo')} onclick={chiediAggiornamento}><Icona nome="scarica" />{t('app:aggiornamento.pronto', { versione: aggiornamento.stato.versione })}</button>
    {:else if aggiornamento.stato?.fase === 'scarico'}
      <span class="voce" title={t('app:aggiornamento.scaricoTitolo')}><Icona nome="scarica" />{t('app:aggiornamento.scarico', { versione: aggiornamento.stato.versione, percento: aggiornamento.stato.percento })}</span>
    {/if}
    {#if copia?.ramo}
      <span class="voce" title={t('app:barraStato.ramo')}><Icona nome="ramo" />{copia.ramo}{copia.avanti ? ` ↑${copia.avanti}` : ''}{copia.indietro ? ` ↓${copia.indietro}` : ''}</span>
    {/if}
    {#if attiva}<span>{agente(attiva.agente).nome}{modelloInUso ? ` · ${modelloInUso}` : ''}</span>{/if}
    {#if contestoChat !== undefined}<span title={t('app:barraStato.contestoTitolo')}>{t('app:barraStato.contesto', { percento: contestoChat })}</span>{:else if report && !chatViva}<span title={t('app:barraStato.contestoTitolo')}>{t('app:barraStato.contesto', { percento: percento(report.contesto, report.finestra) })}</span>{/if}
    {#if ui.oggi && ui.oggi.token > 0}<span title={t('app:barraStato.oggiTitolo', { count: ui.oggi.sessioni })}>{t('app:barraStato.oggi', { token: token(ui.oggi.token) })}</span>{/if}
    <span class="voce" title={t('app:barraStato.pannelloTitolo')}><Icona nome="tastiera" />{t('app:barraStato.pannello')}</span>
  </footer>
</div>

{#if !SOLO && fumetto && fumetto.stato === 'ti-aspetta'}
  <div class="fumetto" role="group" aria-label={t('app:fumetto.etichetta')}>
    <span class="ic"><IconaStato stato="ti-aspetta" /></span>
    <div class="testo">
      <span class="forte">{t('app:fumetto.titolo', { nome: fumetto.nome })}</span>
      <span class="secondario">{fumetto.motivo ?? t('app:fumetto.testo')}</span>
      <div class="riga"><button class="btn primario" onclick={() => apri(fumetto.id)}>{t('app:fumetto.vai')}</button><kbd>Ctrl+Shift+A</kbd></div>
    </div>
    <button class="icona" aria-label={t('app:fumetto.chiudi')} title={t('app:fumetto.chiudi')} onclick={() => (ui.fumetto = null)}><Icona nome="chiudi" /></button>
  </div>
{/if}

{#snippet voceEstensione(v: VoceStatoDto)}
  {#if v.comando}<button class="voce" title={v.suggerimento} onclick={() => void eseguiComandoEstensione(v.comando)}>{v.testo}</button>
  {:else}<span class="voce" title={v.suggerimento}>{v.testo}</span>{/if}
{/snippet}

{#if palette && !SOLO}<Palette chiudi={() => (palette = false)} />{/if}
<RichiesteEstensioni />

{#if ui.dialogo?.tipo === 'progetto'}
  <DialogoProgetto />
{:else if ui.dialogo?.tipo === 'pull'}
  <DialogoPull ramo={ui.dialogo.ramo} altre={ui.dialogo.altre} conferma={ui.dialogo.conferma} />
{:else if ui.dialogo?.tipo === 'preferenze'}
  <DialogoPreferenze />
{:else if ui.dialogo?.tipo === 'ambiente'}
  <DialogoAmbiente livello={ui.dialogo.livello} nome={ui.dialogo.nome} />
{:else if ui.dialogo?.tipo === 'scorciatoie'}
  <DialogoScorciatoie />
{:else if ui.dialogo?.tipo === 'informazioni'}
  <DialogoInformazioni />
{:else if ui.dialogo?.tipo === 'sessione'}
  <DialogoSessione idProgetto={ui.dialogo.idProgetto} cartella={ui.dialogo.cartella} partiDa={ui.dialogo.partiDa} />
{:else if ui.dialogo?.tipo === 'interrompi'}
  <DialogoInterrompi idSessione={ui.dialogo.idSessione} />
{:else if ui.dialogo?.tipo === 'elimina-sessioni'}
  <DialogoEliminaSessioni ids={ui.dialogo.ids} />
{:else if ui.dialogo?.tipo === 'elimina-sessione'}
  <DialogoEliminaSessione idSessione={ui.dialogo.idSessione} />
{:else if ui.dialogo?.tipo === 'worktree'}
  <DialogoWorktree idProgetto={ui.dialogo.idProgetto} poi={ui.dialogo.poiSessione ? (percorso, idProgetto) => (ui.dialogo = { tipo: 'sessione', idProgetto, cartella: percorso }) : undefined} />
{:else if ui.dialogo?.tipo === 'commit'}
  <DialogoCommit nome={ui.dialogo.nome} file={ui.dialogo.file} conferma={ui.dialogo.conferma} />
{:else if ui.dialogo?.tipo === 'non-riprendibile'}
  <DialogoNonRiprendibile />
{:else if ui.dialogo?.tipo === 'conferma'}
  <DialogoConferma titolo={ui.dialogo.titolo} testo={ui.dialogo.testo} pulsante={ui.dialogo.pulsante} conferma={ui.dialogo.conferma} />
{:else if ui.dialogo?.tipo === 'ripristina'}
  <DialogoRipristina />
{:else if ui.dialogo?.tipo === 'chiusura'}
  <DialogoChiusura altre={altreNonSalvate} />
{:else if ui.dialogo?.tipo === 'togli-progetto'}
  <DialogoTogliProgetto idProgetto={ui.dialogo.idProgetto} />
{:else if ui.dialogo?.tipo === 'rimuovi-worktree'}
  <DialogoRimuoviWorktree idProgetto={ui.dialogo.idProgetto} percorso={ui.dialogo.percorso} />
{/if}

{#if ui.menuRami}{#key ui.menuRami}<MenuRami m={ui.menuRami} />{/key}{/if}
{#if menuContesto.aperto}{#key menuContesto.aperto}<MenuContesto m={menuContesto.aperto} />{/key}{/if}

{#if menuScheda}
  {@const m = menuScheda}
  {@const fila = m.tipo === 'sessione' ? ui.aperte : ui.fileAperti.map((f) => f.chiave)}
  {@const i = fila.indexOf(m.chiave)}
  {@const affiancabile = m.tipo === 'sessione' && puoAffiancare(m.chiave)}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="cattura" onpointerdown={() => chiudiMenuScheda(false)} oncontextmenu={(e) => { e.preventDefault(); chiudiMenuScheda(false); }}></div>
  <div class="menu-schede" role="menu" tabindex="-1" aria-label={t('app:schede.menuScheda', { nome: m.nome })} style:top="{m.y}px" style:left="{m.x}px" bind:this={menuSchedaEl} onkeydown={tastiMenuScheda}>
    <button role="menuitem" disabled={i <= 0} onclick={() => voceMenuScheda(() => spostaDiUno(m.tipo, m.chiave, -1))}><span class="tronca">{t('app:schede.spostaSinistra')}</span><span class="tasto secondario">Ctrl+Shift+PgUp</span></button>
    <button role="menuitem" disabled={i < 0 || i >= fila.length - 1} onclick={() => voceMenuScheda(() => spostaDiUno(m.tipo, m.chiave, 1))}><span class="tronca">{t('app:schede.spostaDestra')}</span><span class="tasto secondario">Ctrl+Shift+PgDn</span></button>
    {#if m.tipo === 'sessione'}
      <div class="separatore" role="separator"></div>
      {#each LATI as lato (lato)}
        <button role="menuitem" disabled={!affiancabile} title={affiancabile ? undefined : divisione.pannelli.length >= 4 ? t('app:schede.affiancaPieno') : t('app:schede.dividiNonPossibile')} onclick={() => voceMenuScheda(() => affianca(m.chiave, lato))}><span class="tronca">{lato === 'sinistra' ? t('app:schede.affiancaSinistra') : t('app:schede.affiancaDestra')}</span></button>
      {/each}
      <button role="menuitem" disabled={!!browser.aperti[m.chiave]} title={browser.aperti[m.chiave] ? t('app:schede.staccaBrowser') : undefined} onclick={() => voceMenuScheda(() => void staccaSessione(m.chiave))}><span class="tronca">{t('app:schede.stacca')}</span></button>
    {/if}
    <div class="separatore" role="separator"></div>
    <button role="menuitem" onclick={() => voceMenuScheda(() => (m.tipo === 'sessione' ? chiudiScheda(m.chiave) : chiudiFile(m.chiave)))}><span class="tronca">{t('app:schede.chiudi')}</span></button>
  </div>
{/if}

{#if menuSchede}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="cattura" onpointerdown={() => (menuSchede = null)}></div>
  <div class="menu-schede" role="menu" tabindex="-1" aria-label={t('app:schede.tutte')} style:top="{menuSchede.y}px" style:right="{menuSchede.destra}px" bind:this={menuSchedeEl} onkeydown={tastiMenuSchede}>
    {#if aperte.length}<div class="titolo-menu secondario">{t('app:schede.menuSessioni')}</div>{/if}
    {#each aperte as s (s.id)}
      <button role="menuitem" class:sel={ui.attiva === s.id && !ui.fileAttivo} onclick={() => { ui.attiva = s.id; ui.fileAttivo = null; menuSchede = null; }}><IconaStato stato={s.stato} /><span class="tronca">{s.nome}</span></button>
    {/each}
    {#if ui.fileAperti.length}<div class="titolo-menu secondario">{t('app:schede.menuFile')}</div>{/if}
    {#each ui.fileAperti as f (f.chiave)}
      <button role="menuitem" class:sel={ui.fileAttivo === f.chiave} title={f.percorso} onclick={() => { ui.fileAttivo = f.chiave; ui.attiva = f.idSessione; menuSchede = null; }}><Icona nome="file" /><span class="tronca">{nomeScheda(f)}{#if f.sporco} ●{/if}</span><span class="secondario tronca piccolo-menu">{f.percorso.split('/').slice(0, -1).join('/')}</span></button>
    {/each}
  </div>
{/if}

<style>
  .finestra { height: 100%; display: flex; flex-direction: column; }
  .corpo { flex: 1; min-height: 0; display: flex; }
  .striscia { width: 40px; flex: none; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 6px 0; background: var(--panel); }
  .striscia.sx { border-right: 1px solid var(--line); }
  .striscia.dx { border-left: 1px solid var(--line); }
  .strumento { position: relative; width: 32px; height: 32px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 6px; background: transparent; color: var(--text2); cursor: pointer; }
  .strumento:hover { background: var(--hover); color: var(--text); }
  .strumento.premuto { background: var(--raised); color: var(--text); }
  .pallino.novita { background: var(--blue); }
  .pallino { position: absolute; top: -3px; right: -3px; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 8px; background: var(--orange); color: var(--bg); font: 600 12px/16px var(--ui); text-align: center; }
  .centro { flex: 1; display: flex; flex-direction: column; min-width: 0; min-height: 0; background: var(--bg); }
  .benvenuto { margin: auto; max-width: 520px; text-align: center; display: grid; gap: 12px; justify-items: center; }
  .benvenuto h1 { font-size: 20px; margin: 0; }
  .benvenuto p { margin: 0; }
  .riga-btn { display: flex; align-items: center; gap: 10px; }
  .riga-btn .btn { display: inline-flex; align-items: center; gap: 6px; }
  .agenti-pc { width: 100%; max-width: 500px; margin-top: 20px; padding: 12px 16px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); text-align: left; display: grid; gap: 8px; }
  .agenti-pc > p { margin: 0 0 2px; }
  .agente-pc { display: grid; grid-template-columns: 18px 110px 16px 1fr auto; align-items: center; gap: 10px; }
  .ok { color: var(--green); }
  .male { color: var(--orange); font-weight: 700; text-align: center; }
  .link { border: 0; background: transparent; color: var(--blue); cursor: pointer; padding: 0; }
  .link:hover { text-decoration: underline; }
  .guida { margin: 0 0 0 28px !important; font-size: 12px; }
  .guida code { font-family: var(--mono); color: var(--text); }
  .piccolo { font-size: 12px; }
  .schede { height: 36px; flex: none; display: flex; align-items: center; background: var(--panel); border-bottom: 1px solid var(--line); }
  .elenco { flex: 1; min-width: 0; height: 36px; display: flex; overflow-x: auto; overflow-y: hidden; }
  .elenco::-webkit-scrollbar { height: 3px; }
  .elenco::-webkit-scrollbar-thumb { border: 0; background: transparent; }
  .elenco:hover::-webkit-scrollbar-thumb { background: var(--ctl); }
  .cartella-scheda { color: var(--text2); }
  .cattura { position: fixed; inset: 0; z-index: 59; }
  .sporco { color: var(--text); font-size: 10px; margin-left: 2px; }
  .tutte-schede { flex: none; width: auto; padding: 0 6px; gap: 2px; display: flex; align-items: center; font-size: 12px; color: var(--text2); }
  .conta-schede { font-variant-numeric: tabular-nums; }
  .freccia-giu { font-size: 10px; }
  .menu-schede { position: fixed; z-index: 60; min-width: 240px; max-width: 420px; max-height: 60vh; overflow: auto; background: var(--panel); border: 1px solid var(--ctl); border-radius: 8px; padding: 4px; box-shadow: var(--ombra); }
  .menu-schede button { display: flex; align-items: center; gap: 8px; width: 100%; height: 28px; padding: 0 8px; border: 0; border-radius: 4px; background: transparent; color: var(--text); cursor: pointer; text-align: left; font-size: 13px; }
  .menu-schede button:hover, .menu-schede button:focus-visible { background: var(--sel); outline: none; }
  .menu-schede button.sel { font-weight: 600; }
  .menu-schede button:disabled { color: var(--text2); opacity: .55; cursor: default; background: transparent; }
  .menu-schede .tasto { margin-left: auto; padding-left: 16px; font-size: 12px; }
  .menu-schede .separatore { height: 1px; margin: 4px 0; background: var(--line); }
  .scheda.trascinata { opacity: .45; }
  .scheda.mira-prima { box-shadow: inset 2px 0 0 var(--tab); }
  .scheda.mira-dopo { box-shadow: inset -2px 0 0 var(--tab); }
  .zona-affianca { position: absolute; top: 0; bottom: 0; width: 25%; z-index: 30; display: grid; place-items: center; }
  .zona-affianca.sinistra { left: 0; }
  .zona-affianca.destra { right: 0; }
  .zona-affianca.mira { width: 50%; background: color-mix(in srgb, var(--tab) 18%, transparent); outline: 2px dashed var(--tab); outline-offset: -6px; }
  .zona-affianca span { padding: 4px 10px; border-radius: 4px; background: var(--raised); color: var(--text); font-size: 13px; }
  .titolo-menu { font-size: 12px; padding: 6px 8px 2px; }
  .piccolo-menu { font-size: 12px; margin-left: auto; max-width: 45%; }
  .scheda { position: relative; flex: 0 0 auto; min-width: 120px; max-width: 220px; display: flex; align-items: center; gap: 2px; padding-right: 4px; }
  .scheda.sel { background: var(--bg); box-shadow: inset 0 -2px 0 var(--tab); }
  .scheda [role='tab'] { flex: 1; min-width: 0; height: 36px; display: flex; align-items: center; gap: 8px; padding: 0 4px 0 12px; border: 0; background: transparent; color: var(--text2); cursor: pointer; }
  .scheda.sel [role='tab'] { color: var(--text); }
  .scheda:hover [role='tab'] { color: var(--text); }
  .chiudi { width: 24px; height: 24px; flex: none; display: grid; place-items: center; padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--text2); cursor: pointer; opacity: 0; }
  .scheda.sel .chiudi, .scheda:hover .chiudi, .chiudi:focus-visible { opacity: 1; }
  .chiudi:hover { background: var(--hover); color: var(--text); }
  .azioni-scheda { flex: none; display: flex; gap: 2px; padding: 0 6px; }
  .tronca { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .banner { flex: none; display: flex; align-items: center; gap: 8px; min-height: 36px; padding: 4px 12px; border-bottom: 1px solid var(--line); }
  .banner.attesa { background: var(--fondo-avviso); }
  .banner.errore { background: var(--fondo-errore); }
  .terminali { position: relative; flex: 1; min-height: 0; }
  .slot { position: absolute; inset: 0; display: flex; flex-direction: column; }
  .slot.diviso { inset: auto; border: 1px solid var(--line); }
  /* Le sessioni non a schermo restano montate (terminale e browser non si perdono) ma non si vedono e non prendono i clic:
     altrimenti la barra del browser di una sessione resta sopra le altre e i clic finiscono sul pannello sbagliato. */
  .slot.celato { visibility: hidden; pointer-events: none; }
  .slot.focale { border-color: var(--tab); }
  .testa-slot { height: 26px; flex: none; display: flex; align-items: center; gap: 6px; padding: 0 4px 0 10px; background: var(--panel); border-bottom: 1px solid var(--line); font-size: 12px; color: var(--text2); }
  .slot.focale .testa-slot { color: var(--text); }
  .corpo-slot { position: relative; flex: 1; min-height: 0; display: flex; }
  .posto-terminale { position: relative; flex: 1; min-width: 0; }
  .posto-browser { flex: none; min-width: 0; height: 100%; }
  .chiudi-slot { width: 20px; height: 20px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--text2); cursor: pointer; }
  .chiudi-slot:hover { background: var(--hover); color: var(--text); }
  .bordo-slot { position: absolute; top: 0; bottom: 0; width: 8px; margin-left: -4px; cursor: col-resize; z-index: 3; }
  .bordo-slot.righe { top: auto; bottom: auto; left: 0; right: 0; width: auto; height: 8px; margin: -4px 0 0; cursor: row-resize; }
  .bordo-slot:hover { background: color-mix(in srgb, var(--tab) 60%, transparent); }
  .icona.attivo { background: var(--sel); color: var(--text); }
  .nascosto { display: none !important; }
  .staccata { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 24px; text-align: center; }
  .staccata h3 { margin: 0; font-size: 16px; line-height: 22px; font-weight: 600; }
  .staccata p { margin: 0; }
  .staccata .bottoni { display: flex; gap: 8px; }
  .nessuna { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 24px; text-align: center; }
  .nessuna h3 { margin: 0; font-size: 16px; line-height: 22px; font-weight: 600; }
  .nessuna p { margin: 0; }
  .bottoni { display: flex; gap: 8px; margin-top: 4px; }
  .barra { height: 24px; flex: none; display: flex; align-items: center; gap: 12px; padding: 0 8px; background: var(--panel); border-top: 1px solid var(--line); color: var(--text2); font-size: 12px; white-space: nowrap; }
  .contatori { display: flex; align-items: center; gap: 2px; }
  .contatori button { height: 24px; display: flex; align-items: center; gap: 6px; padding: 0 6px; border: 0; border-radius: 4px; background: transparent; color: var(--text); font-size: 12px; cursor: pointer; }
  .contatori button:hover { background: var(--hover); }
  .voce { display: flex; align-items: center; gap: 4px; }
  .spazio { flex: 1; }
  button.voce { height: 20px; padding: 0 6px; border: 0; border-radius: 4px; background: transparent; color: inherit; font-size: 12px; cursor: pointer; }
  button.voce:hover { background: var(--hover); color: var(--text); }
  .aggiorna { height: 20px; display: flex; align-items: center; gap: 4px; padding: 0 8px; border: 1px solid var(--blue); border-radius: 4px; background: transparent; color: var(--blue); font-size: 12px; cursor: pointer; }
  .aggiorna:hover { background: var(--hover); }
  .fumetto { position: fixed; right: 52px; bottom: 36px; z-index: 10; width: 360px; padding: 12px 8px 12px 14px; border: 1px solid var(--ctl); border-radius: 8px; background: var(--panel); box-shadow: inset 3px 0 0 var(--orange), 0 8px 24px rgba(0,0,0,.5); display: flex; gap: 10px; }
  .fumetto .ic { display: flex; padding-top: 1px; }
  .fumetto .testo { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
  .fumetto .riga { display: flex; align-items: center; gap: 8px; margin-top: 6px; }
  .forte { font-weight: 600; }
  kbd { flex: none; padding: 1px 6px; border: 1px solid var(--line); border-radius: 4px; font: 12px/16px var(--mono); color: var(--text2); }
</style>
