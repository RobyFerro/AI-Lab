<script lang="ts">
  import type { ContenutoDto } from '../../presentation/contracts/api';
  import Icona from './Icona.svelte';
  import { apriFile, ui, type FileAperto } from '../stato.svelte';
  import { colora, type RigaColorata } from '../evidenzia';
  import { eMarkdown } from '../percorsi';
  import AnteprimaMarkdown from './AnteprimaMarkdown.svelte';
  import EditorCodice from './EditorCodice.svelte';
  import { t } from '../i18n.svelte';

  /**
   * copia: nella pagina Git il file sta in una copia del progetto, non in una sessione. Lì resta in sola lettura:
   * le bozze non salvate vivono nelle schede dei file, e la pagina Git non ne ha.
   */
  let { f, copia }: { f: FileAperto; copia?: { idProgetto: string; percorso: string } } = $props();
  let c = $state<ContenutoDto | null>(null);
  let errore = $state('');
  const modificabile = $derived(!copia);
  const BOM = String.fromCharCode(0xfeff);
  /** L'editor lavora con LF e senza BOM; il salvataggio rimette quelli del file. */
  const perEditor = (t: string) => (t.startsWith(BOM) ? t.slice(1) : t).replace(/\r\n/g, '\n');
  let editor = $state<{ contenuto(): string; sostituisci(t: string): void }>();
  /** Il file sul disco è cambiato mentre c'erano modifiche non salvate. */
  let conflitto = $state(false);
  let avviso = $state('');
  let salvando = $state(false);
  /** Conta le modifiche: chi scrive durante un salvataggio resta «non salvato». */
  let cambi = 0;
  const motivoSolaLettura = $derived(!c ? '' : c.binario ? t('file:vista.soloLettura.binario') : c.troppoGrande ? t('file:vista.soloLettura.troppoGrande') : c.nonUtf8 ? t('file:vista.soloLettura.nonUtf8') : !c.versione ? t('file:vista.soloLettura.sparito') : '');
  const puoModificare = $derived(modificabile && !!c && !motivoSolaLettura);
  const s = $derived(ui.sessioni.find((x) => x.id === f.idSessione));
  const progetto = $derived(ui.progetti.find((p) => p.id === (copia?.idProgetto ?? s?.idProgetto)));

  async function carica() {
    const r = await window.ade.file.contenuto(copia ? { idProgetto: copia.idProgetto, percorso: copia.percorso } : f.idSessione, f.percorso, f.dallaRadice);
    if (r.ok) { c = r.valore; errore = ''; } else { errore = r.errore.messaggio; return; }
    // Durante un salvataggio la versione cambia per mano nostra: il controllo si fa dopo.
    if (!f.modifica || salvando || c.versione === f.base) return;
    if (!f.sporco) { f.base = c.versione; editor?.sostituisci(perEditor(c.testo)); }
    else conflitto = true;
  }

  function inizia() {
    if (!c || !puoModificare) return;
    f.base = c.versione; f.modifica = true; f.modo = 'file';
  }
  async function salva() {
    if (!editor || salvando || !f.base) return;
    const testo = editor.contenuto(), n = cambi;
    salvando = true;
    const r = await window.ade.file.salva(f.idSessione, f.percorso, f.dallaRadice, testo, f.base);
    salvando = false;
    if (r.ok) {
      f.base = r.valore.versione; f.sporco = cambi !== n; f.bozza = undefined; conflitto = false; avviso = '';
      void carica();
    } else if (r.errore.codice === 'FIL_004') conflitto = true;
    else avviso = r.errore.messaggio;
  }
  /** Butta le modifiche e riprende il file com'è sul disco. */
  async function ricarica() {
    f.sporco = false; f.bozza = undefined; conflitto = false; avviso = '';
    await carica();
    if (c) { f.base = c.versione; editor?.sostituisci(perEditor(c.testo)); }
  }
  /** Scrive sopra la versione che c'è adesso sul disco (quella dell'agente). */
  function sovrascrivi() {
    ui.dialogo = { tipo: 'conferma', titolo: t('file:vista.sovrascrivi.titolo'), testo: t('file:vista.sovrascrivi.testo'), pulsante: t('file:vista.sovrascrivi.pulsante'), conferma: () => void (async () => {
      await carica();
      if (c) { f.base = c.versione; conflitto = false; await salva(); }
    })() };
  }
  function fine() {
    const chiudi = () => { f.modifica = false; f.sporco = false; f.bozza = undefined; conflitto = false; avviso = ''; };
    if (!f.sporco) { chiudi(); return; }
    ui.dialogo = { tipo: 'conferma', titolo: t('file:vista.fine.titolo'), testo: t('file:vista.fine.testo'), pulsante: t('file:vista.fine.pulsante'), conferma: chiudi };
  }
  function tasti(e: KeyboardEvent) {
    // Ctrl+S anche col fuoco fuori dall'editor (sulla testata); dentro l'editor lo gestisce CodeMirror.
    if (f.modifica && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 's' && !e.defaultPrevented) { e.preventDefault(); void salva(); }
  }
  const testoAnteprima = $derived(f.sporco && f.bozza !== undefined ? f.bozza : (c?.testo ?? ''));
  $effect(() => { void f.chiave; c = null; void carica(); const t = setInterval(() => void carica(), 4000); return () => clearInterval(t); });

  let tabella = $state<HTMLTableElement>();
  // Aperto da un link «file:riga»: la riga si porta in vista (anche ogni volta che il link si riapre).
  $effect(() => {
    void f.vaiA;
    const n = f.riga, tab = tabella;
    if (!n || !tab || !righe.length) return;
    requestAnimationFrame(() => tab.rows[Math.min(n, righe.length) - 1]?.scrollIntoView({ block: 'center' }));
  });
  const righe = $derived(c ? c.testo.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n') : []);
  const aggiunte = $derived(new Set(c?.righeAggiunte ?? []));
  const modificate = $derived(new Set(c?.righeModificate ?? []));
  interface RigaDiff { tipo: 'h' | '+' | '-' | ' '; a?: number; b?: number; testo: string; /** posizione nel lato nuovo (+ e contesto) o vecchio (-) */ i?: number }
  const diff = $derived.by(() => {
    const out: RigaDiff[] = [];
    if (!c?.diff) return out;
    let a = 0, b = 0, dentro = false, nuovo = 0, vecchio = 0;
    for (const r of c.diff.replace(/\r\n/g, '\n').split('\n')) {
      const h = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(r);
      if (h) { a = Number(h[1]); b = Number(h[2]); dentro = true; out.push({ tipo: 'h', testo: r }); continue; }
      if (!dentro || r.startsWith('\\')) continue;
      if (r.startsWith('+')) out.push({ tipo: '+', b: b++, testo: r.slice(1), i: nuovo++ });
      else if (r.startsWith('-')) out.push({ tipo: '-', a: a++, testo: r.slice(1), i: vecchio++ });
      else if (r !== '' || a || b) out.push({ tipo: ' ', a: a++, b: b++, testo: r.slice(1), i: nuovo++ });
    }
    return out;
  });
  // Colori della sintassi: calcolati a parte, finché non arrivano si vede il testo semplice.
  let colorate = $state<RigaColorata[] | undefined>(undefined);
  let diffNuovo = $state<RigaColorata[] | undefined>(undefined);
  let diffVecchio = $state<RigaColorata[] | undefined>(undefined);
  $effect(() => {
    const testo = righe.join('\n'), percorso = f.percorso;
    let vivo = true;
    void colora(testo, percorso).then((r) => { if (vivo) colorate = r; });
    return () => { vivo = false; };
  });
  $effect(() => {
    const d = diff, percorso = f.percorso;
    let vivo = true;
    const nuovo = d.filter((x) => x.tipo === '+' || x.tipo === ' ').map((x) => x.testo).join('\n');
    const vecchio = d.filter((x) => x.tipo === '-').map((x) => x.testo).join('\n');
    void Promise.all([colora(nuovo, percorso), vecchio ? colora(vecchio, percorso) : Promise.resolve(undefined)]).then(([n, v]) => { if (vivo) { diffNuovo = n; diffVecchio = v; } });
    return () => { vivo = false; };
  });
  const coloreDiff = (d: RigaDiff) => (d.i === undefined ? undefined : (d.tipo === '-' ? diffVecchio : diffNuovo)?.[d.i]);
  const briciole = $derived([progetto?.nome, ...f.percorso.split('/')].filter(Boolean) as string[]);
</script>

<svelte:window onkeydown={tasti} />

<div class="vista">
  <div class="testata">
    <span class="briciole tronca">{#each briciole as b, i (i)}{#if i}<span class="sep">›</span>{/if}<span>{b}</span>{/each}</span>
    <span class="spazio"></span>
    {#if c && (c.aggiunte || c.rimozioni)}<span class="conta"><span class="piu">+{c.aggiunte}</span> <span class="meno">-{c.rimozioni}</span></span>{/if}
    <div class="modi" role="group" aria-label={t('file:vista.modi.etichetta')}>
      <button class:sel={f.modo === 'file'} aria-pressed={f.modo === 'file'} onclick={() => (f.modo = 'file')}>{t('file:vista.modi.file')}</button>
      <button class:sel={f.modo === 'differenze'} aria-pressed={f.modo === 'differenze'} onclick={() => (f.modo = 'differenze')}>{t('file:vista.modi.differenze')}</button>
      {#if eMarkdown(f.percorso)}<button class:sel={f.modo === 'anteprima'} aria-pressed={f.modo === 'anteprima'} onclick={() => (f.modo = 'anteprima')}>{t('file:vista.modi.anteprima')}</button>{/if}
    </div>
    {#if !modificabile}
      <span class="secondario sola" title={t('file:vista.solaLetturaSpiegazione')}><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>{t('file:vista.solaLettura')}</span>
    {:else if f.modifica}
      {#if f.sporco}<span class="secondario">{t('file:vista.nonSalvato')}</span>{/if}
      <button class="btn piccolo primario" disabled={salvando || !f.sporco} title={t('file:vista.salvaSpiegazione')} onclick={() => void salva()}>{salvando ? t('file:vista.salvando') : t('file:vista.salva')}</button>
      <button class="btn piccolo" title={t('file:vista.fineSpiegazione')} onclick={fine}>{t('file:vista.finePulsante')}</button>
    {:else}
      <button class="btn piccolo" disabled={!puoModificare} title={motivoSolaLettura || t('file:vista.modificaSpiegazione')} onclick={inizia}>{t('file:vista.modifica')}</button>
    {/if}
  </div>
  {#if conflitto}
    <div class="banda" role="alert">
      <span>{t('file:vista.conflitto')}</span>
      <button class="btn piccolo" onclick={() => void ricarica()}>{t('file:vista.ricarica')}</button>
      <button class="btn piccolo" onclick={sovrascrivi}>{t('file:vista.sovrascriviPulsante')}</button>
    </div>
  {:else if avviso}
    <div class="banda" role="alert"><span>{avviso}</span><button class="btn piccolo" onclick={() => (avviso = '')}>{t('file:vista.chiudi')}</button></div>
  {/if}
  <div class="codice" class:con-editor={f.modifica && f.modo === 'file' && !!c}>
    {#if errore}
      <p class="secondario nota">{errore}</p>
    {:else if !c}
      <p class="secondario nota">{t('file:vista.lettura')}</p>
    {:else if c.binario}
      <p class="secondario nota">{t('file:vista.binario')}</p>
    {:else if f.modo === 'anteprima'}
      <AnteprimaMarkdown testo={testoAnteprima} percorso={f.percorso} cartella={c.cartella} apriRelativo={copia ? undefined : (rel, riga) => apriFile(f.idSessione, rel, f.dallaRadice, 'file', riga)} />
    {:else if f.modo === 'file' && f.modifica}
      <EditorCodice bind:this={editor} testo={f.bozza ?? perEditor(c.testo)} percorso={f.percorso} riga={f.riga} vaiA={f.vaiA}
        onCambia={() => { cambi++; f.sporco = true; }} onSalva={() => void salva()} onLascia={(t) => { if (f.sporco) f.bozza = t; }} />
    {:else if f.modo === 'file'}
      {#if c.troppoGrande}<p class="secondario nota">{t('file:vista.troppoGrande')}</p>{/if}
      <table aria-label={t('file:vista.contenutoDi', { percorso: f.percorso })} bind:this={tabella}><tbody>
        {#each righe as r, i (i)}
          {@const n = i + 1}
          {@const t = aggiunte.has(n) ? '+' : modificate.has(n) ? '~' : ''}
          <tr class:agg={t === '+'} class:mod={t === '~'} class:mira={n === f.riga}><td class="n">{n}</td><td class="seg">{t}</td><td class="t">{#if colorate?.[i]}{#each colorate[i] as p, j (j)}<span style:color={p.colore} class:corsivo={p.corsivo}>{p.testo}</span>{/each}{:else}{r}{/if}</td></tr>
        {/each}
      </tbody></table>
    {:else if diff.length === 0}
      <p class="secondario nota">{t('file:vista.nessunaDifferenza')}</p>
    {:else}
      <table class="diff" aria-label={t('file:vista.differenzeDi', { percorso: f.percorso })}><tbody>
        {#each diff as d, i (i)}
          {#if d.tipo === 'h'}<tr class="h"><td class="n"></td><td class="n"></td><td class="t" colspan="2">{d.testo}</td></tr>
          {:else}<tr class:agg={d.tipo === '+'} class:tolta={d.tipo === '-'}><td class="n">{d.a ?? ''}</td><td class="n">{d.b ?? ''}</td><td class="seg">{d.tipo === ' ' ? '' : d.tipo}</td><td class="t">{#if coloreDiff(d)}{#each coloreDiff(d) ?? [] as p, j (j)}<span style:color={p.colore} class:corsivo={p.corsivo}>{p.testo}</span>{/each}{:else}{d.testo}{/if}</td></tr>{/if}
        {/each}
      </tbody></table>
    {/if}
  </div>
</div>

<style>
  .vista { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--bg); }
  .testata { height: 36px; flex: none; display: flex; align-items: center; gap: 12px; padding: 0 8px 0 12px; border-bottom: 1px solid var(--line); font-size: 12px; }
  .briciole { color: var(--text2); min-width: 0; }
  .sep { margin: 0 4px; }
  .tronca { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .spazio { flex: 1; }
  .conta { font-family: var(--mono); }
  .piu { color: var(--green); }
  .meno { color: var(--red); }
  .modi { display: flex; border: 1px solid var(--ctl); border-radius: 6px; padding: 2px; }
  .modi button { height: 22px; padding: 0 10px; border: 0; border-radius: 4px; background: transparent; cursor: pointer; font-size: 12px; }
  .modi button.sel { background: var(--raised); }
  .sola { display: flex; align-items: center; gap: 4px; }
  .codice { flex: 1; min-height: 0; overflow: auto; }
  .codice.con-editor { position: relative; overflow: hidden; }
  .banda { flex: none; display: flex; align-items: center; gap: 8px; padding: 6px 12px; font-size: 12px; background: color-mix(in srgb, var(--orange) 14%, transparent); border-bottom: 1px solid var(--line); }
  .banda span { flex: 1; }
  .piccolo { height: 24px; padding: 0 10px; font-size: 12px; }
  .nota { margin: 12px 16px; }
  table { border-collapse: collapse; font: 13px/20px var(--mono); min-width: 100%; }
  td { padding: 0; vertical-align: top; }
  .n { width: 1%; min-width: 44px; padding: 0 12px 0 8px; text-align: right; color: var(--text2); user-select: none; white-space: nowrap; }
  .seg { width: 14px; text-align: center; color: var(--text2); user-select: none; }
  .t { white-space: pre; padding-right: 24px; }
  .corsivo { font-style: italic; }
  tr.agg { background: color-mix(in srgb, var(--diff-verde) 16%, transparent); }
  tr.mira { background: color-mix(in srgb, var(--blue) 22%, transparent); }
  tr.agg .seg { color: var(--green); box-shadow: inset 2px 0 0 var(--diff-verde); }
  tr.mod { background: color-mix(in srgb, var(--diff-blu) 16%, transparent); }
  tr.mod .seg { color: var(--blue); box-shadow: inset 2px 0 0 var(--diff-blu); }
  tr.tolta { background: color-mix(in srgb, var(--diff-rosso) 18%, transparent); }
  tr.tolta .seg { color: var(--red); }
  tr.h td { color: var(--text2); background: var(--panel); }
</style>
