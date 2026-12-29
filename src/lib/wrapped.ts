import { normalize, units_of, type Category, type Drink } from './drinks.ts';
import { night_of } from './xp.ts';

const hour_format = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Ljubljana', hour: '2-digit', hourCycle: 'h23' });
const hour_of = (ts: number) => Number(hour_format.format(ts));

export interface Persona {
  name: string;
  emoji: string;
  why: string;
}

function persona_of(alcohol: Drink[], soft: Drink[], kinds: number, late: number): Persona {
  const total = alcohol.length + soft.length;
  const share = (category: Category) => alcohol.filter((d) => d.category === category).length / (alcohol.length || 1);
  if (soft.length / total >= 0.5)
    return { name: 'Vodni duh', emoji: '🐟', why: 'Vsaj polovica tvojih pijač je bila brez alkohola.' };
  if (kinds >= 12) return { name: 'Degustator', emoji: '🧐', why: `Letos si preizkusil/a ${kinds} različnih pijač.` };
  if (late >= 0.35) return { name: 'Zadnji pri šanku', emoji: '🦉', why: 'Velik del pijač je prišel na vrsto po drugi zjutraj.' };
  if (share('kratko') >= 0.4) return { name: 'Kratki stik', emoji: '⚡', why: 'Kratko in jedrnato, skoraj vsaka druga.' };
  if (share('vino') >= 0.5) return { name: 'Vinski filozof', emoji: '🍇', why: 'Večina tvojih misli se je začela z vinom.' };
  if (share('pivo') >= 0.5) return { name: 'Čuvaj soda', emoji: '🛢️', why: 'Pivo je bilo tvoj odgovor na večino vprašanj.' };
  if (share('mesano') >= 0.4) return { name: 'Dežnikar', emoji: '🍹', why: 'Najraje z ledom, slamico in dežnikom.' };
  return { name: 'Kameleon', emoji: '🦎', why: 'Piješ tisto, kar pije miza.' };
}

export interface WrappedInput {
  drinks: Drink[];
  rooms: Record<string, string>;
  /** Everyone who shared a room with the player, with the rooms they shared. */
  friends: { name: string; emoji: string; rooms: number }[];
  /** Who logged drinks for the player. */
  scribes: { name: string; emoji: string; count: number }[];
}

export function build_wrapped(year: number, input: WrappedInput) {
  const drinks = input.drinks.filter((d) => night_of(d.ts).startsWith(`${year}-`)).sort((a, b) => a.ts - b.ts);
  if (drinks.length === 0) return null;

  const alcohol = drinks.filter((d) => d.abv > 0);
  const soft = drinks.filter((d) => d.abv === 0);

  const kinds = new Map<string, { name: string; emoji: string; count: number }>();
  for (const d of drinks) {
    const kind = kinds.get(normalize(d.name)) ?? { name: d.name, emoji: d.emoji, count: 0 };
    kind.count++;
    kinds.set(normalize(d.name), kind);
  }
  const by_count = [...kinds.values()].sort((a, b) => b.count - a.count);
  const top_alcohol = by_count.filter((k) => alcohol.some((d) => normalize(d.name) === normalize(k.name)));

  const nights = new Map<string, Drink[]>();
  for (const d of drinks) nights.set(night_of(d.ts), [...(nights.get(night_of(d.ts)) ?? []), d]);
  const doom = [...nights.entries()]
    .map(([date, list]) => ({
      date,
      units: list.reduce((sum, d) => sum + units_of(d), 0),
      count: list.length,
      room: input.rooms[list[0].room_id] ?? '',
      last: list.at(-1)!.ts,
    }))
    .sort((a, b) => b.units - a.units || b.count - a.count)[0];

  const months = Array.from({ length: 12 }, (_, m) => {
    const prefix = `${year}-${String(m + 1).padStart(2, '0')}`;
    return drinks.filter((d) => night_of(d.ts).startsWith(prefix)).length;
  });
  const hours = Array<number>(24).fill(0);
  for (const d of drinks) hours[hour_of(d.ts)]++;
  const late = alcohol.filter((d) => hour_of(d.ts) >= 2 && hour_of(d.ts) < 8).length / (alcohol.length || 1);

  return {
    year,
    count: drinks.length,
    alcohol: alcohol.length,
    soft: soft.length,
    units: drinks.reduce((sum, d) => sum + units_of(d), 0),
    litres: drinks.reduce((sum, d) => sum + d.ml, 0) / 1000,
    parties: new Set(drinks.map((d) => d.room_id)).size,
    nights: nights.size,
    kinds: kinds.size,
    top: (top_alcohol.length ? top_alcohol : by_count).slice(0, 5),
    doom,
    months,
    peak_hour: hours.indexOf(Math.max(...hours)),
    friend: input.friends[0] ?? null,
    scribe: input.scribes[0] ?? null,
    photos: drinks.filter((d) => d.photo).map((d) => d.photo!).slice(-6),
    persona: persona_of(alcohol, soft, kinds.size, late),
  };
}

export type Wrapped = NonNullable<ReturnType<typeof build_wrapped>>;

/** The year whose Wrapped is on the home page right now, from 20 December to 31 January. */
export function wrapped_season(now: Date): number | null {
  if (now.getMonth() === 11 && now.getDate() >= 20) return now.getFullYear();
  if (now.getMonth() === 0) return now.getFullYear() - 1;
  return null;
}
