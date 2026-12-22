<script lang="ts">
  import { untrack } from 'svelte';
  import type { RifAgenteChatDto, VoceChatDto } from '../../../presentation/contracts/api';
  import { t } from '../../i18n.svelte';
  import Icona from '../Icona.svelte';
  import TestoChat from './TestoChat.svelte';
  import { rispostaInMarkdown } from '../../chatScrittura';
  import DettaglioChat from './DettaglioChat.svelte';
  import AttivitaChat from './AttivitaChat.svelte';
  import TestoConLink from '../TestoConLink.svelte';

  /**
   * Una voce della conversazione. Ciò che scrivi tu sta in un riquadro; ciò che fa Claude (testo, strumenti, domande, piani)
   * è una fila di passi con un segno a sinistra, e il colore del segno dice com'è andato il passo.
   * Le richieste che aspettano una risposta non passano di qui: stanno sopra il campo dove si scrive.
   */
  let { voce, cartella = '', apri, apriWorkflow, breve = false, sospeso = false, essenziale = false, uscitaSfondo }: {
    /** Apre la pagina di un workflow (fasi, agenti, registro, risultato). */
    apriWorkflow?: (idStrumento: string, idCorsa: string, nome: string) => void;
    voce: VoceChatDto;
    /** La cartella della sessione: i percorsi lì dentro si dicono da lì in giù. */
    cartella?: string;
    /** Entra nei passi di un subagent o di un agente di workflow. */
    apri?: (rif: RifAgenteChatDto, titolo: string, workflow: string) => void;
    /** Dentro un agente il primo messaggio è il compito che ha ricevuto: se è lungo se ne vede l'inizio. */
    breve?: boolean;
    /** Lo strumento aspetta il tuo permesso: ciò che farebbe lo mostra la richiesta, qui resta la riga sola, come nella CLI. */
    sospeso?: boolean;
    /** Vista essenziale: il testo di Claude senza segno a lato, e gli strumenti chiusi finché non li si apre. */
    essenziale?: boolean;
    /** La fine di ciò che ha scritto un comando lasciato in background; null se non si trova più. */
    uscitaSfondo?: (idComando: string) => Promise<string | null>;
  } = $props();

  const piatto = (p: string) => p.replace(/\\/g, '/').toLowerCase();
  function daCartella(testo: string): string {
    const base = piatto(cartella).replace(/\/+$/, '');
    return base && piatto(testo).startsWith(base + '/') ? testo.slice(base.length + 1) : testo;
  }

  // Comandi, modifiche e file scritti si vedono subito; gli altri strumenti dicono cosa fanno in una riga e si aprono a richiesta.
  let aperto = $state(untrack(() => !essenziale && voce.tipo === 'strumento' && voce.dettaglio.tipo !== 'json'));
  const mostra = $derived(aperto && !sospeso);
  let tutto = $state(false);
  const lunga = (s: string) => s.length > 700 || s.split('\n').length > 7;
  /** Ciò che risponde un comando può essere un elenco intero (/context): oltre una schermata se ne vede l'inizio. */
  const lungaRisposta = (s: string) => s.length > 2400 || s.split('\n').length > 24;
  // Un subagent o un workflow hanno il loro stato: lo strumento che li lancia può aver finito mentre loro lavorano ancora.
  // Lo stesso vale per un comando lasciato in background: lo strumento ha risposto subito, il comando gira ancora.
  const lungo = $derived(voce.tipo !== 'strumento' ? undefined : voce.attivita?.stato ?? voce.sfondo?.stato);
  const passo = $derived(voce.tipo !== 'strumento' ? '' : !lungo ? voce.stato : lungo === 'finito' ? 'ok' : lungo === 'fallito' ? 'errore' : lungo);
  const descrizione = $derived(voce.tipo === 'strumento' && voce.dettaglio.tipo === 'comando' ? voce.dettaglio.descrizione : '');

  // Ciò che un comando in background sta scrivendo si legge a richiesta, e si rilegge ogni tanto finché gira (una volta ancora quando finisce).
  const idSfondo = $derived(voce.tipo === 'strumento' ? voce.sfondo?.id ?? '' : '');
  const statoSfondo = $derived(voce.tipo === 'strumento' ? voce.sfondo?.stato : undefined);
  let vediSfondo = $state(false);
  let scrittoSfondo = $state<string | null | undefined>(undefined);
  $effect(() => {
    const id = idSfondo, leggi = uscitaSfondo;
    if (!id || !vediSfondo || !leggi) return;
    let vivo = true;
    const una = () => void leggi(id).then((u) => { if (vivo) scrittoSfondo = u?.replace(/^(\s*\n)+/, '') ?? u; });
    una();
    const tic = statoSfondo === 'in-corso' ? setInterval(una, 2000) : undefined;
    return () => { vivo = false; clearInterval(tic); };
  });
</script>

{#if voce.tipo === 'utente'}
  <div class="utente" class:stretta={breve && !tutto && lunga(voce.testo)}>
    {#if voce.immagini?.length}
      <div class="figure">
        {#each voce.immagini as src, i (i)}
          {#if src}<img src={src} alt={t('chat:allegati.figura', { numero: i + 1 })} />
          {:else}<span class="figura-persa" role="img" aria-label={t('chat:allegati.figuraPersa')} title={t('chat:allegati.figuraPersa')}><Icona nome="file" dim={16} /></span>{/if}
        {/each}
      </div>
    {/if}
    {#if voce.testo}<div class="detto">{voce.testo}</div>{/if}
  </div>
  {#if breve && lunga(voce.testo)}<button class="piu sotto" onclick={() => (tutto = !tutto)}>{tutto ? t('chat:mostraMeno') : t('chat:mostraTutto')}</button>{/if}
{:else if voce.tipo === 'assistente' && essenziale}
  <TestoChat testo={voce.testo} concluso={!voce.inCorso} />
{:else if voce.tipo === 'assistente'}
  <div class="passo"><span class="segno" aria-hidden="true"></span><div class="corpo"><TestoChat testo={voce.testo} concluso={!voce.inCorso} /></div></div>
{:else if voce.tipo === 'comando'}
  <div class="passo locale"><span class="segno" aria-hidden="true"></span><div class="corpo"><div class="di-claude-code" class:stretta={!tutto && lungaRisposta(voce.testo)} role="group" aria-label={t('chat:comandi.risposta')}>{#if rispostaInMarkdown(voce.testo)}<TestoChat testo={voce.testo} />{:else}<pre class="da-terminale">{voce.testo}</pre>{/if}</div>{#if lungaRisposta(voce.testo)}<button class="piu" onclick={() => (tutto = !tutto)}>{tutto ? t('chat:mostraMeno') : t('chat:mostraTutto')}</button>{/if}</div></div>
{:else if voce.tipo === 'strumento'}
  <div class="passo {passo}">
    <span class="segno" aria-hidden="true"></span>
    <div class="corpo">
      {#if voce.attivita}<AttivitaChat {voce} attivita={voce.attivita} {apri} {apriWorkflow} />{:else}
      <button class="testa" aria-expanded={mostra} title={t('chat:strumento.dettagli', { nome: voce.nome })} onclick={() => (aperto = !aperto)}>
        <span class="nome">{voce.nome}</span>
        {#if descrizione}<span class="sintesi">{descrizione}</span>
        {:else if !mostra || voce.dettaglio.tipo !== 'comando'}<span class="sintesi mono" title={voce.sintesi}>{daCartella(voce.sintesi)}</span>{/if}
        {#if voce.sfondo}<span class="esito">{t('chat:sfondo.stato.' + voce.sfondo.stato)}</span>
        {:else if voce.stato !== 'ok'}<span class="esito">{t('chat:strumento.' + (voce.stato === 'in-corso' ? 'inCorso' : voce.stato))}</span>{/if}
      </button>
      {#if mostra}
        {#if voce.dettaglio.tipo === 'comando'}
          <div class="scatola">
            <div class="io"><span class="lato">{t('chat:strumento.ingresso')}</span><pre>{voce.dettaglio.comando}</pre></div>
            {#if voce.sfondo}
              {#if uscitaSfondo}
                <div class="io"><span class="lato">{t('chat:strumento.uscita')}</span>
                  {#if !vediSfondo}<button class="piu in-riga" onclick={() => (vediSfondo = true)}>{t('chat:sfondo.mostraUscita')}</button>
                  {:else if scrittoSfondo === undefined}<span class="niente">{t('chat:sfondo.leggo')}</span>
                  {:else if scrittoSfondo === null}<span class="niente">{t('chat:sfondo.persa')}</span>
                  {:else if !scrittoSfondo.trim()}<span class="niente">{t('chat:sfondo.nessunaUscita')}</span>
                  {:else}<pre><TestoConLink testo={scrittoSfondo} /></pre>{/if}
                </div>
              {/if}
            {:else if voce.stato !== 'in-corso' && (voce.uscita || voce.stato !== 'fermato')}
              <div class="io"><span class="lato">{t('chat:strumento.uscita')}</span>{#if voce.uscita}<pre class:stretta={!tutto && lunga(voce.uscita)}><TestoConLink testo={voce.uscita} /></pre>{:else}<span class="niente">{t('chat:strumento.nessunRisultato')}</span>{/if}</div>
            {/if}
          </div>
          {#if lunga(voce.uscita)}<button class="piu" onclick={() => (tutto = !tutto)}>{tutto ? t('chat:mostraMeno') : t('chat:mostraTutto')}</button>{/if}
        {:else}
          <DettaglioChat dettaglio={voce.dettaglio} conFile={false} />
          {#if voce.uscita && (voce.dettaglio.tipo === 'json' || voce.stato === 'errore')}
            <pre class="uscita" class:stretta={!tutto && lunga(voce.uscita)}><TestoConLink testo={voce.uscita} /></pre>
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
  {@const quieto = voce.codice === 'interrotto' || voce.codice === 'compattata'}
  <div class="avviso" class:rosso={!quieto} role={quieto ? undefined : 'alert'}>{t('chat:avviso.' + (voce.codice === 'compattata' && voce.dettaglio ? 'compattataDa' : voce.codice), { dettaglio: voce.dettaglio })}</div>
{/if}

<style>
  .utente { align-self: flex-end; display: grid; gap: 7px; max-width: min(100%, 82cqw); margin-bottom: 6px; padding: 9px 14px; border-radius: 8px; background: var(--panel); font-size: 14px; line-height: 1.5; overflow-wrap: anywhere; user-select: text; }
  .detto { white-space: pre-wrap; }
  /* Le immagini che hai allegato, in piccolo: ciò che Claude ha ricevuto insieme al testo. */
  .figure { display: flex; flex-wrap: wrap; gap: 6px; padding-top: 2px; }
  .figure img { display: block; max-width: min(240px, 100%); max-height: 150px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); }
  .figura-persa { display: grid; place-items: center; width: 56px; height: 56px; border: 1px dashed var(--ctl); border-radius: 6px; color: var(--text2); }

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
  /* Ciò che risponde Claude Code a un comando: non è il modello a parlare, e il segno (quadro, vuoto) lo dice. */
  .passo.locale .segno { border: 1.5px solid var(--text2); border-radius: 2px; background: none; }
  .da-terminale { margin: 0; font: 12px/1.55 var(--mono); white-space: pre-wrap; overflow-wrap: anywhere; }
  .di-claude-code { padding: 8px 12px; border: 1px solid var(--line); border-radius: 6px; background: var(--panel); overflow-x: auto; }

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
  .lato { padding: 6px 0 6px 10px; font-size: 12px; color: var(--text2); user-select: none; }
  .io pre { margin: 0; padding: 6px 10px 6px 0; max-height: 320px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; font: inherit; }
  .niente { padding: 6px 10px 6px 0; color: var(--text2); font-family: var(--ui); }
  .uscita { margin: 6px 0 0; padding: 7px 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--panel); font: 12px/18px var(--mono); max-height: 320px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; }
  .io pre.stretta, .uscita.stretta, .utente.stretta { max-height: 114px; overflow: hidden; mask-image: linear-gradient(#000 65%, transparent); }
  .piu { margin-top: 2px; padding: 2px 0; border: 0; background: none; color: var(--blue); font-size: 12px; cursor: pointer; }
  .piu:hover { text-decoration: underline; }
  .piu.sotto { align-self: flex-end; margin-top: -8px; }
  .piu.in-riga { justify-self: start; margin: 0; padding: 6px 10px 6px 0; font-family: var(--ui); }

  .scambio { display: grid; gap: 2px; padding-top: 2px; }
  .quesito { font-weight: 600; }
  .risposta { color: var(--text2); }
  .nota { font-size: 12px; color: var(--text2); font-style: italic; }
  .testa-piano { display: flex; align-items: baseline; gap: 8px; padding: 2px 0; }
  .foglio { margin-top: 4px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 6px; background: var(--panel); }
  .foglio.stretta { max-height: 150px; overflow: hidden; mask-image: linear-gradient(#000 65%, transparent); }
  .di-claude-code.stretta { max-height: 300px; overflow: hidden; mask-image: linear-gradient(#000 70%, transparent); }

  .avviso { padding-left: 20px; font-size: 12px; color: var(--text2); font-style: italic; }
  .avviso.rosso { color: var(--red); font-style: normal; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; }
</style>
