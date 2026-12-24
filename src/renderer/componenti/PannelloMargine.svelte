<script lang="ts">
  import { tick } from 'svelte';
  import { MARGINE_CHAT, type ChatMargineDto } from '../../presentation/contracts/api';
  import { t } from '../i18n.svelte';
  import { chiediAMargine, margine, mostraMargine, vistaMargine } from '../margine.svelte';
  import { apriMenuContesto } from '../menuContesto.svelte';
  import { ordinate } from '../margineChat';
  import { misure } from '../misure.svelte';
  import { eViva, inChat, ui } from '../stato.svelte';
  import Icona from './Icona.svelte';
  import CampoMargine from './margine/CampoMargine.svelte';
  import ConversazioneMargine from './margine/ConversazioneMargine.svelte';
  import ElencoMargine from './margine/ElencoMargine.svelte';

  /**
   * Le chat a margine (/btw) della sessione che si sta guardando: Claude risponde guardando la conversazione, anche mentre lavora,
   * e né la domanda né la risposta entrano nella conversazione. Un elenco, e una chat per volta: il pannello è stretto.
   */
  const s = $derived(ui.sessioni.find((x) => x.id === ui.attiva));
  const attiva = $derived(!!s && inChat(s) && eViva(s));
  const elenco = $derived(s ? margine.di[s.id] : undefined);
  const vista = $derived(s ? vistaMargine(s.id) : null);
  const chat = $derived(vista?.tipo === 'chat' ? elenco?.find((c) => c.id === vista.id) : undefined);
  let pannello = $state<HTMLElement>();

  let rinomina = $state<{ readonly idSessione: string; readonly id: string; testo: string } | null>(null);
  const inizia = (c: ChatMargineDto) => { if (s) rinomina = { idSessione: s.id, id: c.id, testo: c.titolo }; };
  /** Il fuoco torna da dove si è partiti: la riga dell'elenco, o il titolo della chat aperta. */
  async function finisci(salva: boolean, conFuoco: boolean) {
    const r = rinomina;
    if (!r) return;
    rinomina = null;
    if (salva) window.ade.margine.rinomina(r.idSessione, r.id, r.testo);
    if (!conFuoco) return;
    await tick();
    pannello?.querySelector<HTMLElement>(`[data-chat="${CSS.escape(r.id)}"]`)?.focus();
  }
  function tastiTitolo(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); void finisci(true, true); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); void finisci(false, true); }
  }
  /** Il testo arriva nel campo subito dopo che è comparso: si seleziona allora. */
  const scelto = (el: HTMLInputElement) => { void tick().then(() => { el.focus(); el.select(); }); };

  function elimina(c: ChatMargineDto) {
    const id = s?.id;
    if (!id) return;
    ui.dialogo = {
      tipo: 'conferma', titolo: t('chat:margine.eliminaTitolo'), testo: t('chat:margine.eliminaTesto', { titolo: c.titolo }), pulsante: t('chat:margine.elimina'),
      conferma: async () => {
        // Il fuoco passa alla chat vicina o, se non ce ne sono altre, a una nuova.
        const l = ordinate(margine.di[id] ?? []), i = l.findIndex((x) => x.id === c.id), vicina = l[i + 1] ?? l[i - 1];
        delete margine.bozze[id + '/' + c.id];
        window.ade.margine.elimina(id, c.id);
        mostraMargine(id, { tipo: vicina ? 'elenco' : 'nuova' }, true);
        await tick();
        if (vicina) pannello?.querySelector<HTMLElement>(`[data-chat="${CSS.escape(vicina.id)}"]`)?.focus();
      },
    };
  }
  function tastiChat(e: KeyboardEvent, c: ChatMargineDto) {
    if (e.key === 'F2') { e.preventDefault(); inizia(c); }
    else if (e.key === 'Delete') { e.preventDefault(); elimina(c); }
  }
  function menu(e: MouseEvent, c: ChatMargineDto) {
    apriMenuContesto(e, t('chat:margine.azioni', { titolo: c.titolo }), [
      { testo: t('chat:margine.rinomina'), tasto: 'F2', esegui: () => inizia(c) },
      { testo: t('chat:margine.elimina'), tasto: t('chat:margine.canc'), rossa: true, separa: true, esegui: () => elimina(c) },
    ]);
  }
</script>

{#snippet campoTitolo(c: ChatMargineDto)}
  {#if rinomina}<input class="nuovo-titolo" use:scelto bind:value={rinomina.testo} maxlength={MARGINE_CHAT.titolo} aria-label={t('chat:margine.nuovoTitolo', { titolo: c.titolo })} onkeydown={tastiTitolo} onblur={() => void finisci(true, false)} />{/if}
{/snippet}

<aside data-pannello class="pannello" aria-label={t('chat:margine.etichetta')} style:width="{misure.destro}px" bind:this={pannello}>
  <header>
    {#if s && vista?.tipo !== 'elenco' && elenco?.length}
      <button class="icona indietro" aria-label={t('chat:margine.indietro')} title={t('chat:margine.indietro')} onclick={() => mostraMargine(s.id, { tipo: 'elenco' }, true)}><Icona nome="freccia" /></button>
    {/if}
    {#if chat && rinomina?.id === chat.id}
      {@render campoTitolo(chat)}
    {:else if chat}
      <h2 class="tronca"><button class="titolo" data-chat={chat.id} title={chat.titolo} onclick={(e) => menu(e, chat)} onkeydown={(e) => tastiChat(e, chat)}>{chat.titolo}</button></h2>
    {:else}
      <h2>{vista?.tipo === 'nuova' && elenco?.length ? t('chat:margine.nuova') : t('chat:margine.titolo')}</h2>
      {#if s}<span class="secondario tronca piccolo">{s.nome}</span>{/if}
    {/if}
    {#if !chat || rinomina?.id !== chat.id}<span class="spazio"></span>{/if}
    {#if chat}<button class="icona" aria-haspopup="menu" aria-label={t('chat:margine.azioni', { titolo: chat.titolo })} title={t('chat:margine.azioni', { titolo: chat.titolo })} onclick={(e) => menu(e, chat)}><Icona nome="altro" /></button>{/if}
    {#if s && attiva && vista?.tipo !== 'nuova'}<button class="icona" aria-label={t('chat:margine.nuova')} title={t('chat:margine.nuova')} onclick={() => mostraMargine(s.id, { tipo: 'nuova' }, true)}><Icona nome="piu" /></button>{/if}
    <button class="icona" aria-label={t('chat:margine.nascondi')} title={t('chat:margine.nascondi')} onclick={() => (ui.destro = null)}><Icona nome="nascondi" /></button>
  </header>

  {#if !s}
    <p class="secondario nota">{t('chat:margine.scegliSessione')}</p>
  {:else if elenco && vista}
    {#if vista.tipo === 'elenco'}
      {#key s.id}<ElencoMargine chat={elenco} etichetta={t('chat:margine.elenco', { nome: s.nome })} inRinomina={rinomina?.id ?? null} apri={(c) => mostraMargine(s.id, { tipo: 'chat', id: c.id }, true)} {menu} tasti={tastiChat} {campoTitolo} />{/key}
    {:else}
      <div class="foglio">
        {#if chat}
          {#key chat.id}<ConversazioneMargine sessione={s} {chat} {attiva} />{/key}
        {:else}
          <div class="vuoto">
            <Icona nome="margine" dim={24} />
            <p>{attiva ? t('chat:margine.spiegazione') : t('chat:margine.soloChat')}</p>
            {#if attiva}<p class="piccolo">{t('chat:margine.daChat')}</p>{/if}
          </div>
        {/if}
        {#if attiva}
          {@const bozza = s.id + '/' + (chat?.id ?? '')}
          <div class="piede">{#key bozza}<CampoMargine {bozza} segnaposto={chat ? t('chat:margine.continua') : t('chat:margine.segnaposto')} manda={(domanda) => void chiediAMargine(s.id, chat?.id ?? null, domanda, true)} />{/key}</div>
        {:else if chat}
          <p class="secondario piccolo nota">{t('chat:margine.soloChat')}</p>
        {/if}
      </div>
    {/if}
  {/if}
</aside>

<style>
  .pannello { flex: none; background: var(--panel); border-left: 1px solid var(--line); display: flex; flex-direction: column; min-height: 0; min-width: 0; }
  header { height: 36px; flex: none; display: flex; align-items: center; gap: 2px; padding: 0 6px 0 12px; }
  header:has(.indietro) { padding-left: 4px; }
  .indietro { transform: rotate(90deg); }
  h2 { margin: 0; font-size: 13px; font-weight: 600; white-space: nowrap; }
  h2 + .secondario { margin-left: 6px; }
  .titolo { display: block; max-width: 100%; height: 26px; padding: 0 6px; border: 0; border-radius: 6px; background: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
  .titolo:hover { background: var(--hover); }
  .nuovo-titolo { flex: 1 0 0; width: 100%; min-width: 0; height: 24px; padding: 0 5px; border-color: var(--tab); outline: none; }
  .spazio { flex: 1; }
  .tronca { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .piccolo { font-size: 12px; }
  .nota { margin: 0; padding: 8px 12px 12px; }
  /* La conversazione ha il fondo della chat: bolle, codice e campo risaltano come là. */
  .foglio { flex: 1; min-height: 0; display: flex; flex-direction: column; border-top: 1px solid var(--line); background: var(--bg); }
  .vuoto { flex: 1; min-height: 0; overflow: auto; display: grid; place-content: center; justify-items: center; gap: 10px; padding: 16px 24px; color: var(--text2); text-align: center; }
  .vuoto p { max-width: 300px; margin: 0; }
  .piede { flex: none; padding: 8px 10px 10px; }
</style>
