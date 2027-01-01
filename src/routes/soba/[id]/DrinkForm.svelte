<script lang="ts">
  import { api, message_of } from '#lib/api.ts';
  import Chips from '#lib/Chips.svelte';
  import { fmt, fmt_volume, GLASSES, MAX_ML, MIN_ML, mixed_abv, parts_of, RATIOS, type MenuDrink } from '#lib/drinks.ts';
  import RatioPick from './RatioPick.svelte';

  let { drink, room_id, onsaved, oncancel }: {
    /** Null adds a new one. */
    drink: MenuDrink | null;
    room_id: string;
    /** Without a drink it was taken off the menu. */
    onsaved: (saved: MenuDrink | null, log: boolean) => void;
    oncancel: () => void;
  } = $props();

  const OTHER = 'Drugo';
  /** What most drinks of this strength look like, so a name and a strength are enough. */
  const STRENGTHS: Record<string, { abv: number; ml: number; emoji: string }> = {
    'Pivo 5 %': { abv: 5, ml: 500, emoji: '🍺' },
    'Vino 12 %': { abv: 12, ml: 100, emoji: '🍷' },
    'Liker 20 %': { abv: 20, ml: 30, emoji: '🍯' },
    'Žgano 40 %': { abv: 40, ml: 30, emoji: '🥃' },
    'Brez 0 %': { abv: 0, ml: 250, emoji: '🧃' },
  };
  const EMOJI = ['🍺', '🍷', '🥂', '🍾', '🥃', '🍸', '🍹', '🥤', '🧃', '🍯', '🍋', '🍒', '🍐', '🫐', '🌿', '🌶️', '🔥', '🧊', '💀', '☕'];

  // svelte-ignore state_referenced_locally
  const start = drink;
  let name = $state(start?.name ?? '');
  let abv = $state(start?.abv ?? 5);
  let strength = $state(start ? (Object.keys(STRENGTHS).find((s) => STRENGTHS[s].abv === start.abv) ?? OTHER) : 'Pivo 5 %');
  let mixed = $state(Boolean(start?.mixer));
  let mixer = $state(start?.mixer ?? '');
  let ratio = $state(start?.ratio ?? '1:5');
  let at_once = $state(start?.at_once ?? false);
  // Null follows the strength until somebody picks.
  let own_ml = $state<number | null>(start?.ml ?? null);
  let own_emoji = $state<string | null>(start?.emoji ?? null);
  let more = $state(false);
  let removing = $state(false);
  let problem = $state('');

  const usual = $derived(STRENGTHS[strength] ?? { ml: 30, emoji: '🥃' });
  const ml = $derived(own_ml ?? (mixed ? 250 : usual.ml));
  const emoji = $derived(own_emoji ?? (mixed ? '🍹' : usual.emoji));

  function pick_strength(next: string) {
    strength = next;
    if (next !== OTHER) abv = STRENGTHS[next].abv;
  }

  async function attempt(work: () => Promise<void>) {
    problem = '';
    try {
      await work();
    } catch (error) {
      problem = message_of(error);
    }
  }
  const save = (log: boolean) =>
    attempt(async () => {
      const body = { name, emoji, abv, mixer: mixed ? mixer : '', ratio, ml, at_once };
      const url = `/api/soba/${room_id}/meni`;
      onsaved(await api<MenuDrink>(drink ? 'PUT' : 'POST', drink ? `${url}/${drink.id}` : url, body), log);
    });
  const remove = () =>
    attempt(async () => {
      await api('DELETE', `/api/soba/${room_id}/meni/${drink!.id}`);
      onsaved(null, false);
    });
</script>

<form class="stack" onsubmit={(event) => { event.preventDefault(); save(!drink); }}>
  <label class="field">Ime<input bind:value={name} maxlength="24" placeholder="Domača medica" required /></label>
  <Chips label="Moč" options={[...Object.keys(STRENGTHS), OTHER]} value={strength} onpick={pick_strength} columns={3} />
  {#if strength === OTHER}
    <label class="field">Alkohol (%)<input type="number" inputmode="decimal" step="0.1" min="0" max="96" bind:value={abv} required /></label>
  {/if}

  {#if abv > 0}
    {#if mixed}
      <label class="field">Zmešano z<input bind:value={mixer} maxlength="16" placeholder="kola" required /></label>
      <RatioPick label={parts_of({ abv, mixer: mixer || '…' })} note="{fmt(mixed_abv(abv, ratio))} %" options={RATIOS} value={ratio} onpick={(r) => (ratio = r)} />
      <button class="btn quiet" type="button" onclick={() => (mixed = false)}>Ni mešano</button>
    {:else}
      <button class="btn quiet" type="button" onclick={() => (mixed = true)}>+ Zmešano z …</button>
    {/if}
  {/if}

  {#if more || drink}
    <Chips label="Običajen kozarec" options={GLASSES} value={ml} onpick={(g) => (own_ml = g)} text={fmt_volume} />
    <label class="field">
      Ali po meri (ml)
      <input type="number" inputmode="numeric" min={MIN_ML} max={MAX_ML} required value={ml} oninput={(e) => (own_ml = e.currentTarget.valueAsNumber)} />
    </label>
    <Chips label="Sličica" options={EMOJI} value={emoji} onpick={(e) => (own_emoji = e)} columns={5} />
    {#if abv > 0}
      <button class="btn quiet" type="button" aria-pressed={at_once} onclick={() => (at_once = !at_once)}>Bližnjica zapiše takoj: {at_once ? 'da' : 'ne'}</button>
    {/if}
  {:else}
    <button class="btn quiet" type="button" onclick={() => (more = true)}>{emoji} {fmt_volume(ml)}, spremeni</button>
  {/if}

  {#if problem}<p class="error" role="alert">{problem}</p>{/if}
  {#if drink}
    <button class="btn">Shrani</button>
    <button class="btn {removing ? 'danger' : 'quiet'}" type="button" onclick={() => (removing ? remove() : (removing = true))}>
      {removing ? 'Res odstranim?' : 'Odstrani z menija'}
    </button>
  {:else}
    <button class="btn">Dodaj in zapiši</button>
  {/if}
  <div class="pair">
    <button class="btn quiet" type="button" onclick={oncancel}>Prekliči</button>
    {#if !drink}
      <button class="btn quiet" type="button" disabled={!name.trim() || (mixed && !mixer.trim())} onclick={() => save(false)}>Samo dodaj</button>
    {/if}
  </div>
</form>

<style>
  .pair {
    display: flex;
    gap: 0.8rem;
  }
  .pair .btn {
    flex: 1;
  }

  @media (max-height: 720px) {
    .stack {
      gap: 0.7rem;
    }
  }
</style>
