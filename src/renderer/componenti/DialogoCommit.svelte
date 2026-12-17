<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { ui } from '../stato.svelte';

  let { nome, file, conferma }: { nome: string; file: number; conferma: () => void } = $props();
  const chiudi = () => (ui.dialogo = null);
  let annulla = $state<HTMLButtonElement>();
  $effect(() => annulla?.focus());
</script>

<Dialogo titolo="Fare il commit adesso?" {chiudi}>
  <p>«{nome}» sta ancora lavorando in questa cartella: i file possono cambiare da un momento all’altro. Entrano nel commit {file === 1 ? 'il file scelto' : `i ${file} file scelti`}, così come sono adesso.</p>
  <div class="azioni">
    <button class="btn primario" onclick={() => { const c = conferma; chiudi(); c(); }}>Commit comunque</button>
    <button class="btn" bind:this={annulla} onclick={chiudi}>Annulla</button>
  </div>
</Dialogo>

<style>
  p { margin: 0 0 16px; }
  .azioni { display: flex; justify-content: flex-end; gap: 8px; }
</style>
