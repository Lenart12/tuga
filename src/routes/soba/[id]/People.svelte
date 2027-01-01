<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { RoomPlayer } from '#lib/server/rooms.ts';

  let { players, me_id, picked, onpick, children }: {
    /** In the order to show, except that the user always comes last. */
    players: RoomPlayer[];
    me_id: string;
    picked: string[];
    onpick: (id: string) => void;
    /** More tiles after the people. */
    children?: Snippet;
  } = $props();

  const others_first = $derived([...players].sort((a, b) => Number(a.id === me_id) - Number(b.id === me_id)));
</script>

<div class="people">
  {#each others_first as p (p.id)}
    <button aria-pressed={picked.includes(p.id)} onclick={() => onpick(p.id)}>
      <span>{picked.includes(p.id) ? '✅' : p.emoji}</span>{p.id === me_id ? 'Jaz' : p.name}
    </button>
  {/each}
  {@render children?.()}
</div>

<style>
  .people {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.6rem;
  }
  /* The extra tiles come from the parent, so they are matched without the scope. */
  .people :global(button) {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 0.4rem;
    min-height: 3.9rem;
    padding: 0.3rem 0.35rem;
    border: 4px solid var(--line);
    border-radius: 1.2rem;
    background: var(--panel);
    font-size: 1.1rem;
    font-weight: 750;
    line-height: 1.15;
    text-align: left;
    overflow-wrap: anywhere;
    user-select: none;
  }
  .people :global(button:active) {
    background: var(--beer);
    color: var(--bg);
  }
  .people :global(button[aria-pressed='true']) {
    border-color: var(--beer);
    background: var(--panel-2);
  }
  .people :global(span) {
    font-size: 1.6rem;
    line-height: 1.1;
  }
</style>
