<script lang="ts">
  import { refreshAll } from '$app/navigation';
  import { api, message_of } from '#lib/api.ts';
  import FacePicker from '#lib/FacePicker.svelte';
  import LevelBar from '#lib/LevelBar.svelte';
  import SignIn from '#lib/SignIn.svelte';
  import { toast } from '#lib/toast.svelte.ts';
  import { TITLES, XP_RULES } from '#lib/xp.ts';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  // svelte-ignore state_referenced_locally
  let name = $state(data.me.name);
  // svelte-ignore state_referenced_locally
  let emoji = $state(data.me.emoji);

  async function save(event: SubmitEvent) {
    event.preventDefault();
    try {
      await api('POST', '/api/jaz', { name, emoji });
      await refreshAll();
      toast.show('Shranjeno.');
    } catch (error) {
      toast.show(message_of(error));
    }
  }

  async function sign_out() {
    await api('POST', '/api/odjava');
    location.href = '/';
  }
</script>

<svelte:head><title>Profil | Tuga</title></svelte:head>

<main class="page">
  <a class="btn quiet" href="/">← Na začetek</a>
  <h1>{data.me.emoji} {data.me.name}</h1>
  <div class="panel"><LevelBar player={data.me} /></div>
  <a class="btn" href="/wrapped/{data.year}">Tuga Wrapped {data.year}</a>

  <form class="panel stack" onsubmit={save}>
    <label class="field">Ime<input bind:value={name} maxlength="20" required /></label>
    <FacePicker bind:value={emoji} />
    <button class="btn">Shrani ime in obraz</button>
  </form>

  <section class="panel stack">
    <h2>Shrani profil</h2>
    {#if data.email}
      <p>Profil je vezan na <strong>{data.email}</strong>. Na novem telefonu izberi »Že imam profil«.</p>
      <button class="btn quiet" onclick={sign_out}>Odjava</button>
    {:else}
      <p>Profil živi samo na tem telefonu. Dodaj e-pošto, da leveli in Wrapped preživijo tudi izgubljen telefon.</p>
      <SignIn ondone={() => refreshAll()} />
    {/if}
  </section>

  <section class="panel stack">
    <h2>Kako dobiš XP</h2>
    <dl>
      <dt>Prihod na žurko</dt><dd>{XP_RULES.arrival}</dd>
      <dt>Enota alkohola</dt><dd>{XP_RULES.per_unit}</dd>
      <dt>Voda ali brezalkoholno</dt><dd>{XP_RULES.soft}</dd>
      <dt>Pijača, ki je še nisi pil/a</dt><dd>{XP_RULES.new_drink}</dd>
      <dt>Slika</dt><dd>{XP_RULES.photo}</dd>
      <dt>Zapis za prijatelja</dt><dd>{XP_RULES.for_friend}</dd>
      <dt>Voznik: alkoholna pijača drugega</dt><dd>{XP_RULES.assist}</dd>
    </dl>
    <p class="dim">XP na noč ni omejen. Tudi voda šteje.</p>
    <h2>Nazivi</h2>
    <dl>
      {#each TITLES as [level, title] (level)}
        <dt class={{ got: data.me.level >= level }}>{title}</dt><dd>LVL {level}</dd>
      {/each}
    </dl>
  </section>
</main>

<style>
  dl {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 0.5rem 1rem;
  }
  dd {
    font: 400 1.2rem/1.4 var(--display);
    color: var(--xp);
    text-align: right;
  }
  .got {
    font-weight: 800;
    color: var(--beer);
  }
</style>
