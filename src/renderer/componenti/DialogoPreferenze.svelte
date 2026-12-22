<script lang="ts" module>
  /** La pagina aperta l'ultima volta: le impostazioni si riaprono lì. */
  let ultimaPagina: 'aspetto' | 'comportamento' | 'agenti' | 'interfaccia' | 'claude' | 'notifiche' | 'lingua' | 'estensioni' = 'aspetto';
</script>

<script lang="ts">
  import { ASPETTO_CHAT_PREDEFINITO, type AspettoChatDto, type ChiavePreferenzaDto } from '../../presentation/contracts/api';
  import Dialogo from './Dialogo.svelte';
  import TesseraAgente from './TesseraAgente.svelte';
  import AnteprimaTerminale from './AnteprimaTerminale.svelte';
  import OpzioniAmbiente from './OpzioniAmbiente.svelte';
  import PaginaEstensioni from './PaginaEstensioni.svelte';
  import { caratteriInstallati, TEMI, TERMINALE_PREDEFINITO, type Tema } from '../temiTerminale';
  import type { TerminaleDto } from '../../presentation/contracts/api';
  import { untrack } from 'svelte';
  import { impostaPreferenza, ui } from '../stato.svelte';
  import { t } from '../i18n.svelte';
  import { LINGUE_DISPONIBILI, nomeLingua } from '../../presentation/contracts/lingue/lingue';

  const chiudi = () => (ui.dialogo = null);

  // Le sezioni, come nelle impostazioni degli IDE JetBrains: albero a sinistra con ricerca, una pagina per volta a destra.
  type IdPagina = 'aspetto' | 'comportamento' | 'agenti' | 'interfaccia' | 'chat' | 'claude' | 'notifiche' | 'lingua' | 'estensioni';
  const PAGINE = $derived<{ id: IdPagina; gruppo: string | null; titolo: string; parole: string }[]>([
    { id: 'aspetto', gruppo: t('impostazioni:gruppi.terminale'), titolo: t('impostazioni:pagine.aspetto.titolo'), parole: t('impostazioni:pagine.aspetto.parole') },
    { id: 'comportamento', gruppo: t('impostazioni:gruppi.terminale'), titolo: t('impostazioni:pagine.comportamento.titolo'), parole: t('impostazioni:pagine.comportamento.parole') },
    { id: 'agenti', gruppo: t('impostazioni:gruppi.agenti'), titolo: t('impostazioni:pagine.agenti.titolo'), parole: t('impostazioni:pagine.agenti.parole') },
    { id: 'interfaccia', gruppo: t('impostazioni:gruppi.agenti'), titolo: t('impostazioni:pagine.interfaccia.titolo'), parole: t('impostazioni:pagine.interfaccia.parole') },
    { id: 'chat', gruppo: t('impostazioni:gruppi.agenti'), titolo: t('impostazioni:pagine.chat.titolo'), parole: t('impostazioni:pagine.chat.parole') },
    { id: 'claude', gruppo: t('impostazioni:gruppi.agenti'), titolo: t('impostazioni:pagine.claude.titolo'), parole: t('impostazioni:pagine.claude.parole') },
    { id: 'notifiche', gruppo: null, titolo: t('impostazioni:pagine.notifiche.titolo'), parole: t('impostazioni:pagine.notifiche.parole') },
    { id: 'lingua', gruppo: null, titolo: t('lingua.titolo'), parole: t('lingua.parole') },
    { id: 'estensioni', gruppo: null, titolo: t('estensioni:pagina.titolo'), parole: t('estensioni:pagina.parole') },
  ]);
  let pagina = $state<IdPagina>(ultimaPagina);
  $effect(() => { ultimaPagina = pagina; });
  let cerca = $state('');
  const visibili = $derived.by(() => {
    const q = cerca.trim().toLowerCase();
    return q ? PAGINE.filter((x) => `${x.gruppo ?? ''} ${x.titolo} ${x.parole}`.toLowerCase().includes(q)) : PAGINE;
  });
  // La ricerca porta sulla prima pagina che corrisponde, se quella aperta non c'è più.
  $effect(() => { if (visibili.length && !visibili.some((x) => x.id === pagina)) pagina = visibili[0]!.id; });
  const gruppi = $derived.by(() => {
    const m = new Map<string | null, typeof PAGINE>();
    for (const x of visibili) m.set(x.gruppo, [...(m.get(x.gruppo) ?? []), x]);
    return [...m];
  });
  const attuale = $derived(PAGINE.find((x) => x.id === pagina)!);
  function tastiAlbero(e: KeyboardEvent) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const i = visibili.findIndex((x) => x.id === pagina);
    const n = visibili[(i + (e.key === 'ArrowDown' ? 1 : -1) + visibili.length) % visibili.length];
    if (n) { pagina = n.id; queueMicrotask(() => document.querySelector<HTMLElement>(`.albero-impostazioni [data-pagina="${n.id}"]`)?.focus()); }
  }

  // Le opzioni di Claude si applicano con un pulsante: non si chiude con modifiche in sospeso.
  let claudeModificato = $state(false);
  let salvaClaude = $state<() => Promise<boolean>>();
  let scartaClaude = $state<() => void>();
  let applicateClaude = $state(false);
  let applicando = $state(false);
  async function applica() { if (!salvaClaude) return; applicando = true; await salvaClaude(); applicando = false; }
  let avvisoClaude = $state(false);
  function trattieni(): boolean {
    if (!claudeModificato) return false;
    pagina = 'claude'; cerca = ''; avvisoClaude = true;
    return true;
  }
  $effect(() => { if (!claudeModificato) avvisoClaude = false; });
  const AGENTI = [
    { id: 'claude', nome: 'Claude Code', programma: 'claude' },
    { id: 'codex', nome: 'Codex', programma: 'codex' },
    { id: 'shell', nome: 'PowerShell', programma: 'powershell.exe' },
  ] as const;
  let errori = $state<Record<string, string>>({});
  const p = $derived(ui.preferenze);
  // La bozza segue gli spostamenti dei cursori per l'anteprima; si salva al rilascio (change), e si riallinea a ciò che è salvato.
  let bozza = $state<TerminaleDto>({ ...(ui.preferenze?.terminale ?? TERMINALE_PREDEFINITO) });
  $effect(() => { const t = ui.preferenze?.terminale; if (t) untrack(() => (bozza = { ...t })); });
  const installati = caratteriInstallati();
  const ID_TEMI = Object.keys(TEMI) as TerminaleDto['tema'][];
  const nomeTema = (x: Tema) => (x.variante ? t(`impostazioni:aspetto.variante.${x.variante}`, { nome: x.nome }) : x.nome);
  async function salvaT<K extends keyof TerminaleDto>(k: K, v: TerminaleDto[K]) {
    bozza = { ...bozza, [k]: v };
    await imposta(`terminale.${k}`, typeof v === 'boolean' ? (v ? 'si' : 'no') : String(v));
  }
  let bozzaChat = $state<AspettoChatDto>({ ...(ui.preferenze?.chat ?? ASPETTO_CHAT_PREDEFINITO) });
  $effect(() => { const c = ui.preferenze?.chat; if (c) untrack(() => (bozzaChat = { ...c })); });
  async function salvaC<K extends keyof AspettoChatDto>(k: K, v: AspettoChatDto[K]) {
    bozzaChat = { ...bozzaChat, [k]: v };
    await imposta(`chat.${k}`, String(v));
  }
  async function predefiniti() {
    if (pagina === 'chat') { for (const k of Object.keys(ASPETTO_CHAT_PREDEFINITO) as (keyof AspettoChatDto)[]) await imposta(`chat.${k}`, ''); return; }
    for (const k of Object.keys(TERMINALE_PREDEFINITO) as (keyof TerminaleDto)[]) await imposta(`terminale.${k}`, '');
  }

  async function imposta(chiave: ChiavePreferenzaDto, valore: string) {
    const e = await impostaPreferenza(chiave, valore);
    errori = { ...errori, [chiave]: e ?? '' };
  }
  async function sfoglia(id: 'claude' | 'codex' | 'shell', nome: string) {
    const f = await window.ade.sistema.scegliProgramma(t('impostazioni:agenti.dove', { nome }));
    if (f) await imposta(`percorso.${id}`, f);
  }
</script>

<Dialogo titolo={t('impostazioni:titolo')} {chiudi} impostazioni {trattieni}>
  <div class="impostazioni">
    <nav class="lato" aria-label={t('impostazioni:sezioni')}>
      <input class="cerca" type="search" placeholder={t('impostazioni:cerca')} aria-label={t('impostazioni:cerca')} bind:value={cerca} />
      <div class="albero-impostazioni" role="tree" aria-label={t('impostazioni:albero')} tabindex="-1" onkeydown={tastiAlbero}>
        {#each gruppi as [gruppo, voci] (gruppo ?? '')}
          {#if gruppo}<div class="gruppo" role="presentation">{gruppo}</div>{/if}
          {#each voci as v (v.id)}
            <button role="treeitem" aria-selected={pagina === v.id} class:figlio={!!gruppo} class:sel={pagina === v.id} data-pagina={v.id} tabindex={pagina === v.id ? 0 : -1} onclick={() => (pagina = v.id)}>
              {v.titolo}{#if v.id === 'claude' && claudeModificato}<span class="pallino" title={t('impostazioni:nonApplicate')} aria-label={t('impostazioni:nonApplicate')}>●</span>{/if}
            </button>
          {/each}
        {:else}
          <p class="vuoto">{t('impostazioni:nessunRisultato', { testo: cerca })}</p>
        {/each}
      </div>
    </nav>

    <section class="pagina" aria-labelledby="titolo-pagina">
      <header class="testa">
        <h3 id="titolo-pagina">{#if attuale.gruppo}<span class="briciola">{attuale.gruppo}</span><span class="sep" aria-hidden="true">›</span>{/if}{attuale.titolo}</h3>
        {#if (pagina === 'aspetto' || pagina === 'comportamento' || pagina === 'chat') && p}<button class="link" onclick={() => void predefiniti()} title={t('impostazioni:predefinitiAiuto')}>{t('impostazioni:predefiniti')}</button>{/if}
      </header>
      <div class="contenuto">
        {#if !p}
          <p class="secondario">{t('impostazioni:lettura')}</p>
        {:else if pagina === 'aspetto'}
          <AnteprimaTerminale profilo={bozza} />
          <div class="separatore"><span>{t('impostazioni:aspetto.tema')}</span></div>
          <div class="temi" role="radiogroup" aria-label={t('impostazioni:aspetto.temaColori')}>
            {#each ID_TEMI as id (id)}
              {@const tema = TEMI[id]}
              <button class="tema" role="radio" aria-checked={bozza.tema === id} title={nomeTema(tema)} onclick={() => void salvaT('tema', id)} style:background={tema.sfondo} style:color={tema.testo}>
                <span class="nome-tema">{nomeTema(tema)}</span>
                <span class="campioni">{#each tema.ansi.slice(1, 7) as c, i (i)}<i style:background={c}></i>{/each}</span>
              </button>
            {/each}
          </div>
          <div class="separatore"><span>{t('impostazioni:aspetto.carattere')}</span></div>
          <div class="campi">
            <label for="pr-carattere">{t('impostazioni:aspetto.famiglia')}</label>
            <div><input id="pr-carattere" class="lungo" list="pr-caratteri" bind:value={bozza.carattere} placeholder="JetBrains Mono" onchange={() => void salvaT('carattere', bozza.carattere)} />
              <datalist id="pr-caratteri">{#each installati as c (c)}<option value={c}></option>{/each}</datalist>
              {#if errori['terminale.carattere']}<p class="errore" role="alert">{errori['terminale.carattere']}</p>{:else}<p class="aiuto">{t('impostazioni:aspetto.famigliaAiuto')}</p>{/if}</div>

            <label for="pr-dimensione">{t('impostazioni:aspetto.dimensione')}</label>
            <div class="cursore-num"><input id="pr-dimensione" type="range" min="9" max="24" step="1" bind:value={bozza.dimensione} onchange={() => void salvaT('dimensione', Number(bozza.dimensione))} /><span class="valore">{bozza.dimensione} pt</span></div>

            <span class="etichetta">{t('impostazioni:aspetto.peso')}</span>
            <div class="segmenti" role="radiogroup" aria-label={t('impostazioni:aspetto.pesoEtichetta')}>
              {#each [['leggero', t('impostazioni:aspetto.pesi.leggero')], ['normale', t('impostazioni:aspetto.pesi.normale')], ['medio', t('impostazioni:aspetto.pesi.medio')]] as [v, n] (v)}<button role="radio" aria-checked={bozza.peso === v} onclick={() => void salvaT('peso', v as TerminaleDto['peso'])}>{n}</button>{/each}
            </div>

            <label for="pr-interlinea">{t('impostazioni:aspetto.interlinea')}</label>
            <div class="cursore-num"><input id="pr-interlinea" type="range" min="1" max="2" step="0.05" bind:value={bozza.interlinea} onchange={() => void salvaT('interlinea', Number(bozza.interlinea))} /><span class="valore">{Number(bozza.interlinea).toFixed(2)}×</span></div>

            <label for="pr-spaziatura">{t('impostazioni:aspetto.spaziatura')}</label>
            <div class="cursore-num"><input id="pr-spaziatura" type="range" min="0" max="5" step="1" bind:value={bozza.spaziatura} onchange={() => void salvaT('spaziatura', Number(bozza.spaziatura))} /><span class="valore">{bozza.spaziatura} px</span></div>
          </div>
        {:else if pagina === 'comportamento'}
          <div class="separatore"><span>{t('impostazioni:comportamento.cursore')}</span></div>
          <div class="campi">
            <span class="etichetta">{t('impostazioni:comportamento.forma')}</span>
            <div class="riga-opz">
              <div class="segmenti" role="radiogroup" aria-label={t('impostazioni:comportamento.formaEtichetta')}>
                {#each [['blocco', t('impostazioni:comportamento.forme.blocco')], ['barra', t('impostazioni:comportamento.forme.barra')], ['sottolineato', t('impostazioni:comportamento.forme.sottolineato')]] as [v, n] (v)}<button role="radio" aria-checked={bozza.cursore === v} onclick={() => void salvaT('cursore', v as TerminaleDto['cursore'])}>{n}</button>{/each}
              </div>
              <label class="scelta"><input type="checkbox" checked={bozza.lampeggio} onchange={(e) => void salvaT('lampeggio', e.currentTarget.checked)} /> <span>{t('impostazioni:comportamento.lampeggia')}</span></label>
            </div>
          </div>
          <div class="separatore"><span>{t('impostazioni:comportamento.leggibilita')}</span></div>
          <div class="campi">
            <label for="pr-contrasto">{t('impostazioni:comportamento.contrasto')}</label>
            <div><div class="cursore-num"><input id="pr-contrasto" type="range" min="1" max="7" step="0.5" bind:value={bozza.contrasto} onchange={() => void salvaT('contrasto', Number(bozza.contrasto))} /><span class="valore">{Number(bozza.contrasto) === 1 ? t('impostazioni:comportamento.contrastoSpento') : bozza.contrasto + ':1'}</span></div>
              <p class="aiuto">{t('impostazioni:comportamento.contrastoAiuto')}</p></div>
            <span class="etichetta"></span>
            <label class="scelta"><input type="checkbox" checked={bozza.grassettoBrillante} onchange={(e) => void salvaT('grassettoBrillante', e.currentTarget.checked)} /> <span>{t('impostazioni:comportamento.grassettoBrillante')}</span></label>
          </div>
          <div class="separatore"><span>{t('impostazioni:comportamento.testo')}</span></div>
          <div class="campi">
            <label for="pr-storico">{t('impostazioni:comportamento.storico')}</label>
            <div><div class="cursore-num"><input id="pr-storico" type="number" min="1000" max="100000" step="1000" bind:value={bozza.storico} onchange={() => void salvaT('storico', Number(bozza.storico))} /><span class="valore">{t('impostazioni:comportamento.righe')}</span></div>
              {#if errori['terminale.storico']}<p class="errore" role="alert">{errori['terminale.storico']}</p>{:else}<p class="aiuto">{t('impostazioni:comportamento.storicoAiuto')}</p>{/if}</div>
            <span class="etichetta"></span>
            <label class="scelta"><input type="checkbox" checked={bozza.copiaSelezione} onchange={(e) => void salvaT('copiaSelezione', e.currentTarget.checked)} /> <span>{t('impostazioni:comportamento.copiaSelezione')}</span></label>
          </div>
        {:else if pagina === 'agenti'}
          <p class="aiuto alto">{t('impostazioni:agenti.aiuto')}</p>
          <div class="tabella" role="table" aria-label={t('impostazioni:agenti.etichetta')}>
            {#each AGENTI as a (a.id)}
              {@const scelto = p.percorsi[a.id]}
              {@const trovato = ui.agenti?.[a.id] ?? null}
              <div class="agente" role="row">
                <span role="cell" class="nome-agente"><TesseraAgente id={a.id} /><span class="forte">{a.nome}</span></span>
                <span role="cell" class="testo">
                  <span class="mono tronca" class:secondario={!scelto} title={scelto ?? trovato ?? ''}>{scelto ? scelto : trovato ? trovato : t('impostazioni:agenti.nonTrovato', { programma: a.programma })}</span>
                  <span class="piccolo secondario">{scelto ? t('impostazioni:agenti.percorsoScelto') : trovato ? t('impostazioni:agenti.dalPath') : ''}</span>
                  {#if errori[`percorso.${a.id}`]}<span class="errore" role="alert">{errori[`percorso.${a.id}`]}</span>{/if}
                </span>
                <span role="cell" class="azioni-agente">
                  {#if scelto}<button class="btn" onclick={() => void imposta(`percorso.${a.id}`, '')}>{t('impostazioni:agenti.usaPath')}</button>{/if}
                  <button class="btn" onclick={() => void sfoglia(a.id, a.nome)}>{t('impostazioni:agenti.sfoglia')}</button>
                </span>
              </div>
            {/each}
          </div>
        {:else if pagina === 'interfaccia'}
          <div class="interfacce" role="radiogroup" aria-label={t('impostazioni:interfaccia.etichetta')}>
            {#each ['chat', 'terminale'] as const as id (id)}
              <button class="interfaccia" role="radio" aria-checked={p.interfacciaClaude === id} onclick={() => void imposta('claude.interfaccia', id)}>
                <span class="forte">{t(`impostazioni:interfaccia.${id}.titolo`)}</span>
                <span class="secondario">{t(`impostazioni:interfaccia.${id}.testo`)}</span>
              </button>
            {/each}
          </div>
          {#if errori['claude.interfaccia']}<p class="errore" role="alert">{errori['claude.interfaccia']}</p>{/if}
          <p class="aiuto">{t('impostazioni:interfaccia.aiuto')}</p>
        {:else if pagina === 'chat'}
          <div class="anteprima-chat" style:--ui={bozzaChat.carattere ? bozzaChat.carattere + ', var(--ui-base)' : undefined} style:--mono={bozzaChat.carattereCodice ? bozzaChat.carattereCodice + ', var(--mono-base)' : undefined} style:zoom={bozzaChat.dimensione / 100}>
            <p>{t('impostazioni:chat.anteprima').split('`')[0]}<code>{t('impostazioni:chat.anteprima').split('`')[1]}</code>{t('impostazioni:chat.anteprima').split('`')[2]}</p>
          </div>
          <div class="campi">
            <label for="pr-chat-vista">{t('impostazioni:chat.vista')}</label>
            <div><select id="pr-chat-vista" value={bozzaChat.vista} onchange={(e) => void salvaC('vista', e.currentTarget.value as AspettoChatDto['vista'])}>
                <option value="essenziale">{t('impostazioni:chat.essenziale')}</option><option value="dettagliata">{t('impostazioni:chat.dettagliata')}</option>
              </select><p class="aiuto">{t('impostazioni:chat.vistaAiuto')}</p></div>

            <label for="pr-chat-carattere">{t('impostazioni:chat.carattere')}</label>
            <div><input id="pr-chat-carattere" class="lungo" list="pr-caratteri-chat" bind:value={bozzaChat.carattere} placeholder="Inter" onchange={() => void salvaC('carattere', bozzaChat.carattere)} />
              <datalist id="pr-caratteri-chat">{#each installati as c (c)}<option value={c}></option>{/each}</datalist>
              {#if errori['chat.carattere']}<p class="errore" role="alert">{errori['chat.carattere']}</p>{:else}<p class="aiuto">{t('impostazioni:chat.carattereAiuto')}</p>{/if}</div>

            <label for="pr-chat-codice">{t('impostazioni:chat.codice')}</label>
            <div><input id="pr-chat-codice" class="lungo" list="pr-caratteri-chat" bind:value={bozzaChat.carattereCodice} placeholder="JetBrains Mono" onchange={() => void salvaC('carattereCodice', bozzaChat.carattereCodice)} />
              {#if errori['chat.carattereCodice']}<p class="errore" role="alert">{errori['chat.carattereCodice']}</p>{:else}<p class="aiuto">{t('impostazioni:chat.codiceAiuto')}</p>{/if}</div>

            <label for="pr-chat-dimensione">{t('impostazioni:chat.dimensione')}</label>
            <div class="cursore-num"><input id="pr-chat-dimensione" type="range" min="80" max="150" step="5" bind:value={bozzaChat.dimensione} onchange={() => void salvaC('dimensione', Number(bozzaChat.dimensione))} /><span class="valore">{bozzaChat.dimensione}%</span></div>

            <label for="pr-chat-larghezza">{t('impostazioni:chat.larghezza')}</label>
            <div class="cursore-num"><input id="pr-chat-larghezza" type="range" min="600" max="1600" step="20" bind:value={bozzaChat.larghezza} onchange={() => void salvaC('larghezza', Number(bozzaChat.larghezza))} /><span class="valore">{bozzaChat.larghezza} px</span></div>
          </div>
        {:else if pagina === 'claude'}
          {#if avvisoClaude}<div class="banda" role="alert">{t('impostazioni:claude.avviso')}</div>{/if}
        {:else if pagina === 'notifiche'}
          <label class="scelta"><input type="checkbox" checked={p.notifiche} onchange={(e) => void imposta('notifiche', e.currentTarget.checked ? 'si' : 'no')} /> <span>{t('impostazioni:notifiche.tiAspetta')}</span></label>
        {:else if pagina === 'lingua'}
          <div class="campi">
            <label for="pr-lingua">{t('lingua.etichetta')}</label>
            <div><select id="pr-lingua" value={p.lingua} onchange={(e) => void imposta('lingua', e.currentTarget.value)}>
                <option value="sistema">{t('lingua.sistema', { lingua: nomeLingua(p.linguaEffettiva) })}</option>
                {#each LINGUE_DISPONIBILI as l (l)}<option value={l}>{nomeLingua(l)}</option>{/each}
              </select>
              {#if errori['lingua']}<p class="errore" role="alert">{errori['lingua']}</p>{:else}<p class="aiuto">{t('lingua.aiuto')}</p>{/if}</div>
          </div>
        {:else if pagina === 'estensioni'}
          <PaginaEstensioni />
        {/if}
        <!-- Le opzioni di Claude restano montate: cambiando pagina le modifiche non applicate non si perdono. -->
        <div class:nascosta={pagina !== 'claude'}>
          <p class="aiuto alto">{t('impostazioni:claude.aiuto')}</p>
          <OpzioniAmbiente livello={{ tipo: 'ailab' }} incorporato bind:modificato={claudeModificato} bind:salva={salvaClaude} bind:scarta={scartaClaude} bind:applicate={applicateClaude} />
        </div>
      </div>
    </section>
  </div>
  <footer class="piede">
    <span class="secondario piccolo" role="status">{claudeModificato ? t('impostazioni:piede.daApplicare') : applicateClaude ? t('impostazioni:piede.applicate') : pagina === 'claude' ? t('impostazioni:piede.conApplica') : t('impostazioni:piede.automatico')}</span>
    <span class="spazio"></span>
    {#if pagina === 'claude' || claudeModificato}
      <button class="btn" disabled={!claudeModificato} onclick={() => scartaClaude?.()}>{t('impostazioni:piede.scarta')}</button>
      <button class="btn primario" disabled={!claudeModificato || applicando} onclick={() => void applica()}>{applicando ? t('impostazioni:piede.applico') : t('impostazioni:piede.applica')}</button>
    {/if}
    <button class="btn" onclick={() => { if (!trattieni()) chiudi(); }}>{t('impostazioni:piede.chiudi')}</button>
  </footer>
</Dialogo>

<style>
  .impostazioni { flex: 1; min-height: 0; display: grid; grid-template-columns: 230px 1fr; }
  .lato { display: flex; flex-direction: column; min-height: 0; border-right: 1px solid var(--line); background: var(--bg); padding: 10px 8px; gap: 8px; }
  .cerca { width: 100%; }
  .albero-impostazioni { flex: 1; overflow: auto; display: flex; flex-direction: column; gap: 1px; outline: none; }
  .gruppo { padding: 10px 8px 4px; font-size: 12px; font-weight: 600; color: var(--text2); }
  .albero-impostazioni button { display: flex; align-items: center; gap: 6px; height: 26px; padding: 0 8px; border: 0; border-radius: 4px; background: transparent; color: var(--text); text-align: left; cursor: pointer; font-size: 13px; }
  .albero-impostazioni button.figlio { padding-left: 20px; }
  .albero-impostazioni button:hover { background: var(--hover); }
  .albero-impostazioni button.sel { background: var(--sel); }
  .albero-impostazioni button:focus-visible { outline: 1px solid var(--tab); outline-offset: -1px; }
  .pallino { color: var(--blue); font-size: 9px; }
  .vuoto { margin: 8px; font-size: 12px; color: var(--text2); }
  .pagina { min-width: 0; min-height: 0; display: flex; flex-direction: column; }
  .testa { display: flex; align-items: center; gap: 12px; padding: 12px 20px 10px; }
  .testa h3 { flex: 1; margin: 0; font-size: 13px; font-weight: 600; }
  .briciola { color: var(--text2); font-weight: 400; }
  .sep { color: var(--text2); margin: 0 6px; font-weight: 400; }
  .link { border: 0; background: transparent; color: var(--blue); cursor: pointer; padding: 0; font-size: 12px; }
  .link:hover { text-decoration: underline; }
  .contenuto { flex: 1; overflow: auto; padding: 4px 20px 20px; }
  .nascosta { display: none; }
  .separatore { display: flex; align-items: center; gap: 8px; margin: 18px 0 10px; font-size: 12px; font-weight: 600; color: var(--text2); }
  .separatore::after { content: ''; flex: 1; height: 1px; background: var(--line); }
  .contenuto > .separatore:first-child { margin-top: 4px; }
  .aiuto { margin: 4px 0 0; font-size: 12px; color: var(--text2); }
  .aiuto.alto { margin: 0 0 12px; }
  .banda { margin: 0 0 12px; padding: 8px 10px; border-radius: 6px; background: color-mix(in srgb, var(--blue) 12%, transparent); box-shadow: inset 2px 0 0 var(--blue); font-size: 12px; }
  .forte { font-weight: 500; }
  .mono { font-family: var(--mono); font-size: 12px; }
  .piccolo { font-size: 12px; }
  .tronca { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .errore { color: var(--red); font-size: 12px; margin: 2px 0 0; }
  .scelta { display: flex; align-items: center; gap: 8px; }
  .campi { display: grid; grid-template-columns: 140px 1fr; gap: 10px 16px; align-items: start; max-width: 620px; }
  .campi > label, .etichetta { padding-top: 5px; color: var(--text); }
  .lungo { width: 100%; max-width: 360px; }
  .temi { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 6px; }
  .tema { height: 46px; border-radius: 6px; border: 1px solid var(--line); padding: 5px 7px; display: flex; flex-direction: column; justify-content: space-between; align-items: flex-start; cursor: pointer; text-align: left; }
  .tema[aria-checked='true'] { outline: 2px solid var(--tab); outline-offset: 1px; }
  .nome-tema { font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
  .campioni { display: flex; gap: 2px; }
  .campioni i { width: 9px; height: 9px; border-radius: 2px; }
  .anteprima-chat { margin-bottom: 16px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); font: 13px/1.55 var(--ui); }
  .anteprima-chat p { margin: 0; }
  .anteprima-chat code { font: 12px var(--mono); padding: 1px 4px; border-radius: 4px; background: var(--raised); }
  .cursore-num { display: flex; align-items: center; gap: 10px; max-width: 360px; }
  .cursore-num input[type='range'] { flex: 1; }
  .cursore-num input[type='number'] { width: 110px; }
  .valore { min-width: 56px; color: var(--text2); font-size: 12px; }
  .segmenti { display: inline-flex; border: 1px solid var(--line); border-radius: 6px; overflow: hidden; justify-self: start; }
  .segmenti button { height: 26px; padding: 0 12px; border: 0; background: transparent; color: var(--text); cursor: pointer; }
  .segmenti button + button { border-left: 1px solid var(--line); }
  .segmenti button[aria-checked='true'] { background: var(--sel); font-weight: 500; }
  .riga-opz { display: flex; align-items: center; gap: 16px; }
  .tabella { border: 1px solid var(--line); border-radius: 6px; overflow: hidden; }
  .agente { display: grid; grid-template-columns: 150px 1fr auto; align-items: center; gap: 12px; padding: 8px 12px; }
  .agente + .agente { border-top: 1px solid var(--line); }
  .nome-agente { display: flex; align-items: center; gap: 8px; }
  .testo { min-width: 0; display: flex; flex-direction: column; }
  .azioni-agente { display: flex; gap: 6px; }
  .piede { display: flex; align-items: center; gap: 8px; padding: 10px 16px; border-top: 1px solid var(--line); }
  .spazio { flex: 1; }
  .interfacce { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px; }
  .interfaccia { display: grid; gap: 4px; align-content: start; text-align: left; padding: 12px 14px; border-radius: 8px; border: 1px solid var(--ctl); background: transparent; cursor: pointer; }
  .interfaccia:hover { background: var(--hover); }
  .interfaccia[aria-checked='true'] { border-color: var(--blue); background: var(--sel); }
</style>
