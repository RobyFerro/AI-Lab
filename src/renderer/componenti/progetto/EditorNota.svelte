<script lang="ts">
  // L'editor a blocchi delle note (Milkdown Crepe). Si carica solo quando si apre una nota: è grande, e il resto di AI Lab non lo usa.
  import { onMount } from 'svelte';
  import { Crepe, defaultLocale, type CrepeLocale } from '@milkdown/crepe';
  import { editorViewCtx } from '@milkdown/kit/core';
  import { TextSelection } from '@milkdown/kit/prose/state';
  import '@milkdown/crepe/theme/common/prosemirror.css';
  import '@milkdown/crepe/theme/common/reset.css';
  import '@milkdown/crepe/theme/common/block-edit.css';
  import '@milkdown/crepe/theme/common/code-mirror.css';
  import '@milkdown/crepe/theme/common/cursor.css';
  import '@milkdown/crepe/theme/common/image-block.css';
  import '@milkdown/crepe/theme/common/link-tooltip.css';
  import '@milkdown/crepe/theme/common/list-item.css';
  import '@milkdown/crepe/theme/common/placeholder.css';
  import '@milkdown/crepe/theme/common/toolbar.css';
  import '@milkdown/crepe/theme/common/table.css';
  import '@milkdown/crepe/theme/frame-dark.css';
  import { t } from '../../i18n.svelte';
  import { apriWeb } from '../../linkWeb';

  let { testo, etichetta, cartella, fuoco = false, registra, pronto, cambia, avvisa }: {
    testo: string;
    /** Appena pronto, il cursore va in fondo alla nota (una nota appena creata: si comincia a scrivere). */
    fuoco?: boolean;
    etichetta: string;
    /** La cartella delle note, assoluta: le immagini con un percorso relativo si leggono da lì. */
    cartella: string;
    /** Il testo come lo scrive l'editor appena aperto: è il punto di partenza, non una modifica. */
    /** Dà a chi usa l'editor il modo di leggerne il testo di adesso (gli annunci di modifica arrivano con un piccolo ritardo). */
    registra: (leggi: (() => string) | null) => void;
    pronto: (md: string) => void;
    cambia: (md: string) => void;
    avvisa: (testo: string) => void;
  } = $props();

  let radice: HTMLDivElement;

  // Le voci dell'editor vengono dai cataloghi; quelle dell'assistente AI e di MDX non servono (sono spente).
  const localizzato = (): Partial<CrepeLocale> => Object.fromEntries(Object.keys(defaultLocale).filter((k) => !/^(ai|mdx)\./.test(k)).map((k) => [k, t('progetto:note.crepe.' + k)]));

  /** Solo immagini con un percorso relativo, lette dal disco: nessuna richiesta in rete, nessun file fuori dal progetto per sbaglio. */
  //  Per gli indirizzi la risposta è subito vuota: così l'immagine non prova nemmeno a caricarli (la CSP li bloccherebbe comunque).
  function immagine(url: string): Promise<string> | string {
    if (!url || /^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('//') || url.startsWith('\\\\')) return '';
    let percorso: string;
    try { percorso = decodeURI(url.split('#')[0]!.split('?')[0]!); } catch { return ''; }
    return window.ade.sistema.leggiImmagine(percorso, cartella).then((r) => r?.url ?? '', () => '');
  }
  const rifiuta = async (): Promise<string> => { avvisa(t('progetto:note.immaginiNo')); return ''; };

  onMount(() => {
    let vivo = true;
    const crepe = new Crepe({
      root: radice,
      defaultValue: testo,
      // Il testo resta com'è dove non lo si tocca: le note vanno nei commit, e ogni riga riscritta sarebbe rumore nel diff.
      preserveSource: true,
      ariaLabel: etichetta,
      locale: localizzato(),
      features: { [Crepe.Feature.Latex]: false, [Crepe.Feature.AI]: false, [Crepe.Feature.Mdx]: false, [Crepe.Feature.TopBar]: false },
      featureConfigs: {
        [Crepe.Feature.ImageBlock]: { proxyDomURL: immagine, onUpload: rifiuta, inlineOnUpload: rifiuta, blockOnUpload: rifiuta },
      },
    });
    crepe.on((l) => l.markdownUpdated((_ctx, md) => { if (vivo) cambia(md); }));
    void crepe.create().then(() => {
      if (!vivo) return;
      pronto(crepe.getMarkdown());
      registra(() => crepe.getMarkdown());
      if (fuoco) {
        // Si scrive sotto il titolo, in un paragrafo nuovo, non in coda al titolo.
        const view = crepe.editor.ctx.get(editorViewCtx), { state } = view, ultimo = state.doc.lastChild;
        const tr = ultimo?.type.name === 'paragraph' && ultimo.content.size === 0 ? state.tr : state.tr.insert(state.doc.content.size, state.schema.nodes['paragraph']!.create());
        view.dispatch(tr.setSelection(TextSelection.atEnd(tr.doc)));
        view.focus();
      }
    });
    return () => {
      // L'ultima modifica può non essere ancora stata annunciata: la si consegna prima di chiudere.
      if (vivo) { try { cambia(crepe.getMarkdown()); } catch { /* editor non ancora pronto */ } }
      vivo = false; registra(null); void crepe.destroy();
    };
  });

  // Le immagini incollate o trascinate finirebbero nel testo come dati: si fermano prima, con una spiegazione.
  function conImmagini(dt: DataTransfer | null): boolean { return !!dt && [...dt.items].some((i) => i.kind === 'file'); }
  function incolla(e: ClipboardEvent) { if (conImmagini(e.clipboardData)) { e.preventDefault(); e.stopPropagation(); avvisa(t('progetto:note.immaginiNo')); } }
  function rilascia(e: DragEvent) { if (conImmagini(e.dataTransfer)) { e.preventDefault(); e.stopPropagation(); avvisa(t('progetto:note.immaginiNo')); } }
  // Un clic su un link sposta il cursore, come in ogni editor; con Ctrl lo apre nel browser. La finestra non segue mai il link.
  function clic(e: MouseEvent) {
    const a = (e.target as Element | null)?.closest?.('a[href]');
    if (!a) return;
    e.preventDefault();
    const href = a.getAttribute('href') ?? '';
    if ((e.ctrlKey || e.metaKey) && /^(https?:|mailto:)/i.test(href)) apriWeb(href);
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<div class="editor-nota" bind:this={radice} onpastecapture={incolla} ondropcapture={rilascia} onclickcapture={clic}></div>

<style>
  .editor-nota { min-height: 100%; }
  /* I colori e i caratteri di AI Lab al posto di quelli del tema. */
  .editor-nota :global(.milkdown) {
    --crepe-color-background: var(--bg);
    --crepe-color-on-background: var(--text);
    --crepe-color-surface: var(--panel);
    --crepe-color-surface-low: var(--raised);
    --crepe-color-on-surface: var(--text);
    --crepe-color-on-surface-variant: var(--text2);
    --crepe-color-outline: var(--line);
    --crepe-color-primary: var(--blue);
    --crepe-color-secondary: var(--raised);
    --crepe-color-on-secondary: var(--text);
    --crepe-color-hover: var(--hover);
    --crepe-color-selected: var(--sel);
    --crepe-color-inline-area: var(--raised);
    --crepe-color-inline-code: var(--orange);
    --crepe-color-error: var(--red);
    --crepe-font-title: var(--ui);
    --crepe-font-default: var(--ui);
    --crepe-font-code: var(--mono);
    --crepe-base-font-size: 14px;
    background: transparent;
  }
  .editor-nota :global(.milkdown .ProseMirror) { padding: 24px 56px 120px; }
  .editor-nota :global(.milkdown .ProseMirror a) { cursor: text; }
</style>
