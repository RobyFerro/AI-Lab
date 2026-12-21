<script lang="ts">
  import { onMount } from 'svelte';
  import type { ConfermaBrowserDto, LimitiDto, SessioneDto, VoceRegistroBrowserDto } from '../../presentation/contracts/api';
  import Icona from './Icona.svelte';
  import { browser, ui } from '../stato.svelte';
  import { locale, t } from '../i18n.svelte';

  /** Il browser della sessione. La pagina è una vista nativa disegnata sopra la finestra: qui c'è la barra e il posto che le si lascia. */
  let { sessione, visibile }: { sessione: SessioneDto; visibile: boolean } = $props();
  let posto: HTMLDivElement;
  let radice: HTMLDivElement;
  let indirizzo = $state('');
  let scrivendo = $state(false);
  const stato = $derived(browser.stati[sessione.id]);
  $effect(() => { const u = stato?.url ?? ''; if (!scrivendo) indirizzo = u; });

  // Il registro delle azioni dell'agente e i tempi: quanto dura ogni azione e quanto pensa il modello fra l'una e l'altra.
  let registroAperto = $state(false);
  const registro = $derived([...(stato?.registro ?? [])].reverse());
  // Il conto alla rovescia della conferma: senza risposta vale «no».
  let adesso = $state(Date.now());
  $effect(() => {
    if (!stato?.conferma) return;
    const orologio = setInterval(() => (adesso = Date.now()), 500);
    return () => clearInterval(orologio);
  });

  /** La frase intera di ciò che l'agente chiede: una chiave per caso, così ogni lingua ordina le parole a modo suo. */
  function richiesta(c: ConfermaBrowserDto): string {
    if (c.gesto === 'type') return c.nome ? t('app-terminale:browser.chiede.scrivere', { nome: c.nome }) : t('app-terminale:browser.chiede.scrivereSenzaNome');
    if (c.gesto === 'enter') return c.rischio === 'credenziali' ? t('app-terminale:browser.chiede.invioAccesso') : t('app-terminale:browser.chiede.invio', { nome: c.nome });
    return t('app-terminale:browser.chiede.clic', { nome: c.nome });
  }
  /** La parola accanto a un'azione non riuscita; quelle riuscite e quelle della persona non ne hanno. */
  const esito = (e: VoceRegistroBrowserDto['esito']) => (e === 'ok' || e === 'persona' ? '' : t('app-terminale:browser.esito.' + e));
  /** Cosa è successo: per l'agente è già scritto (strumenti, ref, indirizzi); per la persona arriva un codice e si dice nella lingua in uso. */
  const cosa = (v: VoceRegistroBrowserDto) => (v.strumento === 'person' ? t('app-terminale:browser.persona.' + v.sintesi) : v.sintesi);
  const ora = (ms: number) => new Date(ms).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const durata = (ms: number) => (ms < 1000 ? `${ms} ms` : `${new Intl.NumberFormat(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(ms / 1000)} s`);

  // La vista nativa sta sopra tutto il DOM: va nascosta quando qualcosa le passerebbe sotto (dialoghi, menu, trascinamenti).
  // Gli elenchi a comparsa della chat (data-in-posto) di norma restano nella loro colonna: nascondono la vista solo se arrivano a toccarla.
  const tocca = (el: Element) => { const a = el.getBoundingClientRect(), b = posto.getBoundingClientRect(); return a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom; };
  const coperta = () => !!ui.dialogo || !!document.querySelector('.cattura, [role="dialog"], [role="menu"], [role="listbox"]:not([data-in-posto])') || [...document.querySelectorAll('[data-in-posto]')].some(tocca);

  onMount(() => {
    let ultimo = '';
    let giro = 0;
    const segui = () => {
      giro = requestAnimationFrame(segui);
      let limiti: LimitiDto | null = null;
      if (visibile && stato?.url && !coperta()) {
        const r = posto.getBoundingClientRect();
        const c = radice.getBoundingClientRect();
        if (r.width > 4 && r.height > 4) limiti = { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height), cornice: { larghezza: Math.round(c.width), altezza: Math.round(c.height) } };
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

<section class="browser" bind:this={radice} aria-label={t('app-terminale:browser.etichetta', { nome: sessione.nome })}>
  <div class="schede" role="tablist" aria-label={t('app-terminale:browser.schede')}>
    {#each stato?.schede ?? [] as s (s.id)}
      <div class="scheda" class:sel={s.id === stato?.attiva} role="presentation">
        <button role="tab" aria-selected={s.id === stato?.attiva} title={s.url || t('app-terminale:browser.schedaVuota')} onmousedown={(e) => { if (e.button === 1) e.preventDefault(); }} onauxclick={(e) => { if (e.button === 1) { e.preventDefault(); window.ade.browser.scheda(sessione.id, 'chiudi', s.id); } }} onclick={() => window.ade.browser.scheda(sessione.id, 'attiva', s.id)}>
          {#if s.caricamento}<span class="gira" aria-hidden="true"></span>{/if}<span class="tronca">{s.titolo || s.url || t('app-terminale:browser.schedaVuota')}</span>
        </button>
        <button class="chiudi-scheda" aria-label={t('app-terminale:browser.chiudiScheda', { titolo: s.titolo || s.url })} title={t('app-terminale:browser.chiudiSchedaTitolo')} onclick={() => window.ade.browser.scheda(sessione.id, 'chiudi', s.id)}><Icona nome="chiudi" dim={12} /></button>
      </div>
    {/each}
    <button class="icona nuova" aria-label={t('app-terminale:browser.nuovaScheda')} title={t('app-terminale:browser.nuovaScheda')} onclick={() => window.ade.browser.scheda(sessione.id, 'nuova')}><Icona nome="piu" dim={14} /></button>
    <span class="spazio"></span>
    {#if stato?.pausa}
      <span class="agente in-pausa" role="status">{t('app-terminale:browser.agenteInPausa')}</span>
    {:else if stato?.agente}
      <span class="agente" role="status">{t('app-terminale:browser.agente')}</span>
      <button class="ferma" title={t('app-terminale:browser.fermaAgenteTitolo')} onclick={() => window.ade.browser.comando(sessione.id, 'ferma-agente')}>{t('app-terminale:browser.fermaAgente')}</button>
    {/if}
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
    <button class="testo" class:sel={registroAperto} aria-pressed={registroAperto} title={t('app-terminale:browser.azioniTitolo')} onclick={() => (registroAperto = !registroAperto)}>{stato?.registro?.length ? t('app-terminale:browser.azioniConto', { numero: stato.registro.length }) : t('app-terminale:browser.azioni')}</button>
  </div>
  {#if stato?.conferma}
    {@const c = stato.conferma}
    <div class="banda chiede" role="group" aria-label={t('app-terminale:browser.permesso')}>
      <span class="chip">{t('app-terminale:browser.rischio.' + c.rischio)}</span>
      <span class="frase">{richiesta(c)}</span>
      <span class="resta">{Math.max(0, Math.ceil((c.scade - adesso) / 1000))} s</span>
      <button class="primario" onclick={() => window.ade.browser.conferma(sessione.id, c.id, true)}>{t('app-terminale:browser.consenti')}</button>
      <button onclick={() => window.ade.browser.conferma(sessione.id, c.id, false)}>{t('app-terminale:browser.blocca')}</button>
    </div>
  {:else if stato?.pausa}
    <div class="banda" role="status">
      <span class="frase">{t('app-terminale:browser.inPausa')}</span>
      <button class="primario" onclick={() => window.ade.browser.comando(sessione.id, 'restituisci')}>{t('app-terminale:browser.restituisci')}</button>
    </div>
  {/if}
  {#if registroAperto}
    <div class="registro" aria-label={t('app-terminale:browser.registro.etichetta')}>
      {#if !registro.length}
        <p class="secondario">{t('app-terminale:browser.registro.vuoto')}</p>
      {:else}
        <table>
          <thead><tr><th>{t('app-terminale:browser.registro.ora')}</th><th>{t('app-terminale:browser.registro.strumento')}</th><th>{t('app-terminale:browser.registro.cosa')}</th><th class="num">{t('app-terminale:browser.registro.durata')}</th><th class="num" title={t('app-terminale:browser.registro.modelloTitolo')}>{t('app-terminale:browser.registro.modello')}</th></tr></thead>
          <tbody>
            {#each registro as v, i (v.ora + ':' + i)}
              <tr class={v.esito}>
                <td>{ora(v.ora)}</td>
                <td>{v.strumento === 'person' ? t('app-terminale:browser.registro.tu') : v.strumento}</td>
                <td class="cosa" title={cosa(v)}>{#if esito(v.esito)}<span class="esito">{esito(v.esito)}</span> {/if}{cosa(v)}</td>
                <td class="num">{v.strumento === 'person' ? '' : durata(v.ms)}</td>
                <td class="num">{v.attesa !== null && v.attesa < 600_000 ? durata(v.attesa) : ''}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/if}
    </div>
  {/if}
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
  .ferma { align-self: center; flex: none; margin-left: 6px; height: 20px; padding: 0 10px; border: 0; border-radius: 10px; background: var(--err, #c94f4f); color: #fff; font: inherit; font-size: 11px; cursor: pointer; }
  .agente.in-pausa { background: color-mix(in srgb, #d9a23a 30%, transparent); }
  .testo { flex: none; height: 24px; padding: 0 8px; border: 0; border-radius: 4px; background: transparent; color: var(--text2); font: inherit; font-size: 12px; cursor: pointer; }
  .testo:hover, .testo.sel { background: var(--hover); color: var(--text); }
  .banda { flex: none; display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-bottom: 1px solid var(--line); background: color-mix(in srgb, #d9a23a 18%, var(--panel)); font-size: 12px; }
  .banda.chiede { background: color-mix(in srgb, var(--tab) 22%, var(--panel)); }
  .banda .frase { flex: 1; min-width: 0; }
  .banda button { height: 24px; padding: 0 12px; border: 1px solid var(--line); border-radius: 4px; background: var(--bg); color: var(--text); font: inherit; font-size: 12px; cursor: pointer; }
  .banda button.primario { border-color: var(--tab); background: var(--tab); color: #fff; }
  .chip { flex: none; padding: 1px 8px; border-radius: 10px; background: var(--bg); font-size: 11px; text-transform: uppercase; letter-spacing: .03em; }
  .resta { flex: none; color: var(--text2); font-variant-numeric: tabular-nums; }
  .registro { flex: none; max-height: 35%; overflow: auto; border-bottom: 1px solid var(--line); background: var(--panel); font-size: 12px; }
  .registro p { margin: 8px 10px; }
  .registro table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  .registro th { position: sticky; top: 0; background: var(--panel); text-align: left; font-weight: 600; color: var(--text2); padding: 4px 8px; border-bottom: 1px solid var(--line); }
  .registro th:nth-child(1) { width: 64px; } .registro th:nth-child(2) { width: 110px; } .registro th:nth-child(4), .registro th:nth-child(5) { width: 64px; }
  .registro td { padding: 3px 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
  .registro .num { text-align: right; }
  .registro .cosa { font-family: var(--mono); font-size: 11px; }
  .registro tr.errore .esito, .registro tr.negato .esito { color: var(--err, #c94f4f); }
  .registro tr.persona td, .registro tr.pausa td { color: var(--text2); }
  .registro .esito { margin-right: 6px; }
  .esito { font-family: var(--font, inherit); font-weight: 600; }
  .posto { position: relative; flex: 1; min-height: 0; }
  .vuoto { position: absolute; inset: 0; display: grid; align-content: center; justify-items: center; gap: 8px; padding: 24px; text-align: center; }
  .vuoto p { margin: 0; max-width: 420px; }
  .secondario { color: var(--text2); font-size: 12px; }
  code { font-family: var(--mono); }
</style>
