<script lang="ts">
  import { untrack } from 'svelte';
  import { menuContesto, type MenuContestoAperto, type VoceContesto } from '../menuContesto.svelte';

  let { m: aperto }: { m: MenuContestoAperto } = $props();
  // Fissato all'apertura: chiuso il menu, la prop non c'è più.
  const m = untrack(() => aperto);
  let el = $state<HTMLDivElement>();
  let x = $state(m.x), y = $state(m.y);
  $effect(() => {
    if (!el) return;
    x = Math.max(4, Math.min(m.x, window.innerWidth - el.offsetWidth - 4));
    y = Math.max(4, Math.min(m.y, window.innerHeight - el.offsetHeight - 4));
    el.querySelector<HTMLElement>('button:not(:disabled)')?.focus();
  });
  function chiudi(fuoco = true) { menuContesto.aperto = null; if (fuoco && m.ritorno.isConnected) m.ritorno.focus(); }
  function prendi(v: VoceContesto) { chiudi(); v.esegui(); }
  function tasti(e: KeyboardEvent) {
    const voci = [...(el?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
    const i = voci.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') chiudi();
    else if (e.key === 'Tab') chiudi(false);
    else if (e.key === 'ArrowDown') voci[(i + 1) % voci.length]?.focus();
    else if (e.key === 'ArrowUp') voci[(i - 1 + voci.length) % voci.length]?.focus();
    else return;
    e.preventDefault(); e.stopPropagation();
  }
</script>

<div class="velo" role="presentation" onpointerdown={() => chiudi(false)} oncontextmenu={(e) => { e.preventDefault(); chiudi(false); }}></div>
<div class="menu" role="menu" tabindex="-1" aria-label={m.etichetta} bind:this={el} style:left="{x}px" style:top="{y}px" onkeydown={tasti} oncontextmenu={(e) => e.preventDefault()}>
  {#each m.voci as v, i (i)}
    {#if v.separa && i > 0}<div class="linea" role="separator"></div>{/if}
    <button role="menuitem" class:rossa={v.rossa} disabled={v.spenta} onpointermove={(e) => e.currentTarget.focus()} onclick={() => prendi(v)}><span>{v.testo}</span>{#if v.tasto}<span class="tasto">{v.tasto}</span>{/if}</button>
  {/each}
</div>

<style>
  .velo { position: fixed; inset: 0; z-index: 90; }
  .menu { position: fixed; z-index: 91; min-width: 200px; max-width: 420px; padding: 4px; border: 1px solid var(--ctl); border-radius: 8px; background: var(--panel); box-shadow: var(--ombra); outline: none; }
  button { display: flex; align-items: center; gap: 16px; width: 100%; height: 28px; padding: 0 8px; border: 0; border-radius: 4px; background: transparent; color: var(--text); text-align: left; white-space: nowrap; cursor: pointer; }
  button:hover:not(:disabled), button:focus-visible, button:focus { background: var(--sel); outline: none; }
  button:disabled { opacity: .5; cursor: default; }
  button span:first-child { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .rossa { color: var(--red); }
  .tasto { color: var(--text2); font-size: 12px; }
  .linea { height: 1px; margin: 4px 0; background: var(--line); }
</style>
