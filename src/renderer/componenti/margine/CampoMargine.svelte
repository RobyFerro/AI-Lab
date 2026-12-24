<script lang="ts">
  import { onMount } from 'svelte';
  import { MARGINE_CHAT } from '../../../presentation/contracts/api';
  import { t } from '../../i18n.svelte';
  import { margine, prendiFuoco } from '../../margine.svelte';
  import Icona from '../Icona.svelte';

  /** Dove si scrive una domanda a margine: come il campo della chat, ma solo testo. bozza: sotto quale nome si tiene ciò che non è ancora partito. */
  let { bozza, segnaposto, manda }: { bozza: string; segnaposto: string; manda: (domanda: string) => void } = $props();
  let campo = $state<HTMLTextAreaElement>();
  const testo = $derived(margine.bozze[bozza] ?? '');

  function adatta() {
    if (!campo) return;
    campo.style.height = 'auto';
    campo.style.height = Math.min(campo.scrollHeight, 200) + 'px';
  }
  $effect(() => { void testo; adatta(); });
  onMount(() => { if (prendiFuoco()) campo?.focus(); });

  function invia() {
    const domanda = testo.trim();
    if (!domanda) return;
    delete margine.bozze[bozza];
    manda(domanda);
    // Il tasto di invio si spegne sotto il clic: si continua a scrivere nel campo.
    campo?.focus();
  }
  function tasti(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); invia(); }
  }
</script>

<div class="campo">
  <textarea bind:this={campo} rows="1" maxlength={MARGINE_CHAT.domanda} placeholder={segnaposto} aria-label={segnaposto} value={testo} oninput={(e) => (margine.bozze[bozza] = e.currentTarget.value)} onkeydown={tasti}></textarea>
  <button class="tondo" aria-label={t('chat:margine.chiedi')} title={t('chat:margine.chiediAiuto')} disabled={!testo.trim()} onclick={invia}><Icona nome="invia" dim={15} /></button>
</div>

<style>
  .campo { display: flex; align-items: flex-end; gap: 6px; min-width: 0; padding: 6px 6px 6px 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); }
  .campo:focus-within { border-color: var(--ctl); }
  textarea { flex: 1; min-width: 0; min-height: 28px; max-height: 200px; padding: 4px 0; border: 0; outline: none; resize: none; background: transparent; color: var(--text); font: 13px/20px var(--ui); }
  textarea::placeholder { color: var(--text2); }
  .tondo { flex: none; display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 1px solid var(--claude); border-radius: 50%; background: var(--claude); color: #fff; cursor: pointer; }
  .tondo:hover { filter: brightness(1.1); }
  .tondo:disabled { border-color: var(--raised); background: var(--raised); color: var(--text2); filter: none; cursor: default; }
</style>
