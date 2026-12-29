<script lang="ts">
  import { api, message_of, new_id, upload } from '#lib/api.ts';
  import Camera from '#lib/Camera.svelte';
  import Dialog from '#lib/Dialog.svelte';
  import { shrink } from '#lib/photo.ts';
  import { toast } from '#lib/toast.svelte.ts';

  let { open = $bindable(), progress = $bindable(), room_id, onsent }: {
    open: boolean;
    /** Share of the file already sent, or null when nothing is being sent. */
    progress: number | null;
    room_id: string;
    onsent: () => void;
  } = $props();

  const MAX_MB = 500;
  /** Stays the same until the incident is published, so trying again never doubles it. */
  let id: string | undefined;
  let text = $state('');
  let media = $state.raw<{ blob: Blob; url: string; video: boolean } | null>(null);
  let camera = $state<'photo' | 'video' | null>(null);
  const sending = $derived(progress !== null);

  function set_media(blob: Blob | null, video = false) {
    if (media) URL.revokeObjectURL(media.url);
    media = blob && { blob, url: URL.createObjectURL(blob), video };
  }

  const set_photo = async (data_url: string) => set_media(await (await fetch(data_url)).blob());

  function set_video(blob: Blob) {
    const mb = Math.ceil(blob.size / 1024 ** 2);
    if (mb > MAX_MB) toast.show(`Video ima ${mb} MB, gre pa jih največ ${MAX_MB}. Posnemi krajšega.`);
    else set_media(blob, true);
  }

  async function pick(event: Event & { currentTarget: HTMLInputElement }) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (file.type.startsWith('video/')) return set_video(file);
    try {
      await set_photo(await shrink(file));
    } catch {
      toast.show('Te slike ne znam odpreti.');
    }
  }

  async function send() {
    id ??= new_id();
    progress = 0;
    try {
      await api('POST', `/api/soba/${room_id}/incident`, { id, text, has_media: media !== null });
      const { processing } = !media ? { processing: false } : await upload(`/api/incident/${id}/posnetek`, media.blob, (share) => (progress = share));
      id = undefined;
      text = '';
      set_media(null);
      open = false;
      toast.show(processing ? 'Video se še stiska. Objavil se bo sam, to okno lahko zapreš.' : 'Incident je objavljen.');
      onsent();
    } catch (error) {
      toast.show(message_of(error));
    }
    progress = null;
  }
</script>

<svelte:window onbeforeunload={(event) => { if (sending) event.preventDefault(); }} />

{#snippet publish()}
  <button class="btn" disabled={sending || (!media && !text.trim())} onclick={send}>
    {sending ? `Pošiljam, ${Math.round(progress! * 100)} %` : 'Objavi'}
  </button>
{/snippet}

<Dialog bind:open title="Incident reportaža" footer={publish}>
  {#if media}
    {#if media.video}
      <!-- svelte-ignore a11y_media_has_caption -->
      <video class="preview" src={media.url} controls playsinline></video>
    {:else}
      <img class="preview" src={media.url} alt="Tvoja slika incidenta" />
    {/if}
    <button class="btn quiet" disabled={sending} onclick={() => set_media(null)}>Odstrani in izberi drugo</button>
  {:else}
    <div class="grid">
      <button class="btn outline" onclick={() => (camera = 'photo')}><span>📷</span>Slikaj</button>
      <button class="btn outline" onclick={() => (camera = 'video')}><span>🎥</span>Snemaj</button>
    </div>
    <label class="btn quiet">
      Izberi iz galerije
      <input class="file" type="file" accept="image/*,video/*" onchange={pick} />
    </label>
  {/if}
  <label class="field">
    Kaj se je zgodilo?
    <textarea bind:value={text} maxlength="280" rows="3" disabled={sending} placeholder="Ni nujno, če imaš dokaz."></textarea>
  </label>
  <p class="dim">Vidijo vsi v sobi in na projektorju. Izbrišeš lahko kadarkoli.</p>
</Dialog>

<Camera
  bind:open={() => camera !== null, (open) => { if (!open) camera = null; }}
  video={camera === 'video'}
  onphoto={set_photo}
  onvideo={set_video}
/>

<style>
  .grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.9rem;
  }
  .grid .btn {
    min-height: 5rem;
    padding-inline: 0.5rem;
  }
  .grid span {
    font-size: 2rem;
    line-height: 1;
  }
  .btn {
    position: relative;
  }
  .btn:has(:focus-visible) {
    outline: 4px solid var(--water);
    outline-offset: 3px;
  }
  .file {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
  }
  .preview {
    display: block;
    width: 100%;
    max-height: 40vh;
    object-fit: contain;
    border-radius: 1rem;
    background: #000;
  }
</style>
