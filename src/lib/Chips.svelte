<script lang="ts" generics="T extends string | number">
  let { label, note, options, value, onpick, text = String, columns = 4 }: {
    label: string;
    note?: string;
    options: readonly T[];
    value: T | null;
    onpick: (value: T) => void;
    text?: (value: T) => string;
    columns?: number;
  } = $props();
</script>

<div class="field" role="group" aria-label={label}>
  <p>{label}{#if note}<small>{note}</small>{/if}</p>
  <div class="chips" style:--columns={columns}>
    {#each options as option (option)}
      <button type="button" aria-pressed={value === option} onclick={() => onpick(option)}>{text(option)}</button>
    {/each}
  </div>
</div>

<style>
  small {
    margin-left: 0.6rem;
    font-size: 1rem;
    font-weight: 500;
    color: var(--dim);
  }
  .chips {
    display: grid;
    grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
    gap: 0.5rem;
  }
  button {
    min-height: 3.25rem;
    padding: 0;
    border: 4px solid transparent;
    border-radius: 1rem;
    background: var(--panel-2);
    font-size: 1.05rem;
    font-weight: 750;
    white-space: nowrap;
  }
  button[aria-pressed='true'] {
    border-color: var(--beer);
  }
</style>
