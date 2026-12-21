<script lang="ts">
  import { apriWeb, pezziConLink } from '../linkWeb';

  /**
   * Un testo semplice (l'uscita di un comando, per dire) con gli indirizzi web cliccabili. Il testo non passa mai come HTML:
   * viene da programmi e pagine che AI Lab non controlla. Oltre una certa lunghezza non si cercano link.
   */
  let { testo }: { testo: string } = $props();
  const pezzi = $derived(testo.length > 200_000 ? [{ testo }] : pezziConLink(testo));
</script>

{#each pezzi as p, i (i)}{#if p.url}<a href={p.url} onclick={(e) => { e.preventDefault(); apriWeb(p.url!); }}>{p.testo}</a>{:else}{p.testo}{/if}{/each}

<style>
  a { color: var(--blue); text-decoration: none; cursor: pointer; }
  a:hover { text-decoration: underline; }
</style>
