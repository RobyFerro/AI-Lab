<script module lang="ts">
  /** Le voci «aggiornato dal remoto» hanno questo prefisso nel valore. */
  const REMOTO = 'remoto:';
  export const dalRemoto = (ramo: string) => REMOTO + ramo;
  /** Il valore della tendina, diviso in ramo e «prima scaricalo dal remoto». */
  export function leggiPartenza(valore: string): { ramo: string; daRemoto: boolean } {
    return valore.startsWith(REMOTO) ? { ramo: valore.slice(REMOTO.length), daRemoto: true } : { ramo: valore, daRemoto: false };
  }
</script>

<script lang="ts">
  import type { ImpostazioniDto } from '../../presentation/contracts/api';
  import { t } from '../i18n.svelte';

  /** Da quale ramo parte un worktree nuovo: i rami locali come sono, o quelli del remoto aggiornati al momento. */
  let { dati, valore = $bindable(), id, etichetta }: { dati: ImpostazioniDto | null; valore: string; id?: string; etichetta?: string } = $props();
  const base = $derived(dati?.ramoBase ?? '');
  const prima = (elenco: readonly string[]) => [...elenco.filter((r) => r === base), ...elenco.filter((r) => r !== base)];
  const locali = $derived(prima(dati?.rami ?? []));
  const remoti = $derived(prima([...(dati?.ramiRemoti ?? []), ...(dati?.soloRemoti ?? [])].sort()));
</script>

<select {id} aria-label={etichetta} bind:value={valore} disabled={!dati}>
  {#if locali.length}<optgroup label={t('git:worktree.gruppoLocali')}>
    {#each locali as r (r)}<option value={r}>{r === base ? (dati?.ramiRemoti.includes(r) ? t('git:worktree.ramoBaseLocale', { ramo: r }) : t('git:worktree.ramoBase', { ramo: r })) : r}</option>{/each}
  </optgroup>{/if}
  {#if remoti.length}<optgroup label={t('git:worktree.gruppoRemoto')}>
    {#each remoti as r (r)}<option value={dalRemoto(r)}>{t('git:worktree.dalRemoto', { ramo: r })}</option>{/each}
  </optgroup>{/if}
</select>

<style>
  select { width: 100%; box-sizing: border-box; }
</style>
