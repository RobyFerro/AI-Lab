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
  function nastro(c, o, t, puntatore) {
    const { p, col, larga, fili = 30, giri = 1.4, fase = 0, fino = 1, alfa = .62 } = o, ultimo = Math.floor((p.length - 1) * fino);
    if (ultimo < 1) return;
    c.lineWidth = o.tratto || .9;
    for (let j = 0; j < fili; j++) {
      const u = j / (fili - 1) - .5, k = mix(col[0], col[1], u + .5);
      c.strokeStyle = `rgba(${k[0]|0},${k[1]|0},${k[2]|0},${alfa})`; c.beginPath();
      for (let i = 0; i <= ultimo; i++) {
        const [x, y, nx, ny, s] = p[i], a = s * giri * 6.283 + fase - t * .45, w = larga(s);
        const d = w * (u * Math.cos(a) + .3 * Math.sin(u * 5 + a * .7) * Math.sin(a));
        let X = x + nx * d, Y = y + ny * d;
        if (puntatore) { const dx = X - puntatore[0], dy = Y - puntatore[1], f = 34 * Math.exp(-(dx*dx + dy*dy) / 16000), m = Math.hypot(dx, dy) || 1; X += dx / m * f; Y += dy / m * f; }
        i ? c.lineTo(X, Y) : c.moveTo(X, Y);
      }
      c.stroke();
    }
  }

  const bottone = document.querySelector('.rispondi');
  let risposta = null; // istante della risposta al nastro che aspetta
  const quadri = {
    arrivo(W, H) {
      const st = W < 760, g = st ? 105 : Math.min(230, W * .15), l = (s) => 16 + g * Math.sin(Math.PI * Math.min(1, s * 1.02)) ** 1.2;
      if (st) { const a = H - 290; return [
        { p: traccia([-40, a+70, W*.3, a+30, W*.5, a+150, W*.24, H], [], st ? 30 : 170), col: BLU, larga: l, fili: 24 },
        { p: traccia([W+40, a+60, W*.6, a+40, W*.3, a+170, W*.52, H], [], st ? 30 : 170), col: AMBRA, larga: l, fili: 24, fase: 2 },
        { p: traccia([W+40, a+150, W*.8, a+90, W*.7, a+200, W*.78, H], [], st ? 30 : 170), col: ACQUA, larga: l, fili: 24, fase: 4 }]; }
      const m = W < 1200 ? .11 : 0; // sugli schermi medi il nastro blu resta a destra del testo
      return [
        { p: traccia([W+80, H*.1, W*.8, -H*.02, W*.53, H*.24, W*.6, H*.5, W*.635, H*.63, W*(.45+m), H*.72, W*(.44+m), H], [], st ? 30 : 170), col: BLU, larga: l, fili: 40, giri: 1.5 },
        { p: traccia([W*.68, -60, W*.6, H*.3, W*.98, H*.28, W*.88, H*.58, W*.82, H*.76, W*.64, H*.74, W*.64, H], [], st ? 30 : 170), col: AMBRA, larga: l, fili: 36, fase: 2, giri: 1.3 },
        { p: traccia([W+80, H*.62, W*.9, H*.3, W*.7, H*.42, W*.78, H*.68, W*.82, H*.8, W*.86, H*.84, W*.85, H], [], st ? 30 : 170), col: ACQUA, larga: l, fili: 36, fase: 4, giri: 1.2 }];
    },
    uscita(W, H, t) {
      const st = W < 760, B = st ? W - 40 : Math.min(1240, W - 64), x = [W/2 - B/3, W/2, W/2 + B/3], r = Math.min(H * .23, B * .13), cy = H - r - 40, w = st ? 52 : 110;
      const gomito = (de, a, y) => [de, 0, de, y*.55, a, y*.3, a, y];
      const anello = (cx, de) => traccia(gomito(de, cx + r, cy), cerchio(cx, cy, r, 0, 2));
      const q = risposta === null ? 0 : fermo ? 1 : liscia((t - risposta) / 4.5);
      const verde = liscia((q - .75) * 4), col = [0, 1].map((i) => q < .75 ? mix(AMBRA[i], BLU[i], liscia(q * 5)) : mix(BLU[i], ACQUA[i], verde));
      const giu = cy + r * .1, pa = traccia([W/2, 0, W/2 - r*.9, giu*.4, W/2, giu*.55, W/2, giu], cerchio(W/2 + r, giu, r, Math.PI, -2)), sosta = .2;
      bottone.style.top = `${giu + 16}px`;
      return [
        { p: traccia([W*.4, 0, W*.4, H*.55, x[0]+r, H*.25, x[0], H*.55, x[0]-r*1.3, H*.9, x[0]-B*.2, H*.95, -90, H*.62]), col: BLU, larga: (s) => 14 + w * liscia(s * 1.5), fili: st ? 22 : 34, giri: 1.6 },
        { p: pa, col, larga: (s) => 14 + w * .5 * liscia(s * 8) * (1 - .55 * q) * (1 - liscia((s - .75) * 4)), fili: st ? 20 : 32, fase: 1, giri: 2, fino: sosta + (1 - sosta) * q, lento: q === 0 },
        { p: anello(x[2], W*.6), col: ACQUA, larga: (s) => 12 + w * .55 * liscia(s * 5) * (1 - liscia((s - .7) * 3.4)), fili: st ? 20 : 32, fase: 4, giri: 2, lento: true }];
    },
    rami(W, H) {
      // I rami partono dalle etichette a sinistra e confluiscono in main, a destra.
      const m = Math.max(32, (W - 1240) / 2), da = m + 60, a = W - m - 30, L = a - da, c = H * .5;
      return [.14, .5, .86].map((y, i) => { const v = H * y, u = c + (i - 1) * 7; return { p: traccia([da, v, da + L*.16, v, da + L*.24, v, da + L*.34, v, da + L*.5, v, da + L*.52, u, da + L*.76, u, da + L*.84, u, da + L*.92, c, a, c]),
        col: NOTTE[i + 1], larga: (s) => 12 + (W < 760 ? 34 : 84) * Math.sin(Math.PI * liscia((.9 - s) * 1.12)), fili: W < 760 ? 16 : 28, fase: i * 1.6, giri: 2.2, alfa: .7 }; });
    },
    anello(W, H) {
      const r = W * .41, c = (da) => traccia([W/2 + r*Math.cos(da), H/2 + r*Math.sin(da), ...Array(2).fill(W/2 + r*Math.cos(da+.001)).flatMap((v) => [v, H/2 + r*Math.sin(da+.001)]), W/2 + r*Math.cos(da+.002), H/2 + r*Math.sin(da+.002)], cerchio(W/2, H/2, r, da + .002, 1 - .002 / 6.283), 0);
      // giri interi: capo e coda del nastro coincidono e l'anello non ha giuntura
      return [BLU, AMBRA, ACQUA].map((col, i) => ({ p: c(0), col, larga: () => W * .085, fili: 22, fase: i * 2.1, giri: 10, alfa: .5 }));
    },
  };

  let puntatore = null;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') puntatore = [e.clientX, e.clientY]; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { puntatore = null; });

  const tele = [...document.querySelectorAll('canvas[data-quadro]')].map((el) => ({ el, c: el.getContext('2d'), fai: quadri[el.dataset.quadro], vivo: el.dataset.quadro === 'uscita', vista: false }));
  function misura() {
    const f = document.querySelector('.finestra'), ap = document.querySelector('.apertura');
    ap.style.setProperty('--arrivo', `${f.offsetTop + 52 + 30}px`);
    for (const q of tele) {
      const d = Math.min(devicePixelRatio || 1, 1.75); q.W = q.el.clientWidth; q.H = q.el.clientHeight;
      q.el.width = q.W * d; q.el.height = q.H * d; q.c.setTransform(d, 0, 0, d, 0, 0); q.nastri = q.fai(q.W, q.H, 0);
      disegna(q, performance.now() / 1000);
    }
  }
  function disegna(q, t) {
    const tt = fermo ? 6 : t, r = q.el.getBoundingClientRect(), pt = puntatore && !fermo ? [puntatore[0] - r.left, puntatore[1] - r.top] : null;
    if (q.vivo && risposta !== null) q.nastri = q.fai(q.W, q.H, t);
    q.c.clearRect(0, 0, q.W, q.H);
    for (const n of q.nastri) nastro(q.c, n, n.lento ? tt * .12 : tt, pt);
  }
  const oss = new IntersectionObserver((v) => { for (const e of v) tele.find((q) => q.el === e.target).vista = e.isIntersecting; });
  for (const q of tele) oss.observe(q.el);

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
  function giro(ms) { if (ms - prima > 30) { prima = ms; for (const q of tele) if (q.vista) disegna(q, ms / 1000); } requestAnimationFrame(giro); }
  let attendi; addEventListener('resize', () => { clearTimeout(attendi); attendi = setTimeout(misura, 120); });
  misura(); addEventListener('load', misura); document.fonts?.ready.then(misura);
  if (!fermo) requestAnimationFrame(giro);
})();
