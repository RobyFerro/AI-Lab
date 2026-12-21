<script lang="ts">
  import { misure } from '../misure.svelte';
  import Icona from './Icona.svelte';
  import AnteprimaMarkdown from './AnteprimaMarkdown.svelte';
  import { ui } from '../stato.svelte';
  import { t } from '../i18n.svelte';

  /**
   * Le note in Markdown della sessione che si sta guardando: si scrivono qui e si salvano da sole, poco dopo l'ultimo tasto,
   * e comunque quando si cambia sessione o si chiude il pannello. Il file sta nei dati di AI Lab, fuori dal progetto.
   */
  const s = $derived(ui.sessioni.find((x) => x.id === ui.attiva));
  let testo = $state('');
  let caricata = $state<string | null>(null);
  let modo = $state<'scrivi' | 'anteprima'>('scrivi');
  let stato = $state<'' | 'salvo' | 'salvate'>('');
  let errore = $state('');
  /** Ciò che è stato salvato per ultimo, per sessione: si scrive solo se il testo è cambiato. */
  let salvato = '';
  let attesa: ReturnType<typeof setTimeout> | undefined;

  async function salva(id: string, x: string) {
    clearTimeout(attesa);
    attesa = undefined;
    if (x === salvato) return;
    stato = 'salvo';
    const r = await window.ade.sessioni.scriviNote(id, x);
    if (r.ok) { salvato = x; errore = ''; stato = 'salvate'; } else { errore = r.errore.messaggio; stato = ''; }
  }

  // Cambiata la sessione: si salva ciò che si stava scrivendo sulla precedente e si leggono le note della nuova.
  $effect(() => {
    const id = s?.id;
    if (!id) return;
    let vivo = true;
    caricata = null;
    void window.ade.sessioni.note(id).then((r) => {
      if (!vivo) return;
      testo = r.ok ? r.valore : '';
      salvato = testo;
      caricata = id;
      stato = '';
      modo = testo.trim() ? modo : 'scrivi';
    });
    return () => { vivo = false; if (caricata === id) void salva(id, testo); };
  });

  function scritto() {
    if (!caricata) return;
    const id = caricata;
    stato = '';
    clearTimeout(attesa);
    attesa = setTimeout(() => void salva(id, testo), 700);
  }
</script>

<aside data-pannello class="pannello" aria-label={t('app:finestra.note')} style:width="{misure.destro}px">
  <header>
    <h2>{t('sessioni:note.titolo')}</h2>
    {#if s}<span class="secondario tronca piccolo">{s.nome}</span>{/if}
    <span class="spazio"></span>
    {#if stato}<span class="secondario piccolo" role="status">{stato === 'salvo' ? t('sessioni:note.salvo') : t('sessioni:note.salvate')}</span>{/if}
    <button class="icona" aria-label={t('sessioni:note.nascondi')} title={t('sessioni:note.nascondi')} onclick={() => (ui.destro = null)}><Icona nome="nascondi" /></button>
  </header>
  {#if !s}
    <p class="secondario vuoto">{t('sessioni:note.scegliSessione')}</p>
  {:else if caricata !== s.id}
    <p class="secondario vuoto">{t('sessioni:note.leggo')}</p>
  {:else}
    <div class="modi" role="radiogroup" aria-label={t('sessioni:note.modo')}>
      <button role="radio" aria-checked={modo === 'scrivi'} onclick={() => (modo = 'scrivi')}>{t('sessioni:note.scrivi')}</button>
      <button role="radio" aria-checked={modo === 'anteprima'} onclick={() => (modo = 'anteprima')}>{t('sessioni:note.anteprima')}</button>
    </div>
    {#if modo === 'scrivi'}
      <textarea bind:value={testo} oninput={scritto} onblur={() => caricata && void salva(caricata, testo)} placeholder={t('sessioni:note.segnaposto')} aria-label={t('app:finestra.note')} spellcheck="true"></textarea>
    {:else}
      <div class="anteprima">{#if testo.trim()}<AnteprimaMarkdown {testo} percorso="" cartella={s.cartella} />{:else}<p class="secondario">{t('sessioni:note.vuote')}</p>{/if}</div>
    {/if}
    {#if errore}<p class="errore" role="alert">{t('sessioni:note.errore', { motivo: errore })}</p>{/if}
    <p class="secondario piccolo dove">{t('sessioni:note.dove')}</p>
  {/if}
</aside>

<style>
  .pannello { flex: none; background: var(--panel); border-left: 1px solid var(--line); display: flex; flex-direction: column; min-height: 0; min-width: 0; }
  header { height: 36px; flex: none; display: flex; align-items: center; gap: 8px; padding: 0 6px 0 12px; min-width: 0; }
  h2 { margin: 0; font-size: 13px; font-weight: 600; }
  .spazio { flex: 1; }
  .tronca { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .piccolo { font-size: 11.5px; }
  .vuoto { margin: 8px 12px; font-size: 12.5px; }
  .modi { display: flex; gap: 2px; margin: 0 12px 8px; padding: 2px; border: 1px solid var(--line); border-radius: 6px; align-self: flex-start; }
  .modi button { height: 22px; padding: 0 10px; border: 0; border-radius: 4px; background: none; color: var(--text2); font-size: 12px; cursor: pointer; }
  .modi button[aria-checked='true'] { background: var(--raised); color: var(--text); }
  textarea { flex: 1; min-height: 0; margin: 0 12px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); color: var(--text); font: 12.5px/1.6 var(--mono); resize: none; outline: none; }
  textarea:focus { border-color: var(--ctl); }
  .anteprima { flex: 1; min-height: 0; overflow: auto; margin: 0 12px; padding: 4px 12px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); }
  .errore { margin: 6px 12px 0; color: var(--red); font-size: 12px; }
  .dove { margin: 6px 12px 10px; }
  .icona { display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 5px; background: none; color: var(--text2); cursor: pointer; }
  .icona:hover { background: var(--hover); color: var(--text); }
</style>
