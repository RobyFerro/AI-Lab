<script lang="ts">
  import { onMount } from 'svelte';
  import type { SessioneDto } from '../../presentation/contracts/api';
  import Icona from './Icona.svelte';
  import { browser, ui } from '../stato.svelte';
  import { t } from '../i18n.svelte';

  /** Il browser della sessione. La pagina è una vista nativa disegnata sopra la finestra: qui c'è la barra e il posto che le si lascia. */
  let { sessione, visibile }: { sessione: SessioneDto; visibile: boolean } = $props();
  let posto: HTMLDivElement;
  let indirizzo = $state('');
  let scrivendo = $state(false);
  const stato = $derived(browser.stati[sessione.id]);
  $effect(() => { const u = stato?.url ?? ''; if (!scrivendo) indirizzo = u; });

  // La vista nativa sta sopra tutto il DOM: va nascosta quando qualcosa le passerebbe sotto (dialoghi, menu, trascinamenti).
  const coperta = () => !!ui.dialogo || !!document.querySelector('.cattura, [role="dialog"], [role="menu"], [role="listbox"]');

  onMount(() => {
    let ultimo = '';
    let giro = 0;
    const segui = () => {
      giro = requestAnimationFrame(segui);
      let limiti: { x: number; y: number; width: number; height: number } | null = null;
      if (visibile && stato?.url && !coperta()) {
        const r = posto.getBoundingClientRect();
        if (r.width > 4 && r.height > 4) limiti = { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) };
      }
      const chiave = JSON.stringify(limiti);
      if (chiave !== ultimo) { ultimo = chiave; window.ade.browser.limiti(sessione.id, limiti); }
    };
    segui();
    return () => { cancelAnimationFrame(giro); window.ade.browser.limiti(sessione.id, null); };
  });

  function vai(e: SubmitEvent) {
    e.preventDefault();
    scrivendo = false;
    if (indirizzo.trim()) window.ade.browser.naviga(sessione.id, indirizzo);
    (document.activeElement as HTMLElement | null)?.blur();
  }
</script>

<section class="browser" aria-label={t('app-terminale:browser.etichetta', { nome: sessione.nome })}>
  <div class="schede" role="tablist" aria-label={t('app-terminale:browser.schede')}>
    {#each stato?.schede ?? [] as s (s.id)}
      <div class="scheda" class:sel={s.id === stato?.attiva} role="presentation">
        <button role="tab" aria-selected={s.id === stato?.attiva} title={s.url || t('app-terminale:browser.schedaVuota')} onclick={() => window.ade.browser.scheda(sessione.id, 'attiva', s.id)}>
          {#if s.caricamento}<span class="gira" aria-hidden="true"></span>{/if}<span class="tronca">{s.titolo || s.url || t('app-terminale:browser.schedaVuota')}</span>
        </button>
        <button class="chiudi-scheda" aria-label={t('app-terminale:browser.chiudiScheda', { titolo: s.titolo || s.url })} title={t('app-terminale:browser.chiudiSchedaTitolo')} onclick={() => window.ade.browser.scheda(sessione.id, 'chiudi', s.id)}><Icona nome="chiudi" dim={12} /></button>
      </div>
    {/each}
    <button class="icona nuova" aria-label={t('app-terminale:browser.nuovaScheda')} title={t('app-terminale:browser.nuovaScheda')} onclick={() => window.ade.browser.scheda(sessione.id, 'nuova')}><Icona nome="piu" dim={14} /></button>
    <span class="spazio"></span>
    {#if stato?.agente}<span class="agente" role="status">{t('app-terminale:browser.agente')}</span>{/if}
    <button class="icona" aria-label={t('app-terminale:browser.chiudi')} title={t('app-terminale:browser.chiudiTitolo')} onclick={() => (browser.aperti[sessione.id] = false)}><Icona nome="chiudi" dim={14} /></button>
  </div>
  <div class="barra">
    <button class="icona" disabled={!stato?.indietro} aria-label={t('app-terminale:browser.indietro')} title={t('app-terminale:browser.indietro')} onclick={() => window.ade.browser.comando(sessione.id, 'indietro')}><span class="freccia sx"><Icona nome="freccia" dim={14} /></span></button>
    <button class="icona" disabled={!stato?.avanti} aria-label={t('app-terminale:browser.avanti')} title={t('app-terminale:browser.avanti')} onclick={() => window.ade.browser.comando(sessione.id, 'avanti')}><span class="freccia dx"><Icona nome="freccia" dim={14} /></span></button>
    {#if stato?.caricamento}
      <button class="icona" aria-label={t('app-terminale:browser.ferma')} title={t('app-terminale:browser.fermaTitolo')} onclick={() => window.ade.browser.comando(sessione.id, 'ferma')}><Icona nome="chiudi" dim={14} /></button>
    {:else}
      <button class="icona" disabled={!stato?.url} aria-label={t('app-terminale:browser.ricarica')} title={t('app-terminale:browser.ricarica')} onclick={() => window.ade.browser.comando(sessione.id, 'ricarica')}>↻</button>
    {/if}
    <form class="indirizzo" onsubmit={vai}>
      <input aria-label={t('app-terminale:browser.indirizzo')} placeholder={t('app-terminale:browser.indirizzoEsempio')} spellcheck="false" bind:value={indirizzo} onfocus={(e) => { scrivendo = true; (e.currentTarget as HTMLInputElement).select(); }} onblur={() => (scrivendo = false)} onkeydown={(e) => { if (e.key === 'Escape') { indirizzo = stato?.url ?? ''; (e.currentTarget as HTMLInputElement).blur(); } }} />
    </form>
  </div>
  <div class="posto" bind:this={posto}>
    {#if !stato?.url}
      <div class="vuoto">
        <p>{t('app-terminale:browser.vuoto')}</p>
        <p class="secondario">{t('app-terminale:browser.strumentiPrima')} <code>ailab-browser</code>{t('app-terminale:browser.strumentiDopo')}</p>
      </div>
    {/if}
  </div>
</section>

<style>
  .browser { display: flex; flex-direction: column; height: 100%; min-width: 0; background: var(--bg); }
  .schede { height: 30px; flex: none; display: flex; align-items: stretch; gap: 1px; padding: 0 4px; background: var(--bg); border-bottom: 1px solid var(--line); overflow: hidden; }
  .scheda { display: flex; align-items: center; max-width: 180px; min-width: 60px; flex: 0 1 180px; border-radius: 6px 6px 0 0; margin-top: 3px; color: var(--text2); }
  .scheda.sel { background: var(--panel); color: var(--text); }
  .scheda button[role='tab'] { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; height: 100%; padding: 0 4px 0 10px; border: 0; background: transparent; color: inherit; font: inherit; font-size: 12px; cursor: pointer; text-align: left; }
  .tronca { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .chiudi-scheda { width: 18px; height: 18px; flex: none; display: grid; place-items: center; margin-right: 4px; padding: 0; border: 0; border-radius: 4px; background: transparent; color: inherit; cursor: pointer; }
  .chiudi-scheda:hover { background: var(--hover); }
  .nuova { align-self: center; }
  .spazio { flex: 1; }
  .gira { width: 10px; height: 10px; flex: none; border: 2px solid var(--line); border-top-color: var(--tab); border-radius: 50%; animation: gira 0.8s linear infinite; }
  @keyframes gira { to { transform: rotate(360deg); } }
  .agente { align-self: center; }
  .barra { height: 34px; flex: none; display: flex; align-items: center; gap: 2px; padding: 0 6px; border-bottom: 1px solid var(--line); background: var(--panel); }
  .icona { width: 26px; height: 26px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--text2); cursor: pointer; font-size: 15px; }
  .icona:hover:not(:disabled) { background: var(--hover); color: var(--text); }
  .icona:disabled { opacity: .4; cursor: default; }
  .freccia { display: flex; }
  .freccia.sx { transform: rotate(90deg); }
  .freccia.dx { transform: rotate(-90deg); }
  .indirizzo { flex: 1; min-width: 0; margin: 0 4px; }
  .indirizzo input { width: 100%; height: 24px; padding: 0 8px; border: 1px solid var(--line); border-radius: 12px; background: var(--bg); color: var(--text); font: inherit; font-size: 12px; }
  .indirizzo input:focus { outline: none; border-color: var(--tab); }
  .agente { flex: none; font-size: 11px; padding: 2px 8px; border-radius: 10px; background: color-mix(in srgb, var(--tab) 25%, transparent); color: var(--text); }
  .posto { position: relative; flex: 1; min-height: 0; }
  .vuoto { position: absolute; inset: 0; display: grid; align-content: center; justify-items: center; gap: 8px; padding: 24px; text-align: center; }
  .vuoto p { margin: 0; max-width: 420px; }
  .secondario { color: var(--text2); font-size: 12px; }
  code { font-family: var(--mono); }
</style>
