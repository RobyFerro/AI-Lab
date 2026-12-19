<script lang="ts">
  import type { DettaglioStrumentoDto } from '../../../presentation/contracts/api';
  import { comeRighe } from '../../modifiche';
  import { t } from '../../i18n.svelte';
  import CodiceChat from './CodiceChat.svelte';

  /** Cosa fa (o ha chiesto di fare) uno strumento: il comando, la modifica a un file, il file scritto, o i dati così come sono. */
  let { dettaglio, conFile = true }: { dettaglio: DettaglioStrumentoDto; /** Il nome del file sopra il blocco: no, quando lo dice già chi lo mostra. */ conFile?: boolean } = $props();

  // Come nella CLI: quante righe entrano e quante escono, prima del codice.
  const conto = $derived(dettaglio.tipo !== 'modifica' ? '' : [dettaglio.aggiunte ? t('chat:modifica.aggiunte', { count: dettaglio.aggiunte }) : '', dettaglio.tolte ? t('chat:modifica.tolte', { count: dettaglio.tolte }) : ''].filter(Boolean).join(', '));
  const scritto = $derived(dettaglio.tipo === 'file' ? comeRighe(dettaglio.testo) : undefined);
</script>

{#if dettaglio.tipo === 'comando'}
  <pre class="blocco comando">{dettaglio.comando}</pre>
{:else if dettaglio.tipo === 'modifica'}
  {#if conFile}<div class="file mono">{dettaglio.file}</div>{/if}
  {#if conto}<div class="conto">{conto}</div>{/if}
  <CodiceChat file={dettaglio.file} pezzi={dettaglio.pezzi} />
  {#if dettaglio.altre > 0}<div class="conto sotto">{t('chat:modifica.altre', { count: dettaglio.altre })}</div>{/if}
{:else if dettaglio.tipo === 'file' && scritto}
  {#if conFile}<div class="file mono">{dettaglio.file}</div>{/if}
  <div class="conto">{t(dettaglio.nuovo ? 'chat:scritto.nuovo' : 'chat:scritto.righe', { count: dettaglio.righe })}</div>
  <CodiceChat file={dettaglio.file} pezzi={[scritto]} segni={false} />
  {#if dettaglio.righe > scritto.righe.length}<div class="conto sotto">{t('chat:scritto.altre', { count: dettaglio.righe - scritto.righe.length })}</div>{/if}
{:else if dettaglio.tipo === 'json' && dettaglio.testo && dettaglio.testo !== '{}'}
  <pre class="blocco">{dettaglio.testo}</pre>
{/if}

<style>
  .blocco { margin: 0; padding: 7px 10px; border-radius: 6px; background: var(--bg); border: 1px solid var(--line); font: 12px/18px var(--mono); max-height: 300px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; }
  .comando::before { content: '$ '; color: var(--text2); }
  .file { font-size: 12px; color: var(--text2); margin: 0 0 4px; overflow-wrap: anywhere; }
  .conto { font-size: 12px; color: var(--text2); margin: 0 0 4px; }
  .conto.sotto { margin: 4px 0 0; }
</style>
