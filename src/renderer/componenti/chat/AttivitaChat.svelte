<script lang="ts">
  import type { AgenteWorkflowChatDto, AttivitaChatDto, RifAgenteChatDto, VoceChatDto } from '../../../presentation/contracts/api';
  import { t } from '../../i18n.svelte';
  import { token } from '../../formati';
  import Icona from '../Icona.svelte';
  import DettaglioChat from './DettaglioChat.svelte';

  /**
   * Il lavoro che Claude affida ad altri, come lo racconta la CLI: chi lavora e a cosa, a che punto è, quanto ha consumato.
   * Di un subagent si aprono i passi; di un workflow si vedono gli agenti, fase per fase, e si entra in ciascuno.
   */
  let { voce, attivita, apri, apriWorkflow }: {
    /** Apre la pagina del workflow. */
    apriWorkflow?: (idStrumento: string, idCorsa: string, nome: string) => void;
    voce: Extract<VoceChatDto, { tipo: 'strumento' }>;
    attivita: AttivitaChatDto;
    /** Entra nei passi di un agente. workflow: il nome del workflow di cui fa parte; vuoto per un subagent. */
    apri?: (rif: RifAgenteChatDto, titolo: string, workflow: string) => void;
  } = $props();

  let chiusi = $state(false);
  let conScript = $state(false);

  const durata = (ms: number) => { const s = Math.round(ms / 1000); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + (s % 60) + ' s'; };
  const conti = (strumenti: number, tok: number, ms: number, agenti = 0) => [
    agenti ? t('chat:attivita.agenti', { count: agenti }) : '',
    strumenti ? t('chat:attivita.strumenti', { count: strumenti }) : '',
    tok ? t('chat:attivita.token', { token: token(tok) }) : '',
    ms >= 1000 ? durata(ms) : '',
  ].filter(Boolean).join(' · ');

  const eWorkflow = $derived(attivita.tipo === 'workflow');
  const nome = $derived(eWorkflow ? attivita.nome || voce.nome : attivita.descrizione || attivita.nome || voce.nome);
  const totale = $derived(conti(attivita.strumenti, attivita.token, attivita.durataMs, eWorkflow ? attivita.agenti.length : 0));
  // «In background» da quando è partito davvero: prima (per esempio mentre aspetta il permesso) è solo in corso.
  const esito = $derived(attivita.stato === 'finito' ? '' : attivita.stato === 'in-corso' && attivita.inSfondo && voce.stato !== 'in-corso' ? t('chat:attivita.inSfondo') : t('chat:attivita.stato.' + attivita.stato));
  /** Gli agenti di un workflow, fase per fase, nell'ordine in cui le fasi compaiono. */
  const fasi = $derived.by(() => {
    const per = new Map<string, AgenteWorkflowChatDto[]>();
    for (const a of attivita.agenti) per.set(a.fase, [...(per.get(a.fase) ?? []), a]);
    return [...per.entries()].map(([titolo, agenti]) => ({ titolo, agenti }));
  });
  const nomeAgente = (a: AgenteWorkflowChatDto) => a.etichetta || t('chat:attivita.agente', { numero: a.indice });
</script>

<div class="testa">
  {#if eWorkflow}
    <button class="titolo" aria-expanded={!chiusi} title={t('chat:attivita.agentiAiuto', { nome })} onclick={() => (chiusi = !chiusi)}>
      <span class="nome">{voce.nome}</span>{#if attivita.nome}<span class="tipo">{attivita.nome}</span>{/if}<span class="sintesi">{attivita.descrizione}</span>
    </button>
  {:else}
    <button class="titolo" disabled={!apri} title={apri ? t('chat:attivita.apri', { nome }) : undefined} onclick={() => apri?.({ idStrumento: voce.id, idAgente: attivita.rif, idCorsa: '' }, nome, '')}>
      <span class="nome">{voce.nome}</span>{#if attivita.nome}<span class="tipo">{attivita.nome}</span>{/if}<span class="sintesi">{attivita.descrizione}</span>
      {#if apri}<span class="entra" aria-hidden="true"><Icona nome="freccia" dim={12} /></span>{/if}
    </button>
  {/if}
  {#if eWorkflow && apriWorkflow && attivita.rif}<button class="dettagli" title={t('chat:workflow.apriAiuto', { nome })} onclick={() => apriWorkflow(voce.id, attivita.rif, nome)}>{t('chat:workflow.apri')}<span class="entra" aria-hidden="true"><Icona nome="freccia" dim={12} /></span></button>{/if}
  {#if esito}<span class="esito">{esito}</span>{/if}
</div>
<div class="ramo">
  <span class="gancio" aria-hidden="true">⎿</span>
  {#if attivita.stato === 'in-corso'}
    <span class="ora">{attivita.ora || t('chat:attivita.avvio')}</span>{#if totale}<span class="conti">· {totale}</span>{/if}
  {:else}
    <span class="ora">{t('chat:attivita.fine.' + attivita.stato)}</span>{#if totale}<span class="conti">({totale})</span>{/if}
  {/if}
</div>
{#if eWorkflow && !chiusi && attivita.agenti.length}
  <div class="agenti">
    {#each fasi as f (f.titolo)}
      {#if f.titolo}<div class="fase">{f.titolo}</div>{/if}
      {#each f.agenti as a (a.indice)}
        <button class="agente {a.stato}" disabled={!apri || !a.id} title={a.compito || undefined} aria-label={apri && a.id ? t('chat:attivita.apri', { nome: nomeAgente(a) }) : undefined}
          onclick={() => apri?.({ idStrumento: voce.id, idAgente: a.id, idCorsa: attivita.rif }, nomeAgente(a), attivita.nome || voce.nome)}>
          <span class="punto" aria-hidden="true"></span>
          <span class="etichetta">{nomeAgente(a)}</span>
          <span class="adesso">{a.stato === 'in-corso' ? a.ultimoStrumento : a.stato === 'finito' ? '' : t('chat:attivita.stato.' + a.stato)}</span>
          <span class="conti">{conti(a.strumenti, a.token, a.durataMs)}</span>
          <span class="entra" aria-hidden="true">{#if apri && a.id}<Icona nome="freccia" dim={12} />{/if}</span>
        </button>
      {/each}
    {/each}
  </div>
{/if}
{#if eWorkflow && voce.dettaglio.tipo === 'file'}
  <button class="piu" aria-expanded={conScript} onclick={() => (conScript = !conScript)}>{conScript ? t('chat:attivita.nascondiScript') : t('chat:attivita.mostraScript')}</button>
  {#if conScript}<DettaglioChat dettaglio={voce.dettaglio} conFile={false} />{/if}
{/if}
{#if voce.stato === 'errore' && voce.uscita}<pre class="errore">{voce.uscita}</pre>{/if}

<style>
  .testa { display: flex; align-items: baseline; gap: 8px; min-width: 0; line-height: 19px; }
  .titolo { display: flex; align-items: baseline; gap: 8px; flex: 0 1 auto; min-width: 0; padding: 2px 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .titolo:disabled { cursor: default; }
  .titolo:not(:disabled):hover .nome { text-decoration: underline; }
  .nome { flex: none; font-weight: 600; }
  .tipo { flex: none; max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 6px; border: 1px solid var(--line); border-radius: 4px; font-size: 11.5px; line-height: 16px; color: var(--text2); }
  .sintesi { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text2); }
  .entra { flex: none; display: inline-grid; place-items: center; width: 12px; align-self: center; color: var(--text2); transform: rotate(-90deg); }
  .dettagli { flex: none; display: inline-flex; align-items: center; gap: 4px; padding: 0 2px; border: 0; background: none; color: var(--blue); font: inherit; font-size: 12px; cursor: pointer; }
  .dettagli:hover { text-decoration: underline; }
  .esito { flex: none; margin-left: auto; font-size: 12px; color: var(--text2); }

  /* Sotto il titolo, il ramo della CLI: cosa sta facendo adesso, o com'è finita. */
  .ramo { display: flex; align-items: baseline; gap: 6px; min-width: 0; font-size: 12px; line-height: 18px; color: var(--text2); }
  .gancio { flex: none; font-family: var(--mono); }
  .ora { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .conti { flex: none; font-variant-numeric: tabular-nums; white-space: nowrap; }

  .agenti { display: grid; margin-top: 4px; padding: 2px 0; border: 1px solid var(--line); border-radius: 6px; background: var(--panel); }
  .fase { padding: 6px 10px 2px; font-size: 11.5px; color: var(--text2); }
  .agente { display: grid; grid-template-columns: 8px minmax(0, 1fr) auto auto 12px; align-items: center; gap: 8px; min-height: 26px; padding: 3px 10px; border: 0; background: none; color: inherit; font: inherit; font-size: 12.5px; text-align: left; cursor: pointer; }
  .agente:not(:disabled):hover { background: var(--hover); }
  .agente:disabled { cursor: default; }
  .etichetta { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .adesso { font-size: 12px; color: var(--text2); white-space: nowrap; }
  .agente .conti { font-size: 12px; color: var(--text2); }
  .punto { width: 6px; height: 6px; border-radius: 50%; background: var(--text2); }
  .finito .punto { background: var(--green); }
  .fallito .punto { background: var(--red); }
  .in-coda .punto { background: transparent; box-shadow: inset 0 0 0 1px var(--text2); }
  .in-corso .punto { background: var(--claude); animation: pulsa 1.2s ease-in-out infinite; }
  @keyframes pulsa { 50% { opacity: .3; } }
  @media (prefers-reduced-motion: reduce) { .in-corso .punto { animation: none; } }

  .piu { margin-top: 2px; padding: 2px 0; border: 0; background: none; color: var(--blue); font-size: 12px; cursor: pointer; }
  .piu:hover { text-decoration: underline; }
  .errore { margin: 6px 0 0; padding: 7px 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--panel); color: var(--red); font: 12px/18px var(--mono); max-height: 200px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; }
</style>
