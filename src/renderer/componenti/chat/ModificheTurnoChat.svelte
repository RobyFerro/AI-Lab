<script lang="ts">
  import type { FileToccato } from '../../chatTurni';
  import { t } from '../../i18n.svelte';
  import Icona from '../Icona.svelte';
  import DettaglioChat from './DettaglioChat.svelte';

  /** I file che Claude ha cambiato in un turno: si aprono qui sulle differenze, e da qui si va al commit con quei file già scelti. */
  let { file, breve, commit }: { file: readonly FileToccato[]; breve: (testo: string) => string; commit: () => void } = $props();
  let aperti = $state<Record<string, boolean>>({});
  const aggiunte = $derived(file.reduce((n, f) => n + f.aggiunte, 0));
  const tolte = $derived(file.reduce((n, f) => n + f.tolte, 0));
  const tutti = $derived(file.every((f) => aperti[f.file]));
</script>

{#snippet righe(piu: number, meno: number)}
  <span class="righe">{#if piu}<span class="piu" aria-label={t('chat:modifica.aggiunte', { count: piu })}>+{piu}</span>{/if}{#if meno}<span class="meno" aria-label={t('chat:modifica.tolte', { count: meno })}>−{meno}</span>{/if}</span>
{/snippet}

<section class="modifiche" aria-label={t('chat:turno.modificati', { count: file.length })}>
  <header>
    <Icona nome="file" dim={14} />
    <span class="titolo" title={t('chat:turno.modificatiAiuto')}>{t('chat:turno.modificati', { count: file.length })}</span>
    {@render righe(aggiunte, tolte)}
    <span class="spazio"></span>
    <button class="btn vedi" onclick={() => { const v = !tutti; aperti = Object.fromEntries(file.map((f) => [f.file, v])); }}>{tutti ? t('chat:turno.chiudi') : t('chat:turno.apri')}</button>
    <button class="btn" title={t('chat:turno.commitAiuto')} onclick={commit}>{t('chat:turno.commit')}</button>
  </header>
  {#each file as f (f.file)}
    <button class="file" aria-expanded={!!aperti[f.file]} title={f.file} onclick={() => (aperti[f.file] = !aperti[f.file])}>
      <span class="verso" class:giu={aperti[f.file]} aria-hidden="true"><Icona nome="freccia" dim={12} /></span>
      <span class="percorso">{breve(f.file)}</span>
      {#if f.nuovo}<span class="nuovo">{t('chat:turno.nuovo')}</span>{/if}
      {@render righe(f.aggiunte, f.tolte)}
    </button>
    {#if aperti[f.file]}<div class="dettaglio">{#each f.dettagli as d, i (i)}<DettaglioChat dettaglio={d} conFile={false} />{/each}</div>{/if}
  {/each}
</section>

<style>
  .modifiche { border: 1px solid var(--line); border-radius: 8px; overflow: hidden; }
  header { display: flex; align-items: center; gap: 8px; min-height: 36px; padding: 4px 6px 4px 12px; background: var(--panel); white-space: nowrap; }
  header > :global(svg) { flex: none; }
  .titolo { min-width: 0; overflow: hidden; text-overflow: ellipsis; font-weight: 600; }
  .spazio { flex: 1; }
  @container (max-width: 420px) { .vedi { display: none; } }
  .btn { flex: none; height: 24px; padding: 0 10px; font-size: 12px; }
  .righe { flex: none; display: inline-flex; gap: 6px; font-size: 12px; font-variant-numeric: tabular-nums; }
  .piu { color: var(--green); }
  .meno { color: var(--red); }
  .file { display: flex; align-items: center; gap: 8px; width: 100%; height: 28px; padding: 0 12px; border: 0; background: none; text-align: left; cursor: pointer; }
  .file:hover { background: var(--hover); }
  .file:focus-visible { outline-offset: -2px; }
  .verso { display: grid; flex: none; transform: rotate(-90deg); color: var(--text2); }
  .verso.giu { transform: none; }
  .percorso { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 12px/18px var(--mono); }
  .nuovo { flex: none; font-size: 12px; color: var(--text2); }
  .dettaglio { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; padding: 6px 12px 10px; }
</style>
