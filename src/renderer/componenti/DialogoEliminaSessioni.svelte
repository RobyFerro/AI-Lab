<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { eViva, eliminaVoce, ui, voce, type VoceSessione } from '../stato.svelte';
  import { t } from '../i18n.svelte';

  let { ids, fatto }: { ids: string[]; fatto?: () => void } = $props();
  const voci = $derived(ids.map((id) => voce(id)).filter((v): v is VoceSessione => !!v));
  const vive = $derived(voci.filter((v) => !v.esterna && eViva(v)).length);
  const chiudi = () => (ui.dialogo = null);
  let annulla = $state<HTMLButtonElement>();
  let errori = $state<string[]>([]);
  let lavoro = $state(false);
  let fatte = $state(0);
  $effect(() => annulla?.focus());

  async function conferma() {
    lavoro = true; errori = []; fatte = 0;
    const falliti: string[] = [];
    for (const v of [...voci]) {
      const e = await eliminaVoce(v);
      if (e) falliti.push(t('dialoghi:eliminaSessioni.erroreVoce', { nome: v.nome, errore: e })); else fatte++;
    }
    lavoro = false;
    fatto?.();
    if (falliti.length) { errori = falliti; return; }
    chiudi();
  }
</script>

<Dialogo titolo={t('dialoghi:eliminaSessioni.titolo', { count: voci.length })} {chiudi}>
  <p>{#if vive}{t('dialoghi:eliminaSessioni.inEsecuzione', { count: vive })}{' '}{/if}{t('dialoghi:eliminaSessioni.testo')}</p>
  <ul class="elenco">
    {#each voci.slice(0, 8) as v (v.id)}<li class="tronca">{v.nome}{#if !v.esterna && eViva(v)}<span class="secondario">{' ' + t('dialoghi:eliminaSessioni.voceInEsecuzione')}</span>{/if}</li>{/each}
    {#if voci.length > 8}<li class="secondario">{t('dialoghi:eliminaSessioni.altre', { count: voci.length - 8 })}</li>{/if}
  </ul>
  {#if errori.length}
    <div class="errore" role="alert"><p>{fatte ? t('dialoghi:eliminaSessioni.esitoParziale', { fatte, falliti: errori.length }) : t('dialoghi:eliminaSessioni.esitoNullo', { falliti: errori.length })}</p>{#each errori as e, i (i)}<p class="tronca" title={e}>{e}</p>{/each}</div>
  {/if}
  <div class="azioni">
    <button class="btn pericolo" disabled={lavoro || !voci.length} onclick={conferma}>{lavoro ? t('dialoghi:eliminaSessioni.elimino') : vive ? t('dialoghi:fermaEdElimina') : t('dialoghi:elimina')}</button>
    <button class="btn" bind:this={annulla} onclick={chiudi}>{errori.length ? t('dialoghi:chiudi') : t('dialoghi:annulla')}</button>
  </div>
</Dialogo>

<style>
  p { margin: 0 0 12px; }
  .elenco { margin: 0 0 16px; padding: 6px 12px 6px 28px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); max-height: 200px; overflow: auto; }
  .elenco li { margin: 2px 0; }
  .tronca { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .errore { color: var(--red); margin-bottom: 12px; }
  .errore p { margin: 0 0 4px; }
  .azioni { display: flex; justify-content: flex-end; gap: 8px; }
  .pericolo { border-color: var(--red); color: var(--red); background: transparent; }
  .pericolo:hover { background: color-mix(in srgb, var(--red) 10%, transparent); }
</style>
