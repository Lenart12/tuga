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

  <section class="panel stack" id="prijava">
    <h2>{data.email ? 'E-pošta' : 'Prijava z e-pošto'}</h2>
    {#if data.email}
      <p>Profil je vezan na <strong>{data.email}</strong>. Na novem telefonu izberi »Že imam profil«.</p>
      <button class="btn quiet" onclick={sign_out}>Odjava</button>
    {:else}
      <p>Profil je zdaj samo na tem telefonu. Z e-pošto ga odpreš tudi na drugem. Če s tem naslovom že imaš profil, se bosta združila.</p>
      <SignIn ondone={() => location.replace('/profil')} />
    {/if}
  </section>

  <section class="panel stack">
    <h2>Kako dobiš XP</h2>
    <dl>
      <dt>Prihod na žurko</dt><dd>{XP_RULES.arrival}</dd>
      <dt>Enota alkohola</dt><dd>{XP_RULES.per_unit}</dd>
      <dt>Brezalkoholna pijača</dt><dd>{XP_RULES.soft}</dd>
      <dt>Prvič zapisana pijača</dt><dd>{XP_RULES.new_drink}</dd>
      <dt>Slika pijače, za tistega, ki slika</dt><dd>{XP_RULES.photo}</dd>
      <dt>Zapis za drugega</dt><dd>{XP_RULES.for_friend}</dd>
      <dt>Barman: prinesena pijača</dt><dd>{XP_RULES.barman}</dd>
      <dt>Assist za voznika</dt><dd>{XP_RULES.assist}</dd>
    </dl>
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
