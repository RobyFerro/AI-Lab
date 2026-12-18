<script lang="ts">
  import { imposta, misure, MISURE, predefinita, type NomeMisura } from '../misure.svelte';
  import { t } from '../i18n.svelte';

  /**
   * Il bordo trascinabile fra due pannelli. verticale: una linea in piedi che sposta in orizzontale.
   * verso: +1 se trascinando a destra/in basso il pannello cresce, -1 se cala (pannello a destra o in basso).
   * Doppio clic: misura predefinita. Da tastiera: frecce (16 px), Maiusc+frecce (64 px), Home/Fine.
   */
  let { nome, verticale = true, verso = 1, etichetta }: { nome: NomeMisura; verticale?: boolean; verso?: 1 | -1; etichetta: string } = $props();
  let trascina = $state(false);

  function giu(e: PointerEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const inizio = verticale ? e.clientX : e.clientY, base = misure[nome];
    trascina = true;
    const muovi = (m: PointerEvent) => imposta(nome, base + verso * ((verticale ? m.clientX : m.clientY) - inizio));
    const su = () => { trascina = false; el.removeEventListener('pointermove', muovi); el.removeEventListener('pointerup', su); el.removeEventListener('pointercancel', su); };
    el.addEventListener('pointermove', muovi);
    el.addEventListener('pointerup', su);
    el.addEventListener('pointercancel', su);
  }
  function tasti(e: KeyboardEvent) {
    const passo = e.shiftKey ? 64 : 16;
    const avanti = verticale ? 'ArrowRight' : 'ArrowDown', indietro = verticale ? 'ArrowLeft' : 'ArrowUp';
    if (e.key === avanti) imposta(nome, misure[nome] + verso * passo);
    else if (e.key === indietro) imposta(nome, misure[nome] - verso * passo);
    else if (e.key === 'Home') imposta(nome, MISURE[nome].min);
    else if (e.key === 'End') imposta(nome, MISURE[nome].max);
    else return;
    e.preventDefault();
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div class="divisore" class:verticale class:trascina role="separator" tabindex="0" aria-orientation={verticale ? 'vertical' : 'horizontal'}
  aria-label={etichetta} aria-valuenow={misure[nome]} aria-valuemin={MISURE[nome].min} aria-valuemax={MISURE[nome].max}
  title={t('sessioni:divisore.titolo', { etichetta })}
  onpointerdown={giu} ondblclick={() => predefinita(nome)} onkeydown={tasti}></div>

{#if trascina}<div class="cattura" class:verticale></div>{/if}

<style>
  /* Una linea di 1 px con una presa larga e invisibile: si accende al passaggio, come in VS Code. */
  .divisore { position: relative; flex: none; z-index: 5; background: transparent; }
  .divisore.verticale { width: 0; cursor: col-resize; }
  .divisore:not(.verticale) { height: 0; cursor: row-resize; }
  .divisore::after { content: ''; position: absolute; transition: background-color .1s .15s; }
  .divisore.verticale::after { top: 0; bottom: 0; left: -3px; width: 6px; }
  .divisore:not(.verticale)::after { left: 0; right: 0; top: -3px; height: 6px; }
  .divisore:hover::after, .divisore.trascina::after, .divisore:focus-visible::after { background: var(--tab); }
  .divisore:focus-visible { outline: none; }
  /* Durante il trascinamento il cursore resta quello giusto anche sopra i terminali. */
  .cattura { position: fixed; inset: 0; z-index: 4; cursor: row-resize; }
  .cattura.verticale { cursor: col-resize; }
</style>
