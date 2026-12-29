<script lang="ts">
  import '@fontsource/bungee/latin.css';
  import '@fontsource/bungee/latin-ext.css';
  import '@fontsource-variable/atkinson-hyperlegible-next';
  import '../app.css';
  import { toast } from '#lib/toast.svelte.ts';

  let { children } = $props();

  function run_action() {
    const action = toast.current?.action;
    toast.hide();
    action?.run();
  }
</script>

<svelte:head><title>Tuga counter of doom</title></svelte:head>

{@render children()}

<div class="toast" role="status" popover="manual" {@attach (node) => {
  // Re-opening the popover keeps the toast above dialogs.
  if (node.matches(':popover-open')) node.hidePopover();
  if (toast.current) node.showPopover();
}}>
  {#if toast.current}
    <p>{toast.current.text}</p>
    {#if toast.current.action}
      <button class="btn danger" onclick={run_action}>{toast.current.action.label}</button>
    {/if}
    <button class="btn quiet" onclick={() => toast.hide()}>V redu</button>
  {/if}
</div>

<style>
  .toast {
    position: fixed;
    inset: calc(0.75rem + env(safe-area-inset-top)) 0.75rem auto;
    width: auto;
    max-width: 32rem;
    margin: 0 auto;
    padding: 1rem;
    border: 3px solid var(--beer);
    border-radius: 1rem;
    background: var(--panel);
    color: var(--foam);
    font-size: 1.1rem;
    font-weight: 700;
  }
  .toast:popover-open {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    align-items: center;
  }
  .toast p {
    flex: 1 1 100%;
  }
  .toast .btn {
    flex: 1;
    min-height: 3.25rem;
  }
</style>
