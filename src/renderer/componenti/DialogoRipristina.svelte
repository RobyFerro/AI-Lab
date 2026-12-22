<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { ui } from '../stato.svelte';
  import { t } from '../i18n.svelte';

  const d = $derived(ui.dialogo?.tipo === 'ripristina' ? ui.dialogo : null);
  const chiudi = () => (ui.dialogo = null);
  const nuovi = $derived(d ? d.file.filter((f) => f.nuovo).length : 0);
  let annulla = $state<HTMLButtonElement>();
  $effect(() => annulla?.focus());
</script>

{#if d}
  <Dialogo titolo={t('git:dialogoRipristina.titolo', { count: d.file.length })} {chiudi}>
    <p>{t('git:dialogoRipristina.testo')}{#if nuovi}{' '}{t('git:dialogoRipristina.nuovi', { count: nuovi })}{/if}</p>
    <div class="elenco">
      {#each d.file.slice(0, 8) as f (f.percorso)}
        <div class="riga"><span class="tronca" title={f.percorso}>{f.percorso}</span>{#if f.nuovo}<span class="secondario piccolo">{t('git:nuovo')}</span>{:else if f.aggiunte != null}<span class="conta"><span class="piu">+{f.aggiunte}</span> <span class="meno">-{f.rimozioni ?? 0}</span></span>{/if}</div>
      {/each}
      {#if d.file.length > 8}<p class="secondario piccolo">{t('git:eAltri', { n: d.file.length - 8 })}</p>{/if}
    </div>
    <div class="azioni">
      <button class="btn pericolo" onclick={() => { const c = d.conferma; chiudi(); c(); }}>{t('git:dialogoRipristina.conferma')}</button>
      <button class="btn" bind:this={annulla} onclick={chiudi}>{t('git:annulla')}</button>
    </div>
  </Dialogo>
{/if}

<style>
  p { margin: 0 0 12px; }
  .elenco { border: 1px solid var(--line); border-radius: 6px; padding: 6px 12px; margin-bottom: 16px; background: var(--bg); max-height: 220px; overflow: auto; }
  .elenco p { margin: 4px 0 0; }
  .riga { display: flex; align-items: center; gap: 8px; height: 24px; }
  .tronca { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--mono); font-size: 12px; }
  .piccolo { font-size: 12px; }
  .conta { font: 12px var(--mono); white-space: nowrap; }
  .piu { color: var(--green); }
  .meno { color: var(--red); }
  .azioni { display: flex; justify-content: flex-end; gap: 8px; }
  .pericolo { border-color: var(--red); color: var(--red); background: transparent; }
  .pericolo:hover { background: color-mix(in srgb, var(--red) 10%, transparent); }
</style>
