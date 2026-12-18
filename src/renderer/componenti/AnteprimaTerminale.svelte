<script lang="ts">
  import { onMount } from 'svelte';
  import { Terminal } from '@xterm/xterm';
  import { FitAddon } from '@xterm/addon-fit';
  import type { TerminaleDto } from '../../presentation/contracts/api';
  import { opzioniXterm, TEMI } from '../temiTerminale';
  import { t } from '../i18n.svelte';

  let { profilo }: { profilo: TerminaleDto } = $props();
  let ospite: HTMLDivElement;
  let term: Terminal | undefined;
  let fit: FitAddon | undefined;
  const E = String.fromCharCode(27) + '[';
  // Le righe si scrivono una volta all'apertura: l'anteprima sta in una pagina diversa da quella della lingua, quindi si riapre già nella lingua nuova.
  const righe = () => [
    `${E}1;32m${t('impostazioni:anteprima.utente')}@ailab${E}0m:${E}1;34m~/${t('impostazioni:anteprima.cartella')}${E}0m$ git status`,
    `${t('impostazioni:anteprima.ramo', { ramo: `${E}36mmain${E}0m`, commit: `${E}33m${t('impostazioni:anteprima.daInviare', { count: 2 })}${E}0m` })}`,
    `  ${E}31m${t('impostazioni:anteprima.modificato', { file: 'listino.txt' })}${E}0m`,
    `  ${E}32m${t('impostazioni:anteprima.nuovoFile', { file: 'note.md' })}${E}0m`,
    [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `${E}4${i}m   `).join('') + `${E}0m ` + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `${E}10${i}m   `).join('') + `${E}0m`,
    `${E}1m${t('impostazioni:anteprima.grassetto')}${E}0m  ${E}1;31m${t('impostazioni:anteprima.rossoGrassetto')}${E}0m  ${E}3m${t('impostazioni:anteprima.corsivo')}${E}0m  ${E}4m${t('impostazioni:anteprima.sottolineato')}${E}0m`,
    '0O 1lI {} [] => != -> ~ àèéìòù',
    `${E}1;32m❯${E}0m `,
  ];

  onMount(() => {
    term = new Terminal({ ...opzioniXterm(profilo), disableStdin: true, allowProposedApi: false });
    fit = new FitAddon();
    term.loadAddon(fit);
    term.open(ospite);
    fit.fit();
    term.write(righe().join('\r\n'));
    const o = new ResizeObserver(() => fit?.fit());
    o.observe(ospite);
    return () => { o.disconnect(); term?.dispose(); };
  });
  $effect(() => { const o = opzioniXterm(profilo); if (term) { Object.assign(term.options, o); fit?.fit(); } });
</script>

<div class="anteprima" style:background={(TEMI[profilo.tema] ?? TEMI['ailab-scuro']).sfondo} aria-label={t('impostazioni:anteprima.etichetta')} role="img"><div class="ospite" bind:this={ospite}></div></div>

<style>
  .anteprima { height: 196px; padding: 8px 0 0 12px; border-radius: 8px; border: 1px solid var(--line); overflow: hidden; }
  .ospite { width: 100%; height: 100%; }
</style>
