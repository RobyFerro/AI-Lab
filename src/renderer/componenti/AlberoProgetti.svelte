<script lang="ts">
  import type { ProgettoDto, SessioneDto } from '../../presentation/contracts/api';
  import Icona from './Icona.svelte';
  import IconaStato from './IconaStato.svelte';
  import TesseraAgente from './TesseraAgente.svelte';
  import { apriProgetto, apriVoce, caricaEsterne, eViva, filtro, impostaFiltro, passaFiltro, rinominaVoce, fissaVoce, archiviaVoce, affianca, divisione, MASSIMO_PANNELLI, sessioniDi, ui, type FiltroSessioni, type VoceSessione } from '../stato.svelte';
  import { tick } from 'svelte';
  import { misure } from '../misure.svelte';
  import { quando, trascorso } from '../formati';
  import { t } from '../i18n.svelte';

  const attiva = $derived(ui.sessioni.find((s) => s.id === ui.attiva));
  // Il progetto «in mano»: quello di cui guardi la casa, poi quello della sessione attiva.
  const progettoCorrente = $derived(ui.vista.tipo === 'progetto' ? ui.vista.id : (attiva?.idProgetto ?? ui.progetti[0]?.id));

  // Stati «vivi»: conta il tempo nello stato; gli altri dicono quando è successo.
  const tempo = (s: SessioneDto) =>
    s.stato === 'mai-avviata' ? '' : (s.stato === 'al-lavoro' || s.stato === 'ti-aspetta' || s.stato === 'attiva') ? trascorso(s.statoDal, ui.adesso) : quando(s.statoDal, ui.adesso);

  type Riga =
    | { tipo: 'copia'; chiave: string; nome: string; ramo: string; percorso: string; fissate?: boolean }
    | { tipo: 'sessione'; s: VoceSessione }
    | { tipo: 'altre'; chiave: string; n: number }
    | { tipo: 'meno'; chiave: string }
    | { tipo: 'vuoto'; chiave: string };

  /** Quante sessioni si vedono per gruppo prima di «Mostra altre»: oltre restano solo quelle vive o scelte. */
  const IN_VISTA = 5;
  let tutte = $state<Record<string, boolean>>({});

  function conLimite(chiave: string, sue: VoceSessione[]): Riga[] {
    if (sue.length <= IN_VISTA + 1) return sue.map((s) => ({ tipo: 'sessione', s }));
    // Aperto con «Mostra altre»: in fondo «Mostra meno» per richiuderlo.
    if (tutte[chiave]) return [...sue.map((s): Riga => ({ tipo: 'sessione', s })), { tipo: 'meno', chiave }];
    const mostrate = sue.filter((s, i) => i < IN_VISTA || eViva(s) || s.stato === 'errore' || s.id === ui.attiva);
    const out: Riga[] = mostrate.map((s) => ({ tipo: 'sessione', s }));
    out.push({ tipo: 'altre', chiave, n: sue.length - mostrate.length });
    return out;
  }

  // Le fissate stanno in testa al progetto, in un gruppo loro, sempre tutte visibili; poi l'elenco normale.
  // Ogni tipo di riga ha la sua chiave: la riga «vuota» (nessuna sessione col filtro) non ha una sessione da cui prenderla.
  const chiaveRiga = (r: Riga) => (r.tipo === 'sessione' ? r.s.id : r.tipo[0] + ':' + r.chiave);

  function righe(idProgetto: string): Riga[] {
    const fissate = filtro.valore === 'archiviate' ? [] : sessioniDi(idProgetto).filter((s) => s.fissata && !s.archiviata).sort((a, b) => a.nome.localeCompare(b.nome));
    const resto = righeNormali(idProgetto);
    if (fissate.length === 0) return resto;
    return [{ tipo: 'copia', chiave: 'fissate', nome: t('sessioni:albero.fissate'), ramo: '', percorso: '', fissate: true }, ...fissate.map((s): Riga => ({ tipo: 'sessione', s })), ...resto.filter((r) => r.tipo !== 'vuoto')];
  }

  function righeNormali(idProgetto: string): Riga[] {
    // Le più recenti in cima: conta quando è nata, che non cambia, così le righe non saltano.
    // Col filtro restano solo le sessioni che lo passano, più quella che stai guardando.
    const sessioni = sessioniDi(idProgetto).filter((s) => !s.fissata && (passaFiltro(s) || s.id === ui.attiva)).sort((a, b) => b.creataIl.localeCompare(a.creataIl));
    if (sessioni.length === 0 && filtro.valore !== 'tutte') return filtro.valore !== 'archiviate' && sessioniDi(idProgetto).some((s) => s.fissata && !s.archiviata) ? [] : [{ tipo: 'vuoto', chiave: idProgetto }];
    const copie = ui.copie[idProgetto] ?? [];
    // Senza Git (o prima della lettura) non ci sono copie: nessun gruppo, e nessuna sessione si dice persa.
    if (copie.length === 0) return conLimite(idProgetto, sessioni);
    const norm = (p: string) => p.replaceAll('/', '\\').toLowerCase().replace(/\\+$/, '');
    const dentro = (s: VoceSessione, c: { percorso: string }) => { const a = norm(s.cartella), b = norm(c.percorso); return a === b || a.startsWith(b + '\\'); };
    // La copia di una sessione: quella che il processo main le attribuisce, altrimenti la più interna che contiene la sua cartella.
    // Nessuna (worktree rimosso, cartella sparita): «cartella mancante».
    const copiaDella = (s: VoceSessione) => {
      if (s.esterna?.cartellaEsiste === false) return undefined;
      return copie.find((c) => c.sessioni.includes(s.id)) ?? copie.filter((c) => dentro(s, c)).sort((a, b) => b.percorso.length - a.percorso.length)[0];
    };
    const dove = new Map(sessioni.map((s) => [s.id, copiaDella(s)]));
    const orfane = sessioni.filter((s) => !dove.get(s.id));
    // Con una sola copia e nessuna sessione persa, l'elenco resta piatto come senza worktree.
    if (copie.length <= 1 && orfane.length === 0) return conLimite(idProgetto, sessioni);
    const out: Riga[] = [];
    for (const c of copie) {
      const sue = sessioni.filter((s) => dove.get(s.id) === c);
      // Col filtro attivo anche la cartella principale senza sessioni da mostrare sparisce.
      if (sue.length === 0 && (!c.principale || filtro.valore !== 'tutte')) continue;
      out.push({ tipo: 'copia', chiave: c.percorso, nome: c.principale ? t('sessioni:albero.principale') : c.nome, ramo: c.ramo, percorso: c.percorso });
      out.push(...conLimite(idProgetto + '|' + c.percorso, sue));
    }
    if (orfane.length) {
      out.push({ tipo: 'copia', chiave: 'mancante', nome: t('sessioni:albero.mancante'), ramo: '', percorso: '' });
      out.push(...conLimite(idProgetto + '|mancante', orfane));
    }
    return out;
  }

  // Menu col tasto destro (o Maiusc+F10 / tasto Menu) su una sessione.
  // Menu col tasto destro anche sul progetto.
  type Bersaglio = { tipo: 'sessione'; s: VoceSessione } | { tipo: 'progetto'; p: ProgettoDto } | { tipo: 'filtro' } | { tipo: 'gruppo' };
  const FILTRI: FiltroSessioni[] = ['tutte', 'attive', 'aspettano', 'archiviate'];
  const nomeFiltroDi = (f: FiltroSessioni) => t(`sessioni:albero.filtri.${f}`);
  const nomeFiltro = $derived(nomeFiltroDi(filtro.valore));
  let menu = $state<{ b: Bersaglio; x: number; y: number; ritorno: HTMLElement } | null>(null);
  let menuEl = $state<HTMLDivElement>();
  async function apriMenu(e: MouseEvent | KeyboardEvent, b: Bersaglio) {
    const el = e.currentTarget as HTMLElement;
    // Tasto destro su una riga fuori dalla selezione: la selezione torna a essere solo quella riga.
    if (b.tipo === 'sessione' && scelte.length && !scelte.includes(b.s.id)) scelte = [];
    if (b.tipo === 'sessione' && scelte.length > 1) b = { tipo: 'gruppo' };
    let x: number, y: number;
    if (e instanceof MouseEvent && e.type === 'contextmenu' && (e.clientX || e.clientY)) { x = e.clientX; y = e.clientY; }
    else { const r = el.getBoundingClientRect(); x = r.left + 32; y = r.bottom; }
    e.preventDefault();
    menu = { b, x: Math.min(x, window.innerWidth - 230), y: Math.min(y, window.innerHeight - 140), ritorno: el };
    await tick();
    menuEl?.querySelector<HTMLButtonElement>('button')?.focus();
  }
  function chiudiMenu(fuoco = true) { const r = menu?.ritorno; menu = null; if (fuoco) r?.focus(); }
  // L'azione riceve la sessione prima che il menu si chiuda: dopo, menu (e ciò che ne deriva) è null.
  function voceS(f: (s: VoceSessione) => void) { const b = menu?.b; chiudiMenu(false); if (b?.tipo === 'sessione') f(b.s); }
  function voceP(f: (p: ProgettoDto) => void) { const b = menu?.b; chiudiMenu(false); if (b?.tipo === 'progetto') f(b.p); }
  // Rinomina sul posto: F2, o «Rinomina…» dal menu. Invio o uscita dal campo salvano, Esc annulla.
  let rinomina = $state<{ v: VoceSessione; testo: string; errore: string } | null>(null);
  let campoRinomina = $state<HTMLInputElement>();
  async function iniziaRinomina(v: VoceSessione) {
    rinomina = { v, testo: v.nome, errore: '' };
    await tick();
    campoRinomina?.focus(); campoRinomina?.select();
  }
  let salvando = false;
  async function confermaRinomina() {
    if (!rinomina || salvando) return;
    salvando = true;
    const r = rinomina;
    const errore = await rinominaVoce(r.v, r.testo);
    salvando = false;
    if (errore) { if (rinomina) rinomina.errore = errore; campoRinomina?.focus(); return; }
    rinomina = null;
    await tick();
    document.querySelector<HTMLElement>(`.albero [data-voce="${CSS.escape(ui.sessioni.find((s) => s.nome === r.testo.trim() && s.idProgetto === r.v.idProgetto)?.id ?? r.v.id)}"]`)?.focus();
  }
  async function annullaRinomina() {
    const id = rinomina?.v.id; rinomina = null;
    await tick();
    if (id) document.querySelector<HTMLElement>(`.albero [data-voce="${CSS.escape(id)}"]`)?.focus();
  }

  function tastiMenu(e: KeyboardEvent) {
    const voci = [...(menuEl?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
    const i = voci.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') { e.preventDefault(); chiudiMenu(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); voci[(i + 1) % voci.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); voci[(i - 1 + voci.length) % voci.length]?.focus(); }
    else if (e.key === 'Tab') { e.preventDefault(); }
  }

  // Le conversazioni avviate da un terminale qualsiasi nelle cartelle dei progetti aperti: lette all'apertura e ogni 30 s.
  const espansi = $derived(ui.progetti.filter((p) => ui.espansi[p.id]).map((p) => p.id).join('|'));
  $effect(() => {
    const ids = espansi ? espansi.split('|') : [];
    void ui.sessioni.length;
    for (const id of ids) void caricaEsterne(id);
    const t = setInterval(() => { for (const id of ids) void caricaEsterne(id); }, 30_000);
    return () => clearInterval(t);
  });

  // Selezione multipla: Ctrl+clic aggiunge o toglie, Maiusc+clic prende l'intervallo fra le righe visibili,
  // il clic semplice apre e azzera. Solo righe visibili: quelle dietro «Mostra altre» non entrano mai.
  let scelte = $state<string[]>([]);
  let ancora = $state<string | null>(null);
  const visibili = $derived(ui.progetti.filter((p) => ui.espansi[p.id]).flatMap((p) => righe(p.id)).flatMap((r) => (r.tipo === 'sessione' ? [r.s] : [])));
  // Cambia il filtro o sparisce una riga: la selezione perde ciò che non si vede più.
  $effect(() => {
    const vis = new Set(visibili.map((v) => v.id));
    if (scelte.some((id) => !vis.has(id))) scelte = scelte.filter((id) => vis.has(id));
    if (ancora && !vis.has(ancora)) ancora = null;
  });
  const scelta = (id: string) => scelte.includes(id);
  function cliccaVoce(e: MouseEvent, s: VoceSessione) {
    if (e.ctrlKey || e.metaKey) {
      // La prima volta entra anche la sessione che stai guardando, come in un elenco di file.
      const base = scelte.length === 0 && ui.attiva && ui.attiva !== s.id && visibili.some((v) => v.id === ui.attiva) ? [ui.attiva] : scelte;
      scelte = base.includes(s.id) ? base.filter((x) => x !== s.id) : [...base, s.id];
      ancora = s.id;
      return;
    }
    if (e.shiftKey) {
      const ids = visibili.map((v) => v.id);
      const da = ids.indexOf(ancora ?? ui.attiva ?? s.id), a2 = ids.indexOf(s.id);
      if (da < 0) { scelte = [s.id]; ancora = s.id; return; }
      scelte = ids.slice(Math.min(da, a2), Math.max(da, a2) + 1);
      return;
    }
    scelte = []; ancora = s.id;
    apriVoce(s);
  }
  const vociScelte = $derived(scelte.map((id) => visibili.find((v) => v.id === id)).filter((v): v is VoceSessione => !!v));
  const tutteArchiviate = $derived(vociScelte.length > 0 && vociScelte.every((v) => v.archiviata));
  let lavoroGruppo = $state(false);
  async function archiviaScelte(archiviata: boolean) {
    const v = [...vociScelte]; lavoroGruppo = true;
    for (const x of v) await archiviaVoce(x, archiviata);
    lavoroGruppo = false; scelte = [];
  }
  function eliminaScelte() { ui.dialogo = { tipo: 'elimina-sessioni', ids: [...scelte] }; scelte = []; }
  function tastiAlbero(e: KeyboardEvent) { if (e.key === 'Escape' && scelte.length && !menu) { e.preventDefault(); scelte = []; } }

  function comprimiTutti() { for (const p of ui.progetti) ui.espansi[p.id] = false; }
</script>

<aside data-pannello class="pannello" aria-label={t('sessioni:albero.aria')} style:width="{misure.albero}px">
  <header>
    <h2>{t('sessioni:albero.titolo')}</h2>
    <span class="spazio"></span>
    <button class="icona" aria-label={t('sessioni:albero.aggiungiProgetto')} title={t('sessioni:albero.aggiungiProgettoTitolo')} onclick={() => (ui.dialogo = { tipo: 'progetto' })}><Icona nome="aggiungiProgetto" /></button>
    <button class="icona" aria-label={t('sessioni:albero.nuovaSessione')} title={t('sessioni:albero.nuovaSessioneTitolo')} disabled={!progettoCorrente} onclick={() => progettoCorrente && (ui.dialogo = { tipo: 'sessione', idProgetto: progettoCorrente })}><Icona nome="piu" /></button>
    <button class="icona" class:filtrato={filtro.valore !== 'tutte'} aria-label={t('sessioni:albero.filtraAria', { filtro: nomeFiltro })} title={t('sessioni:albero.filtraTitolo', { filtro: nomeFiltro })} aria-haspopup="menu" onclick={(e) => apriMenu(e, { tipo: 'filtro' })}><Icona nome="filtro" /></button>
    <button class="icona" aria-label={t('sessioni:albero.comprimiTutti')} title={t('sessioni:albero.comprimiTutti')} onclick={comprimiTutti}><Icona nome="comprimi" /></button>
  </header>

  {#if ui.progetti.length === 0}
    <p class="vuoto secondario">{t('sessioni:albero.nessunProgetto')}</p>
  {:else}
    {#if scelte.length}
      <div class="barra-scelte" role="toolbar" aria-label={t('sessioni:albero.barraScelte')}>
        <span class="conta-scelte">{t('sessioni:albero.selezionate', { count: scelte.length })}</span>
        <span class="spazio"></span>
        <button class="btn-piccolo" disabled={lavoroGruppo} onclick={() => void archiviaScelte(!tutteArchiviate)}>{tutteArchiviate ? t('sessioni:albero.togliArchivio') : t('sessioni:albero.archivia')}</button>
        <button class="btn-piccolo rosso" disabled={lavoroGruppo} onclick={eliminaScelte}>{t('sessioni:albero.elimina')}</button>
        <button class="icona piccola" aria-label={t('sessioni:albero.annullaSelezione')} title={t('sessioni:albero.annullaSelezioneEsc')} onclick={() => (scelte = [])}><Icona nome="chiudi" dim={14} /></button>
      </div>
    {/if}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="albero" role="tree" aria-label={t('sessioni:albero.alberoAria')} aria-multiselectable="true" onkeydown={tastiAlbero}>
      {#each ui.progetti as p (p.id)}
        {@const tutteP = sessioniDi(p.id)}
        {@const n = tutteP.filter((s) => passaFiltro(s)).length}
        {@const corrente = attiva?.idProgetto === p.id}
        <!-- Un gruppo per progetto: le righe agganciate in cima (progetto, worktree) restano dentro il loro progetto. -->
        <div class="gruppo" role="none">
        <div class="riga progetto" class:aperto={ui.vista.tipo === 'progetto' && ui.vista.id === p.id} role="treeitem" aria-expanded={ui.espansi[p.id]} aria-selected="false" tabindex="-1" oncontextmenu={(e) => apriMenu(e, { tipo: 'progetto', p })}>
          <button class="freccia" aria-label={ui.espansi[p.id] ? t('sessioni:albero.comprimi', { nome: p.nome }) : t('sessioni:albero.espandi', { nome: p.nome })} onclick={() => (ui.espansi[p.id] = !ui.espansi[p.id])}>
            <span style:transform={ui.espansi[p.id] ? '' : 'rotate(-90deg)'} style="display:flex"><Icona nome="freccia" /></span>
          </button>
          <button class="apri-progetto" class:corrente aria-current={ui.vista.tipo === 'progetto' && ui.vista.id === p.id} title={t('sessioni:albero.casa', { cartella: p.cartella })} onclick={() => apriProgetto(p.id)} onkeydown={(e) => { if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) void apriMenu(e, { tipo: 'progetto', p }); }}>
            <span class="ic-progetto" aria-hidden="true"><Icona nome="strati" /></span>
            <span class="nome forte">{p.nome}</span>
          </button>
          <button class="icona piccola nuova" aria-label={t('sessioni:albero.nuovaIn', { nome: p.nome })} title={t('sessioni:albero.nuovaIn', { nome: p.nome })} onclick={() => (ui.dialogo = { tipo: 'sessione', idProgetto: p.id })}><Icona nome="piu" dim={14} /></button>
          <span class="conta" title={n === tutteP.length ? t('sessioni:albero.conta', { count: n }) : t('sessioni:albero.contaFiltrate', { n, count: tutteP.length })}>{n}</span>
        </div>
        {#if ui.espansi[p.id]}
          {#each righe(p.id) as r (chiaveRiga(r))}
            {#if r.tipo === 'copia'}
              <div class="riga copia" class:fissate={r.fissate} title={r.fissate ? t('sessioni:albero.fissateTitolo') : r.percorso}><Icona nome={r.fissate ? 'puntina' : 'worktree'} dim={12} /><span class="forte5">{r.nome}</span><span class="tronca">{r.ramo}</span></div>
            {:else if r.tipo === 'vuoto'}
              <div class="riga vuota secondario">{filtro.valore === 'aspettano' ? t('sessioni:albero.vuoto.aspettano') : filtro.valore === 'archiviate' ? t('sessioni:albero.vuoto.archiviate') : t('sessioni:albero.vuoto.attive')}</div>
            {:else if r.tipo === 'altre'}
              {@const k = r.chiave}
              <button class="riga altre" onclick={() => (tutte[k] = true)}>{t('sessioni:albero.mostraAltre', { count: r.n })}</button>
            {:else if r.tipo === 'meno'}
              {@const k = r.chiave}
              <button class="riga altre" onclick={() => (tutte[k] = false)}>{t('sessioni:albero.mostraMeno')}</button>
            {:else if rinomina && rinomina.v.id === r.s.id}
              {@const s = r.s}
              <div class="riga sessione rinomina" role="treeitem" aria-selected={ui.attiva === s.id}>
                <IconaStato stato={s.stato} />
                <input bind:this={campoRinomina} bind:value={rinomina.testo} maxlength="80" aria-label={t('sessioni:albero.nuovoNome', { nome: s.nome })} aria-invalid={!!rinomina.errore} title={rinomina.errore || t('sessioni:albero.rinominaAiuto')}
                  onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void confermaRinomina(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); void annullaRinomina(); } }}
                  onblur={() => { if (rinomina) void confermaRinomina(); }} />
              </div>
              {#if rinomina.errore}<div class="riga errore-rinomina" role="alert">{rinomina.errore}</div>{/if}
            {:else}
              {@const s = r.s}
              <button class="riga sessione" data-voce={s.id} class:scelta={ui.attiva === s.id} class:multipla={scelta(s.id)} role="treeitem" aria-selected={scelte.length ? scelta(s.id) : ui.attiva === s.id} title={scelte.length ? t('sessioni:albero.sessioneTitolo', { nome: s.nome, cartella: s.cartella }) : t('sessioni:albero.sessioneTitoloSelezione', { nome: s.nome, cartella: s.cartella })} onclick={(e) => cliccaVoce(e, s)} onmousedown={(e) => { if (e.shiftKey) e.preventDefault(); }} oncontextmenu={(e) => apriMenu(e, { tipo: 'sessione', s })} onkeydown={(e) => { if (e.key === 'F2') { e.preventDefault(); void iniziaRinomina(s); } else if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) void apriMenu(e, { tipo: 'sessione', s }); }}>
                {#if ui.attiva === s.id}<span class="pillola" aria-hidden="true"></span>{/if}
                <IconaStato stato={s.stato} />
                <span class="nome">{s.nome}</span>
                <span class="tempo">{tempo(s)}</span>
                <TesseraAgente id={s.agente} />
              </button>
            {/if}
          {/each}
        {/if}
        </div>
      {/each}
    </div>
  {/if}
</aside>

{#if menu}
  {@const b = menu.b}
  <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
  <div class="velo" onmousedown={() => chiudiMenu(false)} oncontextmenu={(e) => { e.preventDefault(); chiudiMenu(false); }}></div>
  <div class="menu" role="menu" aria-label={b.tipo === 'sessione' ? t('sessioni:albero.menu.azioniSu', { nome: b.s.nome }) : b.tipo === 'progetto' ? t('sessioni:albero.menu.azioniSu', { nome: b.p.nome }) : b.tipo === 'gruppo' ? t('sessioni:albero.menu.azioniSuGruppo', { count: scelte.length }) : t('sessioni:albero.filtra')} tabindex="-1" bind:this={menuEl} style:left="{menu.x}px" style:top="{menu.y}px" onkeydown={tastiMenu}>
    {#if b.tipo === 'sessione'}
      <button role="menuitem" onclick={() => voceS((x) => apriVoce(x))}>{t('sessioni:albero.menu.apri')}</button>
      {#if !b.s.esterna && divisione.pannelli.length < MASSIMO_PANNELLI}<button role="menuitem" onclick={() => voceS((x) => affianca(x.id))}>{t('sessioni:albero.menu.apriAffiancata')}</button>{/if}
      <button role="menuitem" onclick={() => voceS((x) => void iniziaRinomina(x))}>{t('sessioni:albero.menu.rinomina')}<span class="tasto">F2</span></button>
      {#if !b.s.esterna && b.s.agente === 'claude'}<button role="menuitem" onclick={() => voceS((x) => (ui.dialogo = { tipo: 'ambiente', livello: { tipo: 'sessione', id: x.id }, nome: x.nome }))}>{t('sessioni:albero.menu.opzioniClaude')}</button>{/if}
      <button role="menuitem" onclick={() => voceS((x) => void fissaVoce(x, !x.fissata))}>{b.s.fissata ? t('sessioni:albero.menu.togliFissate') : t('sessioni:albero.menu.fissa')}</button>
      <button role="menuitem" onclick={() => voceS((x) => void archiviaVoce(x, !x.archiviata))}>{b.s.archiviata ? t('sessioni:albero.togliArchivio') : t('sessioni:albero.archivia')}</button>
      {#if !b.s.esterna && eViva(b.s)}<button role="menuitem" onclick={() => voceS((x) => (ui.dialogo = { tipo: 'interrompi', idSessione: x.id }))}>{t('sessioni:albero.menu.interrompi')}</button>{/if}
      <div class="sep" role="separator"></div>
      <button role="menuitem" class="rosso" onclick={() => voceS((x) => (ui.dialogo = { tipo: 'elimina-sessione', idSessione: x.id }))}>{t('sessioni:albero.elimina')}</button>
    {:else if b.tipo === 'gruppo'}
      <div class="titolo-menu">{t('sessioni:albero.menu.gruppo', { count: scelte.length })}</div>
      <button role="menuitem" onclick={() => { chiudiMenu(false); void archiviaScelte(!tutteArchiviate); }}>{tutteArchiviate ? t('sessioni:albero.togliArchivio') : t('sessioni:albero.archivia')}</button>
      <button role="menuitem" onclick={() => { chiudiMenu(false); scelte = []; }}>{t('sessioni:albero.annullaSelezione')}<span class="tasto">Esc</span></button>
      <div class="sep" role="separator"></div>
      <button role="menuitem" class="rosso" onclick={() => { chiudiMenu(false); eliminaScelte(); }}>{t('sessioni:albero.elimina')}</button>
    {:else if b.tipo === 'filtro'}
      {#each FILTRI as f (f)}
        {#if f === 'archiviate'}<div class="sep" role="separator"></div>{/if}
        <button role="menuitemradio" aria-checked={filtro.valore === f} onclick={() => { chiudiMenu(); impostaFiltro(f); }}><span class="spunta" aria-hidden="true">{filtro.valore === f ? '✓' : ''}</span>{nomeFiltroDi(f)}</button>
      {/each}
    {:else}
      <button role="menuitem" onclick={() => voceP((x) => apriProgetto(x.id))}>{t('sessioni:albero.menu.apriProgetto')}</button>
      <button role="menuitem" onclick={() => voceP((x) => (ui.dialogo = { tipo: 'sessione', idProgetto: x.id }))}>{t('sessioni:albero.menu.nuovaSessione')}</button>
      <button role="menuitem" onclick={() => voceP((x) => (ui.dialogo = { tipo: 'ambiente', livello: { tipo: 'progetto', id: x.id }, nome: x.nome }))}>{t('sessioni:albero.menu.opzioniClaude')}</button>
      <div class="sep" role="separator"></div>
      <button role="menuitem" class="rosso" onclick={() => voceP((x) => (ui.dialogo = { tipo: 'togli-progetto', idProgetto: x.id }))}>{t('sessioni:albero.menu.togliProgetto')}</button>
    {/if}
  </div>
{/if}

<style>
  .pannello { flex: none; background: var(--panel); border-right: 1px solid var(--line); display: flex; flex-direction: column; min-width: 0; }
  header { height: 36px; flex: none; display: flex; align-items: center; gap: 2px; padding: 0 6px 0 12px; }
  h2 { font-size: 13px; line-height: 18px; font-weight: 600; margin: 0; }
  .spazio { flex: 1; }
  .albero { flex: 1; min-height: 0; overflow: auto; padding: 0 6px 8px; }
  .riga { position: relative; height: 24px; display: flex; align-items: center; gap: 6px; width: 100%; border-radius: 6px; }
  .progetto { gap: 4px; padding-right: 8px; }
  .nuova { opacity: 0; }
  .progetto:hover .nuova, .nuova:focus-visible { opacity: 1; }
  .apri-progetto { flex: 1; min-width: 0; height: 24px; display: flex; align-items: center; gap: 6px; padding: 0 2px; border: 0; background: transparent; cursor: pointer; text-align: left; border-radius: 6px; }
  .ic-progetto { display: flex; color: var(--text2); }
  .corrente .ic-progetto { color: var(--text); }
  .progetto.aperto { background: var(--sel); }
  .progetto.aperto::before { content: ''; position: absolute; left: 0; top: 4px; bottom: 4px; width: 3px; border-radius: 2px; background: var(--tab); }
  .copia { padding: 0 8px 0 28px; color: var(--text2); font-size: 12px; gap: 6px; }
  .sessione { gap: 8px; border: 0; background: transparent; cursor: pointer; padding: 0 8px 0 28px; text-align: left; }
  .sessione:hover { background: var(--hover); }
  .sessione.scelta { background: var(--sel); }
  .sessione.multipla { background: rgba(80, 120, 200, .28); box-shadow: inset 0 0 0 1px rgba(110, 159, 245, .45); }
  .barra-scelte { flex: none; display: flex; align-items: center; gap: 4px; margin: 0 6px 6px; padding: 4px 4px 4px 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--raised, var(--bg)); font-size: 12px; }
  .conta-scelte { font-weight: 600; }
  .btn-piccolo { height: 22px; padding: 0 8px; border: 1px solid var(--ctl); border-radius: 4px; background: transparent; color: var(--text); cursor: pointer; font-size: 12px; }
  .btn-piccolo:hover:not(:disabled) { background: var(--hover); }
  .btn-piccolo.rosso { color: var(--red); border-color: var(--red); }
  .btn-piccolo:disabled { opacity: .5; cursor: default; }
  .titolo-menu { padding: 4px 10px; font-size: 11px; color: var(--text2); }
  .pillola { position: absolute; left: 0; top: 4px; bottom: 4px; width: 3px; border-radius: 2px; background: var(--tab); }
  .nome { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .forte { font-weight: 600; }
  .forte5 { flex: none; font-weight: 500; }
  .tronca { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tempo, .conta { flex: none; color: var(--text2); font-size: 12px; }
  .scelta .tempo { color: #c9ccd2; }
  .freccia, .icona { border: 0; background: transparent; color: var(--text2); cursor: pointer; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 6px; padding: 0; flex: none; }
  .freccia { width: 24px; height: 24px; }
  .icona.piccola { width: 20px; height: 20px; }
  .freccia:hover, .icona:hover:not(:disabled) { background: var(--hover); color: var(--text); }
  .icona:disabled { opacity: .4; cursor: default; }
  .vuoto { padding: 4px 12px; margin: 0; }
  .altre { border: 0; background: transparent; cursor: pointer; padding: 0 8px 0 52px; text-align: left; color: var(--text2); font-size: 12px; }
  .altre:hover { background: var(--hover); color: var(--text); }
  .velo { position: fixed; inset: 0; z-index: 90; }
  .menu { position: fixed; z-index: 91; min-width: 200px; padding: 4px; background: var(--raised, var(--panel)); border: 1px solid var(--line); border-radius: 8px; box-shadow: 0 8px 24px rgba(0,0,0,.45); display: flex; flex-direction: column; }
  .menu button { height: 26px; padding: 0 10px; border: 0; border-radius: 4px; background: transparent; text-align: left; cursor: pointer; color: var(--text); }
  .menu button:hover, .menu button:focus-visible { background: var(--hover); outline: none; }
  .menu .rosso { color: var(--red); }
  .sep { height: 1px; margin: 4px 2px; background: var(--line); }
  .menu button { display: flex; align-items: center; gap: 6px; }
  .tasto { margin-left: auto; color: var(--text2); font-size: 12px; }
  .spunta { width: 14px; flex: none; color: var(--text); }
  .icona.filtrato { color: var(--blue, #6e9ff5); background: var(--sel); }
  .vuota { padding: 0 8px 0 28px; font-size: 12px; }
  .rinomina { padding: 0 8px 0 28px; gap: 8px; background: var(--sel); }
  .rinomina input { flex: 1; min-width: 0; height: 20px; padding: 0 4px; font: inherit; color: var(--text); background: var(--bg); border: 1px solid var(--tab); border-radius: 4px; outline: none; }
  .rinomina input[aria-invalid='true'] { border-color: var(--red); }
  .errore-rinomina { height: auto; padding: 2px 8px 4px 52px; color: var(--red); font-size: 12px; }
  /* Scorrendo, il progetto resta in cima e il worktree subito sotto, finché non arriva il gruppo successivo.
     Lo sfondo pieno serve: sotto passano le altre righe. */
  .progetto { position: sticky; top: 0; z-index: 3; background: var(--panel); }
  .progetto.aperto { background: linear-gradient(var(--sel), var(--sel)), var(--panel); }
  .copia { position: sticky; top: 24px; z-index: 2; background: var(--panel); }
</style>
