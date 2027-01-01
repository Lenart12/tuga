/** A drink on a party's menu. A mixed one has a mixer, and its strength is that of the part before mixing. */
export interface Recipe {
  name: string;
  emoji: string;
  abv: number;
  mixer: string | null;
  /** Usual ratio, only for a mixed drink. */
  ratio: string | null;
  /** Usual glass. */
  ml: number;
  /** A shortcut logs it without asking for the glass. */
  at_once: boolean;
}

export interface MenuDrink extends Recipe {
  id: string;
}

/** A logged drink. It keeps its own values, so later changes to the menu never rewrite history. */
export interface Drink {
  id: string;
  room_id: string;
  player_id: string;
  logged_by: string;
  /** Who went to get it. Never the drinker. */
  barman: string | null;
  name: string;
  emoji: string;
  ml: number;
  /** Strength as it was drunk. */
  abv: number;
  /** The ratio of a mixed drink, for example "2:1". */
  mix: string | null;
  photo: string | null;
  /** Who added the photo. */
  photo_by: string | null;
  ts: number;
}

const SHOTS = [20, 30, 50, 60];
const CUPS = [100, 200, 250, 300, 330, 400, 500, 1000];
export const GLASSES = [...SHOTS, ...CUPS];
export const RATIOS = ['1:5', '1:4', '1:3', '1:2', '1:1', '2:1', '3:1'];

/** Any glass and ratio can be typed in, the lists above are only the ones to tap. */
export const MIN_ML = 10;
export const MAX_ML = 2000;
export const is_glass = (ml: unknown): ml is number => Number.isInteger(ml) && (ml as number) >= MIN_ML && (ml as number) <= MAX_ML;

/** The ratio in its shortest form, so 2:4 and 1:2 are the same one. Null if it is not a ratio. */
export function clean_ratio(value: unknown): string | null {
  const parts = typeof value === 'string' && /^\d{1,2}:\d{1,2}$/.test(value) ? value.split(':').map(Number) : [];
  if (parts.length !== 2 || parts.some((n) => n < 1 || n > 20)) return null;
  const divisor = (a: number, b: number): number => (b === 0 ? a : divisor(b, a % b));
  return parts.map((n) => n / divisor(parts[0], parts[1])).join(':');
}

/** Four neighbours on a scale, so the usual choice, also a typed one, has something smaller and bigger next to it. */
function nearest<T>(scale: T[], usual: T, size: (value: T) => number): T[] {
  const all = [...new Set([...scale, usual])].sort((a, b) => size(a) - size(b));
  const start = Math.min(Math.max(0, all.indexOf(usual) - 1), all.length - 4);
  return all.slice(start, start + 4);
}

/** The usual glass first, then its neighbours. Half a litre is always there for anything that is not a shot. */
export function glass_choices(usual: number): number[] {
  const near = usual < CUPS[0] ? SHOTS : [...nearest(CUPS, usual, Number), 500];
  return [...new Set([usual, ...near])];
}

const strong_share = (ratio: string) => {
  const [strong, soft] = ratio.split(':').map(Number);
  return strong / (strong + soft);
};
export const ratio_choices = (usual: string) => nearest(RATIOS, usual, strong_share);
export const mixed_abv = (abv: number, ratio: string | null) => (ratio ? Math.round(abv * strong_share(ratio) * 10) / 10 : abv);

export type Kind = 'pivo' | 'vino' | 'kratko' | 'mesano' | 'brez';
const base_kind = (abv: number): Kind => (abv === 0 ? 'brez' : abv < 8 ? 'pivo' : abv < 15 ? 'vino' : 'kratko');

/** Wine with water is still wine, but spirits with a mixer are a mixed drink. */
export function kind_of(d: Pick<Drink, 'abv' | 'mix'>): Kind {
  const base = base_kind(d.mix ? d.abv / strong_share(d.mix) : d.abv);
  return d.mix && base === 'kratko' ? 'mesano' : base;
}

const BASE_NAMES: Record<Kind, string> = { pivo: 'Pivo', vino: 'Vino', kratko: 'Žgano', mesano: 'Žgano', brez: 'Osnova' };
export const parts_of = (d: Pick<Recipe, 'abv' | 'mixer'>) => `${BASE_NAMES[base_kind(d.abv)]} : ${d.mixer}`;

/** NIJZ: one unit is 10 g of pure alcohol. */
export const units_of = (d: { ml: number; abv: number }) => (d.ml * (d.abv / 100) * 0.789) / 10;

/** Drinks with the same normalized name are the same drink, at every party. */
export const normalize = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

export interface Usual {
  count: number;
  /** The usual glass first, then the next most common one. */
  glasses: number[];
  ratio: string | null;
}

/** Most common value. A tie goes to the one that comes first. */
function by_count<T>(values: T[]): T[] {
  const counts = new Map<T, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)!);
}

/** What a player usually has, from the last five of each drink, so one exception changes nothing. */
export function learn(drinks: Drink[]): Record<string, Usual> {
  const groups = new Map<string, Drink[]>();
  for (const d of [...drinks].sort((a, b) => b.ts - a.ts)) {
    const key = normalize(d.name);
    groups.set(key, [...(groups.get(key) ?? []), d]);
  }
  return Object.fromEntries(
    [...groups].map(([key, list]) => {
      const usual = by_count(list.slice(0, 5).map((d) => d.ml))[0];
      const other = by_count(list.map((d) => d.ml)).find((ml) => ml !== usual);
      const ratios = list.flatMap((d) => d.mix ?? []).slice(0, 5);
      return [key, { count: list.length, glasses: other ? [usual, other] : [usual], ratio: by_count(ratios)[0] ?? null }];
    })
  );
}

const number_format = new Intl.NumberFormat('sl-SI', { maximumFractionDigits: 1 });
const litre_format = new Intl.NumberFormat('sl-SI', { maximumFractionDigits: 3 });
export const fmt = (n: number) => number_format.format(n);

export const fmt_volume = (ml: number) =>
  ml >= 330 ? `${litre_format.format(ml / 1000)} l` : ml >= 100 ? `${litre_format.format(ml / 100)} dl` : `${fmt(ml / 10)} cl`;

/** Slovenian plural: 1 pijača, 2 pijači, 3 pijače, 5 pijač. */
export function plural(n: number, one: string, two: string, few: string, many: string) {
  if (!Number.isInteger(n)) return few;
  const r = Math.abs(n) % 100;
  return r === 1 ? one : r === 2 ? two : r === 3 || r === 4 ? few : many;
}
export const count_drinks = (n: number) => `${n} ${plural(n, 'pijača', 'pijači', 'pijače', 'pijač')}`;
