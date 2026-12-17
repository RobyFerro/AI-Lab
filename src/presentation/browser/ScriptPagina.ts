/**
 * Script eseguiti nella pagina (mondo JavaScript isolato): si scrivono come funzioni e si inviano col loro testo,
 * quindi non devono usare nulla fuori da sé stesse. Gli elementi citati ricevono un ref stabile (data-ailab-ref="ref_N").
 */

export interface OpzioniAlbero { filtro: 'all' | 'interactive'; profondita: number; ref?: string; massimo: number }

/** read_page: l'albero di accessibilità semplificato, con i ref; find usa la stessa descrizione. */
export function alberoPagina(o: OpzioniAlbero & { cerca?: string }): string {
  const radice = document.documentElement;
  let contatore = Number(radice.getAttribute('data-ailab-n') || '0');
  const refDi = (el: Element) => {
    let r = el.getAttribute('data-ailab-ref');
    if (!r) { contatore++; r = 'ref_' + contatore; el.setAttribute('data-ailab-ref', r); }
    return r;
  };
  const pulito = (t: unknown) => String(t ?? '').replace(/\s+/g, ' ').trim();
  const visibile = (el: Element) => {
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || el.getAttribute('aria-hidden') === 'true') return false;
    if (s.display === 'contents') return true;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const IMPLICITI: Record<string, string> = { button: 'button', summary: 'button', textarea: 'textbox', h1: 'heading', h2: 'heading', h3: 'heading', h4: 'heading', h5: 'heading', h6: 'heading', img: 'img', nav: 'navigation', main: 'main', header: 'banner', footer: 'contentinfo', aside: 'complementary', form: 'form', ul: 'list', ol: 'list', li: 'listitem', table: 'table', tr: 'row', td: 'cell', th: 'columnheader', dialog: 'dialog', label: 'label', p: 'paragraph', iframe: 'iframe', video: 'video', section: 'region', article: 'article', option: 'option' };
  const INPUT: Record<string, string> = { checkbox: 'checkbox', radio: 'radio', button: 'button', submit: 'button', reset: 'button', image: 'button', range: 'slider', search: 'searchbox', number: 'spinbutton', file: 'button', hidden: '' };
  const ruoloDi = (el: Element): string => {
    const esplicito = el.getAttribute('role');
    if (esplicito) return esplicito.split(' ')[0]!;
    const tag = el.tagName.toLowerCase();
    if (tag === 'a') return el.hasAttribute('href') ? 'link' : '';
    if (tag === 'select') return (el as HTMLSelectElement).multiple ? 'listbox' : 'combobox';
    if (tag === 'input') { const t = (el as HTMLInputElement).type; return t in INPUT ? INPUT[t]! : 'textbox'; }
    if (IMPLICITI[tag]) return IMPLICITI[tag]!;
    if ((el as HTMLElement).isContentEditable && el.hasAttribute('contenteditable')) return 'textbox';
    return '';
  };
  const INTERATTIVI = ['link', 'button', 'combobox', 'listbox', 'textbox', 'searchbox', 'checkbox', 'radio', 'slider', 'spinbutton', 'switch', 'tab', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'option', 'treeitem'];
  const nomeDi = (el: Element, ruolo: string) => {
    const a = el.getAttribute('aria-label');
    if (a) return pulito(a);
    const lb = el.getAttribute('aria-labelledby');
    if (lb) { const t = pulito(lb.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ')); if (t) return t; }
    const e = el as HTMLInputElement;
    if (e.labels && e.labels.length) return pulito(e.labels[0]!.innerText);
    if (el.tagName === 'IMG') return pulito(el.getAttribute('alt'));
    if (el.tagName === 'INPUT' && ['submit', 'button', 'reset'].includes(e.type)) return pulito(e.value);
    if (['textbox', 'searchbox', 'combobox', 'spinbutton', 'slider'].includes(ruolo)) return pulito(e.placeholder || el.getAttribute('title') || e.name);
    return pulito((el as HTMLElement).innerText || el.getAttribute('title')).slice(0, 100);
  };
  const descrivi = (el: Element, ruolo: string) => {
    const e = el as HTMLInputElement;
    let r = ruolo || 'generic';
    const nome = nomeDi(el, ruolo);
    if (nome) r += ' "' + nome.slice(0, 100) + '"';
    r += ' [' + refDi(el) + ']';
    if (ruolo === 'heading') r += ' level=' + (el.tagName.match(/\d/)?.[0] ?? el.getAttribute('aria-level') ?? '');
    if (e.type === 'password') r += ' (password)';
    else if (['textbox', 'searchbox', 'spinbutton', 'slider'].includes(ruolo) && typeof e.value === 'string' && e.value) r += ' value="' + pulito(e.value).slice(0, 100) + '"';
    if (el.tagName === 'SELECT') { const s = el as unknown as HTMLSelectElement; r += ' value="' + pulito(s.selectedOptions[0]?.text) + '" options=[' + [...s.options].slice(0, 25).map((x) => '"' + pulito(x.text) + '"').join(', ') + ']'; }
    if (ruolo === 'checkbox' || ruolo === 'radio' || ruolo === 'switch') r += e.checked || el.getAttribute('aria-checked') === 'true' ? ' checked' : ' unchecked';
    if (ruolo === 'link') r += ' href="' + (el.getAttribute('href') ?? '').slice(0, 150) + '"';
    if (e.type === 'file') r += ' type=file';
    if ((el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') r += ' disabled';
    if (el.getAttribute('aria-expanded')) r += ' expanded=' + el.getAttribute('aria-expanded');
    return r;
  };
  const figli = (el: Element) => [...((el as HTMLElement).shadowRoot?.children ?? []), ...el.children];
  const righe: string[] = [];
  let caratteri = 0;
  let tagliato = false;
  const aggiungi = (r: string) => { if (caratteri + r.length > o.massimo) { tagliato = true; return; } righe.push(r); caratteri += r.length + 1; };

  if (o.cerca !== undefined) {
    const termini = o.cerca.toLowerCase().split(/\s+/).filter((t) => t.length > 1);
    const trovati: { punti: number; riga: string }[] = [];
    for (const el of document.querySelectorAll('body *')) {
      const ruolo = ruoloDi(el);
      if (!ruolo || !visibile(el)) continue;
      const testo = (ruolo + ' ' + nomeDi(el, ruolo) + ' ' + (el.getAttribute('placeholder') ?? '') + ' ' + (el.getAttribute('name') ?? '') + ' ' + (el.id ?? '')).toLowerCase();
      const punti = termini.reduce((p, t) => p + (testo.includes(t) ? 1 : 0), 0) + (INTERATTIVI.includes(ruolo) ? 0.5 : 0);
      if (punti >= 1) trovati.push({ punti, riga: descrivi(el, ruolo) });
    }
    trovati.sort((a, b) => b.punti - a.punti);
    radice.setAttribute('data-ailab-n', String(contatore));
    return trovati.length ? trovati.slice(0, 20).map((t) => t.riga).join('\n') : 'No matching elements found.';
  }

  const visita = (el: Element, livello: number) => {
    if (tagliato || livello > o.profondita || !visibile(el)) return;
    const ruolo = ruoloDi(el);
    let sotto = livello;
    if (o.filtro === 'interactive') {
      if (INTERATTIVI.includes(ruolo)) aggiungi(descrivi(el, ruolo));
    } else if (ruolo && !['label', 'paragraph', 'listitem', 'cell', 'row'].includes(ruolo) || INTERATTIVI.includes(ruolo)) {
      aggiungi('  '.repeat(livello) + descrivi(el, ruolo));
      sotto = livello + 1;
      if (INTERATTIVI.includes(ruolo) || ruolo === 'heading' || ruolo === 'img') return;
    } else {
      const testo = pulito([...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' '));
      if (testo) aggiungi('  '.repeat(livello) + 'text "' + testo.slice(0, 300) + '"');
    }
    for (const f of figli(el)) visita(f, sotto);
  };
  let inizio: Element | null = document.body;
  if (o.ref) { inizio = document.querySelector('[data-ailab-ref="' + o.ref + '"]'); if (!inizio) return 'Element ' + o.ref + ' not found: read the page again.'; }
  if (inizio) visita(inizio, 0);
  radice.setAttribute('data-ailab-n', String(contatore));
  return 'Page: ' + document.title + '\nURL: ' + location.href + '\nViewport: ' + innerWidth + 'x' + innerHeight + ', scroll ' + Math.round(scrollX) + ',' + Math.round(scrollY) + ' of ' + document.documentElement.scrollWidth + 'x' + document.documentElement.scrollHeight + '\n\n'
    + (righe.join('\n') || '(no elements)') + (tagliato ? '\n\n[Output truncated at ' + o.massimo + ' characters: use ref_id to focus on a part, a smaller depth, or filter "interactive".]' : '');
}

/** get_page_text: il testo dell'articolo principale, o della pagina intera. */
export function testoPagina(massimo: number): string {
  const contenuto = (document.querySelector('main, article, [role=main]') as HTMLElement | null) ?? document.body;
  const t = (contenuto?.innerText ?? '').replace(/\n{3,}/g, '\n\n').trim();
  return 'Title: ' + document.title + '\nURL: ' + location.href + '\n\n' + (t.length > massimo ? t.slice(0, massimo) + '\n\n[Text truncated at ' + massimo + ' characters]' : t);
}

/** Porta in vista l'elemento e ne restituisce il centro in coordinate della finestra (pixel CSS). */
export function centroDi(ref: string): { x: number; y: number } | null {
  const el = document.querySelector('[data-ailab-ref="' + ref + '"]');
  if (!el) return null;
  el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' as ScrollBehavior });
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** form_input: imposta il valore come farebbe l'utente (anche per React e simili, che leggono gli eventi). */
export function compila(a: { ref: string; valore: unknown }): string {
  const el = document.querySelector('[data-ailab-ref="' + a.ref + '"]') as HTMLElement | null;
  if (!el) return 'ERR:Element ' + a.ref + ' not found: read the page again.';
  el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
  const avvisa = () => { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  if (el instanceof HTMLSelectElement) {
    const voluti = (Array.isArray(a.valore) ? a.valore : [a.valore]).map((v) => String(v).trim().toLowerCase());
    let n = 0;
    for (const o of el.options) { const si = voluti.includes(o.text.trim().toLowerCase()) || voluti.includes(o.value.toLowerCase()); if (si || !el.multiple) o.selected = si; if (si) n++; }
    if (!n) return 'ERR:No option ' + JSON.stringify(a.valore) + ' in ' + a.ref + '. Options: ' + [...el.options].map((o) => o.text.trim()).join(', ');
    avvisa();
    return 'Selected ' + JSON.stringify(a.valore) + ' in ' + a.ref;
  }
  if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
    const voluto = a.valore === true || String(a.valore).toLowerCase() === 'true' || a.valore === 1;
    if (el.checked !== voluto) el.click();
    return (el.checked ? 'Checked ' : 'Unchecked ') + a.ref;
  }
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    const proto = el instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
    el.focus();
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, String(a.valore ?? ''));
    avvisa();
    return 'Set ' + a.ref + ' to ' + JSON.stringify(String(a.valore ?? '')).slice(0, 200);
  }
  if (el.isContentEditable) { el.focus(); el.textContent = String(a.valore ?? ''); el.dispatchEvent(new InputEvent('input', { bubbles: true })); return 'Set ' + a.ref; }
  return 'ERR:Element ' + a.ref + ' is not a form field.';
}

/** Dimensioni della finestra della pagina. */
export function finestraPagina(): { w: number; h: number; d: number } {
  return { w: innerWidth, h: innerHeight, d: devicePixelRatio };
}
