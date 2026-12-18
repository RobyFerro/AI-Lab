<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { ui } from '../stato.svelte';
  import { t } from '../i18n.svelte';

  const d = $derived(ui.dialogo?.tipo === 'non-riprendibile' ? ui.dialogo : null);
  const chiudi = () => (ui.dialogo = null);
</script>

{#if d}
  <Dialogo titolo={t('dialoghi:nonRiprendibile.titolo')} {chiudi}>
    <p>{t('dialoghi:nonRiprendibile.testo', { nome: d.nome })}</p>
    <div class="azioni">
      <button class="btn primario" onclick={() => { const c = d.conferma; chiudi(); c(); }}>{t('dialoghi:nonRiprendibile.avvia')}</button>
      <button class="btn" onclick={chiudi}>{t('dialoghi:annulla')}</button>
    </div>
  </Dialogo>
{/if}

<style>
  p { margin: 0 0 16px; }
  .azioni { display: flex; justify-content: flex-end; gap: 8px; }
</style>
