<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import type { ChatMargineDto } from '../../../presentation/contracts/api';
  import { trascorso } from '../../formati';
  import { frecce } from '../../frecce';
  import { t } from '../../i18n.svelte';
  import { erroreMargine, prendiFuoco } from '../../margine.svelte';
  import { anteprima, nellOrdine, ordinate, statoDi } from '../../margineChat';
  import { ui } from '../../stato.svelte';

  /** Le chat a margine di una sessione, la più recente in cima: il titolo, quando, e che cosa ne è. */
  let { chat, etichetta, inRinomina, apri, menu, tasti, campoTitolo }: {
    chat: readonly ChatMargineDto[];
    etichetta: string;
    /** La chat di cui si sta scrivendo il titolo: al suo posto c'è campoTitolo. */
    inRinomina: string | null;
    apri: (c: ChatMargineDto) => void;
    menu: (e: MouseEvent, c: ChatMargineDto) => void;
    /** F2 rinomina, Canc elimina. */
    tasti: (e: KeyboardEvent, c: ChatMargineDto) => void;
    campoTitolo: Snippet<[ChatMargineDto]>;
  } = $props();
  let elenco = $state<HTMLUListElement>();
  // Mentre si rinomina o ci si muove con la tastiera l'ordine resta fermo: una riga che si sposta perde il fuoco, e il titolo a metà si salverebbe.
  let ordine: string[] = [];
  const righe = $derived.by(() => {
    const fermo = inRinomina !== null || !!elenco?.contains(document.activeElement);
    const l = fermo ? nellOrdine(chat, ordine) : ordinate(chat);
    ordine = l.map((c) => c.id);
    return l;
  });
  onMount(() => { if (prendiFuoco()) elenco?.querySelector<HTMLElement>('.riga')?.focus(); });
</script>

<ul aria-label={etichetta} bind:this={elenco} use:frecce={{ voci: '.riga' }}>
  {#each righe as c (c.id)}
    {@const stato = statoDi(c)}
    <li>
      {#if inRinomina === c.id}
        <div class="in-rinomina">{@render campoTitolo(c)}</div>
      {:else}
        <button class="riga" data-chat={c.id} title={c.titolo} onclick={() => apri(c)} oncontextmenu={(e) => menu(e, c)} onkeydown={(e) => tasti(e, c)}>
          <span class="segno {stato}" aria-hidden="true"></span>
          <span class="titolo" class:nuova={c.daLeggere}>{c.titolo}</span>
          <span class="quando">{c.aggiornataIl ? trascorso(c.aggiornataIl, ui.adesso) : ''}</span>
          <span class="sotto" class:errore={stato === 'errore'}>
            {#if stato === 'risponde'}{t('chat:margine.attesa')}{:else if stato === 'in-fila'}{t('chat:margine.inFila')}{:else if stato === 'errore'}{erroreMargine(c.domande.at(-1)!)}{:else}{anteprima(c)}{/if}
          </span>
          {#if stato === 'da-leggere'}<span class="visually-hidden">({t('chat:margine.daLeggere')})</span>{/if}
        </button>
      {/if}
    </li>
  {/each}
</ul>

<style>
  ul { flex: 1; min-height: 0; margin: 0; padding: 4px; overflow: auto; list-style: none; }
  .riga { position: relative; display: grid; grid-template-columns: 7px minmax(0, 1fr) auto; column-gap: 8px; row-gap: 1px; align-items: center; width: 100%; padding: 7px 8px; border: 0; border-radius: 6px; background: transparent; text-align: left; cursor: pointer; }
  .riga:hover { background: var(--hover); }
  .riga:focus-visible { outline: 1px solid var(--tab); outline-offset: -1px; }
  .titolo, .sotto { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .titolo.nuova { font-weight: 600; }
  .quando { color: var(--text2); font-size: 12px; }
  .sotto { grid-column: 2 / -1; min-height: 18px; color: var(--text2); font-size: 12px; }
  .sotto.errore { color: var(--red); }
  .segno { width: 7px; height: 7px; border-radius: 50%; }
  .segno.risponde { background: var(--claude); animation: pulsa 1.2s ease-in-out infinite; }
  .segno.in-fila { border: 1.5px solid var(--text2); }
  .segno.errore { background: var(--red); }
  .segno.da-leggere { background: var(--blue); }
  @keyframes pulsa { 50% { opacity: .3; } }
  @media (prefers-reduced-motion: reduce) { .segno.risponde { animation: none; } }
  .in-rinomina { padding: 5px 8px 5px 23px; }
  .visually-hidden { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; border: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
