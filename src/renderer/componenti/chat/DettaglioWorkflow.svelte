<script lang="ts">
  import type { AgenteWorkflowChatDto, AttivitaChatDto, DettaglioWorkflowChatDto, RifAgenteChatDto } from '../../../presentation/contracts/api';
  import { t } from '../../i18n.svelte';
  import { token } from '../../formati';
  import Icona from '../Icona.svelte';

  /**
   * Un workflow per intero, come nella vista dei workflow della CLI: stato e totali, le fasi con la loro descrizione e i loro agenti
   * (modello, a che punto è, strumenti, token, tempo, il compito ricevuto e l'inizio di ciò che ha riportato), il registro dello script
   * e il risultato. L'avanzamento arriva mentre lavora; descrizioni delle fasi, registro e risultato quando Claude Code li salva.
   * Tutto è testo: viene dallo script e dagli agenti, non passa mai come HTML.
   */
  let { idStrumento, attivita, dettaglio, caricato, apri }: {
    idStrumento: string;
    attivita: AttivitaChatDto | undefined;
    dettaglio: DettaglioWorkflowChatDto | null;
    caricato: boolean;
    apri: (rif: RifAgenteChatDto, titolo: string, workflow: string) => void;
  } = $props();

  const agenti = $derived(attivita?.agenti.length ? attivita.agenti : dettaglio?.agenti ?? []);
  const stato = $derived(attivita?.stato ?? dettaglio?.stato ?? null);
  const nomeAgente = (a: AgenteWorkflowChatDto) => a.etichetta || t('chat:attivita.agente', { numero: a.indice });
  const durata = (ms: number) => { const s = Math.round(ms / 1000); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + (s % 60) + ' s'; };
  const conti = (strumenti: number, tok: number, ms: number) => [
    strumenti ? t('chat:attivita.strumenti', { count: strumenti }) : '',
    tok ? t('chat:attivita.token', { token: token(tok) }) : '',
    ms >= 1000 ? durata(ms) : '',
  ].filter(Boolean).join(' · ');

  /** Le fasi dichiarate (con la descrizione) e, per ognuna, i suoi agenti; le fasi che solo gli agenti nominano vanno in coda, nell'ordine in cui compaiono. */
  const fasi = $derived.by(() => {
    const per = new Map<string, { titolo: string; dettaglio: string; agenti: AgenteWorkflowChatDto[] }>();
    for (const f of dettaglio?.fasi ?? []) if (!per.has(f.titolo)) per.set(f.titolo, { titolo: f.titolo, dettaglio: f.dettaglio, agenti: [] });
    for (const a of agenti) {
      const f = per.get(a.fase) ?? { titolo: a.fase, dettaglio: '', agenti: [] };
      f.agenti.push(a);
      per.set(a.fase, f);
    }
    return [...per.values()];
  });
  const finiti = (l: readonly AgenteWorkflowChatDto[]) => l.filter((a) => a.stato === 'finito').length;
  let aperti = $state<Record<number, boolean>>({});
  let conRisultato = $state(false);
</script>

<div class="workflow">
  <header>
    <div class="riga">
      <span class="nome">{attivita?.nome || t('chat:workflow.senzaNome')}</span>
      {#if stato}<span class="stato {stato}">{t('chat:attivita.stato.' + stato)}</span>{/if}
    </div>
    {#if attivita}
      <p class="secondario piccolo">{[agenti.length ? t('chat:attivita.agenti', { count: agenti.length }) : '', conti(attivita.strumenti, attivita.token, attivita.durataMs)].filter(Boolean).join(' · ')}</p>
      {#if attivita.stato === 'in-corso' && attivita.ora}<p class="piccolo ora">{attivita.ora}</p>{/if}
    {/if}
    {#if dettaglio?.riepilogo || attivita?.descrizione}<p class="riepilogo">{dettaglio?.riepilogo || attivita?.descrizione}</p>{/if}
  </header>

  {#if !caricato}
    <p class="secondario">{t('chat:dentro.carico')}</p>
  {:else}
    {#if !dettaglio}<p class="secondario piccolo">{t('chat:workflow.nonSalvato')}</p>{/if}

    {#each fasi as f, i (f.titolo + i)}
      <section class="fase" aria-label={f.titolo || t('chat:workflow.senzaFase')}>
        <div class="testa-fase">
          <h3>{f.titolo || t('chat:workflow.senzaFase')}</h3>
          {#if f.agenti.length}<span class="secondario piccolo">{t('chat:workflow.finiti', { finiti: finiti(f.agenti), totale: f.agenti.length })}</span>{/if}
        </div>
        {#if f.dettaglio}<p class="secondario piccolo dettaglio-fase">{f.dettaglio}</p>{/if}
        {#if f.agenti.length}
          <div class="agenti">
            {#each f.agenti as a (a.indice)}
              <div class="agente {a.stato}">
                <button class="riga-agente" disabled={!a.id} title={a.id ? t('chat:attivita.apri', { nome: nomeAgente(a) }) : undefined} onclick={() => apri({ idStrumento, idAgente: a.id, idCorsa: attivita?.rif ?? '' }, nomeAgente(a), '')}>
                  <span class="punto" aria-hidden="true"></span>
                  <span class="etichetta">{nomeAgente(a)}</span>
                  {#if a.modello}<span class="modello">{a.modello}</span>{/if}
                  <span class="adesso">{a.stato === 'in-corso' ? a.ultimoStrumento || t('chat:attivita.stato.in-corso') : t('chat:workflow.agente.' + a.stato)}</span>
                  <span class="conti">{conti(a.strumenti, a.token, a.durataMs)}</span>
                  <span class="entra" aria-hidden="true">{#if a.id}<Icona nome="freccia" dim={12} />{/if}</span>
                </button>
                {#if a.compito || a.anteprima}
                  <button class="piu" aria-expanded={!!aperti[a.indice]} onclick={() => (aperti[a.indice] = !aperti[a.indice])}>{aperti[a.indice] ? t('chat:workflow.menoAgente') : t('chat:workflow.piuAgente')}</button>
                  {#if aperti[a.indice]}
                    {#if a.compito}<div class="blocco"><span class="lato">{t('chat:workflow.compito')}</span><pre>{a.compito}</pre></div>{/if}
                    {#if a.anteprima}<div class="blocco"><span class="lato">{t('chat:workflow.riportato')}</span><pre>{a.anteprima}</pre></div>{/if}
                  {/if}
                {/if}
              </div>
            {/each}
          </div>
        {/if}
      </section>
    {/each}

    {#if dettaglio?.log.length}
      <section aria-label={t('chat:workflow.log')}>
        <h3>{t('chat:workflow.log')}</h3>
        <pre class="log">{dettaglio.log.join('\n')}</pre>
      </section>
    {/if}
    {#if dettaglio?.risultato}
      <section aria-label={t('chat:workflow.risultato')}>
        <h3>{t('chat:workflow.risultato')}</h3>
        <pre class="risultato" class:stretto={!conRisultato}>{dettaglio.risultato}</pre>
        {#if dettaglio.risultato.split('\n').length > 16}<button class="piu" onclick={() => (conRisultato = !conRisultato)}>{conRisultato ? t('chat:mostraMeno') : t('chat:mostraTutto')}</button>{/if}
      </section>
    {/if}
  {/if}
</div>

<style>
  .workflow { display: grid; gap: 14px; padding: 4px 0 16px; font-size: 13px; }
  header { display: grid; gap: 4px; }
  .riga { display: flex; align-items: baseline; gap: 10px; }
  .nome { font-size: 15px; font-weight: 600; }
  .stato { font-size: 12px; color: var(--text2); }
  .stato.in-corso { color: var(--claude); }
  .stato.fallito { color: var(--red); }
  .stato.finito { color: var(--green); }
  .ora { margin: 0; color: var(--text2); }
  .riepilogo { margin: 4px 0 0; white-space: pre-wrap; overflow-wrap: anywhere; }
  p { margin: 0; }
  .piccolo { font-size: 12px; }
  h3 { margin: 0; font-size: 12.5px; font-weight: 600; }
  .fase { display: grid; gap: 6px; }
  .testa-fase { display: flex; align-items: baseline; gap: 10px; }
  .dettaglio-fase { white-space: pre-wrap; overflow-wrap: anywhere; }
  .agenti { display: grid; padding: 2px 0; border: 1px solid var(--line); border-radius: 6px; background: var(--panel); }
  .agente { display: grid; padding: 0 10px 2px; }
  .agente + .agente { border-top: 1px solid var(--line); }
  .riga-agente { display: grid; grid-template-columns: 8px minmax(0, 1fr) auto auto auto 12px; align-items: center; gap: 10px; min-height: 30px; padding: 0; border: 0; background: none; color: inherit; font: inherit; font-size: 12.5px; text-align: left; cursor: pointer; }
  .riga-agente:disabled { cursor: default; }
  .riga-agente:not(:disabled):hover .etichetta { text-decoration: underline; }
  .etichetta { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .modello { padding: 0 6px; border: 1px solid var(--line); border-radius: 4px; font-size: 11px; line-height: 16px; color: var(--text2); white-space: nowrap; }
  .adesso, .conti { font-size: 12px; color: var(--text2); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .entra { display: inline-grid; place-items: center; width: 12px; color: var(--text2); transform: rotate(-90deg); }
  .punto { width: 6px; height: 6px; border-radius: 50%; background: var(--text2); }
  .finito .punto { background: var(--green); }
  .fallito .punto { background: var(--red); }
  .in-coda .punto { background: transparent; box-shadow: inset 0 0 0 1px var(--text2); }
  .in-corso .punto { background: var(--claude); animation: pulsa 1.2s ease-in-out infinite; }
  @keyframes pulsa { 50% { opacity: .3; } }
  @media (prefers-reduced-motion: reduce) { .in-corso .punto { animation: none; } }
  .piu { justify-self: start; padding: 0 0 4px 18px; border: 0; background: none; color: var(--blue); font-size: 12px; cursor: pointer; }
  .piu:hover { text-decoration: underline; }
  section > .piu { padding-left: 0; }
  .blocco { display: grid; gap: 2px; margin: 0 0 6px 18px; }
  .lato { font-size: 11px; color: var(--text2); }
  pre { margin: 0; padding: 7px 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); font: 12px/18px var(--mono); white-space: pre-wrap; overflow-wrap: anywhere; max-height: 320px; overflow: auto; user-select: text; }
  .log { margin-top: 6px; }
  .risultato { margin-top: 6px; }
  .risultato.stretto { max-height: 300px; }
</style>
