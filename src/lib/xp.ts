import { normalize, units_of, type Drink } from './drinks.ts';

const HOUR = 3_600_000;
const day_format = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Ljubljana' });

/** A night runs until 8 in the morning, so a drink at 3:00 counts for the evening before. */
export const night_of = (ts: number) => day_format.format(ts - 8 * HOUR);

export const XP_RULES = {
  arrival: 20,
  per_unit: 10,
  soft: 10,
  photo: 5,
  new_drink: 15,
  for_friend: 3,
};
const NIGHT_CAP = { alcohol: 60, soft: 60, photo: 25, new_drink: 30, for_friend: 15 };

export interface XpResult {
  total: number;
  by_drink: Record<string, number>;
}

/** XP is always derived from the log, so undoing a drink also takes its XP back. */
export function compute_xp(player_id: string, drinks: Drink[]): XpResult {
  const nights: Record<string, typeof NIGHT_CAP> = {};
  const arrived = new Set<string>();
  const known = new Set<string>();
  const by_drink: Record<string, number> = {};
  let total = 0;

  for (const drink of [...drinks].sort((a, b) => a.ts - b.ts)) {
    const night = night_of(drink.ts);
    let xp = 0;
    const left = (nights[night] ??= { ...NIGHT_CAP });
    const take = (kind: keyof typeof NIGHT_CAP, amount: number) => {
      const taken = Math.min(left[kind], amount);
      left[kind] -= taken;
      xp += taken;
    };

    if (drink.player_id === player_id) {
      if (!arrived.has(night)) xp += XP_RULES.arrival;
      arrived.add(night);
      if (drink.abv > 0) take('alcohol', Math.round(units_of(drink) * XP_RULES.per_unit));
      else take('soft', XP_RULES.soft);
      if (drink.photo) take('photo', XP_RULES.photo);
      const name = normalize(drink.name);
      if (!known.has(name)) take('new_drink', XP_RULES.new_drink);
      known.add(name);
      by_drink[drink.id] = xp;
    } else if (drink.logged_by === player_id) {
      take('for_friend', XP_RULES.for_friend);
    }
    total += xp;
  }
  return { total, by_drink };
}

export const MAX_LEVEL = 100;
export const xp_for_level = (level: number) => Math.round(5 * (level - 1) ** 1.7);

export function level_of(xp: number) {
  let level = 1;
  while (level < MAX_LEVEL && xp >= xp_for_level(level + 1)) level++;
  return level;
}

export function level_progress(xp: number) {
  const level = level_of(xp);
  if (level === MAX_LEVEL) return { level, into: 1, missing: 0 };
  const from = xp_for_level(level);
  const to = xp_for_level(level + 1);
  return { level, into: (xp - from) / (to - from), missing: to - xp };
}

export const TITLES: [number, string][] = [
  [1, 'Trezna duša'],
  [5, 'Radler turist'],
  [10, 'Špricar'],
  [20, 'Šankist'],
  [30, 'Vikend bojevnik'],
  [40, 'Kapetan šanka'],
  [50, 'Baron špricerja'],
  [60, 'Grof kleti'],
  [70, 'Vojvoda vinograda'],
  [80, 'Kralj zabave'],
  [90, 'Živa legenda'],
  [100, 'Pitje boss'],
];

export const title_of = (level: number) => TITLES.findLast(([from]) => level >= from)![1];
