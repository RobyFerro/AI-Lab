<script lang="ts">
  import MarkdownIt from 'markdown-it';
  import { colora } from '../evidenzia';
  import { ancora, cartellaDi, eMarkdown, unisci } from '../percorsi';
  import { bersaglioFile } from '../linkFile';

  /**
   * Anteprima di un file Markdown. L'HTML scritto nel file NON passa (html: false): il testo viene dal repository
   * e questa pagina ha accesso a terminali e file. I link pericolosi (javascript:, file:, vbscript:, data:) li scarta markdown-it.
   * I clic non navigano mai la finestra: i link web vanno al browser di sistema, quelli ai file del progetto si aprono qui.
   */
  let { testo, percorso, cartella, apriRelativo }: { testo: string; percorso: string; cartella: string; apriRelativo?: (rel: string, riga?: number) => void } = $props();

  const md = new MarkdownIt({ html: false, linkify: true, typographer: false });
  const html = $derived(md.render(testo));
  let corpo = $state<HTMLDivElement>();

  $effect(() => {
    void html;
    const el = corpo; if (!el) return;
    let vivo = true;
    const dir = cartellaDi(percorso);
    const visti = new Map<string, number>();
    for (const h of el.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6')) {
      const base = ancora(h.textContent ?? ''); const n = visti.get(base) ?? 0; visti.set(base, n + 1);
      h.id = n ? base + '-' + n : base;
    }
    // Immagini relative: lette dal disco come data URL (la pagina non può aprire file:).
    for (const img of el.querySelectorAll('img')) {
      const src = img.getAttribute('src') ?? '';
      if (/^(https?:|data:image\/)/i.test(src)) continue;
      const rel = unisci(dir, decodeURI(src.split(/[?#]/)[0] ?? ''));
      img.removeAttribute('src');
      if (rel === null) continue;
      void window.ade.sistema.leggiImmagine(rel, cartella).then((r) => { if (vivo && r) img.src = r.url; });
    }
    for (const code of el.querySelectorAll<HTMLElement>('pre > code')) {
      const lingua = /language-([\w+#-]+)/.exec(code.className)?.[1];
      if (!lingua) continue;
      const sorgente = code.textContent ?? '';
      void colora(sorgente.replace(/\n$/, ''), 'x.' + lingua).then((righe) => {
        if (!vivo || !righe) return;
        code.textContent = '';
        righe.forEach((r, i) => {
          if (i) code.append('\n');
          for (const p of r) { const s = document.createElement('span'); s.textContent = p.testo; if (p.colore) s.style.color = p.colore; if (p.corsivo) s.style.fontStyle = 'italic'; code.append(s); }
        });
      });
    }
    return () => { vivo = false; };
  });

  function clic(e: MouseEvent) {
    const a = (e.target as Element).closest('a');
    if (!a) return;
    e.preventDefault();
    const href = a.getAttribute('href') ?? '';
    if (href.startsWith('#')) { corpo?.querySelector('#' + CSS.escape(decodeURIComponent(href.slice(1))))?.scrollIntoView({ block: 'start' }); return; }
    if (/^(https?:|mailto:)/i.test(href)) { window.open(href, '_blank'); return; }
    // Un percorso assoluto («C:/…») vale solo dentro la cartella; «C:» è un'unità disco, non uno schema.
    if (/^[a-z]:[\\/]/i.test(decodeURIComponent(href))) { const b = bersaglioFile(href, cartella); if (b && apriRelativo) apriRelativo(b.percorso, b.riga); return; }
    if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return;
    const riga = Number(/#L(\d+)/i.exec(href)?.[1] ?? 0) || undefined;
    const rel = unisci(cartellaDi(percorso), decodeURI(href.split(/[?#]/)[0] ?? ''));
    if (rel && apriRelativo) apriRelativo(rel, riga);
  }
  void eMarkdown;
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="md" bind:this={corpo} onclick={clic}>{@html html}</div>

<style>
  .md { max-width: 880px; margin: 0 auto; padding: 20px 32px 48px; font-size: 14px; line-height: 1.6; color: var(--text); overflow-wrap: anywhere; }
  .md :global(h1), .md :global(h2) { padding-bottom: .3em; border-bottom: 1px solid var(--line); }
  .md :global(h1) { font-size: 1.9em; margin: .6em 0 .5em; }
  .md :global(h2) { font-size: 1.45em; margin: 1.4em 0 .6em; }
  .md :global(h3) { font-size: 1.2em; margin: 1.3em 0 .5em; }
  .md :global(h4), .md :global(h5), .md :global(h6) { font-size: 1em; margin: 1.2em 0 .4em; }
  .md :global(p), .md :global(ul), .md :global(ol), .md :global(blockquote), .md :global(pre), .md :global(table) { margin: 0 0 1em; }
  .md :global(ul), .md :global(ol) { padding-left: 2em; }
  .md :global(li + li) { margin-top: .25em; }
  .md :global(a) { color: var(--blue, #6e9ff5); text-decoration: none; cursor: pointer; }
  .md :global(a:hover) { text-decoration: underline; }
  .md :global(code) { font: .88em var(--mono); padding: .15em .4em; border-radius: 4px; background: var(--panel); }
  .md :global(pre) { padding: 12px 16px; border-radius: 6px; background: var(--panel); border: 1px solid var(--line); overflow: auto; }
  .md :global(pre code) { padding: 0; background: none; font-size: 13px; line-height: 20px; white-space: pre; }
  .md :global(blockquote) { padding: 0 1em; color: var(--text2); border-left: 3px solid var(--ctl); }
  .md :global(table) { border-collapse: collapse; display: block; overflow: auto; }
  .md :global(th), .md :global(td) { padding: 6px 12px; border: 1px solid var(--line); }
  .md :global(th) { background: var(--panel); font-weight: 600; }
  .md :global(img) { max-width: 100%; }
  .md :global(hr) { border: 0; height: 1px; background: var(--line); margin: 1.5em 0; }
</style>
