<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Incident } from '#lib/server/incidents.ts';

  let { incident, reporter, time, children }: {
    incident: Incident;
    reporter: string;
    time: string;
    children: Snippet;
  } = $props();

  let broken = $state(false);
</script>

<li>
  <p class="head">🚨 Incident</p>
  {#if incident.media && broken}
    <p class="media note">Ta telefon posnetka ne zna predvajati.</p>
  {:else if incident.media && incident.media_type?.startsWith('video')}
    <!-- svelte-ignore a11y_media_has_caption -->
    <video class="media" src="/incident/{incident.media}#t=0.001" controls playsinline preload="metadata" onerror={() => (broken = true)}></video>
  {:else if incident.media}
    <img class="media" src="/incident/{incident.media}" alt="Incident" loading="lazy" />
  {/if}
  {#if incident.text}<p class="text">{incident.text}</p>{/if}
  <div class="foot">
    <small>{time}, poroča {reporter}</small>
    {@render children()}
  </div>
</li>

<style>
  li {
    border: 4px solid var(--doom);
    border-radius: 1.2rem;
    background: var(--panel);
    overflow: hidden;
  }
  .head {
    padding: 0.5rem 0.9rem;
    background: var(--doom);
    color: var(--bg);
    font: 400 1.2rem/1.2 var(--display);
  }
  .media {
    display: block;
    width: 100%;
    max-height: 45vh;
    object-fit: contain;
    background: #000;
  }
  .note {
    padding: 2rem 1rem;
    text-align: center;
  }
  .text {
    padding: 0.8rem 0.9rem 0;
    font-size: 1.3rem;
    font-weight: 700;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }
  .foot {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.7rem;
    min-height: 3.6rem;
    padding: 0.4rem 0.5rem 0.4rem 0.9rem;
  }
  small {
    font-size: 1rem;
    color: var(--dim);
  }
  .foot :global(button) {
    background: var(--panel-2);
  }
  .foot :global(button.sure) {
    background: var(--doom);
  }
</style>
