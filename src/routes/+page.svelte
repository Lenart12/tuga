<script lang="ts">
  import { goto, refreshAll } from '$app/navigation';
  import { api, message_of } from '#lib/api.ts';
  import { count_drinks } from '#lib/drinks.ts';
  import Face from '#lib/Face.svelte';
  import LevelBar from '#lib/LevelBar.svelte';
  import Onboarding from '#lib/Onboarding.svelte';
  import { toast } from '#lib/toast.svelte.ts';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  const date = (ts: number) => new Date(ts).toLocaleDateString('sl-SI', { day: 'numeric', month: 'long' });
  let title = $state(`Žurka ${new Date().toLocaleDateString('sl-SI', { day: 'numeric', month: 'long' })}`);
  let creating = $state(false);

  async function create(event: SubmitEvent) {
    event.preventDefault();
    creating = true;
    try {
      const { id } = await api<{ id: string }>('POST', '/api/soba', { title });
      await goto(`/soba/${id}`);
    } catch (error) {
      toast.show(message_of(error));
    }
    creating = false;
  }
</script>

<main class="page">
  <header>
    <Face mood={data.me ? 1 : 0} size="min(5.5rem, 12vh)" />
    <h1>Tuga <span>counter of doom</span></h1>
  </header>

  {#if data.me}
    {#if data.season}
      <a class="wrapped" href="/wrapped/{data.season}">
        <span>Tuga Wrapped {data.season}</span>
        <small>Tvoje leto je pripravljeno. Poglej, kaj si naredil/a.</small>
      </a>
    {/if}

    <form class="panel stack" onsubmit={create}>
      <label class="field">
        Nova žurka
        <input bind:value={title} maxlength="40" required />
      </label>
      <button class="btn" disabled={creating}>Začni žurko</button>
      <p class="dim">Drugi se pridružijo s QR kodo v sobi.</p>
    </form>

    {#if data.rooms.length}
      <section class="stack">
        <h2>Tvoje žurke</h2>
        <ul class="rooms">
          {#each data.rooms as room (room.id)}
            <li>
              <a href="/soba/{room.id}">
                <strong>{room.title}</strong>
                <span class="dim">{date(room.created)}, ljudi: {room.people}, {count_drinks(room.drinks)}</span>
              </a>
            </li>
          {/each}
        </ul>
      </section>
    {/if}

    <section class="panel stack">
      <h2>{data.me.emoji} {data.me.name}</h2>
      <LevelBar player={data.me} />
      {#if !data.has_email}<a href="/profil#prijava">Že imaš profil? Prijava z e-pošto</a>{/if}
    </section>
    <nav>
      <a class="btn quiet" href="/lestvica">Lestvica</a>
      <a class="btn quiet" href="/profil">Profil</a>
      <a class="btn quiet" href="/tv">Projektor</a>
    </nav>
  {:else}
    <p>Zapisuj, kaj pijete. Lestvica je v živo, konec leta pride Wrapped.</p>
    <Onboarding ondone={() => refreshAll()} />
  {/if}
</main>

<style>
  header {
    display: flex;
    align-items: center;
    gap: 1rem;
  }
  h1 {
    font-size: 2.9rem;
    line-height: 0.95;
    color: var(--beer);
  }
  h1 span {
    display: block;
    font-size: 1.15rem;
    line-height: 1.2;
    color: var(--doom);
  }
  .wrapped {
    display: grid;
    gap: 0.3rem;
    padding: 1.2rem 1rem;
    border-radius: 1rem;
    background: var(--doom);
    color: var(--bg);
    text-decoration: none;
  }
  .wrapped span {
    font: 400 1.6rem/1.1 var(--display);
  }
  .wrapped small {
    font-size: 1.1rem;
    font-weight: 700;
  }
  .rooms {
    display: grid;
    gap: 0.6rem;
  }
  .rooms a {
    display: grid;
    min-height: 4rem;
    padding: 0.8rem 1rem;
    border-radius: 1rem;
    background: var(--panel);
    color: var(--foam);
    text-decoration: none;
    overflow-wrap: anywhere;
  }
  .rooms strong {
    font-size: 1.3rem;
  }
  nav {
    display: grid;
    grid-template-columns: repeat(3, auto);
    gap: 0.5rem;
  }
  nav .btn {
    padding-inline: 0.4rem;
  }

  @media (max-height: 720px) {
    h1 {
      font-size: 2.2rem;
    }
    .wrapped {
      padding-block: 0.8rem;
    }
  }
</style>
