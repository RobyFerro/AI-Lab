<script lang="ts">
  import { onMount } from 'svelte';
  import type { RispostaChatDto, VoceChatDto } from '../../../presentation/contracts/api';
  import { t } from '../../i18n.svelte';
  import TestoChat from './TestoChat.svelte';
  import DettaglioChat from './DettaglioChat.svelte';

  /**
   * Ciò che Claude chiede e aspetta: un permesso, una domanda, l'approvazione di un piano.
   * Sta sopra il campo dove si scrive finché non rispondi. Le scelte hanno un numero: con la richiesta a fuoco basta il tasto.
   */
  let { voce, altre = 0, fuoco = false, rispondi }: {
    voce: Extract<VoceChatDto, { tipo: 'permesso' | 'domanda' | 'piano' }>;
    /** Quante altre richieste aspettano dopo questa. */
    altre?: number;
    /** Prende il fuoco quando compare (non se stai scrivendo: un tasto non deve diventare una risposta). */
    fuoco?: boolean;
    rispondi: (idVoce: string, r: RispostaChatDto) => void;
  } = $props();

  interface Scelta { testo: string; aiuto?: string; risposta: RispostaChatDto }

  /** Appena comparsa, la richiesta non ascolta i tasti delle scelte: chi stava per scrivere un messaggio non deve rispondere per sbaglio. */
  const TREGUA_MS = 600;
  const comparsa = Date.now();
  let radice = $state<HTMLDivElement>();
  let motivo = $state('');
  // Domande: la scelta per ciascuna (più etichette se è a scelta multipla) e il testo di «Altro».
  let scelte = $state<Record<string, string[]>>({});
  let altro = $state<Record<string, string>>({});

  // A chiedere può essere un agente che lavora per Claude: si dice quale, quando si sa.
  const chiede = $derived(voce.tipo !== 'permesso' ? '' : voce.chi === 'subagent' ? t('chat:permesso.titoloSubagent', { strumento: voce.strumento }) : voce.chi ? t('chat:permesso.titoloAgente', { chi: voce.chi, strumento: voce.strumento }) : t('chat:permesso.titolo', { strumento: voce.strumento }));
  const titolo = $derived(voce.tipo === 'permesso' ? chiede : voce.tipo === 'piano' ? t('chat:piano.titolo') : t('chat:domanda.titolo'));
  const pronte = $derived.by((): Scelta[] => {
    if (voce.tipo === 'permesso') {
      const lista: Scelta[] = [{ testo: t('chat:permesso.consenti'), risposta: { tipo: 'consenti' } }];
      if (voce.sempre) lista.push({ testo: t('chat:permesso.sempre.' + voce.sempre), aiuto: t('chat:permesso.sempreAiuto.' + voce.sempre), risposta: { tipo: 'consenti', sempre: true } });
      lista.push({ testo: t('chat:permesso.nega'), risposta: { tipo: 'nega' } });
      return lista;
    }
    if (voce.tipo === 'piano') return [{ testo: t('chat:piano.approva'), risposta: { tipo: 'consenti' } }, { testo: t('chat:piano.continua'), risposta: { tipo: 'nega' } }];
    return [];
  });

  function scegli(s: Scelta) {
    // «Rifiuta» porta con sé ciò che hai scritto per Claude, se c'è.
    rispondi(voce.id, s.risposta.tipo === 'nega' && motivo.trim() ? { tipo: 'nega', messaggio: motivo } : s.risposta);
  }
  function tasti(e: KeyboardEvent) {
    const dove = e.target as HTMLElement;
    if (dove.tagName === 'INPUT' || dove.tagName === 'TEXTAREA' || e.ctrlKey || e.altKey || e.metaKey) return;
    const s = pronte[Number(e.key) - 1];
    if (s && Date.now() - comparsa >= TREGUA_MS) { e.preventDefault(); scegli(s); }
  }

  function segna(domanda: string, etichetta: string, multipla: boolean) {
    const ora = scelte[domanda] ?? [];
    scelte[domanda] = multipla ? (ora.includes(etichetta) ? ora.filter((x) => x !== etichetta) : [...ora, etichetta]) : [etichetta];
    if (!multipla) altro[domanda] = '';
  }
  const rispostaDi = (domanda: string) => (altro[domanda]?.trim() ? altro[domanda]!.trim() : (scelte[domanda] ?? []).join(', '));
  const completa = $derived(voce.tipo === 'domanda' && voce.domande.every((d) => rispostaDi(d.domanda)));
  function inviaRisposte() {
    if (voce.tipo !== 'domanda' || !completa) return;
    rispondi(voce.id, { tipo: 'rispondi', risposte: Object.fromEntries(voce.domande.map((d) => [d.domanda, rispostaDi(d.domanda)])) });
  }

  onMount(() => { if (fuoco) radice?.focus(); });
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div class="richiesta" bind:this={radice} tabindex="-1" role="group" aria-label={titolo} onkeydown={tasti}>
  <div class="sopra">
  <div class="titolo">{titolo}</div>
  {#if voce.tipo === 'permesso'}
    {#if voce.descrizione && voce.descrizione !== voce.sintesi}<p class="secondario">{voce.descrizione}</p>{/if}
    <DettaglioChat dettaglio={voce.dettaglio} />
  {:else if voce.tipo === 'piano'}
    <div class="foglio"><TestoChat testo={voce.testo} /></div>
  {:else}
    {#each voce.domande as d (d.domanda)}
      <div class="domanda">
        {#if d.titolo}<span class="chip">{d.titolo}</span>{/if}
        <div class="quesito">{d.domanda}</div>
        <div class="opzioni" role={d.multipla ? 'group' : 'radiogroup'} aria-label={d.domanda}>
          {#each d.opzioni as o (o.etichetta)}
            <button class="opzione" role={d.multipla ? 'checkbox' : 'radio'} aria-checked={(scelte[d.domanda] ?? []).includes(o.etichetta) && !altro[d.domanda]?.trim()} onclick={() => segna(d.domanda, o.etichetta, d.multipla)}>
              <span class="forte">{o.etichetta}</span>{#if o.descrizione}<span class="secondario">{o.descrizione}</span>{/if}
            </button>
          {/each}
          <input type="text" placeholder={t('chat:domanda.altro')} aria-label={t('chat:domanda.altroEtichetta')} bind:value={altro[d.domanda]} onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); inviaRisposte(); } }} />
        </div>
      </div>
    {/each}
    <div class="scelte"><button class="btn primario" disabled={!completa} onclick={inviaRisposte}>{t('chat:domanda.rispondi')}</button></div>
  {/if}
  </div>
  {#if pronte.length || voce.tipo === 'permesso' || altre > 0}
  <div class="sotto">
  {#if pronte.length}
    <div class="scelte">
      {#each pronte as s, i (i)}
        <button class="scelta" title={s.aiuto} onclick={() => scegli(s)}><kbd aria-hidden="true">{i + 1}</kbd>{s.testo}</button>
      {/each}
    </div>
  {/if}
  {#if voce.tipo === 'permesso'}
    <input class="motivo" type="text" placeholder={t('chat:permesso.motivo')} aria-label={t('chat:permesso.motivo')} bind:value={motivo}
      onkeydown={(e) => { if (e.key === 'Enter' && motivo.trim()) { e.preventDefault(); rispondi(voce.id, { tipo: 'nega', messaggio: motivo }); } }} />
  {/if}
  {#if altre > 0}<p class="altre secondario">{t('chat:permesso.altre', { count: altre })}</p>{/if}
  </div>
  {/if}
</div>

<style>
  /* Ciò che Claude chiede scorre, le scelte restano sempre a portata: una modifica lunga non deve nascondere i pulsanti. */
  .sopra { display: grid; gap: 8px; min-height: 0; overflow: auto; }
  .sopra :global(.codice) { max-height: 30vh; }
  .sotto { flex: none; display: grid; gap: 8px; }
  .richiesta { display: flex; flex-direction: column; gap: 8px; max-height: 55vh; padding: 12px 14px; border: 1px solid var(--orange); border-radius: 8px; background: var(--panel); outline: none; }
  .richiesta:focus { box-shadow: 0 0 0 2px color-mix(in srgb, var(--orange) 30%, transparent); }
  .richiesta p { margin: 0; }
  .titolo { font-weight: 600; }
  .foglio { max-height: 36vh; overflow: auto; padding: 10px 12px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); }
  .scelte { display: flex; flex-wrap: wrap; gap: 8px; }
  .scelta { display: inline-flex; align-items: center; gap: 8px; height: 30px; padding: 0 12px 0 6px; border: 1px solid var(--ctl); border-radius: 6px; background: transparent; cursor: pointer; white-space: nowrap; }
  .scelta:hover { background: var(--hover); }
  .scelta:first-child { border-color: var(--btn); background: var(--btn); color: #fff; }
  .scelta:first-child:hover { background: var(--btn-sopra); }
  kbd { display: inline-grid; place-items: center; min-width: 18px; height: 18px; border-radius: 4px; background: rgba(255, 255, 255, .12); font: 12px/1 var(--mono); }
  .motivo { width: 100%; }
  .altre { font-size: 12px; }
  .domanda { display: grid; gap: 6px; justify-items: start; }
  .quesito { font-weight: 600; }
  .chip { font-size: 12px; padding: 1px 8px; border-radius: 4px; background: var(--sel); }
  .opzioni { display: grid; gap: 6px; width: 100%; }
  .opzione { display: grid; gap: 2px; padding: 7px 10px; border: 1px solid var(--ctl); border-radius: 6px; background: transparent; cursor: pointer; text-align: left; }
  .opzione:hover { background: var(--hover); }
  .opzione[aria-checked='true'] { border-color: var(--blue); background: var(--sel); }
  .opzioni input { width: 100%; }
  .forte { font-weight: 600; }
</style>
