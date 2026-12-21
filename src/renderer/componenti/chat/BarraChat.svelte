<script lang="ts">
  import type { InfoChatDto, LimiteChatDto, SessioneDto } from '../../../presentation/contracts/api';
  import { copiaDi, ui } from '../../stato.svelte';
  import { minuti, scadenza, token } from '../../formati';
  import { livelliEffort, modelloInUso } from '../../chatScrittura';
  import { t } from '../../i18n.svelte';
  import Icona from '../Icona.svelte';
  import SceltaChat, { type OpzioneScelta } from './SceltaChat.svelte';

  /**
   * La barra sotto il campo dove si scrive: ciò che nel terminale sta nella riga di stato di Claude Code.
   * Sopra chi lavora e dove (modello, effort, contesto, progetto e ramo, da quanto, account); sotto quanto resta dell'abbonamento.
   * Ogni dato compare solo se Claude Code lo ha detto; a sessione ferma restano progetto e ramo.
   * Modello ed effort si cambiano da qui, fra quelli che Claude Code offre: vale da subito, anche mentre lavora.
   */
  let { sessione, info, mcpAperto = false, apriMcp }: { sessione: SessioneDto; info: InfoChatDto | null; mcpAperto?: boolean; apriMcp?: () => void } = $props();
  const mcpConnessi = $derived(info?.mcp.filter((s) => s.stato === 'connected').length ?? 0);
  const mcpGuasti = $derived(info?.mcp.some((s) => s.stato === 'failed') ?? false);

  const LIVELLI = ['low', 'medium', 'high', 'xhigh', 'max'];
  const progetto = $derived(ui.progetti.find((p) => p.id === sessione.idProgetto));
  const copia = $derived(copiaDi(sessione));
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
  const durata = $derived(info ? minuti(Math.max(0, Math.floor((ui.adesso - Date.parse(info.avviataIl)) / 60000))) : '');
  const nomeLimite = (l: LimiteChatDto) => (l.tipo === 'modello' ? l.nome : t('chat:info.limite.' + l.tipo));
  const quando = (l: LimiteChatDto) => (l.scade ? scadenza(l.scade, ui.adesso) : '');
  const titoloLimite = (l: LimiteChatDto) => [t('chat:info.limiteTitolo.' + l.tipo, { nome: l.nome }), t('chat:info.usato', { percento: l.percento }), quando(l) ? t('chat:info.siAzzera', { quando: quando(l) }) : ''].filter(Boolean).join(', ');
</script>

{#if progetto || info}
  <div class="barra" role="group" aria-label={t('chat:info.etichetta')}>
    <div class="riga">
      {#if info?.nomeModello}
        {#if modelli.length > 1}
          <span class="dato"><SceltaChat etichetta={t('chat:scelta.modello')} valore={inUso?.valore ?? ''} opzioni={modelli} nota={t('chat:scelta.modelloResta')} scegli={(v) => imposta('modello', v)}><span class="forte tronca">{info.nomeModello}</span></SceltaChat></span>
        {:else}
          <span class="dato" title={t('chat:info.modello')}><span class="forte">{info.nomeModello}</span></span>
        {/if}
      {/if}
      {#if info?.effort && efforts.length}
        <span class="dato">
          <SceltaChat etichetta={t('chat:scelta.effort')} valore={info.effort} opzioni={efforts} nota={t('chat:scelta.finoAChiusura')} scegli={(v) => imposta('effort', v)}>
            <span class="tacche" aria-hidden="true">{#each LIVELLI as l, i (l)}<i class:piena={i < livello}></i>{/each}</span>{info.effort}
          </SceltaChat>
        </span>
      {:else if info?.effort}
        <span class="dato" title={t('chat:info.effort', { livello: info.effort })}>
          <span class="tacche" aria-hidden="true">{#each LIVELLI as l, i (l)}<i class:piena={i < livello}></i>{/each}</span>{info.effort}
        </span>
      {/if}
      {#if info?.contesto}
        <span class="dato" class:attenzione={info.contesto.percento >= 75} class:critico={info.contesto.percento >= 90} title={t('chat:info.contestoTitolo', { token: token(info.contesto.token), finestra: token(info.contesto.finestra) })}>
          <span class="anello" style:--p={info.contesto.percento} aria-hidden="true"></span>{t('chat:info.contesto', { percento: info.contesto.percento })}
        </span>
      {/if}
      {#if info?.mcp.length && apriMcp}
        <button class="dato mcp" class:attenzione={mcpGuasti} aria-expanded={mcpAperto} aria-label={t('chat:mcp.etichetta', { connessi: mcpConnessi, totale: info.mcp.length })} title={t('chat:mcp.etichetta', { connessi: mcpConnessi, totale: info.mcp.length })} onclick={apriMcp}><Icona nome="spina" dim={13} />{t('chat:mcp.breve', { connessi: mcpConnessi, totale: info.mcp.length })}</button>
      {/if}
      {#if progetto}
        <span class="dato" title={t('chat:info.progetto')}><Icona nome="ramo" dim={13} /><span class="tronca">{progetto.nome}{copia?.ramo ? ' (' + copia.ramo + ')' : ''}</span></span>
      {/if}
      {#if info}
        <span class="dato" title={t('chat:info.durata', { durata })}><Icona nome="cronologia" dim={13} />{durata}</span>
      {/if}
      {#if info?.account}
        <span class="dato account" title={[t('chat:info.account'), info.account.organizzazione, info.account.piano].filter(Boolean).join(', ')}><Icona nome="persona" dim={13} /><span class="tronca">{info.account.email}</span></span>
      {/if}
    </div>
    {#if info?.limiti.length}
      <div class="riga" role="group" aria-label={t('chat:info.consumi')}>
        {#each info.limiti as l (l.tipo + l.nome)}
          <span class="limite {l.gravita}" title={titoloLimite(l)}>
            <span class="nome">{nomeLimite(l)}</span>
            <span class="misura" role="meter" aria-label={titoloLimite(l)} aria-valuemin="0" aria-valuemax="100" aria-valuenow={l.percento}><span style:width="{l.percento}%"></span></span>
            <span class="cifra">{l.percento}%</span>
            {#if quando(l)}<span class="scade"><span aria-hidden="true">↻</span> {quando(l)}</span>{/if}
          </span>
        {/each}
      </div>
    {/if}
  </div>
{/if}

<style>
  .barra { display: grid; gap: 2px; padding: 2px 4px 0; font-size: 12px; line-height: 20px; color: var(--text2); font-variant-numeric: tabular-nums; }
  .riga { display: flex; flex-wrap: wrap; align-items: center; gap: 0 18px; min-width: 0; }
  .dato { display: inline-flex; align-items: center; gap: 5px; min-width: 0; white-space: nowrap; }
  .tronca { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .forte { color: var(--text); font-weight: 600; }
  .account { margin-left: auto; }
  .attenzione { color: var(--orange); }
  button.dato { padding: 0 4px; margin: 0 -4px; border: 0; border-radius: 4px; background: none; color: inherit; font: inherit; cursor: pointer; }
  button.dato:hover, button.dato[aria-expanded='true'] { background: var(--hover); color: var(--text); }
  button.dato.attenzione { color: var(--orange); }
  .critico { color: var(--red); }

  /* L'effort a tacche: più tacche piene, più il modello ragiona. */
  .tacche { display: inline-flex; align-items: flex-end; gap: 1.5px; height: 10px; }
  .tacche i { width: 2.5px; border-radius: 1px; background: var(--raised); }
  .tacche i:nth-child(1) { height: 3px; }
  .tacche i:nth-child(2) { height: 4.5px; }
  .tacche i:nth-child(3) { height: 6px; }
  .tacche i:nth-child(4) { height: 8px; }
  .tacche i:nth-child(5) { height: 10px; }
  .tacche i.piena { background: var(--claude, var(--orange)); }

  .anello { flex: none; width: 12px; height: 12px; border-radius: 50%; background: conic-gradient(currentColor calc(var(--p) * 1%), var(--raised) 0); mask-image: radial-gradient(circle, transparent 3px, #000 3.5px); }

  .limite { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
  .nome { color: var(--text); }
  .misura { flex: none; width: 60px; height: 4px; border-radius: 2px; background: var(--raised); overflow: hidden; }
  .misura span { display: block; height: 100%; border-radius: 2px; background: var(--blue); }
  .cifra { min-width: 30px; text-align: right; color: var(--text); }
  .limite.attenzione .misura span { background: var(--orange); }
  .limite.attenzione .cifra { color: var(--orange); }
  .limite.critico .misura span { background: var(--red); }
  .limite.critico .cifra { color: var(--red); }
</style>
