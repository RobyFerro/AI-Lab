// Il disegno del sito: ogni agente è un nastro di fili sottili. Nessuna libreria, solo canvas.
// Si anima soltanto ciò che è in vista; con «riduci movimento» resta un disegno fermo.
(() => {
  const fermo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const BLU = [[74, 124, 255], [150, 55, 226]], AMBRA = [[246, 172, 30], [214, 78, 36]], ACQUA = [[24, 190, 160], [70, 96, 235]];
  const NOTTE = [[[190, 200, 255], [130, 140, 255]], [[110, 160, 255], [170, 90, 255]], [[110, 245, 215], [40, 150, 220]], [[255, 205, 110], [255, 120, 80]]];
  const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
  const liscia = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

  // Spezzate di Bézier cubiche [x0,y0, c1,c2,p, c1,c2,p…] → punti equidistanti con la loro normale.
  function traccia(v, coda = [], levigato = 8, passo = 9) {
    const g = []; let x0 = v[0], y0 = v[1];
    for (let i = 2; i < v.length; i += 6) {
      const [a, b, c, d, e, f] = v.slice(i, i + 6);
      for (let k = 0; k < 60; k++) { const t = k / 60, q = 1 - t; g.push([q*q*q*x0 + 3*q*q*t*a + 3*q*t*t*c + t*t*t*e, q*q*q*y0 + 3*q*q*t*b + 3*q*t*t*d + t*t*t*f]); }
      x0 = e; y0 = f;
    }
    g.push([x0, y0], ...coda);
    const L = [0]; for (let i = 1; i < g.length; i++) L.push(L[i-1] + Math.hypot(g[i][0]-g[i-1][0], g[i][1]-g[i-1][1]));
    const tot = L.at(-1), n = Math.max(24, Math.round(tot / passo)), p = []; let j = 1;
    for (let i = 0; i <= n; i++) {
      const s = tot * i / n; while (j < g.length - 1 && L[j] < s) j++;
      const u = (s - L[j-1]) / (L[j] - L[j-1] || 1); p.push([g[j-1][0] + (g[j][0]-g[j-1][0])*u, g[j-1][1] + (g[j][1]-g[j-1][1])*u]);
    }
    // Leviga: senza, un nastro largo fa una piega dove la curvatura cambia di colpo.
    for (let k = 0; k < levigato; k++) for (let i = 1; i < n; i++) { p[i][0] = (p[i-1][0] + 2*p[i][0] + p[i+1][0]) / 4; p[i][1] = (p[i-1][1] + 2*p[i][1] + p[i+1][1]) / 4; }
    return p.map((q, i) => { const a = p[Math.max(0, i-1)], b = p[Math.min(n, i+1)], m = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1; return [q[0], q[1], -(b[1]-a[1])/m, (b[0]-a[0])/m, i / n]; });
  }
  const cerchio = (cx, cy, r, da, giri) => Array.from({ length: 140 }, (_, i) => { const a = da + giri * 2 * Math.PI * (i + 1) / 140; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });

  // Un nastro: i fili scorrono affiancati e si torcono, così si incrociano come seta.
  // `capo` e `coda` (in punti della traccia) dicono in quanto spazio i fili nascono e si spengono: ognuno a una lunghezza sua, come una frangia.
  const caso = (j) => { const v = Math.sin((j + 1) * 12.9898) * 43758.5453; return v - Math.floor(v); };
  function nastro(c, o, t, puntatore) {
    const { p, col, larga, fili = 30, giri = 1.4, fase = 0, fino = 1, alfa = .62, capo = 0, coda = 0 } = o, ultimo = Math.floor((p.length - 1) * fino);
    if (ultimo < 1) return;
    c.lineWidth = o.tratto || .9;
    for (let j = 0; j < fili; j++) {
      const u = j / (fili - 1) - .5, k = mix(col[0], col[1], u + .5);
      const tinta = (f) => { c.strokeStyle = `rgba(${k[0]|0},${k[1]|0},${k[2]|0},${alfa * f})`; c.beginPath(); };
      const da = capo * .5 * caso(j + 50), a1 = ultimo - coda * .6 * caso(j), forza = (i) => liscia(Math.min(capo ? (i - da) / (capo * .5) : 1, coda ? (a1 - i) / (coda * .4) : 1));
      let f = forza(0); tinta(f);
      for (let i = 0; i <= ultimo; i++) {
        const [x, y, nx, ny, s] = p[i], a = s * giri * 6.283 + fase - t * .45, w = larga(s);
        const d = w * (u * Math.cos(a) + .3 * Math.sin(u * 5 + a * .7) * Math.sin(a));
        let X = x + nx * d, Y = y + ny * d;
        // Il mouse scosta i fili: nulla nel punto esatto, massimo poco più in là, così la piega resta morbida.
        if (puntatore) { const dx = X - puntatore[0], dy = Y - puntatore[1], f = .55 * puntatore[2] * Math.exp(-(dx*dx + dy*dy) / 14000); X += dx * f; Y += dy * f; }
        i ? c.lineTo(X, Y) : c.moveTo(X, Y);
        const g = i < ultimo ? forza(i + .5) : f;
        if (g !== f) { if (f) c.stroke(); f = g; tinta(f); c.moveTo(X, Y); }
      }
      if (f) c.stroke();
    }
  }

  const bottone = document.querySelector('.rispondi');
  let risposta = null; // istante della risposta al nastro che aspetta
  // Dove i nastri (blu, ambra, acqua) passano dietro la finestra: entrano sopra ed escono sotto negli stessi punti.
  const porte = (W) => (W < 760 ? [.24, .52, .78] : [W < 1200 ? .55 : .44, .64, .85]).map((v) => Math.min(v * W, W / 2 + Math.min(1240, W - 40) / 2 - (W < 760 ? 20 : 70)));
  function lavoro(W) {
    const { su, titolo, destra, quadro: Q, sotto: B, vuoto: g, lato } = posti.prova, st = W < 760, libero = W - destra, X = libero < 170 ? W + 90 : destra + libero * .5, w = st ? 56 : 100, col = Math.min(w, libero * .5);
    const P = Math.min(W * (libero < 170 ? .82 : .74), lato - (st ? 40 : 90)), h = B - Q; // P: dove passa dietro la schermata
    const p = traccia([-90, su*.8, W*.2, su*.25, W*.4, su*1.45, W*.6, su*.95, W*.78, su*.5, X, titolo - su*.8, X, titolo + 20, X, Q - 50, P, Q - 80, P, Q + 20,
      P, Q + h*.3, P, B - h*.3, P, B - 10, P, B + g*.85, P + (W - P)*.45, B + g*.8, W + 90, B + g*.3]);
    const sQ = p.find((q) => q[1] > Q)[4], sB = p.find((q) => q[1] > B)[4];
    return { p, col: BLU, fili: st ? 22 : 34, giri: (W / 850 + .8) / sQ,
      larga: (s) => { const k = Math.min(1, s / sQ), a = (w + (col - w) * liscia((k - .4) * 4)) * (.35 + .65 * Math.sin(Math.PI * Math.min(1, k * 1.05)) ** .8); return 14 + a + ((st ? 40 : 76) - a) * liscia((s - sB) / (1 - sB) * 1.6); } };
  }
  const quadri = {
    arrivo(W, H) {
      const e = porte(W), st = W < 760, g = st ? 105 : Math.min(230, W * .15), l = (s) => 16 + g * Math.sin(Math.PI * Math.min(1, s * 1.02)) ** 1.2;
      if (st) { const a = H - 290; return [
        { p: traccia([-40, a+70, W*.3, a+30, W*.5, a+150, e[0], H], [], st ? 30 : 170), col: BLU, larga: l, fili: 24 },
        { p: traccia([W+40, a+60, W*.6, a+40, W*.3, a+170, e[1], H], [], st ? 30 : 170), col: AMBRA, larga: l, fili: 24, fase: 2 },
        { p: traccia([W+40, a+150, W*.8, a+90, W*.7, a+200, e[2], H], [], st ? 30 : 170), col: ACQUA, larga: l, fili: 24, fase: 4 }]; }
      const m = W < 1200 ? .11 : 0; // sugli schermi medi il nastro blu resta a destra del testo
      return [
        { p: traccia([W+80, H*.1, W*.8, -H*.02, W*.53, H*.24, W*.6, H*.5, W*.635, H*.63, W*(.45+m), H*.72, e[0], H], [], st ? 30 : 170), col: BLU, larga: l, fili: 40, giri: 1.5 },
        { p: traccia([W*.68, -60, W*.6, H*.3, W*.98, H*.28, W*.88, H*.58, W*.82, H*.76, W*.64, H*.74, e[1], H], [], st ? 30 : 170), col: AMBRA, larga: l, fili: 36, fase: 2, giri: 1.3 },
        { p: traccia([W+80, H*.62, W*.9, H*.3, W*.7, H*.42, W*.78, H*.68, W*.82, H*.8, W*.86, H*.84, e[2], H], [], st ? 30 : 170), col: ACQUA, larga: l, fili: 36, fase: 4, giri: 1.2 }];
    },
    uscita(W, H, t) {
      const e = porte(W), st = W < 760, B = st ? W - 40 : Math.min(1240, W - 64), x = [W/2 - B/3, W/2, W/2 + B/3], r = Math.min(H * .23, B * .13), cy = H - r - 40, w = st ? 52 : 110;
      const gomito = (de, a, y) => [de, 0, de, y*.55, a, y*.3, a, y];
      const anello = (cx, de) => traccia(gomito(de, cx + r, cy), cerchio(cx, cy, r, 0, 2));
      const q = risposta === null ? 0 : fermo ? 1 : liscia((t - risposta) / 4.5);
      const verde = liscia((q - .75) * 4), col = [0, 1].map((i) => q < .75 ? mix(AMBRA[i], BLU[i], liscia(q * 5)) : mix(BLU[i], ACQUA[i], verde));
      const giu = cy + r * .1, pa = traccia([e[1], 0, e[1], giu*.45, W/2, giu*.4, W/2, giu], cerchio(W/2 + r, giu, r, Math.PI, -2)), sosta = .22;
      bottone.style.top = `${giu + 16}px`;
      return [
        { p: traccia([e[0], 0, e[0], H*.4, x[0]+r, H*.25, x[0], H*.55, x[0]-r*1.3, H*.9, x[0]-B*.2, H*.95, -90, H*.62]), col: BLU, larga: (s) => 14 + w * liscia(s * 1.5), fili: st ? 22 : 34, giri: 1.6 },
        { p: pa, col, larga: (s) => 14 + w * .5 * liscia(s * 8) * (1 - .55 * q) * (1 - liscia((s - .75) * 4)), fili: st ? 20 : 32, fase: 1, giri: 2, fino: sosta + (1 - sosta) * q, coda: (st ? 12 : 20) + (st ? 14 : 26) * q, lento: q === 0 },
        { p: anello(x[2], e[2]), col: ACQUA, larga: (s) => 12 + w * .55 * liscia(s * 5) * (1 - liscia((s - .7) * 3.4)), fili: st ? 20 : 32, fase: 4, giri: 2, coda: st ? 26 : 46, lento: true }];
    },
    rami(W, H) {
      // I rami partono dalle etichette a sinistra e confluiscono in main, a destra.
      const m = Math.max(32, (W - 1240) / 2), da = m + 108, a = W - m - 56, L = a - da, c = H * .5;
      return [.14, .5, .86].map((y, i) => { const v = H * y, u = c + (i - 1) * 7; return { p: traccia([da, v, da + L*.16, v, da + L*.24, v, da + L*.34, v, da + L*.5, v, da + L*.52, u, da + L*.76, u, da + L*.84, u, da + L*.92, c, a, c]),
        col: NOTTE[i + 1], capo: W < 760 ? 5 : 12, coda: W < 760 ? 5 : 12, larga: (s) => 3 + 9 * liscia(s * 7) * liscia((1 - s) * 5) + (W < 760 ? 34 : 84) * Math.sin(Math.PI * liscia((.9 - s) * 1.12)), fili: W < 760 ? 16 : 28, fase: i * 1.6, giri: 2.2, alfa: .7 }; });
    },
    // Il lavoro in corso torna in pagina: entra da sinistra sopra il titolo, scende a destra, passa dietro la schermata ed esce sotto, nello stesso punto.
    // È un nastro solo: le due tele ne mostrano ciascuna il proprio tratto.
    prova: (W) => { const n = lavoro(W); return [{ ...n, p: n.p.filter((q) => q[1] < posti.prova.quadro + 100) }]; },
    provato: (W) => { const n = lavoro(W), su = posti.prova.sotto - 60; return [{ ...n, p: n.p.filter((q) => q[1] > su).map(([x, y, ...r]) => [x, y - su, ...r]) }]; },
    // Il giorno dopo rientra da destra e si chiude ad anello accanto al titolo: turno finito.
    ripresa(W, H) {
      const { x, y, r } = posti.ripresa, st = W < 760, w = r * .62;
      return [{ p: traccia([W + 90, y - r*1.5, W - (W - x)*.3, y - r*.6, x - r, y - r*2.1, x - r, y], cerchio(x, y, r, Math.PI, -2)),
        col: BLU, larga: (s) => 12 + w * liscia(s * 5) * (1 - liscia((s - .7) * 3.4)), fili: st ? 20 : 32, fase: 3, giri: 2, coda: Math.round(r * .4), lento: true }];
    },
    anello(W, H) {
      const r = W * .41, c = (da) => traccia([W/2 + r*Math.cos(da), H/2 + r*Math.sin(da), ...Array(2).fill(W/2 + r*Math.cos(da+.001)).flatMap((v) => [v, H/2 + r*Math.sin(da+.001)]), W/2 + r*Math.cos(da+.002), H/2 + r*Math.sin(da+.002)], cerchio(W/2, H/2, r, da + .002, 1 - .002 / 6.283), 0);
      // giri interi: capo e coda del nastro coincidono e l'anello non ha giuntura
      return [BLU, AMBRA, ACQUA].map((col, i) => ({ p: c(0), col, larga: () => W * .085, fili: 22, fase: i * 2.1, giri: 10, alfa: .5 }));
    },
  };

  // Dove stanno titoli e schermate nelle sezioni attraversate dal nastro: le tele e i percorsi si adattano a loro.
  const posti = {};
  const fine = (e) => { const g = document.createRange(); g.selectNodeContents(e); return Math.max(...[...g.getClientRects()].map((r) => r.right)); };
  function misuraPosti() {
    const metti = (nome, top, alta) => { const s = document.querySelector(`[data-quadro="${nome}"]`).style; s.top = `${top}px`; s.height = `${alta}px`; };
    const R = (sez, sel) => { const a = sez.getBoundingClientRect(), b = sez.querySelector(sel).getBoundingClientRect(); return { su: b.top - a.top, giu: b.bottom - a.top, destra: b.right }; };
    const b = document.querySelector('#browser'), f = document.querySelector('#resume'), W = document.documentElement.clientWidth;
    const bt = R(b, 'h2'), bq = R(b, '.quadro'), su = parseFloat(getComputedStyle(b).paddingTop), vuoto = R(b, '.terna').su - bq.giu;
    metti('prova', -su, su + bq.su + 120); posti.prova = { su, titolo: bt.su + su, destra: fine(b.querySelector('h2')), quadro: bq.su + su, sotto: bq.giu + su, vuoto, lato: bq.destra };
    metti('provato', bq.giu - 60, 60 + vuoto);
    const t = R(f, 'h2'), p = R(f, '.sommario'), bordo = R(f, '.colonna').destra, dt = fine(f.querySelector('h2')), dp = Math.max(dt, fine(f.querySelector('.sommario'))), alto = 130;
    let x, y, r;
    if (bordo - dp > 300) { r = Math.min(112, (bordo - dp) * .27); x = (bordo + dp) / 2 + 10; y = Math.min((t.su + p.giu) / 2, R(f, '.terna').su - r * 1.36 - 26); } // accanto a titolo e testo
    else if (bordo - dt > 190) { r = Math.min(62, (bordo - dt) * .25); x = bordo - r * 1.5; y = p.su - r * 1.4 - 8; } // accanto al solo titolo
    else { r = 44; x = bordo - r * 1.4; y = t.su - r * 1.4 - 14; } // sul telefono, sopra il titolo
    metti('ripresa', -alto, alto + R(f, '.terna').su); posti.ripresa = { x, y: y + alto, r };
  }

  let puntatore = null;
  // I fili seguono il mouse con un po' di ritardo; all'ingresso e all'uscita la spinta cresce e svanisce.
  const mano = { x: 0, y: 0, f: 0 };
  function segui() {
    if (puntatore) { const k = mano.f < .02 ? 1 : .16; mano.x += (puntatore[0] - mano.x) * k; mano.y += (puntatore[1] - mano.y) * k; }
    mano.f += ((puntatore ? 1 : 0) - mano.f) * .1;
  }
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') puntatore = [e.clientX, e.clientY]; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { puntatore = null; });

  const tele = [...document.querySelectorAll('canvas[data-quadro]')].map((el) => ({ el, c: el.getContext('2d'), fai: quadri[el.dataset.quadro], vivo: el.dataset.quadro === 'uscita', vista: false }));
  function misura() {
    const f = document.querySelector('.finestra'), ap = document.querySelector('.apertura');
    ap.style.setProperty('--arrivo', `${f.offsetTop + 52 + 30}px`);
    misuraPosti();
    for (const q of tele) { q.pronta = false; if (q.vista) prepara(q); }
  }
  // Una tela si misura e si disegna solo quando sta per entrare in vista: all'apertura conta mostrare presto il titolo.
  function prepara(q) {
    const d = Math.min(devicePixelRatio || 1, 1.75); q.W = q.el.clientWidth; q.H = q.el.clientHeight;
    q.el.width = q.W * d; q.el.height = q.H * d; q.c.setTransform(d, 0, 0, d, 0, 0); q.nastri = q.fai(q.W, q.H, 0);
    q.pronta = true; disegna(q, performance.now() / 1000);
  }
  function disegna(q, t) {
    const tt = fermo ? 6 : t, r = q.el.getBoundingClientRect(), pt = mano.f > .01 && !fermo ? [mano.x - r.left, mano.y - r.top, mano.f] : null;
    if (q.vivo && risposta !== null) q.nastri = q.fai(q.W, q.H, t);
    q.c.clearRect(0, 0, q.W, q.H);
    for (const n of q.nastri) nastro(q.c, n, n.lento ? tt * .12 : tt, pt);
  }
  const oss = new IntersectionObserver((v) => { for (const e of v) { const q = tele.find((x) => x.el === e.target); q.vista = e.isIntersecting; if (q.vista && !q.pronta) prepara(q); } }, { rootMargin: '300px' });

  const stato = document.querySelector('.stato-attesa');
  const testo = (h, p) => { stato.querySelector('h3').textContent = h; stato.querySelector('p').textContent = p; };
  const attesa = [stato.querySelector('h3').textContent, stato.querySelector('p').textContent];
  stato.setAttribute('aria-live', 'polite');
  bottone.addEventListener('click', () => {
    risposta = performance.now() / 1000; bottone.disabled = true; testo('Working', 'The agent is taking its turn.');
    setTimeout(() => testo('Turn finished', 'It is done and waits for the next request.'), fermo ? 0 : 4000);
    setTimeout(() => { risposta = null; bottone.disabled = false; testo(...attesa); misura(); }, 11000);
    if (fermo) misura();
  });

  let prima = 0;
  function giro(ms) { if (ms - prima > 30) { prima = ms; segui(); for (const q of tele) if (q.vista && q.pronta) disegna(q, ms / 1000); } requestAnimationFrame(giro); }
  // Le richieste vicine fra loro diventano una sola misura.
  let attendi; const rimisura = (ms) => { clearTimeout(attendi); attendi = setTimeout(misura, ms); };
  addEventListener('resize', () => rimisura(120)); addEventListener('load', () => rimisura(60));
  // Prima il testo, col suo carattere; i fili un attimo dopo.
  Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 1500))]).then(() => requestAnimationFrame(() => setTimeout(() => {
    misura(); for (const q of tele) oss.observe(q.el);
    if (!fermo) requestAnimationFrame(giro);
  })));
})();
