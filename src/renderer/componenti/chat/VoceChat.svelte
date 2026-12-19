<script lang="ts">
  import { untrack } from 'svelte';
  import type { RifAgenteChatDto, VoceChatDto } from '../../../presentation/contracts/api';
  import { t } from '../../i18n.svelte';
  import TestoChat from './TestoChat.svelte';
  import DettaglioChat from './DettaglioChat.svelte';
  import AttivitaChat from './AttivitaChat.svelte';

  /**
   * Una voce della conversazione. Ciò che scrivi tu sta in un riquadro; ciò che fa Claude (testo, strumenti, domande, piani)
   * è una fila di passi con un segno a sinistra, e il colore del segno dice com'è andato il passo.
   * Le richieste che aspettano una risposta non passano di qui: stanno sopra il campo dove si scrive.
   */
  let { voce, cartella = '', apri, breve = false, sospeso = false }: {
    voce: VoceChatDto;
    /** La cartella della sessione: i percorsi lì dentro si dicono da lì in giù. */
    cartella?: string;
    /** Entra nei passi di un subagent o di un agente di workflow. */
    apri?: (rif: RifAgenteChatDto, titolo: string, workflow: string) => void;
    /** Dentro un agente il primo messaggio è il compito che ha ricevuto: se è lungo se ne vede l'inizio. */
    breve?: boolean;
    /** Lo strumento aspetta il tuo permesso: ciò che farebbe lo mostra la richiesta, qui resta la riga sola, come nella CLI. */
    sospeso?: boolean;
  } = $props();

  const piatto = (p: string) => p.replace(/\\/g, '/').toLowerCase();
  function daCartella(testo: string): string {
    const base = piatto(cartella).replace(/\/+$/, '');
    return base && piatto(testo).startsWith(base + '/') ? testo.slice(base.length + 1) : testo;
  }

  // Comandi, modifiche e file scritti si vedono subito; gli altri strumenti dicono cosa fanno in una riga e si aprono a richiesta.
  let aperto = $state(untrack(() => voce.tipo === 'strumento' && voce.dettaglio.tipo !== 'json'));
  const mostra = $derived(aperto && !sospeso);
  let tutto = $state(false);
  const lunga = (s: string) => s.length > 700 || s.split('\n').length > 7;
  // Un subagent o un workflow hanno il loro stato: lo strumento che li lancia può aver finito mentre loro lavorano ancora.
  const passo = $derived(voce.tipo !== 'strumento' ? '' : !voce.attivita ? voce.stato : voce.attivita.stato === 'finito' ? 'ok' : voce.attivita.stato === 'fallito' ? 'errore' : voce.attivita.stato);
  const descrizione = $derived(voce.tipo === 'strumento' && voce.dettaglio.tipo === 'comando' ? voce.dettaglio.descrizione : '');
</script>

{#if voce.tipo === 'utente'}
  <div class="utente" class:stretta={breve && !tutto && lunga(voce.testo)}>{voce.testo}</div>
  {#if breve && lunga(voce.testo)}<button class="piu sotto" onclick={() => (tutto = !tutto)}>{tutto ? t('chat:mostraMeno') : t('chat:mostraTutto')}</button>{/if}
{:else if voce.tipo === 'assistente'}
  <div class="passo"><span class="segno" aria-hidden="true"></span><div class="corpo"><TestoChat testo={voce.testo} concluso={!voce.inCorso} /></div></div>
{:else if voce.tipo === 'strumento'}
  <div class="passo {passo}">
    <span class="segno" aria-hidden="true"></span>
    <div class="corpo">
      {#if voce.attivita}<AttivitaChat {voce} attivita={voce.attivita} {apri} />{:else}
      <button class="testa" aria-expanded={mostra} title={t('chat:strumento.dettagli', { nome: voce.nome })} onclick={() => (aperto = !aperto)}>
        <span class="nome">{voce.nome}</span>
        {#if descrizione}<span class="sintesi">{descrizione}</span>
        {:else if !mostra || voce.dettaglio.tipo !== 'comando'}<span class="sintesi mono" title={voce.sintesi}>{daCartella(voce.sintesi)}</span>{/if}
        {#if voce.stato !== 'ok'}<span class="esito">{t('chat:strumento.' + (voce.stato === 'in-corso' ? 'inCorso' : voce.stato))}</span>{/if}
      </button>
      {#if mostra}
        {#if voce.dettaglio.tipo === 'comando'}
          <div class="scatola">
            <div class="io"><span class="lato">{t('chat:strumento.ingresso')}</span><pre>{voce.dettaglio.comando}</pre></div>
            {#if voce.stato !== 'in-corso' && (voce.uscita || voce.stato !== 'fermato')}
              <div class="io"><span class="lato">{t('chat:strumento.uscita')}</span>{#if voce.uscita}<pre class:stretta={!tutto && lunga(voce.uscita)}>{voce.uscita}</pre>{:else}<span class="niente">{t('chat:strumento.nessunRisultato')}</span>{/if}</div>
            {/if}
          </div>
          {#if lunga(voce.uscita)}<button class="piu" onclick={() => (tutto = !tutto)}>{tutto ? t('chat:mostraMeno') : t('chat:mostraTutto')}</button>{/if}
        {:else}
          <DettaglioChat dettaglio={voce.dettaglio} conFile={false} />
          {#if voce.uscita && (voce.dettaglio.tipo === 'json' || voce.stato === 'errore')}
            <pre class="uscita" class:stretta={!tutto && lunga(voce.uscita)}>{voce.uscita}</pre>
            {#if lunga(voce.uscita)}<button class="piu" onclick={() => (tutto = !tutto)}>{tutto ? t('chat:mostraMeno') : t('chat:mostraTutto')}</button>{/if}
          {/if}
        {/if}
      {/if}
      {/if}
    </div>
  </div>
{:else if voce.tipo === 'domanda'}
  <div class="passo">
    <span class="segno" aria-hidden="true"></span>
    <div class="corpo scambio">
      {#each voce.domande as d (d.domanda)}
        <div class="quesito">{d.domanda}</div>
        {#if voce.stato === 'risposta' && voce.risposte[d.domanda]}<div class="risposta">{t('chat:domanda.risposta', { risposta: voce.risposte[d.domanda] ?? '' })}</div>{/if}
      {/each}
      {#if voce.stato !== 'risposta'}<div class="nota">{t('chat:domanda.annullata')}</div>{/if}
    </div>
  </div>
{:else if voce.tipo === 'piano'}
  <div class="passo">
    <span class="segno" aria-hidden="true"></span>
    <div class="corpo">
      <div class="testa-piano"><span class="nome">{t('chat:piano.titolo')}</span><span class="esito {voce.stato}">{t('chat:piano.stati.' + (voce.stato === 'in-attesa' ? 'annullato' : voce.stato))}</span></div>
      <div class="foglio" class:stretta={!tutto}><TestoChat testo={voce.testo} /></div>
      <button class="piu" onclick={() => (tutto = !tutto)}>{tutto ? t('chat:mostraMeno') : t('chat:mostraTutto')}</button>
    </div>
  </div>
{:else if voce.tipo === 'avviso'}
  <div class="avviso" class:rosso={voce.codice !== 'interrotto'} role={voce.codice === 'interrotto' ? undefined : 'alert'}>{t('chat:avviso.' + voce.codice, { dettaglio: voce.dettaglio })}</div>
{/if}

<style>
  .utente { align-self: flex-start; max-width: 100%; margin-top: 8px; padding: 7px 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); font-size: 13.5px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; }

  /* La fila dei passi: il segno a sinistra, e un filo che lo lega al passo dopo. */
  .passo { position: relative; display: grid; grid-template-columns: 20px minmax(0, 1fr); }
  .segno { width: 7px; height: 7px; margin: 8px 0 0 2px; border-radius: 50%; background: var(--text2); }
  .passo:has(+ :global(.passo))::before { content: ''; position: absolute; left: 5px; top: 21px; bottom: -16px; width: 1px; background: var(--line); }
  .passo.ok .segno { background: var(--green); }
  .passo.errore .segno { background: var(--red); }
  .passo.in-corso .segno { background: var(--claude); animation: pulsa 1.2s ease-in-out infinite; }
  @keyframes pulsa { 50% { opacity: .3; } }
  @media (prefers-reduced-motion: reduce) { .passo.in-corso .segno { animation: none; } }
  .corpo { min-width: 0; }

  .testa { display: flex; align-items: baseline; gap: 8px; width: 100%; min-width: 0; padding: 2px 0; border: 0; background: none; cursor: pointer; text-align: left; line-height: 19px; }
  .testa:hover .nome { text-decoration: underline; }
  .nome { flex: none; font-weight: 600; }
  .sintesi { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text2); }
  .sintesi.mono { font-size: 12px; }
  .esito { flex: none; font-size: 12px; color: var(--text2); }
  .passo.errore .esito, .esito.respinto { color: var(--red); }
  .esito.approvato { color: var(--green); }

  /* Il comando e ciò che ha risposto, come nell'estensione: due righe con l'etichetta a sinistra. */
  .scatola { margin-top: 4px; border: 1px solid var(--line); border-radius: 6px; background: var(--panel); font: 12px/18px var(--mono); overflow: hidden; }
  .io { display: grid; grid-template-columns: 40px minmax(0, 1fr); }
  .io + .io { border-top: 1px solid var(--line); }
  .lato { padding: 6px 0 6px 10px; font-size: 11px; color: var(--text2); user-select: none; }
  .io pre { margin: 0; padding: 6px 10px 6px 0; max-height: 320px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; font: inherit; }
  .niente { padding: 6px 10px 6px 0; color: var(--text2); font-family: var(--ui); }
  .uscita { margin: 6px 0 0; padding: 7px 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--panel); font: 12px/18px var(--mono); max-height: 320px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; }
  .io pre.stretta, .uscita.stretta, .utente.stretta { max-height: 114px; overflow: hidden; mask-image: linear-gradient(#000 65%, transparent); }
  .piu { margin-top: 2px; padding: 2px 0; border: 0; background: none; color: var(--blue); font-size: 12px; cursor: pointer; }
  .piu:hover { text-decoration: underline; }
  .piu.sotto { align-self: flex-start; margin-top: -8px; }

  .scambio { display: grid; gap: 2px; padding-top: 2px; }
  .quesito { font-weight: 600; }
  .risposta { color: var(--text2); }
  .nota { font-size: 12px; color: var(--text2); font-style: italic; }
  .testa-piano { display: flex; align-items: baseline; gap: 8px; padding: 2px 0; }
  .foglio { margin-top: 4px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 6px; background: var(--panel); }
  .foglio.stretta { max-height: 150px; overflow: hidden; mask-image: linear-gradient(#000 65%, transparent); }

  .avviso { padding-left: 20px; font-size: 12px; color: var(--text2); font-style: italic; }
  .avviso.rosso { color: var(--red); font-style: normal; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; }
</style>
