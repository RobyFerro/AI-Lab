<script lang="ts">
  import { tick } from 'svelte';
  import { MAX_IMMAGINI_CHAT, MODALITA_CHAT, type ComandoChatDto, type ComandoSfondoChatDto, type ImmagineChatDto, type InfoChatDto, type SessioneDto } from '../../../presentation/contracts/api';
  import { comandoInScrittura, filtraComandi, menzione, modalitaOfferte } from '../../chatScrittura';
  import { eImmagine, preparaImmagine } from '../../immaginiChat';
  import { t } from '../../i18n.svelte';
  import { ui } from '../../stato.svelte';
  import { chiediAMargine, mostraMargine } from '../../margine.svelte';
  import Icona from '../Icona.svelte';
  import ComandiSfondoChat from './ComandiSfondoChat.svelte';
  import ServerMcpChat from './ServerMcpChat.svelte';
  import SceltaChat from './SceltaChat.svelte';
  import BarraChat from './BarraChat.svelte';

  /**
   * Dove si scrive a Claude. Oltre al testo: le immagini allegate (trascinate, incollate o scelte), i file citati con «@percorso»,
   * i comandi di Claude Code quando il messaggio comincia con la barra, la modalità dei permessi, e i comandi lasciati in background.
   */
  let { sessione, info, occupato, inSfondo, comandiSfondo, trascinando = false, testo = $bindable(''), mcpAperto = $bindable(false), ferma, inviato }: {
    sessione: SessioneDto;
    info: InfoChatDto | null;
    occupato: boolean;
    inSfondo: number;
    comandiSfondo: readonly ComandoSfondoChatDto[];
    /** Si sta trascinando un file sopra la chat. */
    trascinando?: boolean;
    testo?: string;
    /** Il pannello dei server MCP è aperto (dalla barra, o scrivendo /mcp). */
    mcpAperto?: boolean;
    ferma: () => void;
    /** Il messaggio è partito: la conversazione torna in fondo. */
    inviato: () => void;
  } = $props();

  interface Allegato { readonly id: number; readonly nome: string; /** null finché la si prepara. */ readonly pronta: ImmagineChatDto | null; readonly anteprima: string }
  let allegati = $state.raw<Allegato[]>([]);
  let avviso = $state('');
  let campo = $state<HTMLTextAreaElement>();
  let sfoglia = $state<HTMLInputElement>();
  let prossimo = 0;

  const uid = $props.id();
  let comandi = $state.raw<ComandoChatDto[]>([]);
  let menuChiuso = $state(false);
  let scelto = $state(0);
  let elencoComandi = $state<HTMLDivElement>();
  let pannello = $state(false);

  const cerca = $derived(comandoInScrittura(testo));
  /** /btw lo serve AI Lab (Claude Code non lo offre in questo modo): si aggiunge ai comandi, se Claude Code non lo dice già. */
  const conMargine = $derived(comandi.some((c) => c.nome === 'btw') ? comandi : [{ nome: 'btw', descrizione: t('chat:margine.comando'), argomenti: t('chat:margine.argomenti'), alias: [] }, ...comandi]);
  const proposte = $derived(cerca === null || menuChiuso ? [] : filtraComandi(conMargine, cerca));
  const inPreparazione = $derived(allegati.some((a) => !a.pronta));
  const siPuoInviare = $derived((!!testo.trim() || allegati.length > 0) && !inPreparazione);
  const modalita = $derived(info?.modalita ? modalitaOfferte(info, MODALITA_CHAT) : []);
  const nomeModalita = (m: string) => (['default', 'acceptEdits', 'plan', 'auto', 'bypassPermissions', 'dontAsk'].includes(m) ? t('chat:modalita.' + m) : m);

  // I comandi li dice Claude Code, e cambiano (un plugin caricato, un server MCP collegato): si richiedono ogni volta che si comincia a scriverne uno.
  // Appena aperta la sessione l'elenco non c'è ancora: si riprova per qualche secondo, finché si sta scrivendo un comando.
  const scriveComando = $derived(cerca !== null);
  $effect(() => {
    if (!scriveComando) { menuChiuso = false; return; }
    const id = sessione.id;
    let vivo = true, giri = 0;
    let poi: ReturnType<typeof setTimeout> | undefined;
    const chiedi = () => void window.ade.chat.comandi(id).then((c) => {
      if (!vivo) return;
      comandi = c;
      if (!c.length && ++giri < 20) poi = setTimeout(chiedi, 600);
    });
    chiedi();
    return () => { vivo = false; clearTimeout(poi); };
  });
  $effect(() => { void cerca; scelto = 0; });
  $effect(() => { if (!comandiSfondo.length) pannello = false; });

  export function fuoco() { campo?.focus(); }

  function adatta() {
    if (!campo) return;
    campo.style.height = 'auto';
    campo.style.height = Math.min(campo.scrollHeight, 240) + 'px';
  }
  /** Mette del testo dove sta il cursore, staccato da ciò che lo precede. */
  function inserisci(s: string) {
    const da = campo?.selectionStart ?? testo.length, a = campo?.selectionEnd ?? testo.length;
    const prima = testo.slice(0, da);
    const pezzo = (prima && !/\s$/.test(prima) ? ' ' : '') + s;
    testo = prima + pezzo + testo.slice(a);
    const qui = prima.length + pezzo.length;
    void tick().then(() => { adatta(); campo?.focus(); campo?.setSelectionRange(qui, qui); });
  }

  /** Allega: le immagini vanno a Claude come immagini; gli altri file (e le cartelle) si citano nel testo, e li legge lui. */
  export function aggiungi(file: readonly File[]) {
    avviso = '';
    const citati: string[] = [];
    for (const f of file) {
      const percorso = window.ade.sistema.percorsoFile(f);
      if (!eImmagine(f)) { if (percorso) citati.push(menzione(percorso, sessione.cartella)); continue; }
      if (allegati.length >= MAX_IMMAGINI_CHAT) { avviso = t('chat:allegati.troppe', { numero: MAX_IMMAGINI_CHAT }); continue; }
      const id = ++prossimo;
      const nome = f.name || t('chat:allegati.immagine');
      allegati = [...allegati, { id, nome, pronta: null, anteprima: '' }];
      void preparaImmagine(f).then((p) => {
        if (!allegati.some((a) => a.id === id)) return;
        if (p) { allegati = allegati.map((a) => (a.id === id ? { id, nome, pronta: { tipo: p.tipo, dati: p.dati }, anteprima: p.anteprima } : a)); return; }
        // Un'immagine che la pagina non sa aprire: se è un file, Claude può ancora leggerlo dal disco.
        allegati = allegati.filter((a) => a.id !== id);
        if (percorso) inserisci(menzione(percorso, sessione.cartella) + ' ');
        else avviso = t('chat:allegati.nonLetta', { nome });
      });
    }
    if (citati.length) inserisci(citati.join(' ') + ' ');
    else campo?.focus();
  }
  function togli(id: number) {
    allegati = allegati.filter((a) => a.id !== id);
    avviso = '';
    campo?.focus();
  }
  // Ctrl+V con solo un'immagine negli appunti (uno screenshot): non è detto che arrivi l'evento «paste» (nel terminale di AI Lab non arriva),
  // né che l'evento porti l'immagine fra i suoi file. In tutti e due i casi l'immagine si legge dagli appunti.
  let ultimoIncolla = 0;
  async function dagliAppunti() {
    const voci = await navigator.clipboard.read().catch(() => []);
    if (voci.some((v) => v.types.includes('text/plain'))) return;
    const file: File[] = [];
    for (const v of voci) {
      const tipo = v.types.find((x) => x.startsWith('image/'));
      if (tipo) file.push(new File([await v.getType(tipo)], '', { type: tipo }));
    }
    if (file.length) aggiungi(file);
  }
  function incolla(e: ClipboardEvent) {
    ultimoIncolla = Date.now();
    const dati = e.clipboardData;
    const file = [...(dati?.files ?? [])];
    if (!dati) return;
    // L'evento c'è ma non porta né testo né file: se negli appunti c'è un'immagine, la si legge da lì.
    if (!file.length) { if (!dati.getData('text/plain')) void dagliAppunti(); return; }
    // Testo copiato da un programma che ne dà anche un'immagine (un foglio di calcolo): vince il testo, come nel terminale.
    if (dati.getData('text/plain') && !file.some((f) => window.ade.sistema.percorsoFile(f))) return;
    e.preventDefault();
    aggiungi(file);
  }
  function scelti() {
    const file = [...(sfoglia?.files ?? [])];
    if (sfoglia) sfoglia.value = '';
    if (file.length) aggiungi(file);
  }

  async function invia() {
    if (!siPuoInviare) return;
    // /mcp da solo, nel terminale, apre l'elenco dei server: qui apre il pannello (in -p Claude Code ne darebbe solo il conto).
    if (/^\/mcp\s*$/.test(testo.trim()) && !allegati.length) { testo = ''; mcpAperto = true; pannello = false; void tick().then(adatta); return; }
    // /btw domanda: va in una chat a margine nuova, non nella conversazione (anche mentre Claude lavora). Da solo apre l'elenco.
    const btw = /^\/btw(?:\s+([\s\S]*))?$/.exec(testo.trim());
    if (btw && !allegati.length) { testo = ''; ui.destro = 'margine'; if (btw[1]?.trim()) void chiediAMargine(sessione.id, null, btw[1]); else mostraMargine(sessione.id, { tipo: 'elenco' }); void tick().then(adatta); return; }
    const x = testo, a = allegati;
    testo = '';
    allegati = [];
    avviso = '';
    inviato();
    void tick().then(adatta);
    const ok = await window.ade.chat.invia(sessione.id, x.trimEnd(), a.flatMap((v) => (v.pronta ? [v.pronta] : [])));
    if (ok) return;
    testo = x;
    allegati = a;
    void tick().then(adatta);
  }

  /** Scrive il comando scelto. Con Invio parte subito, se non ha altro da farsi dire; altrimenti resta lì, pronto per ciò che segue. */
  function completa(c: ComandoChatDto, manda: boolean) {
    const intero = '/' + c.nome;
    if (manda && (!c.argomenti || testo === intero)) { testo = intero; void invia(); return; }
    testo = intero + ' ';
    void tick().then(() => { adatta(); campo?.focus(); campo?.setSelectionRange(testo.length, testo.length); });
  }
  function tasti(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'v') {
      const quando = Date.now();
      setTimeout(() => { if (ultimoIncolla < quando) void dagliAppunti(); }, 80);
    }
    if (proposte.length) {
      const c = proposte[Math.min(scelto, proposte.length - 1)]!;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        scelto = (Math.min(scelto, proposte.length - 1) + (e.key === 'ArrowDown' ? 1 : proposte.length - 1)) % proposte.length;
        void tick().then(() => elencoComandi?.querySelector('.attiva')?.scrollIntoView({ block: 'nearest' }));
        return;
      }
      if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); completa(c, false); return; }
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); completa(c, true); return; }
      // Esc chiude l'elenco e basta: non deve arrivare alla chat, dove fermerebbe il lavoro in corso.
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); menuChiuso = true; return; }
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); void invia(); }
  }
</script>

<div class="scrittura">
  {#if mcpAperto}
    <ServerMcpChat idSessione={sessione.id} server={info?.mcp ?? []} chiudi={() => { mcpAperto = false; campo?.focus(); }} />
  {/if}
  {#if pannello && comandiSfondo.length}
    <ComandiSfondoChat idSessione={sessione.id} comandi={comandiSfondo} chiudi={() => { pannello = false; campo?.focus(); }} />
  {/if}
  <div class="compositore" class:trascinando>
    {#if proposte.length}
      <!-- data-in-posto: l'elenco resta nella colonna della chat, non passa sotto il pannello del browser. -->
      <div class="comandi" id="{uid}-comandi" data-in-posto role="listbox" aria-label={t('chat:comandi.etichetta')} bind:this={elencoComandi}>
        {#each proposte as c, i (c.nome)}
          <!-- svelte-ignore a11y_click_events_have_key_events -->
          <div id="{uid}-c{i}" class="comando" class:attiva={i === scelto} role="option" tabindex="-1" aria-selected={i === scelto} onpointerdown={(e) => e.preventDefault()} onclick={() => completa(c, true)} onpointermove={() => (scelto = i)}>
            <span class="nome-comando">/{c.nome}{#if c.argomenti}<span class="argomenti"> {c.argomenti}</span>{/if}</span>
            <span class="cosa">{c.descrizione}</span>
          </div>
        {/each}
      </div>
    {/if}
    {#if allegati.length}
      <ul class="allegati" aria-label={t('chat:allegati.etichetta')}>
        {#each allegati as a (a.id)}
          <li class="allegato" class:attesa={!a.pronta} title={a.nome}>
            {#if a.anteprima}<img src={a.anteprima} alt={a.nome} />{:else}<span class="visually-hidden" role="status">{t('chat:allegati.preparo')}</span>{/if}
            <button class="togli" aria-label={t('chat:allegati.togli', { nome: a.nome })} title={t('chat:allegati.togli', { nome: a.nome })} onclick={() => togli(a.id)}><Icona nome="chiudi" dim={9} /></button>
          </li>
        {/each}
      </ul>
    {/if}
    {#if avviso}<p class="avviso" role="alert">{avviso}</p>{/if}
    <textarea bind:this={campo} bind:value={testo} rows="1" placeholder={trascinando ? t('chat:allegati.rilascia') : occupato ? t('chat:scriviInCoda') : t('chat:scrivi')} aria-label={t('chat:scrivi')}
      aria-autocomplete="list" aria-controls={proposte.length ? uid + '-comandi' : undefined} aria-activedescendant={proposte.length ? uid + '-c' + Math.min(scelto, proposte.length - 1) : undefined}
      onkeydown={tasti} oninput={adatta} onpaste={incolla}></textarea>
    <div class="riga">
      <input class="visually-hidden" type="file" multiple tabindex="-1" aria-hidden="true" bind:this={sfoglia} onchange={scelti} />
      <button class="allega" aria-label={t('chat:allega')} title={t('chat:allegaAiuto')} onclick={() => sfoglia?.click()}><Icona nome="graffetta" dim={15} /></button>
      {#if info?.modalita}
        <span class="modalita secondario">
          <SceltaChat etichetta={t('chat:modalita.titolo')} valore={info.modalita} opzioni={modalita.map((m) => ({ valore: m, nome: nomeModalita(m) }))} nota={t('chat:scelta.finoAChiusura')} scegli={(m) => window.ade.chat.imposta(sessione.id, { tipo: 'modalita', valore: m })}>
            <span class="tronca">{nomeModalita(info.modalita)}</span>
          </SceltaChat>
        </span>
      {/if}
      <span class="spazio"></span>
      {#if comandiSfondo.length}
        <button class="in-sfondo" aria-expanded={pannello} title={t('chat:sfondo.titolo')} onclick={() => (pannello = !pannello)}>
          <span class="punto" aria-hidden="true"></span><span class="tronca">{t('chat:sfondo.quanti', { count: comandiSfondo.length })}</span>
        </button>
      {/if}
      <BarraChat {sessione} {info} />
      {#if occupato || inSfondo > 0}<button class="tondo" aria-label={t('chat:ferma')} title={occupato ? t('chat:fermaAiuto') : t('chat:fermaSfondoAiuto')} onclick={ferma}><Icona nome="ferma" dim={14} /></button>{/if}
      <button class="tondo invia" aria-label={t('chat:invia')} title={t('chat:inviaAiuto')} disabled={!siPuoInviare} onclick={() => void invia()}><Icona nome="invia" dim={15} /></button>
    </div>
  </div>
</div>

<style>
  /* Colonne a minmax(0, 1fr): con la chat stretta (browser aperto accanto) il riquadro si restringe invece di uscire dalla colonna. */
  .scrittura { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; min-width: 0; }
  .compositore { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); gap: 2px; min-width: 0; padding: 10px 8px 8px 14px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); }
  .compositore:focus-within { border-color: var(--ctl); }
  .compositore.trascinando { border-style: dashed; border-color: var(--claude); background: color-mix(in srgb, var(--claude) 7%, var(--panel)); }
  textarea { min-height: 22px; max-height: 240px; padding: 2px 6px 2px 0; border: 0; outline: none; resize: none; background: transparent; color: var(--text); font: 14px/1.5 var(--ui); }
  textarea::placeholder { color: var(--text2); }
  .riga { display: flex; align-items: center; gap: 6px; min-width: 0; min-height: 28px; }
  .modalita { display: inline-flex; flex: 0 1 auto; min-width: 0; font-size: 12px; }
  .tronca { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .spazio { flex: 1; }
  .visually-hidden { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; border: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

  .allega { flex: none; display: grid; place-items: center; width: 26px; height: 26px; margin-left: -6px; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--text2); cursor: pointer; }
  .allega:hover { background: var(--hover); color: var(--text); }
  .tondo { flex: none; display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 1px solid var(--ctl); border-radius: 50%; background: transparent; cursor: pointer; }
  .tondo:hover { background: var(--hover); }
  .tondo.invia { border-color: var(--claude); background: var(--claude); color: #fff; }
  .tondo.invia:hover { filter: brightness(1.1); }
  .tondo.invia:disabled { border-color: var(--raised); background: var(--raised); color: var(--text2); filter: none; cursor: default; }

  /* Le immagini allegate: in piccolo, sopra il testo, ognuna col suo tasto per toglierla. */
  .allegati { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 6px; padding: 2px 0 0; list-style: none; }
  .allegato { position: relative; width: 52px; height: 52px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); }
  .allegato img { display: block; width: 100%; height: 100%; border-radius: 6px; object-fit: cover; }
  .allegato.attesa { animation: attesa 1.2s ease-in-out infinite; }
  @keyframes attesa { 50% { opacity: .45; } }
  @media (prefers-reduced-motion: reduce) { .allegato.attesa { animation: none; } }
  .togli { position: absolute; top: -6px; right: -6px; display: grid; place-items: center; width: 17px; height: 17px; padding: 0; border: 1px solid var(--ctl); border-radius: 50%; background: var(--panel); color: var(--text); cursor: pointer; }
  .togli:hover { background: var(--raised); }
  .avviso { margin: 0 0 4px; font-size: 12px; color: var(--orange); }

  /* I comandi di Claude Code: compaiono sopra il campo appena il messaggio comincia con la barra. */
  .comandi { position: absolute; left: -1px; right: -1px; bottom: calc(100% + 6px); z-index: 6; max-height: min(286px, 45vh); overflow: auto; padding: 4px; border: 1px solid var(--ctl); border-radius: 8px; background: var(--panel); box-shadow: var(--ombra); }
  .comando { display: grid; grid-template-columns: minmax(120px, 34%) minmax(0, 1fr); gap: 12px; align-items: baseline; padding: 5px 8px; border-radius: 4px; cursor: pointer; }
  .comando.attiva { background: var(--sel); }
  .nome-comando { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 12px/18px var(--mono); }
  .argomenti { color: var(--text2); }
  .cosa { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; color: var(--text2); }
  .comando.attiva .cosa, .comando.attiva .argomenti { color: var(--text); }

  .in-sfondo { flex: 0 1 auto; min-width: 0; display: inline-flex; align-items: center; gap: 6px; height: 24px; padding: 0 10px; border: 1px solid var(--line); border-radius: 6px; background: transparent; color: var(--text2); font-size: 12px; cursor: pointer; }
  .in-sfondo:hover, .in-sfondo[aria-expanded='true'] { background: var(--hover); color: var(--text); }
  .in-sfondo .tronca { white-space: nowrap; }
  .punto { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--claude); }
</style>
