<script lang="ts">
  import Dialogo from './Dialogo.svelte';
  import { eViva, eliminaVoce, ui, voce } from '../stato.svelte';
  import { t } from '../i18n.svelte';

  let { idSessione }: { idSessione: string } = $props();
  const s = $derived(voce(idSessione));
  const viva = $derived(!!s && !s.esterna && eViva(s));
  const chiudi = () => (ui.dialogo = null);
  let annulla = $state<HTMLButtonElement>();
  let errore = $state('');
  let lavoro = $state(false);
  $effect(() => annulla?.focus());
  const testo = $derived([
    viva ? t('dialoghi:eliminaSessione.inEsecuzione') : '',
    t('dialoghi:eliminaSessione.esce'),
    s?.agente === 'shell' ? t('dialoghi:eliminaSessione.shell')
      : s?.agente === 'claude' ? t('dialoghi:eliminaSessione.agenteClaude', { comando: 'claude --resume' })
      : t('dialoghi:eliminaSessione.agente'),
  ].filter(Boolean).join(' '));

  async function conferma() {
    const v = s;
    if (!v) return;
    lavoro = true; errore = '';
    const e = await eliminaVoce(v);
    lavoro = false;
    if (e) { errore = e; return; }
    chiudi();
  }
</script>

<Dialogo titolo={t('dialoghi:eliminaSessione.titolo', { nome: s?.nome ?? '' })} {chiudi}>
  <p>{testo}</p>
  {#if errore}<p class="errore" role="alert">{errore}</p>{/if}
  <div class="azioni">
    <button class="btn pericolo" disabled={lavoro} onclick={conferma}>{viva ? t('dialoghi:fermaEdElimina') : t('dialoghi:elimina')}</button>
    <button class="btn" bind:this={annulla} onclick={chiudi}>{t('dialoghi:annulla')}</button>
  </div>
</Dialogo>

<style>
  p { margin: 0 0 16px; }
  .errore { color: var(--red); }
  .azioni { display: flex; justify-content: flex-end; gap: 8px; }
  .pericolo { border-color: var(--red); color: var(--red); background: transparent; }
  .pericolo:hover { background: color-mix(in srgb, var(--red) 10%, transparent); }
</style>
