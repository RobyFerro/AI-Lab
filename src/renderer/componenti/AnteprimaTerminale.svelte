<script lang="ts">
  import { onMount } from 'svelte';
  import { Terminal } from '@xterm/xterm';
  import { FitAddon } from '@xterm/addon-fit';
  import type { TerminaleDto } from '../../presentation/contracts/api';
  import { opzioniXterm, TEMI } from '../temiTerminale';

  let { profilo }: { profilo: TerminaleDto } = $props();
  let ospite: HTMLDivElement;
  let term: Terminal | undefined;
  let fit: FitAddon | undefined;
  const E = String.fromCharCode(27) + '[';
  const RIGHE = [
    `${E}1;32mtu@ailab${E}0m:${E}1;34m~/negozio${E}0m$ git status`,
    `Sul branch ${E}36mmain${E}0m — ${E}33m2 commit da inviare${E}0m`,
    `  ${E}31mmodificato:   listino.txt${E}0m`,
    `  ${E}32mnuovo file:   note.md${E}0m`,
    [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `${E}4${i}m   `).join('') + `${E}0m ` + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `${E}10${i}m   `).join('') + `${E}0m`,
    `${E}1mGrassetto${E}0m  ${E}1;31mrosso grassetto${E}0m  ${E}3mcorsivo${E}0m  ${E}4msottolineato${E}0m`,
    '0O 1lI {} [] => != -> ~ àèéìòù',
    `${E}1;32m❯${E}0m `,
  ];

  onMount(() => {
    term = new Terminal({ ...opzioniXterm(profilo), disableStdin: true, allowProposedApi: false });
    fit = new FitAddon();
    term.loadAddon(fit);
    term.open(ospite);
    fit.fit();
    term.write(RIGHE.join('\r\n'));
    const o = new ResizeObserver(() => fit?.fit());
    o.observe(ospite);
    return () => { o.disconnect(); term?.dispose(); };
  });
  $effect(() => { const o = opzioniXterm(profilo); if (term) { Object.assign(term.options, o); fit?.fit(); } });
</script>

<div class="anteprima" style:background={(TEMI[profilo.tema] ?? TEMI['ailab-scuro']).sfondo} aria-label="Anteprima del terminale" role="img"><div class="ospite" bind:this={ospite}></div></div>

<style>
  .anteprima { height: 196px; padding: 8px 0 0 12px; border-radius: 8px; border: 1px solid var(--line); overflow: hidden; }
  .ospite { width: 100%; height: 100%; }
</style>
