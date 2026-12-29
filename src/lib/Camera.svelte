<script lang="ts">
  import { shrink } from './photo.ts';
  import Toast from './Toast.svelte';
  import { toast } from './toast.svelte.ts';

  let { open = $bindable(), video = false, onphoto, onvideo }: {
    open: boolean;
    /** Records a video instead of taking a photo. */
    video?: boolean;
    onphoto?: (data_url: string) => void;
    onvideo?: (blob: Blob) => void;
  } = $props();

  const MAX_SECONDS = 120;
  const MAX_BYTES = 95 * 1024 ** 2;
  // H.264 first, because every phone and the projector can play it.
  const TYPES = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,opus', 'video/mp4', 'video/webm'];

  let dialog: HTMLDialogElement;
  let screen = $state<HTMLVideoElement>();
  let stream = $state.raw<MediaStream | null>(null);
  let facing = $state<'environment' | 'user'>('environment');
  let visible = $state(true);
  let problem = $state('');
  let silent = $state(false);
  /** Why the microphone did not open, shown after the player tried to turn it on. */
  let mic_problem = $state('');
  let has_torch = $state(false);
  let torch = $state(false);
  let shot = $state.raw<{ url: string; blob: Blob | null } | null>(null);
  /** Null when not recording. */
  let seconds = $state<number | null>(null);
  let recorder: MediaRecorder | undefined;
  let started = 0;

  $effect(() => {
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    if (!open) drop_shot();
  });

  // The camera is on only while its picture is on the screen.
  $effect(() => {
    if (!open || !visible || shot) return;
    const wanted = { facingMode: { ideal: facing }, width: { ideal: video ? 1280 : 1920 }, height: { ideal: video ? 720 : 1080 } };
    let current: MediaStream | undefined;
    let over = false;
    problem = mic_problem = '';
    silent = false;
    start(wanted, video)
      .then((opened) => {
        current = opened;
        if (over) return stop(opened);
        const track = opened.getVideoTracks()[0];
        has_torch = 'torch' in (track.getCapabilities?.() ?? {});
        stream = opened;
        if (video && opened.getAudioTracks().length === 0) add_sound(opened).catch(() => (silent = true));
        if (document.hidden) visible = false;
      })
      .catch((error) => {
        if (!over) problem = error?.name === 'NotAllowedError' ? 'Tuga nima dovoljenja za kamero.' : 'Kamere ne morem odpreti.';
      });
    return () => {
      over = true;
      torch = has_torch = false;
      stream = null;
      // This also ends a running recording, which keeps what was recorded so far.
      if (current) stop(current);
    };
  });

  $effect(() => {
    if (screen) screen.srcObject = stream;
  });

  async function start(wanted: MediaTrackConstraints, sound: boolean) {
    if (!navigator.mediaDevices || (video && !window.MediaRecorder)) throw new Error('unsupported');
    if (sound) {
      try {
        return await navigator.mediaDevices.getUserMedia({ video: wanted, audio: true });
      } catch {
        // A video without sound is still better than none.
      }
    }
    return navigator.mediaDevices.getUserMedia({ video: wanted });
  }

  /** On its own, because some browsers refuse camera and microphone together without asking. */
  async function add_sound(to: MediaStream) {
    const [track] = (await navigator.mediaDevices.getUserMedia({ audio: true })).getAudioTracks();
    if (stream !== to) return track.stop();
    to.addTrack(track);
    silent = false;
  }

  async function turn_on_sound() {
    mic_problem = '';
    try {
      await add_sound(stream!);
    } catch (error) {
      const name = (error as DOMException).name;
      const phone = /iPhone|iPad/.test(navigator.userAgent)
        ? 'Odpri Nastavitve → Aplikacije → tvoj brskalnik in vklopi Mikrofon.'
        : 'Dotakni se ikone levo od naslova strani → Dovoljenja → Mikrofon. Če ga tam ni, ga dovoli brskalniku v nastavitvah telefona (Aplikacije → Dovoljenja).';
      mic_problem =
        name === 'NotAllowedError'
          ? `Brskalnik ali telefon blokira mikrofon. ${phone}`
          : name === 'NotFoundError'
            ? 'Telefon ne najde mikrofona.'
            : `Mikrofona ne morem odpreti (${name}). Morda ga uporablja klic ali druga aplikacija.`;
    }
  }

  const stop = (s: MediaStream) => s.getTracks().forEach((track) => track.stop());

  function drop_shot() {
    if (shot?.blob) URL.revokeObjectURL(shot.url);
    shot = null;
  }

  async function toggle_torch() {
    torch = !torch;
    await stream?.getVideoTracks()[0].applyConstraints({ advanced: [{ torch } as MediaTrackConstraintSet] }).catch(() => (torch = false));
  }

  function press() {
    if (!video) return take();
    if (seconds === null) return record();
    // The second half of a double tap must not end the recording at once.
    if (Date.now() - started > 800) recorder?.stop();
  }

  async function take() {
    navigator.vibrate?.(60);
    shot = { url: await shrink(screen!), blob: null };
  }

  function record() {
    const chunks: Blob[] = [];
    let bytes = 0;
    const own = (recorder = new MediaRecorder(stream!, {
      mimeType: TYPES.find((type) => MediaRecorder.isTypeSupported(type)),
      videoBitsPerSecond: 2_500_000,
    }));
    const clock = setInterval(() => {
      seconds = Math.floor((Date.now() - started) / 1000);
      if (seconds >= MAX_SECONDS && own.state !== 'inactive') own.stop();
    }, 250);
    own.ondataavailable = ({ data }) => {
      chunks.push(data);
      bytes += data.size;
      if (bytes > MAX_BYTES && own.state !== 'inactive') own.stop();
    };
    own.onstop = () => {
      clearInterval(clock);
      seconds = null;
      if (!open || bytes === 0) return;
      const blob = new Blob(chunks, { type: own.mimeType });
      shot = { url: URL.createObjectURL(blob), blob };
    };
    navigator.vibrate?.(60);
    started = Date.now();
    seconds = 0;
    own.start(1000);
  }

  function use() {
    if (shot!.blob) onvideo?.(shot!.blob);
    else onphoto?.(shot!.url);
    open = false;
  }

  async function pick(event: Event & { currentTarget: HTMLInputElement }) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    try {
      if (video) onvideo?.(file);
      else onphoto?.(await shrink(file));
      open = false;
    } catch {
      toast.show('Te slike ne znam odpreti.');
    }
  }

  const clock_text = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
</script>

<svelte:document onvisibilitychange={() => {
  // The question about permission can hide the page too, and closing the camera then would cancel it.
  if (!document.hidden || stream) visible = !document.hidden;
}} />

<dialog bind:this={dialog} onclose={() => (open = false)} aria-label={video ? 'Snemanje' : 'Slikanje'}>
  {#if open}
    <div class="view">
      {#if shot?.blob}
        <!-- svelte-ignore a11y_media_has_caption, a11y_autoplay -->
        <video src={shot.url} controls playsinline autoplay loop></video>
      {:else if shot}
        <img src={shot.url} alt="Posneta slika" />
      {:else if problem}
        <div class="problem">
          <p>{problem} Dovoli jo v nastavitvah brskalnika ali uporabi kamero telefona.</p>
          <label class="btn">
            {video ? '🎥' : '📷'} Kamera telefona
            <input type="file" accept={video ? 'video/*' : 'image/*'} capture="environment" onchange={pick} />
          </label>
        </div>
      {:else}
        <video bind:this={screen} class={{ mirror: facing === 'user' }} autoplay muted playsinline></video>
        {#if !stream}<p class="note">Odpiram kamero …</p>{/if}
        {#if silent && seconds === null}
          <div class="silent">
            {#if mic_problem}<p role="alert">{mic_problem}</p>{/if}
            <button class="btn quiet" onclick={turn_on_sound}>🔇 Brez zvoka. {mic_problem ? 'Poskusi znova' : 'Vklopi mikrofon'}</button>
          </div>
        {/if}
      {/if}
    </div>

    <div class="controls">
      {#if shot}
        <button class="btn quiet" onclick={drop_shot}>Ponovi</button>
        <button class="btn" onclick={use}>Uporabi</button>
      {:else}
        {#if seconds === null}
          <button class="btn quiet" onclick={() => (open = false)}>Nazaj</button>
        {:else}
          <b class="clock">{clock_text(seconds)}<small>/ {clock_text(MAX_SECONDS)}</small></b>
        {/if}
        {#if !problem}<button
          class={['shutter', { video, recording: seconds !== null }]}
          aria-label={!video ? 'Slikaj' : seconds === null ? 'Začni snemati' : 'Ustavi snemanje'}
          disabled={!stream}
          onclick={press}
        ><i></i></button>{/if}
        <div class="side">
          {#if has_torch}
            <button class="btn quiet" aria-label="Lučka" aria-pressed={torch} onclick={toggle_torch}>🔦</button>
          {/if}
          {#if seconds === null && !problem}
            <button class="btn quiet" aria-label="Obrni kamero" onclick={() => (facing = facing === 'user' ? 'environment' : 'user')}>🔄</button>
          {/if}
        </div>
      {/if}
    </div>
    <Toast />
  {/if}
</dialog>

<style>
  dialog {
    width: 100%;
    max-width: none;
    height: 100dvh;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    background: #000;
    color: var(--foam);
  }
  dialog[open] {
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
  }
  .view {
    position: relative;
    display: grid;
    min-height: 0;
  }
  .view video,
  .view img {
    width: 100%;
    height: 100%;
    min-height: 0;
    object-fit: contain;
  }
  .mirror {
    transform: scaleX(-1);
  }
  .note {
    position: absolute;
    inset: 45% 1rem auto;
    text-align: center;
    font-weight: 700;
  }
  .silent {
    position: absolute;
    inset: calc(0.75rem + env(safe-area-inset-top)) 0.75rem auto;
    display: grid;
    gap: 0.6rem;
    max-width: 32rem;
    margin: 0 auto;
  }
  .silent p {
    padding: 0.8rem 1rem;
    border-radius: 1rem;
    background: var(--panel);
  }
  .problem {
    display: grid;
    gap: 1rem;
    align-content: center;
    max-width: 26rem;
    margin: 0 auto;
    padding: 1rem;
    text-align: center;
  }
  .problem input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
  }
  .controls {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 0.8rem;
    width: 100%;
    max-width: 34rem;
    min-height: 7.5rem;
    margin: 0 auto;
    padding: 1rem 1rem calc(1rem + env(safe-area-inset-bottom));
  }
  .controls:not(:has(.shutter)) {
    grid-template-columns: 1fr 1.25fr;
  }
  .side {
    display: flex;
    gap: 0.5rem;
  }
  .side .btn {
    flex: 1;
    padding: 0;
    font-size: 1.5rem;
  }
  .side [aria-pressed='true'] {
    background: var(--beer);
  }
  .shutter {
    display: grid;
    place-items: center;
    width: 5.5rem;
    height: 5.5rem;
    padding: 0;
    border: 5px solid var(--foam);
    border-radius: 50%;
    background: none;
  }
  .shutter i {
    width: 4.2rem;
    height: 4.2rem;
    border-radius: 50%;
    background: var(--foam);
    transition: all 0.15s;
  }
  .shutter.video i {
    background: var(--doom);
  }
  .shutter.recording i {
    width: 2.2rem;
    height: 2.2rem;
    border-radius: 0.4rem;
  }
  .shutter:active i {
    transform: scale(0.9);
  }
  .shutter:disabled {
    opacity: 0.4;
  }
  .clock {
    font: 400 1.5rem/1.1 var(--display);
    color: var(--doom);
    text-align: center;
  }
  .clock small {
    display: block;
    font-size: 0.9rem;
    color: var(--dim);
  }
</style>
