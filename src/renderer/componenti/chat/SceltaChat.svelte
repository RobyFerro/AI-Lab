<script module lang="ts">
  export interface OpzioneScelta { readonly valore: string; readonly nome: string; /** Una riga in più, in piccolo. */ readonly nota?: string; /** Comincia un gruppo: una linea la separa da ciò che precede. */ readonly separa?: boolean }
</script>

<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import Icona from '../Icona.svelte';

  /**
   * Una scelta a comparsa della chat (modalità, modello, effort): il tasto dice cosa c'è ora, l'elenco si apre sopra di lui.
   * Con la tastiera: Invio o freccia per aprire, frecce per muoversi, Invio per scegliere, Esc per lasciare com'è.
   */
  let { etichetta, valore, opzioni, scegli, nota = '', aDestra = false, children }: {
    /** Che cosa si sceglie: lo dice a chi non vede e a chi ci passa sopra. */
    etichetta: string;
    valore: string;
    opzioni: readonly OpzioneScelta[];
    scegli: (valore: string) => void;
    /** Una riga in fondo all'elenco: fin dove vale la scelta. */
    nota?: string;
    /** L'elenco si allinea al bordo destro del tasto: per i tasti che stanno a destra. */
    aDestra?: boolean;
    children: Snippet;
  } = $props();

  const uid = $props.id();
  let aperto = $state(false);
  let attiva = $state(0);
  let radice = $state<HTMLSpanElement>();
  let tasto = $state<HTMLButtonElement>();
  let elenco = $state<HTMLDivElement>();

  async function apri() {
    aperto = true;
    attiva = Math.max(0, opzioni.findIndex((o) => o.valore === valore));
    await tick();
    elenco?.focus();
    mostraAttiva();
  }
  function chiudi(fuoco = true) {
    if (!aperto) return;
    aperto = false;
    if (fuoco) tasto?.focus();
  }
  function prendi(o: OpzioneScelta) {
    chiudi();
    if (o.valore !== valore) scegli(o.valore);
  }
  function mostraAttiva() {
    void tick().then(() => elenco?.querySelector('.attiva')?.scrollIntoView({ block: 'nearest' }));
  }
  function tasti(e: KeyboardEvent) {
    const n = opzioni.length;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); chiudi(); return; }
    if (e.key === 'Tab') { chiudi(); return; }
    if (!n) return;
    if (e.key === 'ArrowDown') attiva = (attiva + 1) % n;
    else if (e.key === 'ArrowUp') attiva = (attiva + n - 1) % n;
    else if (e.key === 'Home') attiva = 0;
    else if (e.key === 'End') attiva = n - 1;
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); const o = opzioni[attiva]; if (o) prendi(o); return; }
    else return;
    e.preventDefault();
    mostraAttiva();
  }
  function tastiTasto(e: KeyboardEvent) {
    if (!aperto && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); void apri(); }
  }
  /** Il fuoco è andato altrove (un clic fuori, Tab): l'elenco si chiude e resta tutto com'era. */
  function fuori(e: FocusEvent) {
    if (!(e.relatedTarget instanceof Node) || !radice?.contains(e.relatedTarget)) chiudi(false);
  }
</script>

<span class="scelta" bind:this={radice} onfocusout={fuori}>
  <button class="tasto" bind:this={tasto} aria-haspopup="listbox" aria-expanded={aperto} title={etichetta} onclick={() => (aperto ? chiudi() : void apri())} onkeydown={tastiTasto}>
    <span class="solo-voce">{etichetta}: </span>{@render children()}<span class="verso" class:su={aperto} aria-hidden="true"><Icona nome="freccia" dim={11} /></span>
  </button>
  {#if aperto}
    <!-- data-in-posto: l'elenco resta nella colonna della chat, non passa sotto il pannello del browser. -->
    <div class="elenco" class:destra={aDestra} data-in-posto role="listbox" tabindex="-1" aria-label={etichetta} aria-activedescendant="{uid}-{attiva}" bind:this={elenco} onkeydown={tasti}>
      {#each opzioni as o, i (o.valore)}
        {#if o.separa && i > 0}<div class="linea" role="separator"></div>{/if}
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <div id="{uid}-{i}" class="voce" class:attiva={i === attiva} role="option" tabindex="-1" aria-selected={o.valore === valore} onclick={() => prendi(o)} onpointermove={() => (attiva = i)}>
          <span class="spunta" aria-hidden="true">{#if o.valore === valore}✓{/if}</span>
          <span class="testo"><span class="nome">{o.nome}</span>{#if o.nota}<span class="nota">{o.nota}</span>{/if}</span>
        </div>
      {/each}
      {#if nota}<div class="piede-elenco">{nota}</div>{/if}
    </div>
  {/if}
</span>

<style>
  /* Il tasto sporge di 5px per lato: così il suo testo resta allineato a ciò che gli sta accanto. */
  .scelta { position: relative; display: inline-flex; min-width: 0; margin: 0 -5px; }
  .tasto { display: inline-flex; align-items: center; gap: 5px; min-width: 0; max-width: 100%; height: 22px; padding: 0 5px; border: 0; border-radius: 4px; background: none; color: inherit; font: inherit; white-space: nowrap; cursor: pointer; }
  .tasto:hover, .tasto[aria-expanded='true'] { background: var(--hover); color: var(--text); }
  /* Chi non vede sente che cosa si sceglie e che cosa c'è ora; chi vede ha il valore, e l'etichetta al passaggio. */
  .solo-voce { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .verso { display: grid; flex: none; opacity: .7; transition: transform .12s; }
  .verso.su { transform: rotate(180deg); }
  @media (prefers-reduced-motion: reduce) { .verso { transition: none; } }

  .elenco { position: absolute; left: 0; bottom: calc(100% + 6px); z-index: 6; width: max-content; min-width: 200px; max-width: min(380px, 80vw); max-height: min(340px, 50vh); overflow: auto; padding: 4px; border: 1px solid var(--ctl); border-radius: 8px; background: var(--panel); box-shadow: var(--ombra); color: var(--text); font-size: 13px; line-height: 18px; white-space: normal; outline: none; }
  .elenco.destra { left: auto; right: 0; }
  .voce { display: grid; grid-template-columns: 16px minmax(0, 1fr); gap: 4px; padding: 5px 10px 5px 6px; border-radius: 4px; cursor: pointer; }
  .voce.attiva { background: var(--sel); }
  .linea { height: 1px; margin: 4px 0; background: var(--line); }
  .spunta { color: var(--claude, var(--blue)); font-size: 12px; }
  .testo { display: grid; min-width: 0; }
  .nome { overflow-wrap: anywhere; }
  .nota { font-size: 12px; line-height: 16px; color: var(--text2); overflow-wrap: anywhere; }
  /* Fin dove vale la scelta resta in vista anche quando l'elenco scorre. */
  .piede-elenco { position: sticky; bottom: -4px; margin-top: 4px; padding: 6px 10px 7px 26px; border-top: 1px solid var(--line); background: var(--panel); font-size: 12px; line-height: 16px; color: var(--text2); }
</style>
