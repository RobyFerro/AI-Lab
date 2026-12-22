/**
 * Un elenco si percorre con le frecce, come negli IDE: Tab ci entra una volta sola, su e giù (Inizio, Fine) spostano il fuoco,
 * Maiusc+F10 o il tasto Menu aprono il menu della voce. Con `segui` la voce raggiunta viene anche scelta.
 */
export function frecce(nodo: HTMLElement, opzioni: { readonly voci: string; readonly segui?: boolean }) {
  let corrente: HTMLElement | null = null;
  const voci = () => [...nodo.querySelectorAll<HTMLElement>(opzioni.voci)];
  function segna(v: HTMLElement | undefined) {
    corrente = v ?? null;
    for (const x of voci()) { const i = x === v ? 0 : -1; if (x.tabIndex !== i) x.tabIndex = i; }
  }
  // L'elenco si rilegge da solo: la voce raggiungibile resta quella di prima, se c'è ancora.
  function aggiorna() {
    const tutte = voci();
    segna(tutte.find((v) => v === corrente) ?? tutte.find((v) => v.matches('.sel')) ?? tutte[0]);
  }
  const voceDi = (e: Event) => voci().find((v) => v === e.target);
  const suFuoco = (e: FocusEvent) => { const v = voceDi(e); if (v) segna(v); };
  function suTasto(e: KeyboardEvent) {
    const v = voceDi(e);
    if (!v || e.ctrlKey || e.altKey) return;
    if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
      e.preventDefault();
      const r = v.getBoundingClientRect();
      v.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + 24, clientY: r.bottom }));
      return;
    }
    const tutte = voci(), i = tutte.indexOf(v), ultimo = tutte.length - 1;
    const meta = e.key === 'ArrowDown' ? Math.min(ultimo, i + 1) : e.key === 'ArrowUp' ? Math.max(0, i - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? ultimo : -1;
    if (meta < 0 || e.shiftKey) return;
    e.preventDefault();
    if (meta === i) return;
    tutte[meta]!.focus();
    if (opzioni.segui) tutte[meta]!.click();
  }
  const osserva = new MutationObserver(aggiorna);
  osserva.observe(nodo, { childList: true, subtree: true });
  nodo.addEventListener('focusin', suFuoco);
  nodo.addEventListener('keydown', suTasto);
  aggiorna();
  return { destroy() { osserva.disconnect(); nodo.removeEventListener('focusin', suFuoco); nodo.removeEventListener('keydown', suTasto); } };
}
