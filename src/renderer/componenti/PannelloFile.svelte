<script lang="ts">
  import { misure } from '../misure.svelte';
  import type { ModificheDto } from '../../presentation/contracts/api';
  import Icona from './Icona.svelte';
  import { apriFile, ui } from '../stato.svelte';
  import { giornoLocale } from '../formati';
  import { t } from '../i18n.svelte';

  const s = $derived(ui.sessioni.find((x) => x.id === ui.attiva));
  let soloToccati = $state(true);
  let mod = $state<ModificheDto | null>(null);
  let motivo = $state('');
  let albero = $state<Record<string, { nome: string; cartella: boolean }[]>>({});
  let aperte = $state<Record<string, boolean>>({});

  async function caricaModifiche(id: string) {
    const r = await window.ade.versioni.modifiche(id, giornoLocale());
    if (ui.attiva !== id) return;
    mod = r.ok ? r.valore : null; motivo = r.ok ? '' : r.errore.messaggio;
  }
  async function caricaCartella(id: string, sotto: string) {
    const r = await window.ade.file.albero(id, sotto);
    if (r.ok && ui.attiva === id) albero[sotto] = r.valore.voci;
  }
  const idS = $derived(s?.id);
  $effect(() => {
    const id = idS; mod = null; albero = {}; aperte = {};
    if (!id) return;
    void caricaModifiche(id); void caricaCartella(id, '');
    const t = setInterval(() => void caricaModifiche(id), 5000);
    return () => clearInterval(t);
  });
  const toccati = $derived(mod ? mod.modifiche.filter((m) => m.dellaSessione) : []);
  const statoDi = (rel: string) => mod?.modifiche.find((m) => m.percorso.toLowerCase() === rel.toLowerCase())?.stato;
  // Il percorso relativo alla radice di un file dell'albero (che è relativo alla cartella della sessione).
  const daRadice = (sotto: string) => { if (!mod || !s) return sotto; const c = s.cartella.replace(/\\/g, '/'); const r = mod.radice.replace(/\\/g, '/'); const pre = c.toLowerCase().startsWith(r.toLowerCase()) ? c.slice(r.length).replace(/^\//, '') : ''; return pre ? pre + '/' + sotto : sotto; };
  const nome = (p: string) => p.split('/').pop() ?? p;
  const cartellaDi = (p: string) => p.split('/').slice(0, -1).join('/');
  function cliccaCartella(rel: string) { aperte[rel] = !aperte[rel]; if (aperte[rel] && !albero[rel] && s) void caricaCartella(s.id, rel); }
</script>

{#snippet voce(rel: string, stato: string | undefined, dallaRadice: boolean, rientro: number, dettaglio: string)}
  {@const sel = ui.fileAperti.find((f) => f.chiave === ui.fileAttivo)?.percorso === rel}
  <button class="riga" class:sel style="padding-left: {8 + rientro * 14}px" title={rel} onclick={() => s && apriFile(s.id, rel, dallaRadice, stato && stato !== 'U' ? 'differenze' : 'file')}>
    <Icona nome="file" /><span class="nome stato-{stato ?? 'n'}">{nome(rel)}</span>{#if dettaglio}<span class="secondario piccolo tronca">{dettaglio}</span>{/if}<span class="spazio"></span>{#if stato}<span class="lettera stato-{stato}">{stato}</span>{/if}
  </button>
{/snippet}

{#snippet cartella(sotto: string, rientro: number)}
  {#each albero[sotto] ?? [] as v (v.nome)}
    {@const rel = sotto ? sotto + '/' + v.nome : v.nome}
    {#if v.cartella}
      <button class="riga" style="padding-left: {8 + rientro * 14}px" aria-expanded={!!aperte[rel]} onclick={() => cliccaCartella(rel)}><span class="freccia" class:giu={aperte[rel]}>›</span><span class="nome">{v.nome}</span></button>
      {#if aperte[rel]}{@render cartella(rel, rientro + 1)}{/if}
    {:else}
      {@render voce(rel, statoDi(daRadice(rel)), false, rientro, '')}
    {/if}
  {/each}
{/snippet}

<aside data-pannello class="pannello" aria-label={t('file:pannello.etichetta')} style:width="{misure.destro}px">
  <header>
    <h2>{t('file:pannello.titolo')}</h2>
    {#if s}<span class="secondario tronca piccolo">{s.nome}</span>{/if}
    <span class="spazio"></span>
    <button class="icona" aria-label={t('file:pannello.nascondi')} title={t('file:pannello.nascondiSpiegazione')} onclick={() => (ui.destro = null)}><Icona nome="nascondi" /></button>
  </header>
  {#if !s}
    <p class="secondario vuoto">{t('file:pannello.scegliSessione')}</p>
  {:else}
    <label class="spunta"><input type="checkbox" bind:checked={soloToccati} /> {t('file:pannello.soloToccati')}</label>
    <div class="corpo">
      {#if soloToccati}
        {#if !mod}
          <p class="secondario vuoto">{motivo || t('file:pannello.lettura')}</p>
        {:else if toccati.length === 0}
          <p class="secondario vuoto">{s.agente === 'claude' ? t('file:pannello.nessunoToccato') : t('file:pannello.senzaTraccia')}</p>
        {:else}
          {#each toccati as m (m.percorso)}{@render voce(m.percorso, m.stato, true, 0, cartellaDi(m.percorso))}{/each}
        {/if}
      {:else}
        {@render cartella('', 0)}
      {/if}
    </div>
  {/if}
</aside>

<style>
  .pannello { flex: none; background: var(--panel); border-left: 1px solid var(--line); display: flex; flex-direction: column; min-height: 0; }
  header { height: 36px; flex: none; display: flex; align-items: center; gap: 8px; padding: 0 6px 0 12px; }
  h2 { margin: 0; font-size: 13px; font-weight: 600; }
  .spazio { flex: 1; }
  .spunta { display: flex; align-items: center; gap: 8px; padding: 4px 12px 8px; }
  .corpo { flex: 1; min-height: 0; overflow: auto; padding: 0 4px 12px; }
  .vuoto { margin: 4px 12px; }
  .riga { width: 100%; height: 24px; display: flex; align-items: center; gap: 6px; padding-right: 8px; border: 0; border-radius: 4px; background: transparent; color: var(--text); text-align: left; cursor: pointer; white-space: nowrap; min-width: 0; }
  .riga:hover { background: var(--hover); }
  .riga.sel { background: var(--sel); }
  .nome { flex: none; max-width: 60%; overflow: hidden; text-overflow: ellipsis; }
  .tronca { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .piccolo { font-size: 12px; }
  .freccia { width: 14px; display: inline-block; text-align: center; color: var(--text2); transition: transform .1s; }
  .freccia.giu { transform: rotate(90deg); }
  .lettera { font-weight: 600; font-size: 12px; }
  .stato-M, .stato-R { color: #6e9ff5; }
  .stato-A, .stato-U { color: #73bd79; }
  .stato-D { color: #e06c75; }
  .icona { width: 28px; height: 28px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 6px; background: transparent; color: var(--text2); cursor: pointer; }
  .icona:hover { background: var(--hover); color: var(--text); }
</style>
