<script lang="ts">
  import { ui } from '../stato.svelte';
  import { t } from '../i18n.svelte';

  // Tendina dei modelli noti per l'agente; «Altro…» apre il campo libero per un modello non in elenco.
  let { id, agente, valore = $bindable(''), predefinito, cambiato }: { id: string; agente: string; valore: string; predefinito: string; cambiato?: () => void } = $props();
  const ALTRO = '__altro__';
  const noti = $derived(ui.modelli[agente] ?? []);
  let altro = $state(false);
  // Un valore che non è fra i noti (scritto a mano, o salvato prima) si mostra nel campo libero.
  $effect(() => { if (valore && !noti.includes(valore)) altro = true; });
  const scelta = $derived(altro ? ALTRO : valore);
  let campo = $state<HTMLInputElement>();

  function scegli(e: Event) {
    const v = (e.currentTarget as HTMLSelectElement).value;
    if (v === ALTRO) { altro = true; valore = ''; queueMicrotask(() => campo?.focus()); }
    else { altro = false; valore = v; }
    cambiato?.();
  }
</script>

<div class="scelta-modello">
  <select {id} value={scelta} onchange={scegli}>
    <option value="">{predefinito}</option>
    {#each noti as m (m)}<option value={m}>{m}</option>{/each}
    <option value={ALTRO}>{t('sessioni:modello.altro')}</option>
  </select>
  {#if altro}<input bind:this={campo} class="mono" aria-label={t('sessioni:modello.aria')} placeholder={t('sessioni:modello.segnaposto')} bind:value={valore} oninput={() => cambiato?.()} maxlength="100" />{/if}
</div>

<style>
  .scelta-modello { display: grid; gap: 6px; }
</style>
