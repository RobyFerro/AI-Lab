<script lang="ts">
  import type { AzioneMcpChatDto, ServerMcpChatDto } from '../../../presentation/contracts/api';
  import { t } from '../../i18n.svelte';
  import Icona from '../Icona.svelte';

  /**
   * I server MCP della sessione come li vede Claude Code: collegati o no, quanti strumenti danno, perché uno non va;
   * e i tasti per riconnetterne uno, o attivarlo e disattivarlo (per Claude Code la scelta resta per la cartella).
   */
  let { idSessione, server, chiudi }: { idSessione: string; server: readonly ServerMcpChatDto[]; chiudi: () => void } = $props();

  /** Lo stato chiesto ora a Claude Code; finché non arriva, quello che la sessione sa già. */
  let letti = $state.raw<readonly ServerMcpChatDto[] | null>(null);
  let leggo = $state(false);
  /** Il server su cui si sta agendo, e l'esito dell'ultima azione per server. */
  let inCorso = $state('');
  let esiti = $state<Record<string, string>>({});

  const elenco = $derived(letti ?? server);
  const connessi = $derived(elenco.filter((s) => s.stato === 'connected').length);
  const daAutorizzare = $derived(elenco.some((s) => s.stato === 'needs-auth'));

  async function aggiorna() {
    leggo = true;
    try { letti = (await window.ade.chat.mcp(idSessione)) ?? letti; } finally { leggo = false; }
  }
  $effect(() => { void aggiorna(); });
  // Le notizie che arrivano da sole (una riconnessione finita) valgono più di una lettura vecchia.
  $effect(() => { void server; letti = null; });

  async function agisci(s: ServerMcpChatDto, azione: AzioneMcpChatDto) {
    inCorso = s.nome;
    delete esiti[s.nome];
    try {
      const e = await window.ade.chat.agisciMcp(idSessione, s.nome, azione);
      if (e.esito === 'tempo') esiti[s.nome] = t('chat:mcp.tempo');
      else if (e.esito === 'errore') esiti[s.nome] = e.motivo ? t('chat:mcp.errore', { motivo: e.motivo }) : t('chat:mcp.erroreSenzaMotivo');
    } finally {
      inCorso = '';
      void aggiorna();
    }
  }

  const NOTI_STATI = ['connected', 'pending', 'needs-auth', 'failed', 'disabled'];
  const NOTE_ORIGINI = ['user', 'project', 'local', 'plugin', 'claudeai', 'dynamic', 'managed'];
  const nomeStato = (s: string) => (NOTI_STATI.includes(s) ? t('chat:mcp.stato.' + s) : s);
  const nomeOrigine = (o: string) => (NOTE_ORIGINI.includes(o) ? t('chat:mcp.origine.' + o) : o);
  /** Il nome come lo mostra Claude Code, senza il prefisso di chi lo porta (lo dice già l'origine). */
  const nome = (s: ServerMcpChatDto) => s.nome.replace(/^plugin:[^:]+:/, '').replace(/^claude\.ai /, '');
</script>

<section class="mcp" aria-label={t('chat:mcp.titolo')} data-in-posto>
  <header>
    <h3>{t('chat:mcp.titolo')}</h3>
    <span class="secondario sommario">{t('chat:mcp.sommario', { connessi, totale: elenco.length })}</span>
    <span class="spazio"></span>
    <button class="azione" disabled={leggo} onclick={() => void aggiorna()}>{leggo ? t('chat:mcp.leggo') : t('chat:mcp.aggiorna')}</button>
    <button class="chiudi" aria-label={t('chat:mcp.chiudi')} title={t('chat:mcp.chiudi')} onclick={chiudi}><Icona nome="chiudi" dim={12} /></button>
  </header>
  {#if !elenco.length}
    <p class="vuoto secondario">{leggo ? t('chat:mcp.leggo') : t('chat:mcp.nessuno')}</p>
  {:else}
    <ul>
      {#each elenco as s (s.nome)}
        <li>
          <div class="capo">
            <span class="punto {s.stato}" aria-hidden="true"></span>
            <span class="chi">
              <span class="nome" title={s.nome}>{nome(s)}</span>
              <span class="dettagli secondario">
                <span class="stato {s.stato}">{nomeStato(s.stato)}</span>{[s.origine ? nomeOrigine(s.origine) : '', s.strumenti !== null && s.stato === 'connected' ? t('chat:mcp.strumenti', { count: s.strumenti }) : '', s.versione ? 'v' + s.versione : ''].filter(Boolean).map((x) => ' · ' + x).join('')}
              </span>
            </span>
            {#if inCorso === s.nome}
              <span class="secondario attesa" role="status">{t('chat:mcp.inCorso')}</span>
            {:else}
              {#if s.stato === 'connected' || s.stato === 'failed'}
                <button class="azione" disabled={!!inCorso} aria-label={t('chat:mcp.azioneAiuto', { azione: t('chat:mcp.riconnetti'), nome: s.nome })} onclick={() => void agisci(s, 'riconnetti')}>{t('chat:mcp.riconnetti')}</button>
              {/if}
              {#if s.stato === 'disabled'}
                <button class="azione" disabled={!!inCorso} aria-label={t('chat:mcp.azioneAiuto', { azione: t('chat:mcp.attiva'), nome: s.nome })} onclick={() => void agisci(s, 'attiva')}>{t('chat:mcp.attiva')}</button>
              {:else}
                <button class="azione" disabled={!!inCorso} aria-label={t('chat:mcp.azioneAiuto', { azione: t('chat:mcp.disattiva'), nome: s.nome })} onclick={() => void agisci(s, 'disattiva')}>{t('chat:mcp.disattiva')}</button>
              {/if}
            {/if}
          </div>
          {#if s.errore && s.stato !== 'connected'}<p class="nota errore">{s.errore}</p>{/if}
          {#if esiti[s.nome]}<p class="nota errore" role="alert">{esiti[s.nome]}</p>{/if}
        </li>
      {/each}
    </ul>
  {/if}
  <footer class="secondario">{#if daAutorizzare}<p>{t('chat:mcp.autorizza')}</p>{/if}<p>{t('chat:mcp.resta')}</p></footer>
</section>

<style>
  .mcp { display: flex; flex-direction: column; max-height: min(420px, 55vh); border: 1px solid var(--line); border-radius: 12px; background: var(--panel); overflow: hidden; }
  header { display: flex; align-items: center; gap: 8px; padding: 8px 8px 6px 14px; min-width: 0; }
  h3 { margin: 0; font-size: 12.5px; font-weight: 600; white-space: nowrap; }
  .sommario { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
  .spazio { flex: 1; }
  ul { flex: 1; min-height: 0; overflow: auto; margin: 0; padding: 0 0 4px; list-style: none; }
  li { padding: 6px 10px 6px 14px; border-top: 1px solid var(--line); }
  .capo { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .chi { display: grid; flex: 1; min-width: 0; }
  .nome, .dettagli { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .nome { font-size: 12.5px; }
  .dettagli { font-size: 11.5px; }
  .stato.failed { color: var(--red); }
  .stato.needs-auth, .stato.pending { color: var(--orange); }
  .punto { flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--text2); }
  .punto.connected { background: var(--green); }
  .punto.failed { background: var(--red); }
  .punto.needs-auth, .punto.pending { background: var(--orange); }
  .punto.disabled { background: none; border: 1px solid var(--text2); }
  .azione { flex: none; height: 22px; padding: 0 8px; border: 1px solid var(--ctl); border-radius: 6px; background: transparent; color: var(--text); font-size: 11.5px; cursor: pointer; }
  .azione:hover:not(:disabled) { background: var(--hover); }
  .azione:disabled { color: var(--text2); cursor: default; }
  .attesa { flex: none; font-size: 11.5px; }
  .chiudi { display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--text2); cursor: pointer; }
  .chiudi:hover { background: var(--hover); color: var(--text); }
  .nota { margin: 4px 0 0 15px; font-size: 11.5px; overflow-wrap: anywhere; }
  .nota.errore { color: var(--red); }
  .vuoto { margin: 0; padding: 4px 14px 10px; font-size: 12px; }
  footer { padding: 6px 14px 8px; border-top: 1px solid var(--line); font-size: 11.5px; }
  footer p { margin: 0; }
  footer p + p { margin-top: 2px; }
</style>
