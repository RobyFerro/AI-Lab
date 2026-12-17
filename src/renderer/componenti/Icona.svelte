<script lang="ts">
  import { ICONE, type NomeIcona } from '../icone';
  let { nome, dim = 16 }: { nome: NomeIcona; dim?: number } = $props();
</script>

<svg width={dim} height={dim} viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none">{@html ICONE[nome]}</svg>
