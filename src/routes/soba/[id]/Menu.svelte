<script lang="ts">
  import QRCode from 'qrcode';
  import { api, message_of } from '#lib/api.ts';
  import Dialog from '#lib/Dialog.svelte';
  import type { RoomState } from '#lib/server/rooms.ts';
  import { toast } from '#lib/toast.svelte.ts';

  type Mode = 'auto' | 'on' | 'off';
  let { open = $bindable(), state: live, me_id, mode, onmode, onhelp }: {
    open: boolean;
    state: RoomState;
    me_id: string;
    mode: Mode;
    onmode: (mode: Mode) => void;
    onhelp: () => void;
  } = $props();

  const MODES: [Mode, string][] = [
    ['auto', 'Sam'],
    ['on', 'Vedno'],
    ['off', 'Nikoli'],
  ];
  const is_host = $derived(live.room.host_id === me_id);
  const idle_guests = $derived(live.players.filter((p) => p.is_guest && p.drinks + p.soft === 0));

  async function share() {
    const url = `${location.origin}/soba/${live.room.id}`;
    try {
      if (navigator.share) await navigator.share({ title: live.room.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.show('Povezava je kopirana.');
      }
    } catch (error) {
      if ((error as Error).name !== 'AbortError') toast.show('Deljenje ni uspelo. Pokaži QR kodo.');
    }
  }

  async function attempt(work: Promise<unknown>) {
    try {
      await work;
    } catch (error) {
      toast.show(message_of(error));
    }
  }
</script>

<Dialog bind:open title="Povabi">
  {#await QRCode.toDataURL(`${location.origin}/soba/${live.room.id}`, { width: 640, margin: 2, color: { dark: '#17100cff', light: '#fff1d0ff' } }) then src}
    <img {src} alt="QR koda za vstop na žurko" width="640" height="640" />
  {/await}
  <button class="btn" onclick={share}>Pošlji povezavo</button>

  <section>
    <h2>Projektor</h2>
    <p>Na računalniku ali televiziji odpri <strong>/tv</strong> in vpiši kodo:</p>
    <p class="code">{live.room.tv_code}</p>
    <a class="btn quiet" href="/tv/{live.room.tv_code}" target="_blank" rel="noopener">Odpri projektor</a>
    {#if is_host}
      <button
        class="btn quiet"
        aria-pressed={live.room.tv_photos}
        onclick={() => attempt(api('PATCH', `/api/soba/${live.room.id}`, { tv_photos: !live.room.tv_photos }))}
      >
        Slike na projektorju: {live.room.tv_photos ? 'da' : 'ne'}
      </button>
    {/if}
  </section>

  <section>
    <h2>Pijan način</h2>
    <p>Manj izbir in večji gumbi. Sam se vklopi po štirih enotah.</p>
    <div class="modes">
      {#each MODES as [id, label] (id)}
        <button class="btn {mode === id ? '' : 'quiet'}" aria-pressed={mode === id} onclick={() => onmode(id)}>{label}</button>
      {/each}
    </div>
  </section>

  {#if idle_guests.length}
    <section>
      <h2>Gostje brez pijač</h2>
      {#each idle_guests as guest (guest.id)}
        <button class="btn quiet" onclick={() => attempt(api('DELETE', `/api/soba/${live.room.id}/clan`, { player_id: guest.id }))}>
          Odstrani: {guest.name}
        </button>
      {/each}
    </section>
  {/if}

  <a class="btn quiet" href="/pijace?nazaj=/soba/{live.room.id}">Moje pijače</a>
  <button class="btn danger" onclick={onhelp}>Nekdo ni v redu</button>
</Dialog>

<style>
  img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: 1rem;
  }
  section {
    display: grid;
    gap: 0.75rem;
    padding: 1rem;
    border-radius: 1rem;
    background: var(--panel);
  }
  .code {
    font: 400 2.6rem/1.1 var(--display);
    letter-spacing: 0.12em;
    color: var(--beer);
  }
  .modes {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.6rem;
  }
  .modes .btn {
    padding-inline: 0.3rem;
  }
</style>
