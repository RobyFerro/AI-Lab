<script lang="ts">
  import { onMount } from 'svelte';
  import { Terminal } from '@xterm/xterm';
  import { FitAddon } from '@xterm/addon-fit';
import { ImageAddon } from '@xterm/addon-image';
import { registraLinkImmagini, type Bersaglio } from '../linkImmagini';
  import { apriWeb, registraLinkWeb } from '../linkWeb';
  import type { SessioneDto } from '../../presentation/contracts/api';
  import { aggiornaSessione, esito, eViva, impostaPreferenza, togliSessione, ui } from '../stato.svelte';
  import { registraMisura } from '../anteprime';
  import { opzioniXterm, TEMI, TERMINALE_PREDEFINITO } from '../temiTerminale';
  import { t } from '../i18n.svelte';

  // attivo: riceve il fuoco della tastiera. Nella vista divisa più terminali sono visibili, uno solo è attivo.
  let { sessione, visibile, attivo = visibile }: { sessione: SessioneDto; visibile: boolean; attivo?: boolean } = $props();
  let contenitore: HTMLDivElement;
  let term: Terminal | undefined;
  let fit: FitAddon | undefined;
  let avviando = $state(false);
  /** Avviato, ma il programma non ha ancora scritto nulla di visibile: si mostra l'apertura in corso. */
  let inApertura = $state(false);
  let riprende = $state(false);
  let scadenzaApertura: ReturnType<typeof setTimeout> | undefined;
  function fineApertura() { inApertura = false; clearTimeout(scadenzaApertura); }
  /** Testo leggibile, tolte le sequenze di controllo: le prime che arrivano (nascondi cursore, pulisci) non contano. */
  const visibileIn = (d: string) => /\S/.test(d.replace(/\x1b\[[0-?]*[ -\/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[@-_]/g, ''));
  /** L'ultimo avvio è fallito perché il programma dell'agente non c'è (SES_004). */
  let mancante = $state('');
  let guida = $state(false);
  let soloCartella = $state(false);
  const GUIDE: Record<string, string> = { claude: 'npm install -g @anthropic-ai/claude-code', codex: 'npm install -g @openai/codex' };

  const viva = $derived(eViva(sessione));

  // Immagini e file: arrivano all'agente come percorsi incollati (Claude Code li allega come immagini).
  const citato = (p: string) => (/\s/.test(p) ? '"' + p + '"' : p);
  let trascinando = $state(false);
  // Anteprima delle immagini citate nel terminale: al passaggio un riquadro piccolo, al clic la vista grande.
  let passa = $state<{ url: string; x: number; y: number } | null>(null);
  let grande = $state<{ url: string; percorso: string } | null>(null);
  let ultimoPassaggio = '';
  async function suPassa(b: Bersaglio | null) {
    ultimoPassaggio = b?.percorso ?? '';
    if (!b) { passa = null; return; }
    const r = await window.ade.sistema.leggiImmagine(b.percorso, sessione.cartella);
    if (r && ultimoPassaggio === b.percorso) passa = { url: r.url, x: b.x, y: b.y };
  }
  async function suApri(percorso: string) {
    passa = null;
    const r = await window.ade.sistema.leggiImmagine(percorso, sessione.cartella);
    if (r) { grande = r; queueMicrotask(() => (contenitore.parentElement?.querySelector('.grande') as HTMLElement | null)?.focus()); }
  }
  let ultimoIncolla = 0;
  async function incollaImmagine(blob: Blob) {
    const p = await window.ade.sistema.salvaImmagine(new Uint8Array(await blob.arrayBuffer()), blob.type);
    if (p) term?.paste(citato(p) + ' ');
    term?.focus();
  }
  /** Ctrl+V con solo un'immagine negli appunti: il browser non genera l'evento paste, la si legge dagli appunti. */
  async function incollaDagliAppunti() {
    const voci = await navigator.clipboard.read().catch(() => []);
    if (voci.some((v) => v.types.includes('text/plain'))) return;
    const voce = voci.find((v) => v.types.some((t) => t in TIPI_IMMAGINE));
    const tipo = voce?.types.find((t) => t in TIPI_IMMAGINE);
    if (voce && tipo && viva) await incollaImmagine(await voce.getType(tipo));
  }
  const TIPI_IMMAGINE: Record<string, true> = { 'image/png': true, 'image/jpeg': true, 'image/gif': true, 'image/webp': true };
  async function incolla(e: ClipboardEvent) {
    ultimoIncolla = Date.now();
    const dati = e.clipboardData;
    if (!dati || !term || !viva) return;
    const immagine = [...dati.items].find((i) => i.kind === 'file' && i.type.startsWith('image/'));
    const file = [...dati.files].filter((f) => !f.type.startsWith('image/') || !immagine);
    // Testo e immagine insieme (es. da un foglio di calcolo): vince il testo, come altrove.
    if (!immagine && file.length === 0) return;
    if (dati.getData('text/plain') && !file.length) return;
    e.preventDefault();
    e.stopPropagation();
    const percorsi = file.map((f) => window.ade.sistema.percorsoFile(f)).filter(Boolean);
    const blob = immagine?.getAsFile();
    if (blob && percorsi.length === 0) return void incollaImmagine(blob);
    if (percorsi.length) term.paste(percorsi.map(citato).join(' ') + ' ');
    term.focus();
  }
  function rilascia(e: DragEvent) {
    trascinando = false;
    const file = [...(e.dataTransfer?.files ?? [])];
    if (!file.length || !term || !viva) return;
    e.preventDefault();
    const percorsi = file.map((f) => window.ade.sistema.percorsoFile(f)).filter(Boolean);
    if (percorsi.length) term.paste(percorsi.map(citato).join(' ') + ' ');
    term.focus();
  }
  function sopra(e: DragEvent) {
    if (!viva || !e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    trascinando = true;
  }

  const profilo = $derived(ui.preferenze?.terminale ?? TERMINALE_PREDEFINITO);
  const sfondo = $derived((TEMI[profilo.tema] ?? TEMI['ailab-scuro']).sfondo);
  // Cambiate le preferenze, il terminale aperto si adegua subito (carattere, colori, cursore, storico…).
  $effect(() => {
    const o = opzioniXterm(profilo);
    if (!term) return;
    Object.assign(term.options, o);
    adatta();
  });
  let erroreScelta = $state('');
  async function scegliPercorso() {
    const domanda = sessione.agente === 'claude' ? t('app-terminale:terminale.dove', { nome: 'Claude Code' }) : sessione.agente === 'codex' ? t('app-terminale:terminale.dove', { nome: 'Codex' }) : t('app-terminale:terminale.doveShell');
    const f = await window.ade.sistema.scegliProgramma(domanda);
    if (!f) return;
    const chiave = sessione.agente === 'claude' ? 'percorso.claude' : sessione.agente === 'codex' ? 'percorso.codex' : 'percorso.shell';
    erroreScelta = (await impostaPreferenza(chiave, f)) ?? '';
    if (!erroreScelta) void avvia();
  }

  function adatta() {
    if (!term || !fit || !visibile) return;
    // Dietro la pagina del progetto il riquadro misura zero: adattarsi stringerebbe a poche colonne anche il programma.
    if (!contenitore.offsetWidth || !contenitore.offsetHeight) return;
    fit.fit();
    window.ade.terminale.dimensiona(sessione.id, term.cols, term.rows);
    registraMisura(sessione.id, term.cols, term.rows);
  }

  async function avvia(daCapo = false) {
    if (!term || avviando) return;
    avviando = true;
    riprende = sessione.riprendibile && !daCapo;
    inApertura = true;
    clearTimeout(scadenzaApertura);
    // Rete di sicurezza: un programma che non scrive nulla non lascia la schermata d'attesa per sempre.
    scadenzaApertura = setTimeout(fineApertura, 30_000);
    adatta();
    const r = await window.ade.sessioni.avvia(sessione.id, term.cols, term.rows, daCapo);
    avviando = false;
    mancante = !r.ok && (r.errore.codice === 'SES_004' || r.errore.codice === 'SES_008') ? r.errore.messaggio : '';
    soloCartella = !r.ok && r.errore.codice === 'SES_008';
    if (!r.ok) fineApertura();
    if (!r.ok && r.errore.codice === 'SES_007') {
      ui.dialogo = { tipo: 'non-riprendibile', nome: sessione.nome, conferma: () => void avvia(true) };
      return;
    }
    if (!r.ok && mancante) return;
    const s = esito(r);
    if (s) aggiornaSessione(s);
    term.focus();
  }

  onMount(() => {
    // I link dichiarati dai programmi (OSC 8) si aprono come gli altri, solo se sono indirizzi web.
    term = new Terminal({ ...opzioniXterm(profilo), allowProposedApi: false, linkHandler: { activate: (_e, testo) => { if (/^(https?:|mailto:)/i.test(testo)) apriWeb(testo); } } });
    // Copia alla selezione, come in iTerm2: solo se scelta nelle preferenze.
    term.onSelectionChange(() => { if (profilo.copiaSelezione && term?.hasSelection()) void navigator.clipboard.writeText(term.getSelection()); });
    fit = new FitAddon();
    term.loadAddon(fit);
    // Immagini stampate dai programmi (Sixel e protocollo di iTerm2), come in iTerm2.
    term.loadAddon(new ImageAddon({ sixelSizeLimit: 25_000_000, storageLimit: 64 }));
    term.open(contenitore);
    const link = registraLinkImmagini(term, (b) => void suPassa(b), (p) => void suApri(p));
    const linkWeb = registraLinkWeb(term);
    // In cattura: prima di xterm, che con solo un'immagine negli appunti non incollerebbe nulla.
    const suIncolla = (e: ClipboardEvent) => void incolla(e);
    contenitore.addEventListener('paste', suIncolla, true);
    term.attachCustomKeyEventHandler((e) => {
      // Ctrl+V incolla, come in Windows Terminal: xterm non manda ^V al programma e il browser genera l'evento paste.
      if (e.ctrlKey && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'v') {
        if (e.type === 'keydown') {
          const t = Date.now();
          // Con solo un'immagine negli appunti il browser non genera paste: la si legge dagli appunti.
          setTimeout(() => { if (ultimoIncolla < t) void incollaDagliAppunti(); }, 80);
        }
        return false;
      }
      return true;
    });
    adatta();
    // Lo storico si rilegge e basta: le domande che conteneva (es. «che terminale sei?») hanno già avuto risposta dal terminale di prima,
    // e le risposte di xterm andrebbero al programma come testo digitato. Finché lo si scrive, ciò che xterm produce si scarta.
    let rileggo = true;
    void window.ade.terminale.storico(sessione.id).then((t) => { if (t && term) term.write(t, () => (rileggo = false)); else rileggo = false; });
    const via = window.ade.terminale.suDati((id, dati) => { if (id !== sessione.id) return; term?.write(dati); if (inApertura && visibileIn(dati)) fineApertura(); });
    term.onData((d) => { if (!rileggo) window.ade.terminale.scrivi(sessione.id, d); });
    const osserva = new ResizeObserver(() => adatta());
    osserva.observe(contenitore);
    if (ui.daAvviare[sessione.id]) { delete ui.daAvviare[sessione.id]; void avvia(); }
    return () => { clearTimeout(scadenzaApertura); via(); osserva.disconnect(); contenitore.removeEventListener('paste', suIncolla, true); link.dispose(); linkWeb.dispose(); term?.dispose(); };
  });

  $effect(() => { const a = attivo; if (visibile) queueMicrotask(() => { adatta(); if (a) term?.focus(); }); });
  // Se la sessione si ferma o va in errore mentre si apre, l'attesa finisce: si vede perché.
  $effect(() => { if (inApertura && !avviando && (sessione.stato === 'errore' || sessione.stato === 'chiusa' || sessione.stato === 'da-riprendere')) fineApertura(); });
  const nomeAgente = $derived(sessione.agente === 'claude' ? 'Claude Code' : sessione.agente === 'codex' ? 'Codex' : 'PowerShell');
</script>

<div class="area" class:nascosta={!visibile} class:trascinando style:background={sfondo} role="region" aria-label={t('app-terminale:terminale.etichetta')} ondragover={sopra} ondragleave={() => (trascinando = false)} ondrop={rilascia}>
  <div class="xterm-ospite" bind:this={contenitore}></div>
  {#if passa}
    <img class="passa" src={passa.url} alt="" style:left="{passa.x + 12}px" style:top="{passa.y + 16}px" />
  {/if}
  {#if grande}
    <div class="grande" role="dialog" aria-label={t('app-terminale:terminale.anteprima')} tabindex="-1" onclick={() => (grande = null)} onkeydown={(e) => { if (e.key === 'Escape') { grande = null; term?.focus(); } }}>
      <img src={grande.url} alt={grande.percorso} />
      <p class="piccolo">{t('app-terminale:terminale.chiudiAnteprima', { percorso: grande.percorso })}</p>
    </div>
  {/if}
  {#if inApertura}
    <div class="apertura" role="status" aria-live="polite">
      <span class="gira" aria-hidden="true"></span>
      <span class="forte">{riprende ? t('app-terminale:terminale.riprendo') : t('app-terminale:terminale.avvio', { nome: nomeAgente })}</span>
      <span class="secondario">{sessione.nome}</span>
    </div>
  {:else if !viva}
    <div class="velo">
      <div class="scheda">
        {#if sessione.stato === 'errore'}
          <p>{t('app-terminale:terminale.errore')}</p>
        {:else if sessione.stato === 'da-riprendere'}
          <p>{t('app-terminale:terminale.daRiprendere')}</p>
        {:else if sessione.stato === 'chiusa'}
          <p>{t('app-terminale:terminale.chiusa')}</p>
        {:else}
          <p>{t('app-terminale:terminale.maiAvviata')}</p>
        {/if}
        {#if mancante}
          <div class="errore" role="alert"><span class="x" aria-hidden="true">✕</span><span>{mancante}</span></div>
          <div class="bottoni">
            {#if GUIDE[sessione.agente] && !soloCartella}<button class="btn" onclick={() => (guida = !guida)}>{t('app-terminale:terminale.guida')}</button>{/if}
            {#if !soloCartella}<button class="btn" onclick={() => void scegliPercorso()}>{t('app-terminale:terminale.scegliPercorso')}</button>{/if}
            {#if !soloCartella}<button class="btn" disabled={avviando} onclick={() => void avvia()}>{t('app-terminale:terminale.riprova')}</button>{/if}
            {#if soloCartella}<button class="btn" onclick={() => void togliSessione(sessione.id)}>{t('app-terminale:terminale.togli')}</button>{/if}
          </div>
          {#if erroreScelta}<p class="piccolo" role="alert" style="color: var(--red)">{erroreScelta}</p>{/if}
          {#if soloCartella}<p class="secondario piccolo">{t('app-terminale:terminale.worktreeRimosso')}</p>{/if}
          {#if guida && GUIDE[sessione.agente]}<p class="secondario piccolo">{t('app-terminale:terminale.guidaPrima')} <code>{GUIDE[sessione.agente]}</code>{t('app-terminale:terminale.guidaDopo')}</p>{/if}
        {:else}
          <button class="btn primario" disabled={avviando} onclick={() => void avvia()}>
            {sessione.riprendibile ? t('app-terminale:terminale.riprendi') : t('app-terminale:terminale.avvia')}
          </button>
        {/if}
      </div>
    </div>
  {/if}
</div>

<style>
  .area { position: absolute; inset: 0; padding: 10px 0 0 16px; }
  .nascosta { visibility: hidden; pointer-events: none; }
  .passa { position: fixed; z-index: 50; max-width: 320px; max-height: 240px; border: 1px solid var(--line); border-radius: 6px; background: var(--panel); box-shadow: 0 6px 24px rgb(0 0 0 / .4); pointer-events: none; }
  .grande { position: absolute; inset: 0; z-index: 20; display: grid; place-items: center; align-content: center; gap: 8px; background: rgb(20 21 24 / .88); cursor: zoom-out; padding: 24px; }
  .grande img { max-width: 100%; max-height: calc(100% - 40px); object-fit: contain; border-radius: 4px; }
  .grande p { margin: 0; color: var(--text2); overflow-wrap: anywhere; }
  .trascinando { outline: 2px dashed var(--tab); outline-offset: -4px; }
  .xterm-ospite { width: 100%; height: 100%; }
  .apertura { position: absolute; inset: 0; z-index: 5; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; background: rgb(30 31 34 / .88); text-align: center; padding: 24px; }
  .apertura .forte { font-weight: 600; }
  .apertura .secondario { font-size: 12px; max-width: 420px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .gira { width: 28px; height: 28px; border-radius: 50%; border: 3px solid var(--line); border-top-color: var(--tab); animation: gira .8s linear infinite; }
  @keyframes gira { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .gira { animation-duration: 2.4s; } }
  .velo { position: absolute; inset: 0; display: grid; place-items: center; background: rgb(30 31 34 / .72); }
  .scheda { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 16px 20px; display: grid; gap: 12px; justify-items: start; max-width: 420px; }
  .scheda p { margin: 0; }
  .scheda > * { max-width: 100%; }
  .errore { overflow-wrap: anywhere; display: flex; gap: 8px; align-items: flex-start; padding: 8px 10px; border-radius: 6px; background: color-mix(in srgb, var(--red) 12%, transparent); }
  .x { color: var(--red); font-weight: 600; }
  .bottoni { display: flex; gap: 8px; }
  .piccolo { font-size: 12px; }
  code { font-family: var(--mono); }
</style>
