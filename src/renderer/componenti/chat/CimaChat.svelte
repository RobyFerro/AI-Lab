<script lang="ts">
  import type { ModificaSessioneDto, SessioneDto } from '../../../presentation/contracts/api';
  import { apriMenuRami, copiaDi, impostaPreferenza, ui } from '../../stato.svelte';
  import { giornoLocale } from '../../formati';
  import { t } from '../../i18n.svelte';
  import Icona from '../Icona.svelte';

  /** Sopra la conversazione: dove lavora la sessione (ramo e worktree), cosa c'è da mettere in commit, e quanto si vuole vedere di ciò che fa Claude. */
  let { sessione, essenziale, visibile, occupato, commit }: { sessione: SessioneDto; essenziale: boolean; visibile: boolean; /** Claude lavora: quando smette, le modifiche si ricontano. */ occupato: boolean; commit: () => void } = $props();
  const copia = $derived(copiaDi(sessione));
  // Ciò che c'è da mettere in commit si rilegge a schermo: subito, a fine turno, dopo un'operazione Git, e ogni tanto.
  let modifiche = $state.raw<readonly ModificaSessioneDto[]>([]);
  $effect(() => {
    void occupato; void ui.versioneGit;
    const id = sessione.id;
    if (!visibile || !copia?.percorso) return;
    let vivo = true;
    const leggi = () => void window.ade.versioni.modifiche(id, giornoLocale()).then((r) => { if (vivo) modifiche = r.ok ? r.valore.modifiche : []; });
    leggi();
    const tic = setInterval(leggi, 15_000);
    return () => { vivo = false; clearInterval(tic); };
  });
  const aggiunte = $derived(modifiche.reduce((n, m) => n + (m.aggiunte ?? 0), 0));
  const tolte = $derived(modifiche.reduce((n, m) => n + (m.rimozioni ?? 0), 0));
</script>

<div class="cima">
  {#if copia}
    <button class="tasto" data-rami title={t('git:rami.titolo')} aria-haspopup="dialog" onclick={(e) => apriMenuRami(e.currentTarget, sessione.idProgetto, copia.percorso)}>
      <Icona nome="ramo" dim={14} /><span class="tronca">{copia.ramo || 'HEAD'}</span><Icona nome="freccia" dim={11} />
    </button>
    {#if !copia.principale}<span class="worktree tronca" title={copia.percorso}>{t('chat:cima.worktree', { nome: copia.nome })}</span>{/if}
  {/if}
  <span class="spazio"></span>
  {#if modifiche.length}
    <button class="tasto" title={t('chat:cima.modificheAiuto')} onclick={commit}>
      <span class="lunga">{t('chat:cima.modifiche', { count: modifiche.length })}</span>
      {#if aggiunte}<span class="piu">+{aggiunte}</span>{/if}{#if tolte}<span class="meno">−{tolte}</span>{/if}
    </button>
  {/if}
  <button class="tasto" aria-pressed={!essenziale} title={t(essenziale ? 'chat:cima.vistaDettagliata' : 'chat:cima.vistaEssenziale')} onclick={() => void impostaPreferenza('chat.vista', essenziale ? 'dettagliata' : 'essenziale')}>
    <Icona nome="menu" dim={14} /><span class="lunga">{t(essenziale ? 'chat:cima.essenziale' : 'chat:cima.dettagliata')}</span>
  </button>
</div>

<style>
  .cima { flex: none; display: flex; align-items: center; gap: 4px; height: 36px; padding: 0 10px; border-bottom: 1px solid var(--line); font-size: 12px; white-space: nowrap; container-type: inline-size; }
  .tasto { display: inline-flex; align-items: center; gap: 6px; flex: 0 1 auto; min-width: 0; height: 24px; padding: 0 7px; border: 0; border-radius: 4px; background: none; color: var(--text2); cursor: pointer; }
  .tasto:hover { background: var(--hover); color: var(--text); }
  .tasto > :global(svg) { flex: none; }
  .tronca { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .worktree { flex: 0 2 auto; color: var(--text2); }
  .spazio { flex: 1; }
  .piu { color: var(--green); }
  .meno { color: var(--red); }
  @container (max-width: 520px) { .worktree, .lunga { display: none; } }
</style>
