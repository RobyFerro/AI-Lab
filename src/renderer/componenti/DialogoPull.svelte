<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { ui } from '../stato.svelte';

  let { ramo, altre, conferma }: { ramo: string; altre: readonly string[]; conferma: () => void } = $props();
  const chiudi = () => (ui.dialogo = null);
  let annulla = $state<HTMLButtonElement>();
  $effect(() => annulla?.focus());
</script>

<Dialogo titolo="Aggiornare dal remoto?" {chiudi}>
  <p>Porta in «{ramo}» i commit arrivati sul remoto. Solo in avanti veloce: se il ramo locale ha commit che il remoto non ha, non cambia nulla e te lo dice.</p>
  {#if altre.length}<p class="avviso">{altre.length === 1 ? `«${altre[0]}» sta ancora lavorando` : `${altre.length} sessioni stanno ancora lavorando`} in questa cartella: i file che cambiano sotto i suoi piedi possono confonderla.</p>{/if}
  <div class="azioni">
    <button class="btn primario" onclick={() => { const c = conferma; chiudi(); c(); }}>Aggiorna</button>
    <button class="btn" bind:this={annulla} onclick={chiudi}>Annulla</button>
  </div>
</Dialogo>

<style>
  p { margin: 0 0 16px; }
  .avviso { color: var(--text2); }
  .azioni { display: flex; justify-content: flex-end; gap: 8px; }
</style>
