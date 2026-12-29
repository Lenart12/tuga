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

export interface XpResult {
  total: number;
  by_drink: Record<string, number>;
}

/** XP is always derived from the log, so undoing a drink also takes its XP back. */
export function compute_xp(player_id: string, drinks: Drink[]): XpResult {
  const arrived = new Set<string>();
  const known = new Set<string>();
  const by_drink: Record<string, number> = {};
  let total = 0;

  for (const drink of [...drinks].sort((a, b) => a.ts - b.ts)) {
    let xp = 0;
    if (drink.player_id === player_id) {
      const night = night_of(drink.ts);
      if (!arrived.has(night)) xp += XP_RULES.arrival;
      arrived.add(night);
      xp += drink.abv > 0 ? Math.round(units_of(drink) * XP_RULES.per_unit) : XP_RULES.soft;
      if (drink.photo) xp += XP_RULES.photo;
      const name = normalize(drink.name);
      if (!known.has(name)) xp += XP_RULES.new_drink;
      known.add(name);
      by_drink[drink.id] = xp;
    } else if (drink.logged_by === player_id) {
      xp += XP_RULES.for_friend;
    }
    total += xp;
  }
  return { total, by_drink };
}

export const MAX_LEVEL = 100;
/** The same step every time: about three drinks on the first night, and level 100 after about 30 heavy parties. */
export const xp_for_level = (level: number) => 75 * (level - 1);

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
  [2, 'Prvi požirek'],
  [3, 'Radler turist'],
  [4, 'Pivski vajenec'],
  [5, 'Mali šef'],
  [7, 'Nabiralec kozarcev'],
  [10, 'Špricar'],
  [12, 'Čuvaj hladilnika'],
  [15, 'Šankist'],
  [18, 'Plesalec na mizi'],
  [20, 'Srednji šef'],
  [25, 'Vikend bojevnik'],
  [30, 'Štokov ambasador'],
  [35, 'Smrekov gozdar'],
  [40, 'Kapetan šanka'],
  [45, 'Nadlovec jegrov'],
  [50, 'Veliki šef'],
  [55, 'Baron špricerja'],
  [60, 'Grof kleti'],
  [65, 'Limonce boter'],
  [70, 'Vojvoda vinograda'],
  [75, 'Minister za runde'],
  [80, 'Kralj zabave'],
  [85, 'Šef vseh šefov'],
  [90, 'Živa legenda'],
  [95, 'Polbog šanka'],
  [100, 'Pitje boss'],
];

export const title_of = (level: number) => TITLES.findLast(([from]) => level >= from)![1];
