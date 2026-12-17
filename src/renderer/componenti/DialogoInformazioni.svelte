<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { ui } from '../stato.svelte';
  const chiudi = () => (ui.dialogo = null);
  let versione = $state('');
  $effect(() => { void window.ade.sistema.versione().then((v) => (versione = v)); });
</script>

<Dialogo titolo="Informazioni su AI Lab" {chiudi}>
  <p class="forte">AI Lab</p>
  <p class="secondario">Versione {versione || '…'}</p>
  <p>I terminali degli agenti (Claude Code, Codex) e delle shell, organizzati per progetto, con il loro stato, i consumi, i file e Git.</p>
  <div class="azioni"><button class="btn primario" onclick={chiudi}>Chiudi</button></div>
</Dialogo>

<style>
  p { margin: 0 0 10px; }
  .forte { font-weight: 600; }
  .azioni { display: flex; justify-content: flex-end; }
</style>
