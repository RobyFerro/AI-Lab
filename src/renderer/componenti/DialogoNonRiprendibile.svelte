<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { ui } from '../stato.svelte';

  const d = $derived(ui.dialogo?.tipo === 'non-riprendibile' ? ui.dialogo : null);
  const chiudi = () => (ui.dialogo = null);
</script>

{#if d}
  <Dialogo titolo="Impossibile riprendere" {chiudi}>
    <p>La conversazione di «{d.nome}» non è più tra quelle conservate dall'agente. La sessione resta salvata: puoi avviarla da capo.</p>
    <div class="azioni">
      <button class="btn primario" onclick={() => { const c = d.conferma; chiudi(); c(); }}>Avvia da capo</button>
      <button class="btn" onclick={chiudi}>Annulla</button>
    </div>
  </Dialogo>
{/if}

<style>
  p { margin: 0 0 16px; }
  .azioni { display: flex; justify-content: flex-end; gap: 8px; }
</style>
