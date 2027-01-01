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
  assist: 5,
  barman: 5,
};

/** From when to when a player was the driver at a party. It ends with the night it started in. */
export interface Shift {
  room_id: string;
  since: number;
  until: number | null;
}

export interface XpResult {
  total: number;
  by_drink: Record<string, number>;
}

/**
 * XP is always derived from the log, so undoing a drink also takes its XP back.
 * A driver gets the better of two for each night at a party: XP for own alcohol, or assists for what others drink.
 * The photo counts for whoever took it, once per picture: the drinks of a round share their time and their photo.
 * The barman gets XP for every drink brought to somebody else, whatever is in the glass.
 */
export function compute_xp(player_id: string, drinks: Drink[], shifts: Shift[] = []): XpResult {
  const units_xp = (d: Drink) => Math.round(units_of(d) * XP_RULES.per_unit);
  const party_night = (d: { room_id: string; ts: number }) => `${d.room_id} ${night_of(d.ts)}`;
  const is_assist = (d: Drink) =>
    d.player_id !== player_id &&
    d.abv > 0 &&
    shifts.some((s) => d.ts >= s.since && d.ts < (s.until ?? Infinity) && party_night(d) === party_night({ room_id: s.room_id, ts: s.since }));

  const alcohol = new Map<string, number>();
  const assists = new Map<string, number>();
  for (const d of drinks) {
    const key = party_night(d);
    if (d.player_id === player_id && d.abv > 0) alcohol.set(key, (alcohol.get(key) ?? 0) + units_xp(d));
    if (is_assist(d)) assists.set(key, (assists.get(key) ?? 0) + XP_RULES.assist);
  }
  const assists_win = (d: Drink) => (assists.get(party_night(d)) ?? 0) > (alcohol.get(party_night(d)) ?? 0);

  const arrived = new Set<string>();
  const known = new Set<string>();
  const pictures = new Set<number>();
  const by_drink: Record<string, number> = {};
  let total = 0;

  for (const drink of [...drinks].sort((a, b) => a.ts - b.ts)) {
    let xp = 0;
    if (drink.photo && drink.photo_by === player_id && !pictures.has(drink.ts)) {
      pictures.add(drink.ts);
      xp += XP_RULES.photo;
    }
    if (drink.player_id === player_id) {
      const night = night_of(drink.ts);
      if (!arrived.has(night)) xp += XP_RULES.arrival;
      arrived.add(night);
      if (drink.abv === 0) xp += XP_RULES.soft;
      else if (!assists_win(drink)) xp += units_xp(drink);
      const name = normalize(drink.name);
      if (!known.has(name)) xp += XP_RULES.new_drink;
      known.add(name);
      by_drink[drink.id] = xp;
    } else {
      if (is_assist(drink) && assists_win(drink)) xp += XP_RULES.assist;
      if (drink.barman === player_id) xp += XP_RULES.barman;
      if (xp > 0) by_drink[drink.id] = xp;
      if (drink.logged_by === player_id) xp += XP_RULES.for_friend;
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
