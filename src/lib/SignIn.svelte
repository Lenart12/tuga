<script lang="ts">
  import { api, message_of } from './api.ts';

  let { ondone }: { ondone: () => void } = $props();
  let email = $state('');
  let pin = $state('');
  let sent = $state(false);
  let problem = $state('');

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    problem = '';
    try {
      if (!sent) {
        await api('POST', '/api/prijava', { email });
        sent = true;
      } else {
        await api('POST', '/api/prijava/koda', { email, pin });
        ondone();
      }
    } catch (error) {
      problem = message_of(error);
    }
  }
</script>

<form class="stack" onsubmit={submit}>
  {#if sent}
    <p>Koda je poslana na <strong>{email}</strong>.</p>
    <label class="field">
      6-mestna koda
      <input bind:value={pin} inputmode="numeric" autocomplete="one-time-code" maxlength="6" required />
    </label>
    <button class="btn">Potrdi kodo</button>
    <button class="btn quiet" type="button" onclick={() => { sent = false; pin = ''; problem = ''; }}>Drug naslov</button>
  {:else}
    <label class="field">
      E-pošta
      <input bind:value={email} type="email" autocomplete="email" required />
    </label>
    <button class="btn">Pošlji kodo</button>
  {/if}
  {#if problem}<p class="error" role="alert">{problem}</p>{/if}
</form>
