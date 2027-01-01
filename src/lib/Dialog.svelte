<script lang="ts">
  import type { Snippet } from 'svelte';
  import Toast from './Toast.svelte';

  let { open = $bindable(), title, close = 'Nazaj', primary_close = false, children, footer }: {
    open: boolean;
    title: string;
    close?: string;
    primary_close?: boolean;
    children: Snippet;
    /** Stays visible beside the close button. */
    footer?: Snippet;
  } = $props();

  let dialog: HTMLDialogElement;

  // A new title means a new step, which starts at the top.
  $effect(() => {
    if (title) dialog.scrollTo(0, 0);
  });

  $effect(() => {
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  });
</script>

<dialog bind:this={dialog} onclose={() => (open = false)} aria-label={title}>
  {#if open}
    <div class="inner">
      <h1>{title}</h1>
      <div class="body">{@render children()}</div>
      <div class="bottom">
        {@render footer?.()}
        <button class={['btn', { quiet: !primary_close }]} onclick={() => (open = false)}>{close}</button>
      </div>
    </div>
    <Toast />
  {/if}
</dialog>

<style>
  dialog {
    width: 100%;
    max-width: none;
    height: 100dvh;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    background: var(--bg);
    color: var(--foam);
    overscroll-behavior: contain;
  }
  .inner {
    max-width: 34rem;
    min-height: 100%;
    margin: 0 auto;
    padding: 1.2rem 1rem 0;
    display: grid;
    grid-template-rows: auto 1fr auto;
    gap: 1rem;
  }
  .body {
    display: grid;
    gap: 1rem;
    align-content: start;
  }
  .bottom {
    position: sticky;
    bottom: 0;
    display: flex;
    gap: 0.8rem;
    margin: 0 -1rem;
    padding: 0.8rem 1rem max(1rem, env(safe-area-inset-bottom));
    background: var(--bg);
  }
  /* The main button is wider and on the right, under the thumb. */
  .bottom > :global(.btn) {
    flex: 2 1 0;
  }
  .bottom > :global(.quiet) {
    flex-grow: 1;
    order: -1;
  }

  @media (max-height: 720px) {
    h1 {
      font-size: 1.5rem;
    }
    .inner {
      gap: 0.7rem;
      padding-top: 0.9rem;
    }
    .body {
      gap: 0.7rem;
    }
    .bottom {
      padding-block: 0.6rem max(0.7rem, env(safe-area-inset-bottom));
    }
  }
</style>
