<script lang="ts">
  import { api, message_of } from './api.ts';
  import SignIn from './SignIn.svelte';

  let { ondone }: { ondone: () => void } = $props();

  const FACES = ['🐻', '🦊', '🐷', '🐸', '🦄', '🐙', '🦉', '🐺', '🐔', '🦖', '🐝', '🐌'];
  let name = $state('');
  let emoji = $state(FACES[0]);
  let signing_in = $state(false);
  let problem = $state('');

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    try {
      await api('POST', '/api/jaz', { name, emoji });
      ondone();
    } catch (error) {
      problem = message_of(error);
    }
  }
</script>

{#if signing_in}
  <SignIn {ondone} />
  <button class="btn quiet" onclick={() => (signing_in = false)}>Nazaj</button>
{:else}
  <form class="stack" onsubmit={submit}>
    <label class="field">
      Kako ti je ime?
      <input bind:value={name} maxlength="20" autocomplete="given-name" required />
    </label>
    <fieldset>
      <legend>Izberi žival</legend>
      {#each FACES as face}
        <button type="button" aria-label="Žival {face}" aria-pressed={emoji === face} onclick={() => (emoji = face)}>{face}</button>
      {/each}
    </fieldset>
    {#if problem}<p class="error" role="alert">{problem}</p>{/if}
    <button class="btn">Star/a sem 18 let ali več. Gremo!</button>
  </form>
  <button class="btn quiet" onclick={() => (signing_in = true)}>Že imam profil</button>
{/if}

<style>
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.6rem;
  }
  legend {
    margin-bottom: 0.4rem;
    font-weight: 700;
  }
  fieldset button {
    min-height: 4rem;
    border: 4px solid transparent;
    border-radius: 1rem;
    background: var(--panel-2);
    font-size: 2rem;
  }
  fieldset button[aria-pressed='true'] {
    border-color: var(--beer);
  }
</style>
