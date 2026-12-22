<script lang="ts">
  import { untrack } from 'svelte';
  import type { PezzoModificaDto } from '../../../presentation/contracts/api';
  import { colora, type RigaColorata } from '../../evidenzia';
  import { coloriDelPezzo, conTratti, inRighe, type RigaModifica } from '../../modifiche';
  import { t } from '../../i18n.svelte';

  /**
   * Codice coi numeri di riga e i colori di VS Code: una modifica (righe tolte in rosso, aggiunte in verde, le parole cambiate più marcate)
   * o un file scritto. Il codice si colora quando il blocco arriva a schermo: uno storico pieno di modifiche non le colora tutte insieme.
   */
  let { file, pezzi, segni = true }: {
    /** Il file a cui appartengono le righe: dal nome si capisce la lingua. */
    file: string;
    pezzi: readonly PezzoModificaDto[];
    /** La colonna di + e -: no, per un file mostrato per intero. */
    segni?: boolean;
  } = $props();

  const blocchi = $derived(pezzi.map(inRighe));
  const massimo = $derived(Math.max(0, ...blocchi.map((b) => b.righe.reduce((m, r) => Math.max(m, r.numero), 0))));
  const chiave = $derived(file + '\n' + JSON.stringify(pezzi));

  let radice = $state<HTMLDivElement>();
  let visto = $state(false);
  let colori = $state.raw<{ chiave: string; righe: (RigaColorata | undefined)[][]; perTesto: Map<string, RigaColorata> }>({ chiave: '', righe: [], perTesto: new Map() });

  /** Chi fa scorrere il blocco (l'elenco della conversazione): il codice si colora un po' prima di entrarci, così non lo si vede cambiare. */
  function scorrevole(e: HTMLElement): HTMLElement | null {
    for (let p = e.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowY; if (o === 'auto' || o === 'scroll') return p; }
    return null;
  }
  $effect(() => {
    if (!radice || visto) return;
    const o = new IntersectionObserver((voci) => { if (voci.some((v) => v.isIntersecting)) visto = true; }, { root: scorrevole(radice), rootMargin: '500px 0px' });
    o.observe(radice);
    return () => o.disconnect();
  });
  $effect(() => {
    if (!visto) return;
    const k = chiave;
    const b = untrack(() => blocchi);
    const f = untrack(() => file);
    let vivo = true;
    void Promise.all(b.map((p) => coloriDelPezzo(p, f, colora))).then((righe) => {
      if (!vivo) return;
      const perTesto = new Map<string, RigaColorata>();
      righe.forEach((r, i) => r.forEach((c, j) => { if (c) perTesto.set(b[i]!.righe[j]!.testo, c); }));
      colori = { chiave: k, righe, perTesto };
    });
    return () => { vivo = false; };
  });
  // Quando la modifica cambia forma (arrivano i numeri di riga) i colori di prima valgono ancora per le righe col testo uguale: niente sfarfallio.
  const coloreDi = (i: number, j: number, r: RigaModifica) => (colori.chiave === chiave ? colori.righe[i]?.[j] : colori.perTesto.get(r.testo));
</script>

<div class="codice" class:numerate={massimo > 0} class:segni bind:this={radice} style:--cifre={String(massimo).length} role="group" aria-label={file}>
  {#each blocchi as b, i (i)}
    {#if i > 0}<div class="salto" aria-hidden="true">⋯</div>{/if}
    {#each b.righe as r, j (j)}
      <div class="riga" class:agg={r.segno === '+'} class:tolta={r.segno === '-'} aria-label={r.segno === '+' ? t('chat:modifica.dopo') : r.segno === '-' ? t('chat:modifica.prima') : undefined}>
        {#if massimo > 0}<span class="num" aria-hidden="true">{r.numero || ''}</span>{/if}
        {#if segni}<span class="segno" aria-hidden="true">{r.segno}</span>{/if}
        <span class="testo">{#each conTratti(coloreDi(i, j, r), r.testo, r.tratti) as p, n (n)}<span style:color={p.colore} class:corsivo={p.corsivo} class:forte={p.forte}>{p.testo}</span>{/each}</span>
      </div>
    {/each}
  {/each}
</div>

<style>
  .codice { padding: 4px 0; border-radius: 6px; background: var(--bg); border: 1px solid var(--line); font: 12px/18px var(--mono); color: #d4d4d4; max-height: 340px; overflow: auto; user-select: text; tab-size: 4; }
  .riga { display: flex; align-items: flex-start; min-height: 18px; padding: 0 10px 0 4px; }
  .num { flex: none; width: calc(var(--cifre) * 1ch + 8px); padding-right: 8px; text-align: right; color: var(--text2); opacity: .75; user-select: none; }
  .segno { flex: none; width: 2ch; color: var(--text2); user-select: none; }
  .testo { flex: 1; min-width: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
  .codice:not(.segni) .testo { padding-left: 6px; }
  .codice:not(.numerate):not(.segni) .testo { padding-left: 6px; }
  .agg { background: color-mix(in srgb, var(--diff-verde) 20%, transparent); box-shadow: inset 2px 0 0 var(--diff-verde); }
  .tolta { background: color-mix(in srgb, var(--diff-rosso) 20%, transparent); box-shadow: inset 2px 0 0 var(--diff-rosso); }
  .agg .segno, .agg .num { color: var(--green); opacity: 1; }
  .tolta .segno, .tolta .num { color: var(--red); opacity: 1; }
  .agg .forte { background: color-mix(in srgb, var(--diff-verde) 45%, transparent); border-radius: 2px; }
  .tolta .forte { background: color-mix(in srgb, var(--diff-rosso) 50%, transparent); border-radius: 2px; }
  .salto { padding: 0 10px; color: var(--text2); line-height: 14px; user-select: none; }
  .corsivo { font-style: italic; }
</style>
