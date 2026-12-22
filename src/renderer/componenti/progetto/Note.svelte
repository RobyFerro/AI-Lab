<script lang="ts" module>
  import { SvelteMap } from 'svelte/reactivity';
  /** Testi non salvati (conflitto o scrittura fallita), per progetto e nota: restano finché AI Lab è aperto, e riaprendo la nota si ritrovano. */
  const bozze = new SvelteMap<string, string>();
</script>

<script lang="ts">
  // Le note del progetto: file Markdown in .ailab/note nella cartella principale. Si salvano da sole poco dopo l'ultima modifica,
  // e solo se il testo è davvero cambiato: aprire una nota non la riscrive mai.
  import { onDestroy, tick } from 'svelte';
  import type { Component } from 'svelte';
  import type { ProgettoDto, VoceNotaDto } from '../../../presentation/contracts/api';
  import Icona from '../Icona.svelte';
  import { esito, noteNonSalvate, svuotaNote, ui } from '../../stato.svelte';
  import { frecce } from '../../frecce';
  import { apriMenuContesto, copiaTesto } from '../../menuContesto.svelte';
  import { t } from '../../i18n.svelte';

  let { progetto }: { progetto: ProgettoDto } = $props();

  const CARTELLA = '.ailab/note';
  const ATTESA_SALVATAGGIO = 700;
  /** Un testo che l'editor non produce mai: forza il salvataggio anche se nulla è cambiato dall'ultima base. */
  const FORZA = '\u0000';
  const cartellaAssoluta = $derived(`${progetto.cartella.replace(/[\\/]+$/, '')}\\.ailab\\note`);

  type Aperta = { idProgetto: string; nome: string; testo: string; versione: string; giro: number; fuoco?: boolean; daBozza?: boolean };
  type PropsEditor = { testo: string; etichetta: string; cartella: string; fuoco?: boolean; registra: (leggi: (() => string) | null) => void; pronto: (md: string) => void; cambia: (md: string) => void; avvisa: (testo: string) => void };

  let note = $state<VoceNotaDto[]>([]);
  let caricate = $state(false);
  let aperta = $state<Aperta | null>(null);
  let stato = $state<'salvata' | 'da-salvare' | 'salvataggio' | 'conflitto'>('salvata');
  let avviso = $state('');
  let nuova = $state<string | null>(null);
  let campoNuova = $state<HTMLInputElement>();
  let conferma = $state(false);
  let Editor = $state<Component<PropsEditor> | null>(null);

  // Il testo come l'ha scritto l'editor all'apertura (o dopo l'ultimo salvataggio), e l'ultimo che ha annunciato.
  let base: string | null = null;
  let ultimo = '';
  // L'editor annuncia le modifiche con un piccolo ritardo: per salvare si legge il suo testo di adesso.
  let leggiEditor: (() => string) | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let inCorso: Promise<void> | null = null;
  let giro = 0;

  const chiave = (n: { idProgetto: string; nome: string }) => `${n.idProgetto}\n${n.nome}`;
  const testoOra = () => leggiEditor?.() ?? ultimo;
  const titoloDi = (v: VoceNotaDto) => v.titolo || t('progetto:note.senzaTitolo');
  const titoloAperta = $derived(aperta ? titoloDi(note.find((n) => n.nome === aperta!.nome) ?? { nome: aperta.nome, titolo: '' }) : '');

  // Quante note hanno testo non salvato: la chiusura di AI Lab lo dice, come per i file.
  $effect(() => { noteNonSalvate.n = bozze.size + (aperta && stato !== 'salvata' && !bozze.has(chiave(aperta)) ? 1 : 0); });

  async function elenca() {
    const v = esito(await window.ade.note.elenco(progetto.id));
    if (v) note = v;
    caricate = true;
  }

  let ultimoProgetto = '';
  $effect(() => {
    if (progetto.id === ultimoProgetto) return;
    ultimoProgetto = progetto.id;
    void salvaOra().then(() => { aperta = null; base = null; leggiEditor = null; note = []; caricate = false; void elenca(); });
  });

  async function apri(nome: string, fuoco = false) {
    if (aperta?.nome === nome && aperta.idProgetto === progetto.id) return;
    await salvaOra();
    conferma = false; avviso = '';
    const idProgetto = progetto.id;
    const v = esito(await window.ade.note.leggi(idProgetto, nome));
    if (!v) { void elenca(); return; }
    const bozza = bozze.get(chiave({ idProgetto, nome }));
    if (bozza !== undefined && bozza === v.testo) bozze.delete(chiave({ idProgetto, nome }));
    const daBozza = bozza !== undefined && bozza !== v.testo;
    base = null; leggiEditor = null; ultimo = daBozza ? bozza : v.testo; stato = 'salvata';
    aperta = { idProgetto, nome, testo: daBozza ? bozza : v.testo, versione: v.versione, giro: ++giro, fuoco, daBozza };
    Editor ??= (await import('./EditorNota.svelte')).default;
  }

  function registra(leggi: (() => string) | null) { leggiEditor = leggi; }
  function pronto(md: string) {
    base = md; ultimo = md;
    // Riaperta col testo che non si era potuto salvare: si sceglie che cosa tenere, come in un conflitto.
    if (aperta?.daBozza) stato = 'conflitto';
  }
  function cambia(md: string) {
    ultimo = md;
    // Finché l'editor non è pronto, ciò che arriva è il caricamento, non una modifica.
    if (base === null || stato === 'conflitto') return;
    clearTimeout(timer);
    if (md === base) { if (stato === 'da-salvare') stato = 'salvata'; return; }
    stato = 'da-salvare';
    timer = setTimeout(() => void salvaOra(), ATTESA_SALVATAGGIO);
  }

  async function salvaOra(): Promise<void> {
    clearTimeout(timer);
    if (inCorso) { await inCorso; return salvaOra(); }
    const n = aperta;
    if (!n || base === null) return;
    const testo = testoOra();
    // In conflitto non si scrive: il testo si tiene da parte, e riaprendo la nota si ritrova.
    if (stato === 'conflitto') { if (testo !== base || n.daBozza) bozze.set(chiave(n), testo); return; }
    if (testo === base) { if (stato === 'da-salvare') stato = 'salvata'; return; }
    stato = 'salvataggio';
    let rifare = false;
    inCorso = (async () => {
      const r = await window.ade.note.salva(n.idProgetto, n.nome, testo, n.versione);
      if (r.ok) {
        n.versione = r.valore.versione;
        n.daBozza = false;
        bozze.delete(chiave(n));
        if (aperta === n) base = testo;
        rifare = aperta === n && testoOra() !== testo;
        stato = rifare ? 'da-salvare' : 'salvata';
        const prima = testo.split(/\r?\n/).find((x) => x.trim()) ?? '';
        const titolo = prima.replace(/^\s{0,3}#{1,6}\s+/, '').trim().slice(0, 120);
        if (n.idProgetto === ultimoProgetto) note = note.map((x) => (x.nome === n.nome ? { ...x, titolo } : x));
      } else {
        // Nessun nuovo tentativo da solo: si riprova alla prossima modifica. Intanto il testo resta da parte.
        bozze.set(chiave(n), testo);
        if (r.errore.codice === 'NOT_005') stato = 'conflitto';
        else { stato = 'da-salvare'; esito(r); }
      }
    })();
    try { await inCorso; } finally { inCorso = null; }
    if (rifare) timer = setTimeout(() => void salvaOra(), ATTESA_SALVATAGGIO);
  }

  /** Lascia il testo dell'editor e riprende quello sul disco. */
  async function ricarica() {
    if (!aperta) return;
    const n = aperta;
    const v = esito(await window.ade.note.leggi(n.idProgetto, n.nome));
    if (!v) return;
    bozze.delete(chiave(n));
    base = null; leggiEditor = null; ultimo = v.testo; stato = 'salvata';
    aperta = { idProgetto: n.idProgetto, nome: n.nome, testo: v.testo, versione: v.versione, giro: ++giro };
  }
  /** Tiene il testo dell'editor: si riparte dalla versione che ora è sul disco e la si sovrascrive. */
  async function tieniMie() {
    if (!aperta) return;
    const n = aperta;
    const v = esito(await window.ade.note.leggi(n.idProgetto, n.nome));
    if (!v) return;
    n.versione = v.versione; stato = 'da-salvare'; base = FORZA;
    await salvaOra();
  }

  async function iniziaNuova() { nuova = ''; await tick(); campoNuova?.focus(); }
  async function crea() {
    const titolo = (nuova ?? '').trim();
    if (!titolo) return;
    const v = esito(await window.ade.note.crea(progetto.id, titolo));
    if (!v) return;
    nuova = null;
    await elenca();
    await apri(v.nome, true);
  }
  async function elimina() {
    if (!aperta) return;
    const n = aperta;
    clearTimeout(timer);
    const r = await window.ade.note.elimina(n.idProgetto, n.nome);
    if (!r.ok) { esito(r); return; }
    bozze.delete(chiave(n));
    aperta = null; base = null; leggiEditor = null; conferma = false; stato = 'salvata';
    await elenca();
  }

  /** Dal menu: la nota aperta passa dalla stessa strada del pulsante, che ferma il salvataggio in sospeso. */
  async function eliminaVoce(idProgetto: string, nome: string) {
    if (aperta?.nome === nome && aperta.idProgetto === idProgetto) return elimina();
    const r = await window.ade.note.elimina(idProgetto, nome);
    if (!r.ok) { esito(r); return; }
    bozze.delete(chiave({ idProgetto, nome }));
    if (progetto.id === idProgetto) await elenca();
  }
  function menuNota(e: MouseEvent, n: VoceNotaDto) {
    const idProgetto = progetto.id, titolo = titoloDi(n), percorso = cartellaAssoluta + '\\' + n.nome;
    apriMenuContesto(e, t('progetto:note.menu.etichetta', { nome: titolo }), [
      { testo: t('progetto:note.menu.apri'), esegui: () => void apri(n.nome) },
      { testo: t('progetto:note.menu.copiaPercorso'), separa: true, esegui: () => copiaTesto(percorso) },
      { testo: t('progetto:note.menu.elimina'), rossa: true, separa: true, esegui: () => (ui.dialogo = { tipo: 'conferma', titolo: t('progetto:note.eliminaConferma', { titolo }) + '?', testo: t('progetto:note.eliminaAiuto'), pulsante: t('progetto:note.elimina'), conferma: () => void eliminaVoce(idProgetto, n.nome) }) },
    ]);
  }

  function avvisa(testo: string) { avviso = testo; }

  // Uscendo dalla sezione o chiudendo la finestra, ciò che resta da salvare si salva subito.
  const allaChiusura = () => void salvaOra();
  $effect(() => { window.addEventListener('beforeunload', allaChiusura); return () => window.removeEventListener('beforeunload', allaChiusura); });
  $effect(() => {
    svuotaNote.f = async () => { await salvaOra(); return bozze.size + (aperta && stato !== 'salvata' && !bozze.has(chiave(aperta)) ? 1 : 0); };
    return () => { svuotaNote.f = null; };
  });
  onDestroy(() => { void salvaOra().then(() => { noteNonSalvate.n = bozze.size; }); });
</script>

<div class="note">
  <aside class="elenco" aria-label={t('progetto:note.elenco')}>
    <div class="testa">
      <h2>{t('progetto:note.elenco')}</h2>
      <button class="icona" aria-label={t('progetto:note.nuova')} title={t('progetto:note.nuova')} onclick={iniziaNuova}><Icona nome="piu" /></button>
    </div>
    {#if nuova !== null}
      <form class="nuova" onsubmit={(e) => { e.preventDefault(); void crea(); }}>
        <input bind:this={campoNuova} bind:value={nuova} maxlength="120" placeholder={t('progetto:note.titoloNuova')} aria-label={t('progetto:note.titoloNuova')} onkeydown={(e) => { if (e.key === 'Escape') nuova = null; }} />
        <div class="azioni">
          <button type="button" class="btn" onclick={() => (nuova = null)}>{t('progetto:note.annulla')}</button>
          <button type="submit" class="btn primario" disabled={!nuova.trim()}>{t('progetto:note.crea')}</button>
        </div>
      </form>
    {/if}
    {#if caricate && !note.length && nuova === null}
      <p class="secondario vuoto">{t('progetto:note.vuoto')}</p>
    {/if}
    <ul use:frecce={{ voci: 'button' }}>
      {#each note as n (n.nome)}
        <li><button class:sel={aperta?.nome === n.nome} title={`${CARTELLA}/${n.nome}`} onclick={() => void apri(n.nome)} oncontextmenu={(e) => menuNota(e, n)}><Icona nome="file" /><span class="tronca">{titoloDi(n)}</span></button></li>
      {/each}
    </ul>
    <p class="secondario piede">{t('progetto:note.dove', { cartella: CARTELLA })}</p>
  </aside>

  <section class="pagina" aria-label={aperta ? titoloAperta : t('progetto:note.elenco')}>
    {#if aperta}
      <div class="barra">
        <span class="secondario tronca">{CARTELLA}/{aperta.nome}</span>
        <span class="spazio"></span>
        <span class="stato secondario" role="status">{stato === 'salvataggio' ? t('progetto:note.salvataggio') : stato === 'da-salvare' ? t('progetto:note.daSalvare') : stato === 'salvata' ? t('progetto:note.salvata') : ''}</span>
        {#if conferma}
          <button class="btn" onclick={() => (conferma = false)}>{t('progetto:note.annulla')}</button>
          <button class="btn pericolo" title={t('progetto:note.eliminaAiuto')} onclick={elimina}>{t('progetto:note.eliminaConferma', { titolo: titoloAperta })}</button>
        {:else}
          <button class="btn" title={t('progetto:note.eliminaAiuto')} onclick={() => (conferma = true)}>{t('progetto:note.elimina')}</button>
        {/if}
      </div>
      {#if stato === 'conflitto'}
        <div class="banner errore" role="alert">
          <span>{aperta.daBozza ? t('progetto:note.bozza') : t('progetto:note.conflitto')}</span>
          <span class="spazio"></span>
          <button class="btn" onclick={ricarica}>{t('progetto:note.ricarica')}</button>
          <button class="btn" onclick={tieniMie}>{t('progetto:note.tieniMie')}</button>
        </div>
      {/if}
      {#if avviso}
        <div class="banner" role="status"><span>{avviso}</span><span class="spazio"></span><button class="icona" aria-label={t('progetto:note.annulla')} onclick={() => (avviso = '')}><Icona nome="chiudi" /></button></div>
      {/if}
      <!-- L'editor annuncia le modifiche con un ritardo: già al primo tasto la nota conta come non salvata, così la chiusura passa dal salvataggio. -->
      <div class="foglio" oninput={() => { if (base !== null && stato === 'salvata') stato = 'da-salvare'; }}>
        {#if Editor}
          {#key aperta.giro}
            <Editor testo={aperta.testo} etichetta={t('progetto:note.editor', { titolo: titoloAperta })} cartella={cartellaAssoluta} fuoco={aperta.fuoco} {registra} {pronto} {cambia} {avvisa} />
          {/key}
        {:else}
          <p class="secondario centro">{t('progetto:note.caricamento')}</p>
        {/if}
      </div>
      <p class="secondario aiuto">{t('progetto:note.linkAiuto')}</p>
    {:else}
      <p class="secondario centro">{t('progetto:note.scegli')}</p>
    {/if}
  </section>
</div>

<style>
  .note { height: 100%; display: flex; min-height: 0; }
  .elenco { width: 260px; flex: none; display: flex; flex-direction: column; border-right: 1px solid var(--line); background: var(--panel); min-height: 0; }
  .testa { display: flex; align-items: center; padding: 10px 8px 6px 16px; }
  h2 { flex: 1; margin: 0; font-size: 13px; font-weight: 600; }
  .nuova { padding: 4px 12px 8px; display: flex; flex-direction: column; gap: 6px; }
  .nuova input { height: 28px; padding: 0 8px; border: 1px solid var(--line); border-radius: 4px; background: var(--bg); color: var(--text); font: inherit; }
  .nuova input:focus { outline: none; border-color: var(--tab); }
  .azioni { display: flex; justify-content: flex-end; gap: 6px; }
  ul { list-style: none; margin: 0; padding: 0 6px; flex: 1; overflow: auto; }
  li button { width: 100%; height: 28px; display: flex; align-items: center; gap: 8px; padding: 0 10px; border: 0; border-radius: 4px; background: transparent; color: var(--text); cursor: pointer; text-align: left; }
  li button:hover { background: var(--hover); }
  li button.sel { background: var(--sel); }
  .vuoto { margin: 4px 16px; }
  .piede { margin: 0; padding: 8px 16px 12px; font-size: 12px; line-height: 15px; border-top: 1px solid var(--line); }
  .pagina { flex: 1; min-width: 0; display: flex; flex-direction: column; min-height: 0; }
  .barra { flex: none; display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 12px 0 20px; border-bottom: 1px solid var(--line); }
  .stato { font-size: 12px; }
  .spazio { flex: 1; }
  .banner { flex: none; display: flex; align-items: center; gap: 8px; padding: 6px 12px 6px 20px; border-bottom: 1px solid var(--line); background: var(--panel); }
  .banner.errore { color: var(--red); }
  .foglio { flex: 1; min-height: 0; overflow: auto; }
  .aiuto { flex: none; margin: 0; padding: 4px 20px 6px; font-size: 12px; border-top: 1px solid var(--line); }
  .centro { margin: auto; text-align: center; }
  .btn.pericolo { color: var(--red); }
</style>
