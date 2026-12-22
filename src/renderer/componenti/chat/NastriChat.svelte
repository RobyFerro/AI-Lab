<script lang="ts">
  // Lo sfondo della chat vuota: gli stessi nastri di fili del sito (site/fili.js), appena percettibili, che scendono verso il campo di testo.
  // I fili si scostano al passaggio del mouse e poi tornano al loro posto.
  // Decorazione pura: si muove solo se la chat è in vista e la finestra ha il fuoco; con «riduci movimento» è un disegno fermo.
  import { fade } from 'svelte/transition';

  let { visibile, sotto = 0 }: { visibile: boolean; /** Quanto spazio lasciare in fondo, in pixel. */ sotto?: number } = $props();

  type Colore = [number, number, number];
  type Punto = { x: number; y: number; nx: number; ny: number; s: number };
  type Nastro = { punti: Punto[]; col: [Colore, Colore]; fase: number; giri: number };

  const BLU: [Colore, Colore] = [[110, 160, 255], [170, 90, 255]];
  const AMBRA: [Colore, Colore] = [[255, 205, 110], [255, 120, 80]];
  const ACQUA: [Colore, Colore] = [[110, 245, 215], [40, 150, 220]];
  const FILI = 30;
  const ATTESA_MS = 50;
  /** Quanto si scostano i fili sotto il mouse, in pixel, e quanto è ampia la zona che lo sente (varianza della gaussiana). */
  const SPINTA = 34;
  const AMPIEZZA = 16000;
  const fermo = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Dove sta il mouse e dove lo sentono i fili: lo inseguono con un po' di ritardo, così il movimento resta morbido.
  let mira: { x: number; y: number } | null = null;
  const mano = { x: 0, y: 0, forza: 0 };

  let tela: HTMLCanvasElement | undefined = $state();
  let larga = $state(0);
  let alta = $state(0);

  /** Curve di Bézier cubiche [x0,y0, c1,c2,p, …] → punti equidistanti con la loro normale. */
  function traccia(v: number[]): Punto[] {
    const g: [number, number][] = [];
    let [x0, y0] = v;
    for (let i = 2; i < v.length; i += 6) {
      const [a, b, c, d, e, f] = v.slice(i, i + 6);
      for (let k = 0; k < 60; k++) {
        const t = k / 60, q = 1 - t;
        g.push([q * q * q * x0 + 3 * q * q * t * a + 3 * q * t * t * c + t * t * t * e, q * q * q * y0 + 3 * q * q * t * b + 3 * q * t * t * d + t * t * t * f]);
      }
      x0 = e; y0 = f;
    }
    g.push([x0, y0]);
    const L = [0];
    for (let i = 1; i < g.length; i++) L.push(L[i - 1] + Math.hypot(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1]));
    const tot = L[L.length - 1], n = Math.max(24, Math.round(tot / 10));
    const p: [number, number][] = [];
    let j = 1;
    for (let i = 0; i <= n; i++) {
      const s = tot * i / n;
      while (j < g.length - 1 && L[j] < s) j++;
      const u = (s - L[j - 1]) / (L[j] - L[j - 1] || 1);
      p.push([g[j - 1][0] + (g[j][0] - g[j - 1][0]) * u, g[j - 1][1] + (g[j][1] - g[j - 1][1]) * u]);
    }
    // Leviga: senza, un nastro largo fa una piega dove la curvatura cambia di colpo.
    for (let k = 0; k < 170; k++) for (let i = 1; i < n; i++) {
      p[i] = [(p[i - 1][0] + 2 * p[i][0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * p[i][1] + p[i + 1][1]) / 4];
    }
    return p.map(([x, y], i) => {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(n, i + 1)], m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return { x, y, nx: -(b[1] - a[1]) / m, ny: (b[0] - a[0]) / m, s: i / n };
    });
  }

  /** Tre nastri che girano intorno al titolo, al centro, e finiscono dietro il campo di testo. */
  const nastri = $derived.by((): Nastro[] => {
    const W = larga, H = alta;
    if (!W || !H) return [];
    return [
      { punti: traccia([-60, H * .1, W * .16, H * .02, W * .2, H * .3, W * .14, H * .52, W * .09, H * .72, W * .26, H * .8, W * .36, H + 20]), col: BLU, fase: 0, giri: 1.5 },
      { punti: traccia([W * .7, -60, W * .72, H * .2, W * .98, H * .24, W * .9, H * .54, W * .84, H * .76, W * .6, H * .74, W * .56, H + 20]), col: AMBRA, fase: 2, giri: 1.3 },
      { punti: traccia([W + 60, H * .5, W * .92, H * .4, W * .8, H * .56, W * .82, H * .74, W * .83, H * .88, W * .74, H * .9, W * .72, H + 20]), col: ACQUA, fase: 4, giri: 1.2 },
    ];
  });

  function disegna(c: CanvasRenderingContext2D, t: number) {
    c.clearRect(0, 0, larga, alta);
    c.lineWidth = .9;
    const apertura = Math.min(170, larga * .15);
    for (const { punti, col, fase, giri } of nastri) {
      for (let j = 0; j < FILI; j++) {
        const u = j / (FILI - 1) - .5;
        const [r, g, b] = col[0].map((v, i) => Math.round(v + (col[1][i] - v) * (u + .5)));
        c.strokeStyle = `rgba(${r},${g},${b},.62)`;
        c.beginPath();
        for (const { x, y, nx, ny, s } of punti) {
          const a = s * giri * 2 * Math.PI + fase - t * .12;
          const w = 14 + apertura * Math.sin(Math.PI * s) ** 1.2;
          const d = w * (u * Math.cos(a) + .3 * Math.sin(u * 5 + a * .7) * Math.sin(a));
          let X = x + nx * d, Y = y + ny * d;
          if (mano.forza) {
            const dx = X - mano.x, dy = Y - mano.y;
            // Il 40 smorza la spinta proprio sotto il puntatore: senza, lì i fili cambiano verso di colpo e si spezzano.
            const m = Math.hypot(dx, dy, 40);
            const f = mano.forza * SPINTA * Math.exp(-(dx * dx + dy * dy) / AMPIEZZA);
            X += dx / m * f; Y += dy / m * f;
          }
          if (s) c.lineTo(X, Y); else c.moveTo(X, Y);
        }
        c.stroke();
      }
    }
  }

  function insegui(ms: number) {
    const k = 1 - Math.exp(-ms / 90);
    if (mira) {
      if (!mano.forza) { mano.x = mira.x; mano.y = mira.y; }
      mano.x += (mira.x - mano.x) * k;
      mano.y += (mira.y - mano.y) * k;
    }
    mano.forza += ((mira ? 1 : 0) - mano.forza) * k * .6;
    if (!mira && mano.forza < .005) mano.forza = 0;
  }

  /** Il riquadro non riceve il mouse (sta sotto a tutto): si ascolta la finestra e si guarda se il puntatore gli sta sopra. */
  function muove(e: PointerEvent) {
    const r = e.pointerType === 'mouse' ? tela?.getBoundingClientRect() : undefined;
    const x = r ? e.clientX - r.left : -1, y = r ? e.clientY - r.top : -1;
    mira = r && x >= 0 && y >= 0 && x <= r.width && y <= r.height ? { x, y } : null;
  }
  const lascia = () => { mira = null; };

  $effect(() => {
    const c = tela?.getContext('2d');
    if (!tela || !c || !visibile || !nastri.length) return;
    const d = Math.min(devicePixelRatio || 1, 2);
    tela.width = Math.round(larga * d);
    tela.height = Math.round(alta * d);
    c.setTransform(d, 0, 0, d, 0, 0);
    disegna(c, performance.now() / 1000);
    if (fermo) return;
    let giro = 0, prima = 0;
    const passo = (ms: number) => {
      // Mentre reagisce al mouse segue lo schermo; altrimenti il movimento è così lento che bastano venti disegni al secondo.
      if (mira || mano.forza || ms - prima >= ATTESA_MS) { insegui(Math.min(100, ms - prima)); prima = ms; disegna(c, ms / 1000); }
      giro = requestAnimationFrame(passo);
    };
    const riprendi = () => { cancelAnimationFrame(giro); giro = requestAnimationFrame(passo); };
    const sosta = () => { cancelAnimationFrame(giro); lascia(); };
    if (document.hasFocus()) riprendi();
    addEventListener('focus', riprendi);
    addEventListener('blur', sosta);
    addEventListener('pointermove', muove, { passive: true });
    document.documentElement.addEventListener('pointerleave', lascia);
    return () => { sosta(); removeEventListener('focus', riprendi); removeEventListener('blur', sosta); removeEventListener('pointermove', muove); document.documentElement.removeEventListener('pointerleave', lascia); };
  });
</script>

<div class="nastri" aria-hidden="true" style:bottom="{sotto}px" bind:clientWidth={larga} bind:clientHeight={alta} out:fade={{ duration: fermo ? 0 : 350 }}>
  <canvas bind:this={tela}></canvas>
</div>

<style>
  /* Sotto a tutto, sopra il solo fondo della chat (.area isola lo strato). */
  .nastri { position: absolute; inset: 0; z-index: -1; overflow: hidden; pointer-events: none; opacity: .16; animation: affiora 1.2s ease-out .25s backwards; }
  canvas { display: block; width: 100%; height: 100%; }
  @keyframes affiora { from { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .nastri { animation: none; } }
</style>
