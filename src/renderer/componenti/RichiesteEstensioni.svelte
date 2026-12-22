<script lang="ts">
  import Icona from './Icona.svelte';
  import { chiudiAvviso, estensioni, nomeEstensione, rispondi } from '../estensioni.svelte';
  import { t } from '../i18n.svelte';
  import type { RichiestaEstensioneDto } from '../../presentation/contracts/api';

  // Ciò che le estensioni chiedono all'utente: i messaggi in basso a destra, una scelta da elenco alla volta
  // in alto, con l'aspetto della palette. Chiudere senza scegliere risponde null.

  type Scelta = RichiestaEstensioneDto & { domanda: Extract<RichiestaEstensioneDto['domanda'], { tipo: 'scelta' }> };
  type Messaggio = RichiestaEstensioneDto & { domanda: Extract<RichiestaEstensioneDto['domanda'], { tipo: 'messaggio' }> };
  const scelta = $derived(estensioni.richieste.find((r): r is Scelta => r.domanda.tipo === 'scelta'));
  const messaggi = $derived(estensioni.richieste.filter((r): r is Messaggio => r.domanda.tipo === 'messaggio'));

  let filtro = $state('');
  let indice = $state(0);
  let campo = $state<HTMLInputElement>();
  const voci = $derived.by(() => {
    if (!scelta) return [];
    const q = filtro.trim().toLowerCase();
    const tutte = scelta.domanda.voci.map((v, i) => ({ ...v, i }));
    return q ? tutte.filter((v) => `${v.etichetta} ${v.descrizione} ${v.dettaglio}`.toLowerCase().includes(q)) : tutte;
  });
  $effect(() => { if (scelta) { filtro = ''; indice = 0; queueMicrotask(() => campo?.focus()); } });
  $effect(() => { void filtro; indice = 0; });

  function scegli(i: number | null) { if (scelta) rispondi(scelta.richiesta, i); }
  function tasto(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); scegli(null); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); indice = Math.min(voci.length - 1, indice + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); indice = Math.max(0, indice - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); const v = voci[indice]; if (v) scegli(v.i); }
  }
</script>

{#if scelta}
  <div class="velo" role="presentation" onclick={() => scegli(null)}></div>
  <div class="scelta" role="dialog" aria-label={scelta.domanda.titolo || nomeEstensione(scelta.id)}>
    {#if scelta.domanda.titolo}<div class="titolo">{scelta.domanda.titolo}</div>{/if}
    <div class="campo"><Icona nome="cerca" /><input bind:this={campo} bind:value={filtro} onkeydown={tasto} placeholder={scelta.domanda.segnaposto || t('estensioni:scelta.segnaposto')} aria-label={t('estensioni:scelta.cerca')} role="combobox" aria-expanded="true" aria-controls="scelta-estensione" /></div>
    <ul id="scelta-estensione" role="listbox">
      {#each voci as v, k (v.i)}
        <li role="option" aria-selected={k === indice}>
          <button class:sel={k === indice} onmouseenter={() => (indice = k)} onclick={() => scegli(v.i)}>
            <span class="riga"><span class="tronca">{v.etichetta}</span>{#if v.descrizione}<span class="secondario piccolo">{v.descrizione}</span>{/if}</span>
            {#if v.dettaglio}<span class="secondario piccolo tronca">{v.dettaglio}</span>{/if}
          </button>
        </li>
      {:else}
        <li class="secondario nulla">{t('estensioni:scelta.nessuna')}</li>
      {/each}
    </ul>
    <div class="piede secondario piccolo">{nomeEstensione(scelta.id)}</div>
  </div>
{/if}

{#if messaggi.length || estensioni.avvisi.length}
  <div class="pila" role="region" aria-label={t('estensioni:messaggi')}>
    {#each estensioni.avvisi as a (a.n)}
      <div class="messaggio errore" role="alert">
        <span class="segno" aria-hidden="true">!</span>
        <p>{a.testo}</p>
        <button class="chiudi" title={t('estensioni:chiudi')} aria-label={t('estensioni:chiudi')} onclick={() => chiudiAvviso(a.n)}>×</button>
      </div>
    {/each}
    {#each messaggi as m (m.richiesta)}
      <div class="messaggio {m.domanda.livello}" role={m.domanda.livello === 'info' ? 'status' : 'alert'}>
        <span class="segno" aria-hidden="true">{m.domanda.livello === 'info' ? 'i' : '!'}</span>
        <div class="corpo">
          <p>{m.domanda.testo}</p>
          <div class="fondo">
            <span class="secondario piccolo">{nomeEstensione(m.id)}</span>
            {#each m.domanda.scelte as s, k (s)}<button class="btn piccolo-btn" class:primario={k === 0} onclick={() => rispondi(m.richiesta, s)}>{s}</button>{/each}
          </div>
        </div>
        <button class="chiudi" title={t('estensioni:chiudi')} aria-label={t('estensioni:chiudi')} onclick={() => rispondi(m.richiesta, null)}>×</button>
      </div>
    {/each}
  </div>
{/if}

<style>
  .velo { position: fixed; inset: 0; z-index: 30; }
  .scelta { position: fixed; top: 44px; left: 50%; transform: translateX(-50%); z-index: 31; width: 560px; max-height: 60vh; display: flex; flex-direction: column; border: 1px solid var(--ctl); border-radius: 8px; background: var(--panel); box-shadow: var(--ombra); }
  .titolo { padding: 8px 12px 0; font-weight: 600; }
  .campo { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-bottom: 1px solid var(--line); color: var(--text2); }
  .campo input { flex: 1; border: 0; background: transparent; height: 24px; padding: 0; outline: none; }
  ul { list-style: none; margin: 0; padding: 4px; overflow: auto; }
  ul button { width: 100%; min-height: 28px; display: flex; flex-direction: column; justify-content: center; padding: 3px 8px; border: 0; border-radius: 4px; background: transparent; text-align: left; cursor: pointer; }
  ul button.sel { background: var(--sel); }
  .riga { display: flex; align-items: baseline; gap: 8px; min-width: 0; width: 100%; }
  .tronca { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .piccolo { font-size: 12px; }
  .nulla { padding: 6px 12px; }
  .piede { padding: 4px 12px 6px; border-top: 1px solid var(--line); }
  .pila { position: fixed; right: 12px; bottom: 36px; z-index: 29; display: flex; flex-direction: column; gap: 8px; width: 380px; }
  .messaggio { display: flex; align-items: flex-start; gap: 8px; padding: 10px 10px 10px 12px; border: 1px solid var(--ctl); border-radius: 6px; background: var(--panel); box-shadow: 0 6px 18px rgba(0,0,0,.45); }
  .messaggio.errore { border-left: 3px solid var(--red); }
  .messaggio.avviso { border-left: 3px solid var(--orange); }
  .messaggio.info { border-left: 3px solid var(--blue); }
  .messaggio p { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; flex: 1; }
  .corpo { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
  .fondo { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .fondo .secondario { margin-right: auto; }
  .segno { flex: none; width: 18px; height: 18px; border-radius: 50%; display: grid; place-items: center; font-size: 12px; font-weight: 700; color: var(--bg); background: var(--blue); }
  .errore .segno { background: var(--red); }
  .avviso .segno { background: var(--orange); }
  .chiudi { border: 0; background: transparent; color: var(--text2); cursor: pointer; font-size: 16px; line-height: 1; padding: 0 2px; }
  .piccolo-btn { height: 24px; padding: 0 10px; }
</style>
