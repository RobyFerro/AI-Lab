<script lang="ts">
  import type { EstensioneDto, RispostaIpc } from '../../presentation/contracts/api';
  import { caricaEstensioni, estensioni } from '../estensioni.svelte';
  import { t } from '../i18n.svelte';

  // Impostazioni › Estensioni: cosa c'è, cosa gira, cosa non va. Caricare da una cartella, accendere, spegnere,
  // togliere, ricaricare; e la conferma di fiducia prima che un'estensione esegua il suo codice.

  let errore = $state('');
  let occupato = $state(false);
  /** La cartella dell'estensione di cui si sta chiedendo la fiducia. */
  let fiducia = $state<string | null>(null);
  /** Le cartelle di cui è aperto il registro. */
  let registriAperti = $state<Record<string, boolean>>({});
  let registroProcesso = $state(false);

  $effect(() => { void caricaEstensioni(); });

  const senzaEstensioni = $derived(estensioni.elenco.some((e) => e.stato === 'senza-estensioni'));
  const righeDi = (id: string) => estensioni.registro.filter((r) => r.id === id);
  const ora = (iso: string) => new Date(iso).toLocaleTimeString();

  async function fai(azione: () => Promise<RispostaIpc<unknown>>): Promise<boolean> {
    occupato = true; errore = '';
    const r = await azione();
    occupato = false;
    if (!r.ok) { errore = r.errore.messaggio; return false; }
    await caricaEstensioni();
    return true;
  }

  async function caricaDaCartella() {
    const c = await window.ade.sistema.scegliCartella(t('estensioni:scegliCartella'));
    if (!c) return;
    occupato = true; errore = '';
    const r = await window.ade.estensioni.carica(c);
    occupato = false;
    if (!r.ok) { errore = r.errore.messaggio; return; }
    await caricaEstensioni();
    if (!r.valore.fidata) fiducia = r.valore.cartella;
  }

  async function fidati(e: EstensioneDto) {
    if (await fai(() => window.ade.estensioni.imposta(e.id, { fidata: true, accesa: true }))) fiducia = null;
  }
</script>

<p class="aiuto alto">{t('estensioni:pagina.aiuto')}</p>
<div class="azioni">
  <button class="btn" disabled={occupato} onclick={() => void caricaDaCartella()}>{t('estensioni:pagina.carica')}</button>
  <button class="btn" disabled={occupato} onclick={() => void fai(() => window.ade.estensioni.riavvia())} title={t('estensioni:pagina.ricaricaAiuto')}>{t('estensioni:pagina.ricarica')}</button>
</div>
{#if senzaEstensioni}<div class="banda" role="status">{t('estensioni:pagina.senzaEstensioni')}</div>{/if}
{#if errore}<p class="errore" role="alert">{errore}</p>{/if}

{#if !estensioni.elenco.length}
  <p class="secondario">{t('estensioni:pagina.nessuna')}</p>
{/if}

<ul class="elenco">
  {#each estensioni.elenco as e (e.cartella)}
    {@const righe = righeDi(e.id)}
    <li class="estensione">
      <div class="testa">
        <span class="nome">{e.nome}</span>
        {#if e.versione}<span class="secondario">{e.versione}</span>{/if}
        {#if e.origine === 'sviluppo'}<span class="targa">{t('estensioni:pagina.sviluppo')}</span>{/if}
        <span class="stato {e.stato}">{t(`estensioni:stato.${e.stato}`)}</span>
      </div>
      {#if e.descrizione}<p class="descrizione">{e.descrizione}</p>{/if}
      <p class="cartella secondario" title={e.cartella}>{e.cartella}</p>
      {#if e.problema}<p class="errore">{e.problema}</p>{/if}
      {#if e.erroreHost}<pre class="pila">{e.erroreHost}</pre>{/if}

      {#if fiducia === e.cartella}
        <div class="fiducia" role="alertdialog" aria-label={t('estensioni:fiducia.titolo', { nome: e.nome })}>
          <p><strong>{t('estensioni:fiducia.titolo', { nome: e.nome })}</strong></p>
          <p>{t('estensioni:fiducia.testo', { nome: e.nome })}</p>
          <div class="azioni">
            <button class="btn primario" disabled={occupato} onclick={() => void fidati(e)}>{t('estensioni:fiducia.conferma')}</button>
            <button class="btn" onclick={() => (fiducia = null)}>{t('estensioni:fiducia.annulla')}</button>
          </div>
        </div>
      {/if}

      <div class="azioni">
        {#if e.stato === 'da-confermare' && fiducia !== e.cartella}
          <button class="btn primario" disabled={occupato} onclick={() => (fiducia = e.cartella)}>{t('estensioni:pagina.attiva')}</button>
        {/if}
        {#if e.stato !== 'non-valida' && e.stato !== 'da-confermare'}
          <button class="btn" disabled={occupato} onclick={() => void fai(() => window.ade.estensioni.imposta(e.id, { accesa: !e.accesa }))}>{e.accesa ? t('estensioni:pagina.spegni') : t('estensioni:pagina.accendi')}</button>
        {/if}
        {#if e.origine === 'sviluppo'}
          <button class="btn" disabled={occupato} onclick={() => void fai(() => window.ade.estensioni.togli(e.cartella))} title={t('estensioni:pagina.togliAiuto')}>{t('estensioni:pagina.togli')}</button>
        {/if}
        {#if righe.length}
          <button class="link" onclick={() => (registriAperti[e.cartella] = !registriAperti[e.cartella])}>{registriAperti[e.cartella] ? t('estensioni:pagina.nascondiRegistro') : t('estensioni:pagina.registro', { count: righe.length })}</button>
        {/if}
      </div>
      {#if registriAperti[e.cartella] && righe.length}
        <pre class="registro">{#each righe as r, i (i)}<span class={r.livello}>{ora(r.ora)}  {r.testo}</span>{'\n'}{/each}</pre>
      {/if}
    </li>
  {/each}
</ul>

{#if righeDi('').length}
  <button class="link" onclick={() => (registroProcesso = !registroProcesso)}>{registroProcesso ? t('estensioni:pagina.nascondiRegistro') : t('estensioni:pagina.registroProcesso', { count: righeDi('').length })}</button>
  {#if registroProcesso}
    <pre class="registro">{#each righeDi('') as r, i (i)}<span class={r.livello}>{ora(r.ora)}  {r.testo}</span>{'\n'}{/each}</pre>
  {/if}
{/if}

<style>
  .link { border: 0; background: transparent; padding: 0; color: var(--blue); cursor: pointer; }
  .link:hover { text-decoration: underline; }
  .azioni { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 8px 0; }
  .elenco { list-style: none; margin: 12px 0 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
  .estensione { padding: 10px 12px; border: 1px solid var(--line); border-radius: 6px; }
  .testa { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
  .nome { font-weight: 600; }
  .targa { font-size: 12px; padding: 0 6px; border: 1px solid var(--ctl); border-radius: 4px; color: var(--text2); }
  .stato { margin-left: auto; font-size: 12px; color: var(--text2); }
  .stato.attiva { color: var(--green); }
  .stato.errore, .stato.non-valida { color: var(--red); }
  .stato.da-confermare { color: var(--orange); }
  .descrizione { margin: 4px 0 0; }
  .cartella { margin: 2px 0 0; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .errore { color: var(--red); margin: 6px 0 0; }
  .pila, .registro { margin: 6px 0 0; max-height: 180px; overflow: auto; padding: 6px 8px; border-radius: 4px; background: var(--bg); font-family: var(--mono); font-size: 12px; white-space: pre-wrap; overflow-wrap: anywhere; }
  .pila { color: var(--red); }
  .registro .errore { color: var(--red); }
  .registro .avviso { color: var(--orange); }
  .fiducia { margin: 8px 0 0; padding: 10px 12px; border: 1px solid var(--orange); border-radius: 6px; }
  .fiducia p { margin: 0 0 6px; }
  .banda { margin: 8px 0; padding: 6px 10px; border-left: 3px solid var(--orange); background: var(--raised); }
</style>
