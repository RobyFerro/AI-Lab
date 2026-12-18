/**
 * Script eseguiti nella pagina (mondo JavaScript isolato): si scrivono come funzioni e si inviano col loro testo,
 * quindi non devono usare nulla fuori da sé stesse. Il «corredo» si installa una volta per documento e dà a tutti gli
 * altri gli stessi criteri (ruolo, nome, impronta, ref): BrowserSessioni lo manda davanti a ogni script.
 * Gli elementi citati ricevono un ref (data-ailab-ref="ref_N") mai riusato nella stessa scheda, nemmeno dopo una
 * navigazione, e un'impronta (ruolo e nome) ricontrollata prima di agire: se l'elemento è cambiato, l'azione si rifiuta.
 */

export interface InfoElemento {
  ruolo: string; nome: string; tag: string; tipo: string; autocomplete: string;
  inModulo: boolean; invioModulo: string; moduloConPassword: boolean; multiriga: boolean; host: string;
}

interface Corredo {
  pulito(t: unknown): string;
  visibile(el: Element): boolean;
  ruoloDi(el: Element): string;
  nomeDi(el: Element, ruolo: string): string;
  interattivi: string[];
  refDi(el: Element, base: number): string;
  numero(): number;
  trova(ref: string): Element | string;
  azionabile(el: Element): Element;
  info(el: Element): InfoElemento;
  segreto(el: Element): boolean;
  cursore(x: number, y: number, clic: boolean): void;
  mostraCursore(si: boolean): void;
}

/** Il corredo comune: idempotente, vive nel mondo isolato del documento. */
export function corredo(): void {
  const g = globalThis as unknown as { __ailab?: Corredo };
  if (g.__ailab) return;
  const radice = document.documentElement;
  const pulito = (t: unknown) => String(t ?? '').replace(/\s+/g, ' ').trim();
  const visibile = (el: Element) => {
    if (el.hasAttribute('data-ailab-skip')) return false;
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
  const interattivi = ['link', 'button', 'combobox', 'listbox', 'textbox', 'searchbox', 'checkbox', 'radio', 'slider', 'spinbutton', 'switch', 'tab', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'option', 'treeitem'];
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
  const impronta = (el: Element) => { const r = ruoloDi(el); return r + '|' + nomeDi(el, r).slice(0, 80); };
  const numero = () => Number(radice.getAttribute('data-ailab-n') || '0');
  const refDi = (el: Element, base: number) => {
    let r = el.getAttribute('data-ailab-ref');
    if (!r) {
      const n = Math.max(numero(), base) + 1;
      radice.setAttribute('data-ailab-n', String(n));
      r = 'ref_' + n;
      el.setAttribute('data-ailab-ref', r);
      el.setAttribute('data-ailab-fp', impronta(el));
    }
    return r;
  };
  const trova = (ref: string): Element | string => {
    const el = document.querySelector('[data-ailab-ref="' + ref.replace(/[^\w-]/g, '') + '"]');
    if (!el) return 'Element ' + ref + ' is not on this page (it changed or was reloaded): read the page again.';
    const ora = impronta(el);
    if (el.getAttribute('data-ailab-fp') !== ora) {
      const [ruolo, nome] = ora.split('|');
      return 'Element ' + ref + ' changed since it was read (now ' + (ruolo || 'generic') + (nome ? ' "' + nome + '"' : '') + '): nothing done, read the page again.';
    }
    return el;
  };
  const AZIONABILE = 'button, a[href], input, select, textarea, summary, [role=button], [role=link], [role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], [role=option], [role=tab], [role=switch], [role=checkbox], [role=radio], [contenteditable]';
  const azionabile = (el: Element) => el.closest(AZIONABILE) ?? el;
  const segreto = (el: Element) => {
    const e = el as HTMLInputElement;
    return (el.tagName === 'INPUT' && e.type === 'password') || /(?:^|\s)(?:current-password|new-password|one-time-code|cc-number|cc-csc)(?:$|\s)/.test((el.getAttribute('autocomplete') ?? '').toLowerCase());
  };
  const info = (el: Element): InfoElemento => {
    const e = el as HTMLInputElement;
    const tag = el.tagName.toLowerCase();
    const ruolo = ruoloDi(el);
    const form = (e.form ?? el.closest('form')) as HTMLFormElement | null;
    let invioModulo = '';
    if (form) {
      const b = form.querySelector('button:not([type]), button[type=submit], input[type=submit], input[type=image]');
      if (b) invioModulo = nomeDi(b, ruoloDi(b));
    }
    return {
      ruolo, nome: nomeDi(el, ruolo), tag, tipo: tag === 'input' || tag === 'button' ? String(e.type || '').toLowerCase() : '',
      autocomplete: el.getAttribute('autocomplete') ?? '', inModulo: !!form, invioModulo, moduloConPassword: !!form?.querySelector('input[type=password]'),
      multiriga: tag === 'textarea' || (el as HTMLElement).isContentEditable, host: location.hostname,
    };
  };
  // Il cursore fantasma: dove l'agente sta per agire. Fuori dal body, senza clic, invisibile alle letture e alle schermate.
  let ospite: HTMLElement | null = null;
  let punto: HTMLElement | null = null;
  let spegni = 0;
  const cursore = (x: number, y: number, clic: boolean) => {
    if (!ospite || !ospite.isConnected) {
      ospite = document.createElement('ailab-cursore');
      ospite.setAttribute('data-ailab-skip', '');
      ospite.setAttribute('aria-hidden', 'true');
      Object.assign(ospite.style, { all: 'initial', position: 'fixed', left: '0', top: '0', width: '0', height: '0', zIndex: '2147483647', pointerEvents: 'none' });
      const ombra = ospite.attachShadow({ mode: 'closed' });
      punto = document.createElement('div');
      Object.assign(punto.style, { position: 'fixed', width: '18px', height: '18px', margin: '-11px 0 0 -11px', borderRadius: '50%', background: 'rgba(255,140,0,.35)', border: '2px solid #ff8c00', boxShadow: '0 0 0 2px #fff', transition: 'left .12s ease-out, top .12s ease-out, opacity .4s', opacity: '0', pointerEvents: 'none' });
      ombra.appendChild(punto);
      radice.appendChild(ospite);
    }
    punto!.style.left = x + 'px';
    punto!.style.top = y + 'px';
    punto!.style.opacity = '1';
    if (clic) punto!.animate([{ transform: 'scale(1.9)' }, { transform: 'scale(1)' }], { duration: 350, easing: 'ease-out' });
    clearTimeout(spegni);
    spegni = setTimeout(() => { if (punto) punto.style.opacity = '0'; }, 1500) as unknown as number;
  };
  const mostraCursore = (si: boolean) => { if (ospite) ospite.style.display = si ? '' : 'none'; };
  g.__ailab = { pulito, visibile, ruoloDi, nomeDi, interattivi, refDi, numero, trova, azionabile, info, segreto, cursore, mostraCursore };
}

export interface OpzioniAlbero { filtro: 'all' | 'interactive'; profondita: number; ref?: string; massimo: number; cerca?: string; base: number }

/** read_page e find: l'albero di accessibilità semplificato, con i ref; n è il ref più alto dato finora nella pagina. */
export function alberoPagina(o: OpzioniAlbero): { testo: string; n: number } {
  const k = (globalThis as unknown as { __ailab: Corredo }).__ailab;
  const { pulito, visibile, ruoloDi, nomeDi, interattivi } = k;
  const descrivi = (el: Element, ruolo: string) => {
    const e = el as HTMLInputElement;
    let r = ruolo || 'generic';
    const nome = nomeDi(el, ruolo);
    if (nome) r += ' "' + nome.slice(0, 100) + '"';
    r += ' [' + k.refDi(el, o.base) + ']';
    if (ruolo === 'heading') r += ' level=' + (el.tagName.match(/\d/)?.[0] ?? el.getAttribute('aria-level') ?? '');
    if (e.type === 'password') r += ' (password)';
    else if (k.segreto(el)) r += ' (protected)';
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
      const punti = termini.reduce((p, t) => p + (testo.includes(t) ? 1 : 0), 0) + (interattivi.includes(ruolo) ? 0.5 : 0);
      if (punti >= 1) trovati.push({ punti, riga: descrivi(el, ruolo) });
    }
    trovati.sort((a, b) => b.punti - a.punti);
    return { testo: trovati.length ? trovati.slice(0, 20).map((t) => t.riga).join('\n') : 'No matching elements found.', n: k.numero() };
  }

  const visita = (el: Element, livello: number) => {
    if (tagliato || livello > o.profondita || !visibile(el)) return;
    const ruolo = ruoloDi(el);
    let sotto = livello;
    if (o.filtro === 'interactive') {
      if (interattivi.includes(ruolo)) aggiungi(descrivi(el, ruolo));
    } else if (ruolo && !['label', 'paragraph', 'listitem', 'cell', 'row'].includes(ruolo) || interattivi.includes(ruolo)) {
      aggiungi('  '.repeat(livello) + descrivi(el, ruolo));
      sotto = livello + 1;
      if (interattivi.includes(ruolo) || ruolo === 'heading' || ruolo === 'img') return;
    } else {
      const testo = pulito([...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' '));
      if (testo) aggiungi('  '.repeat(livello) + 'text "' + testo.slice(0, 300) + '"');
    }
    for (const f of figli(el)) visita(f, sotto);
  };
  let inizio: Element | null = document.body;
  if (o.ref) { const t = k.trova(o.ref); if (typeof t === 'string') return { testo: t, n: k.numero() }; inizio = t; }
  if (inizio) visita(inizio, 0);
  const testa = 'Page: ' + document.title + '\nURL: ' + location.href + '\nViewport: ' + innerWidth + 'x' + innerHeight + ', scroll ' + Math.round(scrollX) + ',' + Math.round(scrollY) + ' of ' + document.documentElement.scrollWidth + 'x' + document.documentElement.scrollHeight + '\n\n';
  return { testo: testa + (righe.join('\n') || '(no elements)') + (tagliato ? '\n\n[Output truncated at ' + o.massimo + ' characters: use ref_id to focus on a part, a smaller depth, or filter "interactive".]' : ''), n: k.numero() };
}

/** get_page_text: il testo dell'articolo principale, o della pagina intera (i valori dei campi non ci sono: innerText non li include). */
export function testoPagina(massimo: number): string {
  const contenuto = (document.querySelector('main, article, [role=main]') as HTMLElement | null) ?? document.body;
  const t = (contenuto?.innerText ?? '').replace(/\n{3,}/g, '\n\n').trim();
  return 'Title: ' + document.title + '\nURL: ' + location.href + '\n\n' + (t.length > massimo ? t.slice(0, massimo) + '\n\n[Text truncated at ' + massimo + ' characters]' : t);
}

/** Il testo visibile della pagina, senza titolo né indirizzo: browser_act lo usa per dire cosa c'è ora, o cosa è comparso. I valori dei campi non ne fanno parte. */
export function testoVisibile(massimo: number): string {
  const contenuto = (document.querySelector('main, article, [role=main]') as HTMLElement | null) ?? document.body;
  return (contenuto?.innerText ?? '').replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n').trim().slice(0, massimo);
}

/** Dove agire e su cosa: da un ref (ricontrollato e portato in vista) o da un punto in pixel CSS della finestra. */
export function bersaglio(a: { ref?: string; x?: number; y?: number }): { x: number; y: number; info: InfoElemento; segreto: boolean; coperto?: string } | { errore: string } {
  const k = (globalThis as unknown as { __ailab: Corredo }).__ailab;
  let el: Element | null;
  if (a.ref) {
    const t = k.trova(a.ref);
    if (typeof t === 'string') return { errore: t };
    el = t;
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' as ScrollBehavior });
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const sopra = document.elementFromPoint(x, y);
    const az = k.azionabile(el);
    return { x, y, info: k.info(az), segreto: k.segreto(az), ...(sopra && sopra !== el && !el.contains(sopra) && !sopra.contains(el) ? { coperto: k.ruoloDi(sopra) + ' "' + k.nomeDi(sopra, k.ruoloDi(sopra)).slice(0, 60) + '"' } : {}) };
  }
  if (typeof a.x !== 'number' || typeof a.y !== 'number') return { errore: 'Give a ref or a point.' };
  el = document.elementFromPoint(a.x, a.y);
  if (!el) return { errore: 'The point (' + Math.round(a.x) + ', ' + Math.round(a.y) + ') is outside the page.' };
  const az = k.azionabile(el);
  return { x: a.x, y: a.y, info: k.info(az), segreto: k.segreto(az) };
}

/** L'elemento che ha il fuoco (dove andrebbero i tasti). */
export function fuoco(): { info: InfoElemento; segreto: boolean } {
  const k = (globalThis as unknown as { __ailab: Corredo }).__ailab;
  let el: Element = document.activeElement ?? document.body;
  while ((el as HTMLElement).shadowRoot?.activeElement) el = (el as HTMLElement).shadowRoot!.activeElement!;
  return { info: k.info(el), segreto: k.segreto(el) };
}

/** type su un ref: fuoco al campo e testo esistente selezionato, così quello nuovo lo sostituisce. */
export function preparaScrittura(ref: string): { ok: true } | { errore: string } {
  const k = (globalThis as unknown as { __ailab: Corredo }).__ailab;
  const t = k.trova(ref);
  if (typeof t === 'string') return { errore: t };
  const el = t as HTMLElement;
  el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
  el.focus();
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) { try { el.select(); } catch { /* tipi senza selezione */ } }
  else if (el.isContentEditable) { const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s?.removeAllRanges(); s?.addRange(r); }
  else return { errore: 'Element ' + ref + ' is not a text field: click it first, or use type "text" for the focused field.' };
  return document.activeElement === el || el.contains(document.activeElement) ? { ok: true } : { errore: 'Element ' + ref + ' did not take the focus.' };
}

/** Porta in vista l'elemento e ne restituisce il centro in coordinate della finestra (pixel CSS), dopo averlo ricontrollato. */
export function centroDi(ref: string): { x: number; y: number } | { errore: string } {
  const k = (globalThis as unknown as { __ailab: Corredo }).__ailab;
  const t = k.trova(ref);
  if (typeof t === 'string') return { errore: t };
  t.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' as ScrollBehavior });
  const r = t.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** form_input: imposta il valore come farebbe l'utente (anche per React e simili, che leggono gli eventi). */
export function compila(a: { ref: string; valore: unknown }): string {
  const k = (globalThis as unknown as { __ailab: Corredo }).__ailab;
  const t = k.trova(a.ref);
  if (typeof t === 'string') return 'ERR:' + t;
  const el = t as HTMLElement;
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
    return k.segreto(el) ? 'Set ' + a.ref + ' (value hidden)' : 'Set ' + a.ref + ' to ' + JSON.stringify(String(a.valore ?? '')).slice(0, 200);
  }
  if (el.isContentEditable) { el.focus(); el.textContent = String(a.valore ?? ''); el.dispatchEvent(new InputEvent('input', { bubbles: true })); return 'Set ' + a.ref; }
  return 'ERR:Element ' + a.ref + ' is not a form field.';
}

/** Attende che la pagina smetta di cambiare: nessuna modifica del DOM per «quieto» ms, al massimo «massimo» ms. */
export function quiete(o: { quieto: number; massimo: number }): Promise<boolean> {
  return new Promise((ok) => {
    let t = 0;
    let finito = false;
    const fine = (calma: boolean) => { if (finito) return; finito = true; oss.disconnect(); clearTimeout(t); clearTimeout(tetto); ok(calma); };
    const oss = new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => fine(true), o.quieto) as unknown as number; });
    oss.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    t = setTimeout(() => fine(true), o.quieto) as unknown as number;
    const tetto = setTimeout(() => fine(false), o.massimo);
  });
}

/** wait_for: attende che il testo compaia nella pagina (senza badare a maiuscole). */
export function attendiTesto(o: { testo: string; ms: number }): Promise<boolean> {
  const cercato = o.testo.toLowerCase();
  const c = () => (document.body?.innerText ?? '').toLowerCase().includes(cercato);
  return new Promise((ok) => {
    if (c()) { ok(true); return; }
    const fine = (si: boolean) => { oss.disconnect(); clearTimeout(tetto); ok(si); };
    const oss = new MutationObserver(() => { if (c()) fine(true); });
    oss.observe(document, { subtree: true, childList: true, characterData: true });
    const tetto = setTimeout(() => fine(c()), o.ms);
  });
}

/** Il cursore fantasma nel punto (pixel CSS della finestra). */
export function cursore(a: { x: number; y: number; clic: boolean }): void {
  (globalThis as unknown as { __ailab: Corredo }).__ailab.cursore(a.x, a.y, a.clic);
}

/** Nasconde (o rimostra) il cursore: le schermate non lo devono vedere. */
export function mostraCursore(si: boolean): void {
  (globalThis as unknown as { __ailab: Corredo }).__ailab.mostraCursore(si);
}

/** Dimensioni della finestra della pagina. */
export function finestraPagina(): { w: number; h: number; d: number } {
  return { w: innerWidth, h: innerHeight, d: devicePixelRatio };
}
