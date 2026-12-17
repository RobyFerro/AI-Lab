<script lang="ts">
  import type { EsameCartellaDto } from '../../presentation/contracts/api';
  import Dialogo from './Dialogo.svelte';
  import { carica, esito, ui } from '../stato.svelte';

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
  const n = (k: number, uno: string, molti: string) => (k === 1 ? `1 ${uno}` : `${k} ${molti}`);
  function perClaude(x: EsameCartellaDto['claude']): string {
    const parti = [x.istruzioni ? 'CLAUDE.md' : '', x.skill ? n(x.skill, 'skill', 'skill') : '', x.agenti ? n(x.agenti, 'agente', 'agenti') : ''].filter(Boolean);
    return parti.length ? parti.join(' e ').replace(/ e (?=.* e )/, ', ') : '';
  }
</script>

<Dialogo titolo="Aggiungi un progetto" {chiudi}>
  <form onsubmit={aggiungi}>
    <div class="modi" role="radiogroup" aria-label="Da dove parte il progetto">
      <button type="button" role="radio" aria-checked={modo === 'esistente'} class:sel={modo === 'esistente'} onclick={() => (modo = 'esistente')}>Cartella esistente</button>
      <button type="button" role="radio" aria-checked={modo === 'nuova'} class:sel={modo === 'nuova'} onclick={() => (modo = 'nuova')}>Nuova cartella</button>
    </div>
    {#if modo === 'nuova'}
      <div class="campi">
        <label for="dove">Dentro</label>
        <div class="riga">
          <input id="dove" class="mono" bind:value={dove} placeholder="C:\repos" />
          <button type="button" class="btn" onclick={scegliDove}>Sfoglia…</button>
        </div>
        <label for="nome-cartella">Cartella</label>
        <input id="nome-cartella" bind:value={nomeCartella} placeholder="nuovo-progetto" />
        <label for="nome-nuovo">Nome</label>
        <input id="nome-nuovo" bind:value={nome} placeholder={nomeCartella.trim() || 'il nome della cartella'} />
      </div>
      <label class="scelta"><input type="checkbox" bind:checked={conGit} /> <span>Crea un repository Git (ramo main, con un primo commit vuoto per poter fare subito i worktree)</span></label>
      {#if anteprima}<p class="secondario nota">Verrà creata <span class="mono">{anteprima}</span></p>{/if}
      {#if erroreNuova}<p class="errore" role="alert">{erroreNuova}</p>{/if}
      {#if avvisoGit}<p class="avviso-git" role="status">Progetto creato. {avvisoGit}</p>{/if}
      <div class="azioni">
        {#if avvisoGit}
          <button type="button" class="btn primario" onclick={chiudi}>Chiudi</button>
        {:else}
          <button type="submit" class="btn primario" disabled={invio || !dove.trim() || !nomeCartella.trim()}>{invio ? 'Creo…' : 'Crea il progetto'}</button>
          <button type="button" class="btn" onclick={chiudi}>Annulla</button>
        {/if}
      </div>
    {:else}
    <div class="campi">
      <label for="cartella">Cartella</label>
      <div class="riga">
        <input id="cartella" class="mono" bind:value={cartella} placeholder="C:\repos\progetto" />
        <button type="button" class="btn" onclick={scegli}>Sfoglia…</button>
      </div>
      <label for="nome">Nome</label>
      <input id="nome" bind:value={nome} placeholder={esame?.nomeSuggerito || 'il nome della cartella'} />
    </div>
    {#if esame}
      {@const c = perClaude(esame.claude)}
      <div class="trovato" role="status">
        <p class="titolo">Trovato nella cartella</p>
        {#if esame.git}
          <p class="voce"><span class="si">✓</span>Repository Git{esame.git.ramoBase ? `, ramo di base ${esame.git.ramoBase}` : ''}</p>
          {#if esame.git.worktree}<p class="voce"><span class="si">✓</span>{esame.git.worktree === 1 ? '1 worktree già presente: entra' : `${esame.git.worktree} worktree già presenti: entrano`} nel progetto</p>{/if}
        {:else}
          <p class="voce"><span class="no">—</span>Nessun repository Git</p>
        {/if}
        <p class="voce">{#if c}<span class="si">✓</span>Per Claude Code: {c}{:else}<span class="no">—</span>Per Claude Code: nulla. Partirebbe con le sole impostazioni personali{/if}</p>
        <p class="voce">{#if esame.codex.istruzioni}<span class="si">✓</span>Per Codex: AGENTS.md{:else}<span class="no">—</span>Per Codex: nulla. Partirebbe con le sole impostazioni personali{/if}</p>
      </div>
    {/if}
    {#if problema}<p class="errore" role="alert">{problema}</p>{/if}
    <p class="secondario nota">Una cartella senza Git si può aggiungere lo stesso: resta senza worktree finché non diventa un repository.</p>
    {#if ui.avviso && !problema}<p class="errore" role="alert">{ui.avviso.messaggio}</p>{/if}
    <div class="azioni">
      <button type="submit" class="btn primario" disabled={invio || cartella.trim() === '' || !!problema}>Aggiungi il progetto</button>
      <button type="button" class="btn" onclick={chiudi}>Annulla</button>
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
