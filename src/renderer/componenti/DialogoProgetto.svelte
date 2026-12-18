<script lang="ts">
  import type { EsameCartellaDto } from '../../presentation/contracts/api';
  import Dialogo from './Dialogo.svelte';
  import { carica, esito, ui } from '../stato.svelte';
  import { locale, t } from '../i18n.svelte';

  let modo = $state<'esistente' | 'nuova'>('esistente');
  let dove = $state('');
  let nomeCartella = $state('');
  let conGit = $state(true);
  let avvisoGit = $state('');
  let erroreNuova = $state('');
  let cartella = $state('');
  let nome = $state('');
  let invio = $state(false);
  let esame = $state<EsameCartellaDto | null>(null);
  let problema = $state('');
  const chiudi = () => (ui.dialogo = null);

  // Prima di aggiungerla, AI Lab legge la cartella e dice cosa ha trovato (con un attimo di respiro mentre si scrive).
  $effect(() => {
    const c = cartella.trim();
    esame = null; problema = '';
    if (!c) return;
    const t = setTimeout(async () => {
      const r = await window.ade.progetti.esamina(c);
      if (c !== cartella.trim()) return;
      if (r.ok) esame = r.valore; else problema = r.errore.messaggio;
    }, 350);
    return () => clearTimeout(t);
  });

  async function scegli() {
    const c = await window.ade.sistema.scegliCartella();
    if (c) cartella = c;
  }

  async function scegliDove() {
    const c = await window.ade.sistema.scegliCartella();
    if (c) dove = c;
  }
  const separatore = $derived(dove.includes('/') && !dove.includes('\\') ? '/' : '\\');
  const anteprima = $derived(dove.trim() && nomeCartella.trim() ? dove.trim().replace(/[\\/]+$/, '') + separatore + nomeCartella.trim() : '');

  async function crea() {
    invio = true; erroreNuova = ''; avvisoGit = '';
    const r = await window.ade.progetti.crea(dove, nomeCartella, nome, conGit);
    invio = false;
    if (!r.ok) { erroreNuova = r.errore.messaggio + (r.errore.descrizione ? ' ' + r.errore.descrizione : ''); return; }
    await carica();
    ui.espansi[r.valore.progetto.id] = true;
    if (r.valore.avvisoGit) { avvisoGit = r.valore.avvisoGit; return; }
    chiudi();
  }

  async function aggiungi(e: SubmitEvent) {
    e.preventDefault();
    if (modo === 'nuova') return void crea();
    invio = true;
    const p = esito(await window.ade.progetti.aggiungi(cartella, nome));
    invio = false;
    if (!p) return;
    await carica();
    ui.espansi[p.id] = true;
    chiudi();
  }
  function perClaude(x: EsameCartellaDto['claude']): string {
    const parti = [x.istruzioni ? 'CLAUDE.md' : '', x.skill ? t('dialoghi:progetto.skill', { count: x.skill }) : '', x.agenti ? t('dialoghi:progetto.agenti', { count: x.agenti }) : ''].filter(Boolean);
    return parti.length ? new Intl.ListFormat(locale(), { type: 'conjunction' }).format(parti) : '';
  }
</script>

<Dialogo titolo={t('dialoghi:progetto.titolo')} {chiudi}>
  <form onsubmit={aggiungi}>
    <div class="modi" role="radiogroup" aria-label={t('dialoghi:progetto.modi')}>
      <button type="button" role="radio" aria-checked={modo === 'esistente'} class:sel={modo === 'esistente'} onclick={() => (modo = 'esistente')}>{t('dialoghi:progetto.esistente')}</button>
      <button type="button" role="radio" aria-checked={modo === 'nuova'} class:sel={modo === 'nuova'} onclick={() => (modo = 'nuova')}>{t('dialoghi:progetto.nuova')}</button>
    </div>
    {#if modo === 'nuova'}
      <div class="campi">
        <label for="dove">{t('dialoghi:progetto.dentro')}</label>
        <div class="riga">
          <input id="dove" class="mono" bind:value={dove} placeholder="C:\repos" />
          <button type="button" class="btn" onclick={scegliDove}>{t('dialoghi:sfoglia')}</button>
        </div>
        <label for="nome-cartella">{t('dialoghi:progetto.cartella')}</label>
        <input id="nome-cartella" bind:value={nomeCartella} placeholder={t('dialoghi:progetto.segnapostoCartella')} />
        <label for="nome-nuovo">{t('dialoghi:progetto.nome')}</label>
        <input id="nome-nuovo" bind:value={nome} placeholder={nomeCartella.trim() || t('dialoghi:progetto.segnapostoNome')} />
      </div>
      <label class="scelta"><input type="checkbox" bind:checked={conGit} /> <span>{t('dialoghi:progetto.conGit')}</span></label>
      {#if anteprima}<p class="secondario nota">{t('dialoghi:progetto.anteprima')} <span class="mono">{anteprima}</span></p>{/if}
      {#if erroreNuova}<p class="errore" role="alert">{erroreNuova}</p>{/if}
      {#if avvisoGit}<p class="avviso-git" role="status">{t('dialoghi:progetto.creato', { avviso: avvisoGit })}</p>{/if}
      <div class="azioni">
        {#if avvisoGit}
          <button type="button" class="btn primario" onclick={chiudi}>{t('dialoghi:chiudi')}</button>
        {:else}
          <button type="submit" class="btn primario" disabled={invio || !dove.trim() || !nomeCartella.trim()}>{invio ? t('dialoghi:progetto.creo') : t('dialoghi:progetto.crea')}</button>
          <button type="button" class="btn" onclick={chiudi}>{t('dialoghi:annulla')}</button>
        {/if}
      </div>
    {:else}
    <div class="campi">
      <label for="cartella">{t('dialoghi:progetto.cartella')}</label>
      <div class="riga">
        <input id="cartella" class="mono" bind:value={cartella} placeholder="C:\repos\progetto" />
        <button type="button" class="btn" onclick={scegli}>{t('dialoghi:sfoglia')}</button>
      </div>
      <label for="nome">{t('dialoghi:progetto.nome')}</label>
      <input id="nome" bind:value={nome} placeholder={esame?.nomeSuggerito || t('dialoghi:progetto.segnapostoNome')} />
    </div>
    {#if esame}
      {@const c = perClaude(esame.claude)}
      <div class="trovato" role="status">
        <p class="titolo">{t('dialoghi:progetto.trovato')}</p>
        {#if esame.git}
          <p class="voce"><span class="si">✓</span>{esame.git.ramoBase ? t('dialoghi:progetto.gitRamo', { ramo: esame.git.ramoBase }) : t('dialoghi:progetto.git')}</p>
          {#if esame.git.worktree}<p class="voce"><span class="si">✓</span>{t('dialoghi:progetto.worktree', { count: esame.git.worktree })}</p>{/if}
        {:else}
          <p class="voce"><span class="no">—</span>{t('dialoghi:progetto.nessunGit')}</p>
        {/if}
        <p class="voce">{#if c}<span class="si">✓</span>{t('dialoghi:progetto.claude', { elenco: c })}{:else}<span class="no">—</span>{t('dialoghi:progetto.claudeNulla')}{/if}</p>
        <p class="voce">{#if esame.codex.istruzioni}<span class="si">✓</span>{t('dialoghi:progetto.codex', { file: 'AGENTS.md' })}{:else}<span class="no">—</span>{t('dialoghi:progetto.codexNulla')}{/if}</p>
      </div>
    {/if}
    {#if problema}<p class="errore" role="alert">{problema}</p>{/if}
    <p class="secondario nota">{t('dialoghi:progetto.senzaGit')}</p>
    {#if ui.avviso && !problema}<p class="errore" role="alert">{ui.avviso.messaggio}</p>{/if}
    <div class="azioni">
      <button type="submit" class="btn primario" disabled={invio || cartella.trim() === '' || !!problema}>{t('dialoghi:progetto.aggiungi')}</button>
      <button type="button" class="btn" onclick={chiudi}>{t('dialoghi:annulla')}</button>
    </div>
    {/if}
  </form>
</Dialogo>

<style>
  form { display: grid; gap: 12px; }
  .campi { display: grid; grid-template-columns: 72px minmax(0, 1fr); gap: 8px 12px; align-items: center; }
  .riga { display: flex; gap: 8px; }
  .riga input { flex: 1; min-width: 0; }
  .campi input { min-width: 0; }
  .nota .mono { word-break: break-all; }
  .mono { font-family: var(--mono); }
  .trovato { border: 1px solid var(--line); border-radius: 6px; padding: 10px 12px; background: var(--bg); }
  .trovato p { margin: 0; }
  .titolo { color: var(--text2); font-size: 12px; margin-bottom: 6px !important; }
  .voce { display: flex; gap: 8px; line-height: 22px; }
  .si { color: #73bd79; width: 12px; flex: none; }
  .no { color: var(--text2); width: 12px; flex: none; }
  .nota { margin: 0; font-size: 12px; }
  .errore { color: var(--red); margin: 0; }
  .azioni { display: flex; justify-content: flex-end; gap: 8px; }
  .modi { display: flex; width: max-content; border: 1px solid var(--ctl); border-radius: 6px; padding: 2px; }
  .modi button { height: 24px; padding: 0 12px; border: 0; border-radius: 4px; background: transparent; cursor: pointer; }
  .modi button.sel { background: var(--raised); }
  .scelta { display: flex; align-items: flex-start; gap: 8px; }
  .avviso-git { margin: 0; color: var(--orange, #e5a64a); }
</style>
