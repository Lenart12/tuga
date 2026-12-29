<script lang="ts">
  import { refreshAll } from '$app/navigation';
  import { page } from '$app/state';
  import { api, message_of } from '#lib/api.ts';
  import Face from '#lib/Face.svelte';
  import Onboarding from '#lib/Onboarding.svelte';
  import { toast } from '#lib/toast.svelte.ts';
  import Party from './Party.svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();

  async function join(claim?: string) {
    try {
      await api('POST', `/api/soba/${page.params.id}/clan`, { claim });
      await refreshAll();
    } catch (error) {
      toast.show(message_of(error));
    }
  }

  async function signed_up() {
    if (data.guests.length) await refreshAll();
    else await join();
  }
</script>

<svelte:head><title>{data.title} | Tuga</title></svelte:head>

{#if data.state && data.me}
  {#key data.state.room.id}
    <Party initial={data.state} me_id={data.me.id} />
  {/key}
{:else}
  <main class="page">
    <Face mood={1} size="5.5rem" />
    <h1>{data.title}</h1>
    {#if !data.me}
      <Onboarding ondone={signed_up} />
    {:else}
      {#if data.guests.length}
        <h2>Ti je kdo že kaj zapisal?</h2>
        <p>Če si na seznamu, izberi sebe in pijače so tvoje.</p>
        {#each data.guests as guest (guest.id)}
          <button class="btn outline" onclick={() => join(guest.id)}>{guest.emoji} {guest.name}, to sem jaz</button>
        {/each}
      {/if}
      <button class="btn" onclick={() => join()}>{data.guests.length ? 'Nisem na seznamu, pridruži me' : 'Pridruži me'}</button>
    {/if}
  </main>
{/if}
