<script lang="ts">
  import type { InfoChatDto, SessioneDto } from '../../../presentation/contracts/api';
  import { token } from '../../formati';
  import { livelliEffort, modelloInUso } from '../../chatScrittura';
  import { t } from '../../i18n.svelte';
  import SceltaChat, { type OpzioneScelta } from './SceltaChat.svelte';

  /** Nel campo dove si scrive: il modello e l'effort, che si cambiano da qui anche mentre Claude lavora, e quanto contesto è già usato. */
  let { sessione, info }: { sessione: SessioneDto; info: InfoChatDto | null } = $props();
  const LIVELLI = ['low', 'medium', 'high', 'xhigh', 'max'];
  const livello = $derived(info ? LIVELLI.indexOf(info.effort) + 1 : 0);
  // I modelli fra cui scegliere: quelli di oggi, poi (staccati) quelli delle generazioni passate.
  const modelli = $derived.by((): OpzioneScelta[] => {
    const tutti = info?.modelli ?? [];
    const voce = (m: (typeof tutti)[number], separa: boolean): OpzioneScelta => ({ valore: m.valore, nome: m.nome, nota: m.id && m.id !== m.nome ? m.id : undefined, separa });
    const passati = tutti.filter((m) => m.passato);
    return [...tutti.filter((m) => !m.passato).map((m) => voce(m, false)), ...passati.map((m, i) => voce(m, i === 0))];
  });
  const inUso = $derived(info ? modelloInUso(info) : undefined);
  const efforts = $derived.by((): OpzioneScelta[] => {
    const livelli = info ? livelliEffort(info) : [];
    return livelli.length ? [...livelli.map((l) => ({ valore: l, nome: l })), { valore: '', nome: t('chat:scelta.effortPredefinito'), separa: true }] : [];
  });
  const imposta = (tipo: 'modello' | 'effort', valore: string) => window.ade.chat.imposta(sessione.id, { tipo, valore });
</script>

{#if info}
  {#if info.nomeModello}
    <span class="modello">
    {#if modelli.length > 1}
      <SceltaChat aDestra etichetta={t('chat:scelta.modello')} valore={inUso?.valore ?? ''} opzioni={modelli} nota={t('chat:scelta.modelloResta')} scegli={(v) => imposta('modello', v)}><span class="tronca">{info.nomeModello}</span></SceltaChat>
    {:else}<span class="dato tronca" title={t('chat:info.modello')}>{info.nomeModello}</span>{/if}
    </span>
  {/if}
  {#if info.effort}
    <span class="scelta-effort">
    {#snippet tacche()}<span class="tacche" aria-hidden="true">{#each LIVELLI as l, i (l)}<i class:piena={i < livello}></i>{/each}</span><span class="effort">{info.effort}</span>{/snippet}
    {#if efforts.length}<SceltaChat aDestra etichetta={t('chat:scelta.effort')} valore={info.effort} opzioni={efforts} nota={t('chat:scelta.finoAChiusura')} scegli={(v) => imposta('effort', v)}>{@render tacche()}</SceltaChat>
    {:else}<span class="dato" title={t('chat:info.effort', { livello: info.effort })}>{@render tacche()}</span>{/if}
    </span>
  {/if}
  {#if info.contesto}
    <span class="dato contesto" class:attenzione={info.contesto.percento >= 75} class:critico={info.contesto.percento >= 90} title={t('chat:info.contestoTitolo', { token: token(info.contesto.token), finestra: token(info.contesto.finestra) })}>
      <span class="anello" style:--p={info.contesto.percento} aria-hidden="true"></span><span class="solo-voce">{t('chat:info.contestoNome')} </span>{info.contesto.percento}%
    </span>
  {/if}
{/if}

<style>
  .dato { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--text2); }
  .tronca { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tacche { display: inline-flex; align-items: flex-end; gap: 1.5px; height: 10px; }
  .tacche i { width: 2.5px; border-radius: 1px; background: var(--raised); }
  .tacche i:nth-child(1) { height: 3px; } .tacche i:nth-child(2) { height: 5px; } .tacche i:nth-child(3) { height: 6.5px; } .tacche i:nth-child(4) { height: 8px; } .tacche i:nth-child(5) { height: 10px; }
  .tacche i.piena { background: var(--claude); }
  .contesto { flex: none; padding: 0 4px; font-variant-numeric: tabular-nums; }
  .attenzione { color: var(--orange); }
  .critico { color: var(--red); }
  .solo-voce { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .anello { flex: none; width: 14px; height: 14px; border-radius: 50%; background: conic-gradient(currentColor calc(var(--p) * 1%), var(--raised) 0); mask: radial-gradient(closest-side, transparent 58%, #000 62%); }
  .scelta-effort { display: inline-flex; flex: none; font-size: 12px; color: var(--text2); }
  .modello { display: inline-flex; min-width: 0; font-size: 12px; color: var(--text2); }
  @container (max-width: 480px) { .effort { display: none; } }
  @container (max-width: 360px) { .scelta-effort { display: none; } }
</style>
