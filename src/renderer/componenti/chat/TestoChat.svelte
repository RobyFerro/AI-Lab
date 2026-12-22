<script lang="ts">
  import MarkdownIt from 'markdown-it';
  import { getContext } from 'svelte';
  import { colora } from '../../evidenzia';
  import { bersaglioFile, eCodiceFile } from '../../linkFile';
  import { apriWeb } from '../../linkWeb';
  import { apriFile, SESSIONE_CHAT } from '../../stato.svelte';
  import type { SessioneDto } from '../../../presentation/contracts/api';

  /**
   * Il testo di Claude in Markdown. L'HTML nel testo NON passa (html: false): viene dal modello, e questa pagina ha accesso a terminali e file.
   * I link web vanno al browser di sistema; i link a file e i percorsi fra apici inversi («src/a.ts:12») si aprono qui, alla riga, ma solo
   * dentro la cartella della sessione. I blocchi di codice si colorano solo a testo concluso (colorare a ogni pezzo costa troppo).
   * sessione: di chi sono i file; se manca, quella della chat in cui il testo sta.
   */
  let { testo, concluso = true, sessione }: { testo: string; concluso?: boolean; sessione?: SessioneDto } = $props();
  const dellaChat = getContext<(() => SessioneDto) | undefined>(SESSIONE_CHAT);
  const di = $derived(sessione ?? dellaChat?.());

  const md = new MarkdownIt({ html: false, linkify: true, typographer: false, breaks: false });
  const html = $derived(md.render(testo));
  let corpo = $state<HTMLDivElement>();

  // I percorsi di file fra apici inversi diventano cliccabili (solo se c'è una sessione in cui aprirli).
  $effect(() => {
    void html;
    const el = corpo;
    if (!el || !di) return;
    for (const code of el.querySelectorAll<HTMLElement>(':not(pre) > code')) if (eCodiceFile(code.textContent ?? '')) { code.classList.add('file'); code.title = code.textContent ?? ''; }
  });

  $effect(() => {
    void html;
    const el = corpo;
    if (!el || !concluso) return;
    let vivo = true;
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
    const bersaglio = e.target as Element;
    const code = bersaglio.closest('code.file');
    if (code) { apriBersaglio(code.textContent ?? ''); return; }
    const a = bersaglio.closest('a');
    if (!a) return;
    e.preventDefault();
    const href = a.getAttribute('href') ?? '';
    if (/^(https?:|mailto:)/i.test(href)) apriWeb(href);
    else apriBersaglio(href);
  }
  function apriBersaglio(href: string) {
    const s = di;
    const b = s ? bersaglioFile(href, s.cartella) : null;
    if (s && b) apriFile(s.id, b.percorso, false, 'file', b.riga);
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="md" bind:this={corpo} onclick={clic}>{@html html}</div>

<style>
  .md { font-size: var(--chat-testo, 13px); line-height: 1.65; color: var(--text); overflow-wrap: anywhere; user-select: text; }
  .md > :global(:first-child) { margin-top: 0; }
  .md > :global(:last-child) { margin-bottom: 0; }
  .md :global(h1), .md :global(h2), .md :global(h3), .md :global(h4) { font-size: 1.05em; margin: 1em 0 .4em; }
  .md :global(h1) { font-size: 1.25em; }
  .md :global(h2) { font-size: 1.15em; }
  .md :global(p), .md :global(ul), .md :global(ol), .md :global(blockquote), .md :global(pre), .md :global(table) { margin: 0 0 .75em; }
  .md :global(ul), .md :global(ol) { padding-left: 1.6em; }
  .md :global(li + li) { margin-top: .2em; }
  .md :global(a) { color: var(--blue); text-decoration: none; cursor: pointer; }
  .md :global(a:hover) { text-decoration: underline; }
  .md :global(code.file) { cursor: pointer; text-decoration: underline dotted color-mix(in srgb, var(--blue) 60%, transparent); text-underline-offset: 3px; }
  .md :global(code.file:hover) { color: var(--blue); }
  .md :global(code) { font: .9em var(--mono); padding: .1em .35em; border-radius: 4px; background: var(--panel); }
  .md :global(pre) { padding: 10px 12px; border-radius: 6px; background: var(--panel); border: 1px solid var(--line); overflow: auto; }
  .md :global(pre code) { padding: 0; background: none; font-size: 12px; line-height: 19px; white-space: pre; }
  .md :global(blockquote) { padding: 0 1em; color: var(--text2); border-left: 3px solid var(--ctl); }
  .md :global(table) { border-collapse: collapse; display: block; overflow: auto; }
  .md :global(th), .md :global(td) { padding: 4px 10px; border: 1px solid var(--line); }
  .md :global(th) { background: var(--panel); font-weight: 600; }
  .md :global(hr) { border: 0; height: 1px; background: var(--line); margin: 1em 0; }
</style>
