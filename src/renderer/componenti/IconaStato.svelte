<script lang="ts">
  import type { StatoSessioneDto } from '../../presentation/contracts/api';
  import { etichettaStato } from '../stato.svelte';
  let { stato, dim = 16 }: { stato: StatoSessioneDto; dim?: number } = $props();
  // Come il prototipo: anello azzurro che gira, pieno arancio col punto esclamativo, anello verde con la spunta,
  // pieno rosso con la croce, anello grigio col triangolo, anello tratteggiato, anello col punto.
  const st = $derived(({
    'al-lavoro': { fill: 'none', stroke: 'rgba(107,155,250,.3)', dash: 'none', g: 'run' },
    'ti-aspetta': { fill: '#e8a33d', stroke: '#e8a33d', dash: 'none', g: 'ask' },
    'turno-concluso': { fill: 'none', stroke: '#5fb865', dash: 'none', g: 'ok' },
    errore: { fill: '#f27b82', stroke: '#f27b82', dash: 'none', g: 'err' },
    'da-riprendere': { fill: 'none', stroke: '#9da0a8', dash: 'none', g: 'play' },
    'mai-avviata': { fill: 'none', stroke: '#9da0a8', dash: '2.2 2.2', g: '' },
    attiva: { fill: 'none', stroke: '#9da0a8', dash: 'none', g: 'dot' },
    chiusa: { fill: 'none', stroke: '#6f737a', dash: 'none', g: '' },
  } as const)[stato]);
</script>

<svg width={dim} height={dim} viewBox="0 0 16 16" fill="none" role="img" aria-label={etichettaStato(stato)} class:gira={st.g === 'run'} style="flex:none">
  <circle cx="8" cy="8" r="6" style="fill:{st.fill};stroke:{st.stroke};stroke-width:1.5;stroke-dasharray:{st.dash}" />
  {#if st.g === 'run'}<path d="M8 2a6 6 0 0 1 6 6" style="stroke:#6f9efa;stroke-width:2;stroke-linecap:round" />{/if}
  {#if st.g === 'ask'}<path d="M8 4.75v4M8 11v.25" style="stroke:#1e1f22;stroke-width:1.75;stroke-linecap:round" />{/if}
  {#if st.g === 'ok'}<path d="m5.25 8.25 2 2 3.5-4" style="stroke:#5fb865;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round" />{/if}
  {#if st.g === 'err'}<path d="m5.75 5.75 4.5 4.5M10.25 5.75l-4.5 4.5" style="stroke:#1e1f22;stroke-width:1.75;stroke-linecap:round" />{/if}
  {#if st.g === 'play'}<path d="M6.75 5.5v5l4-2.5z" style="fill:#9da0a8;stroke:#9da0a8;stroke-width:1;stroke-linejoin:round" />{/if}
  {#if st.g === 'dot'}<circle cx="8" cy="8" r="2" style="fill:#9da0a8" />{/if}
</svg>

<style>
  .gira { animation: gira 1.2s linear infinite; }
  @keyframes gira { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .gira { animation: none; } }
</style>
