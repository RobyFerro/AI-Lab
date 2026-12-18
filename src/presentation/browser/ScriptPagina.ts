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
  cursore(x: number, y: number, clic: boolean, da?: { x: number; y: number }): number;
  presenzaCursore(noto: { x: number; y: number } | null): void;
  mostraCursore(si: boolean): void;
  congedaCursore(): void;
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
  // Il puntatore dell'agente: una freccia coi colori di AI Lab che scivola dove l'agente sta per agire.
  // Fuori dal body, senza clic, invisibile alle letture e alle schermate dell'agente.
  const SVG = 'http://www.w3.org/2000/svg';
  let ospite: HTMLElement | null = null;
  // Due assi con curve diverse: in orizzontale parte subito, in verticale un attimo dopo. Il tragitto viene un arco, come quello di una mano, non una riga.
  // Le curve sono le stesse di Volo.ts (CURVA_X, CURVA_Y), che dal processo principale stima dov'è il puntatore a metà viaggio: si cambiano insieme.
  let asseX: HTMLElement | null = null;
  let asseY: HTMLElement | null = null;
  let freccia: SVGElement | null = null;
  let onda: HTMLElement | null = null;
  /** Dove sta andando (o dov'è arrivato). */
  let posto: { x: number; y: number } | null = null;
  /** Quando ci arriva (performance.now()). */
  let arrivo = 0;
  let spegni = 0;
  /** Il posto di cortesia, quando l'agente non ha ancora puntato nulla: in alto a destra, dove non copre il contenuto. */
  let diCortesia = false;
  const cortesia = () => ({ x: Math.round(innerWidth * 0.78), y: Math.round(innerHeight * 0.3) });
  const svg = (nome: string, attributi: Record<string, string>) => {
    const e = document.createElementNS(SVG, nome);
    for (const [k, v] of Object.entries(attributi)) e.setAttribute(k, v);
    return e;
  };
  const crea = () => {
    const o = document.createElement('ailab-cursore');
    o.setAttribute('data-ailab-skip', '');
    o.setAttribute('aria-hidden', 'true');
    Object.assign(o.style, { all: 'initial', position: 'fixed', left: '0', top: '0', width: '0', height: '0', zIndex: '2147483647', pointerEvents: 'none' });
    const ombra = o.attachShadow({ mode: 'closed' });
    const ax = document.createElement('div');
    const ay = document.createElement('div');
    Object.assign(ax.style, { position: 'fixed', left: '0', top: '0', width: '0', height: '0', willChange: 'transform', pointerEvents: 'none', opacity: '0' });
    Object.assign(ay.style, { position: 'absolute', left: '0', top: '0', width: '0', height: '0', willChange: 'transform', pointerEvents: 'none' });
    // La freccia: una freccia di sistema poco più grande, la punta nell'origine, col gradiente del logo e il bordo bianco.
    const f = svg('svg', { width: '22', height: '30', viewBox: '0 0 22 30' });
    Object.assign(f.style, { position: 'absolute', left: '-2px', top: '-2px', overflow: 'visible', transformOrigin: '2px 2px', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.45))' });
    const sfumatura = svg('linearGradient', { id: 'ailab-g', x1: '0', y1: '0', x2: '1', y2: '1' });
    for (const [offset, colore] of [['0', '#5B8CFF'], ['0.6', '#6A4CF5'], ['1', '#9A3FE3']] as const) sfumatura.appendChild(svg('stop', { offset, 'stop-color': colore }));
    const definizioni = svg('defs', {});
    definizioni.appendChild(sfumatura);
    f.appendChild(definizioni);
    f.appendChild(svg('path', { d: 'M2 2 L2 23.6 L7.7 18.4 L11.5 27.2 L15.1 25.6 L11.3 17 L18.8 17 Z', fill: 'url(#ailab-g) #6A4CF5', stroke: '#fff', 'stroke-width': '1.6', 'stroke-linejoin': 'round' }));
    // L'onda del clic: parte dalla punta, col verde acqua del logo.
    const w = document.createElement('div');
    Object.assign(w.style, { position: 'absolute', left: '-18px', top: '-18px', width: '36px', height: '36px', boxSizing: 'border-box', borderRadius: '50%', border: '2.5px solid #1FC3A6', background: 'rgba(125,245,218,.18)', opacity: '0', transform: 'scale(.2)', pointerEvents: 'none' });
    ay.appendChild(w);
    ay.appendChild(f);
    ax.appendChild(ay);
    ombra.appendChild(ax);
    radice.appendChild(o);
    ospite = o; asseX = ax; asseY = ay; freccia = f; onda = w; posto = null;
  };
  // La finestra cambia misura (il pannello che si apre alla prima pagina, o la persona che lo allarga): il puntatore resta dentro.
  addEventListener('resize', () => {
    if (!posto || !ospite || !ospite.isConnected) return;
    const qui = diCortesia ? cortesia() : { x: Math.min(posto.x, innerWidth - 8), y: Math.min(posto.y, innerHeight - 8) };
    if (qui.x !== posto.x || qui.y !== posto.y) sposta(qui.x, qui.y, 0);
  });
  const sposta = (x: number, y: number, ms: number) => {
    if (!asseX || !asseY) return;
    // Solo transform, che il browser anima fuori dal lavoro della pagina: il movimento resta continuo anche su pagine pesanti.
    asseX.style.transition = ms ? `transform ${ms}ms cubic-bezier(.3,.75,.25,1), opacity .25s linear` : 'opacity .25s linear';
    asseY.style.transition = ms ? `transform ${ms}ms cubic-bezier(.45,.2,.2,1)` : 'none';
    asseX.style.transform = `translate3d(${x}px,0,0)`;
    asseY.style.transform = `translate3d(0,${y}px,0)`;
    posto = { x, y };
    arrivo = performance.now() + ms;
  };
  /** Dov'è la punta sullo schermo in questo istante: a metà di un viaggio non è ancora nel suo posto. */
  const adesso = () => {
    const r = asseY!.getBoundingClientRect();
    return { x: r.left, y: r.top };
  };
  const esiste = () => !!ospite && ospite.isConnected;
  const accendi = () => {
    asseX!.style.opacity = '1';
    // Resta finché l'agente lavora (ogni sua chiamata lo rinnova) e sfuma dieci secondi dopo l'ultima.
    clearTimeout(spegni);
    spegni = setTimeout(() => { if (asseX) asseX.style.opacity = '0'; }, 10000) as unknown as number;
  };
  /** Porta il puntatore in (x, y), scivolando da dov'è; clic: all'arrivo fa l'onda. da: dov'era nella pagina di prima. Risponde quanto dura il viaggio (ms). */
  const cursore = (x: number, y: number, clic: boolean, da?: { x: number; y: number }) => {
    if (!esiste()) {
      crea();
      const inizio = da ?? { x, y };
      sposta(inizio.x, inizio.y, 0);
      // Se c'era già nella pagina di prima ricompare di colpo e riparte da lì; la prima volta entra in dissolvenza.
      if (da) asseX!.style.opacity = '1';
      void asseX!.offsetWidth;
    }
    diCortesia = false;
    let viaggio: number;
    if (posto && Math.abs(x - posto.x) < 1 && Math.abs(y - posto.y) < 1) {
      // Stesso bersaglio (un clic e poi la scrittura nello stesso campo): il viaggio in corso prosegue. Rimetterlo in moto lo farebbe saltare all'arrivo.
      viaggio = Math.max(0, Math.round(arrivo - performance.now()));
    } else {
      // La durata si misura da dov'è adesso, non da dove stava andando: un nuovo bersaglio a metà viaggio riparte da lì, senza strappi.
      const ora = adesso();
      const distanza = Math.hypot(x - ora.x, y - ora.y);
      // Rapido, perché l'azione non lo aspetta, ma senza salti: 110 ms per i tratti corti, fino a 320 per attraversare la finestra.
      viaggio = distanza < 2 ? 0 : Math.round(Math.min(320, 110 + distanza * 0.22));
      sposta(x, y, viaggio);
    }
    accendi();
    if (clic) {
      onda!.animate([{ transform: 'scale(.2)', opacity: 0.95 }, { transform: 'scale(1)', opacity: 0 }], { duration: 420, delay: viaggio, easing: 'cubic-bezier(.2,.7,.3,1)' });
      freccia!.animate([{ transform: 'scale(1)' }, { transform: 'scale(.84)' }, { transform: 'scale(1)' }], { duration: 220, delay: viaggio, easing: 'ease-out' });
    }
    return viaggio;
  };
  /** L'agente lavora su questa pagina: il puntatore si vede dov'è, fermo. noto: dov'era nella pagina di prima. */
  const presenzaCursore = (noto: { x: number; y: number } | null) => {
    const nuovo = !esiste();
    if (nuovo) crea();
    if (!posto || diCortesia) {
      // La finestra può essere cambiata da quando è comparso (il pannello che si apre, o ridimensionato): il posto di cortesia si ricalcola, quello di un'azione resta dentro la finestra.
      const qui = noto ? { x: Math.min(noto.x, innerWidth - 8), y: Math.min(noto.y, innerHeight - 8) } : cortesia();
      if (!posto || posto.x !== qui.x || posto.y !== qui.y) sposta(qui.x, qui.y, 0);
      diCortesia = !noto;
    }
    if (nuovo) {
      if (noto) asseX!.style.opacity = '1';
      void asseX!.offsetWidth;
    }
    accendi();
  };
  // visibility e non display: togliere l'elemento dalla pagina fermerebbe un viaggio in corso, e alla ricomparsa il puntatore sarebbe già arrivato.
  const mostraCursore = (si: boolean) => { if (ospite) ospite.style.visibility = si ? 'visible' : 'hidden'; };
  const congedaCursore = () => { clearTimeout(spegni); if (asseX) asseX.style.opacity = '0'; };
  g.__ailab = { pulito, visibile, ruoloDi, nomeDi, interattivi, refDi, numero, trova, azionabile, info, segreto, cursore, presenzaCursore, mostraCursore, congedaCursore };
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

/** Il puntatore dell'agente va nel punto (pixel CSS della finestra), scivolando da dov'era; da: dov'era nella pagina di prima. Risponde quanto dura il viaggio (ms). */
export function cursore(a: { x: number; y: number; clic: boolean; da?: { x: number; y: number } }): number {
  return (globalThis as unknown as { __ailab: Corredo }).__ailab.cursore(a.x, a.y, a.clic, a.da);
}

/** L'agente lavora su questa pagina: il suo puntatore si vede dov'è, senza muoversi. In una pagina nuova compare dov'era (noto); se non ha ancora puntato nulla, in alto a destra. */
export function presenzaCursore(noto: { x: number; y: number } | null): void {
  (globalThis as unknown as { __ailab: Corredo }).__ailab.presenzaCursore(noto);
}

/** La persona ha preso il browser: il puntatore dell'agente sfuma. */
export function congedaCursore(): void {
  (globalThis as unknown as { __ailab: Corredo }).__ailab.congedaCursore();
}

/** Nasconde (o rimostra) il cursore: le schermate non lo devono vedere. */
export function mostraCursore(si: boolean): void {
  (globalThis as unknown as { __ailab: Corredo }).__ailab.mostraCursore(si);
}

/** Dimensioni della finestra della pagina. */
export function finestraPagina(): { w: number; h: number; d: number } {
  return { w: innerWidth, h: innerHeight, d: devicePixelRatio };
}
