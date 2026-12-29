<script lang="ts">
  import type { Mix } from './drinks.ts';

  let { mix, value, onpick }: {
    mix: Mix;
    /** Null when the drinkers have different usual ratios. */
    value: string | null;
    onpick: (ratio: string) => void;
  } = $props();
</script>

<div class="ratio" role="group" aria-label="Razmerje {mix.parts}">
  <p>{mix.parts}{#if value === null}<small>vsak po svoje</small>{/if}</p>
  <div class="chips">
    {#each mix.ratios as ratio (ratio)}
      <button type="button" aria-pressed={value === ratio} onclick={() => onpick(ratio)}>{ratio}</button>
    {/each}
  </div>
</div>

<style>
  .ratio {
    display: grid;
    gap: 0.4rem;
  }
  p {
    font-weight: 700;
  }
  small {
    margin-left: 0.6rem;
    font-size: 1rem;
    font-weight: 500;
    color: var(--dim);
  }
  .chips {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.6rem;
  }
  button {
    min-height: 3.25rem;
    padding: 0;
    border: 4px solid transparent;
    border-radius: 1rem;
    background: var(--panel-2);
    font-size: 1.2rem;
    font-weight: 750;
  }
  button[aria-pressed='true'] {
    border-color: var(--beer);
  }
</style>
