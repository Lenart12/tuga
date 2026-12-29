<script lang="ts">
  import { api, message_of } from './api.ts';
  import FacePicker, { FACES } from './FacePicker.svelte';
  import SignIn from './SignIn.svelte';

  let { ondone }: { ondone: () => void } = $props();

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
    <FacePicker bind:value={emoji} />
    {#if problem}<p class="error" role="alert">{problem}</p>{/if}
    <button class="btn">Star/a sem 18 let ali več. Gremo!</button>
  </form>
  <button class="btn quiet" onclick={() => (signing_in = true)}>Že imam profil</button>
{/if}
