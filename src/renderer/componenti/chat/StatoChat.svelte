<script lang="ts">
  import type { InfoChatDto, LimiteChatDto } from '../../../presentation/contracts/api';
  import { ui } from '../../stato.svelte';
  import { minuti, scadenza } from '../../formati';
  import { t } from '../../i18n.svelte';
  import Icona from '../Icona.svelte';

  /** Sotto il campo dove si scrive, sempre a vista: quanto resta dell'abbonamento, i server MCP, da quanto la sessione è aperta e con quale account. */
  let { info, mcpAperto, apriMcp }: { info: InfoChatDto; mcpAperto: boolean; apriMcp: () => void } = $props();
  const mcpConnessi = $derived(info.mcp.filter((s) => s.stato === 'connected').length);
  const mcpGuasti = $derived(info.mcp.some((s) => s.stato === 'failed'));
  const durata = $derived(minuti(Math.max(0, Math.floor((ui.adesso - Date.parse(info.avviataIl)) / 60000))));
  const nomeLimite = (l: LimiteChatDto) => (l.tipo === 'modello' ? l.nome : t('chat:info.limite.' + l.tipo));
  const quando = (l: LimiteChatDto) => (l.scade ? scadenza(l.scade, ui.adesso) : '');
  const titoloLimite = (l: LimiteChatDto) => [t('chat:info.limiteTitolo.' + l.tipo, { nome: l.nome }), t('chat:info.usato', { percento: l.percento }), quando(l) ? t('chat:info.siAzzera', { quando: quando(l) }) : ''].filter(Boolean).join(', ');
</script>

<div class="stato" role="group" aria-label={t('chat:info.etichetta')}>
  {#each info.limiti as l (l.tipo + l.nome)}
    <span class="dato limite {l.gravita}" title={titoloLimite(l)}>
      <span>{nomeLimite(l)}</span>
      <span class="misura" role="meter" aria-label={titoloLimite(l)} aria-valuemin="0" aria-valuemax="100" aria-valuenow={l.percento}><span style:width="{l.percento}%"></span></span>
      <span class="cifra">{l.percento}%</span>
      {#if quando(l)}<span class="scade"><span aria-hidden="true">↻</span> {quando(l)}</span>{/if}
    </span>
  {/each}
  <span class="insieme">
  {#if info.mcp.length}
    <button class="dato" class:attenzione={mcpGuasti} aria-expanded={mcpAperto} title={t('chat:mcp.etichetta', { connessi: mcpConnessi, totale: info.mcp.length })} aria-label={t('chat:mcp.etichetta', { connessi: mcpConnessi, totale: info.mcp.length })} onclick={apriMcp}><Icona nome="spina" dim={13} />{mcpConnessi}/{info.mcp.length}</button>
  {/if}
  <span class="dato" title={t('chat:info.durata', { durata })}><Icona nome="cronologia" dim={13} />{durata}</span>
  {#if info.account}<span class="dato account" title={[t('chat:info.account'), info.account.organizzazione, info.account.piano].filter(Boolean).join(', ')}><Icona nome="persona" dim={13} /><span class="tronca">{info.account.email}</span></span>{/if}
  </span>
</div>

<style>
  .stato { display: flex; flex-wrap: wrap; align-items: center; gap: 0 14px; padding: 0 4px; font-size: 12px; line-height: 20px; color: var(--text2); font-variant-numeric: tabular-nums; }
  .dato { display: inline-flex; align-items: center; gap: 5px; min-width: 0; white-space: nowrap; }
  .dato > :global(svg) { flex: none; }
  /* Server, tempo e account vanno a capo insieme, non uno per volta. */
  .insieme { display: inline-flex; flex-wrap: wrap; gap: 0 14px; min-width: 0; margin-left: auto; }
  .tronca { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  button.dato { margin: 0 -4px; padding: 0 4px; border: 0; border-radius: 4px; background: none; color: inherit; font: inherit; cursor: pointer; }
  button.dato:hover, button.dato[aria-expanded='true'] { background: var(--hover); color: var(--text); }
  .misura { flex: none; width: 32px; height: 4px; border-radius: 2px; background: var(--raised); overflow: hidden; }
  .misura span { display: block; height: 100%; border-radius: 2px; background: var(--blue); }
  .attenzione, .limite.attenzione .cifra { color: var(--orange); }
  .limite.attenzione .misura span { background: var(--orange); }
  .limite.critico .cifra { color: var(--red); }
  .limite.critico .misura span { background: var(--red); }
</style>
