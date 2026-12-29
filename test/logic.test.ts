import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_TYPES, fmt_volume, merge_types, mixed_abv, plural, sizes_of, units_of, type Drink } from '../src/lib/drinks.ts';
import { compute_xp, level_of, night_of, title_of, TITLES, xp_for_level, type Shift } from '../src/lib/xp.ts';
import { build_wrapped, wrapped_season } from '../src/lib/wrapped.ts';

const START = Date.parse('2026-12-31T20:00:00+01:00');
let next = 0;
const drink = (type_id: string, minutes: number, extra: Partial<Drink> = {}): Drink => {
  const { id: _, ...type } = DEFAULT_TYPES.find((t) => t.id === `d:${type_id}`)!;
  return { ...type, id: `x${next++}`, room_id: 'r', player_id: 'ana', logged_by: 'ana', photo: null, ts: START + minutes * 60_000, ...extra } as Drink;
};

test('NIJZ units: 1 dl of wine, a shot and half a small beer are about one unit', () => {
  assert.ok(Math.abs(units_of({ ml: 100, abv: 12 }) - 1) < 0.1);
  assert.ok(Math.abs(units_of({ ml: 30, abv: 40 }) - 1) < 0.1);
  assert.ok(Math.abs(units_of({ ml: 250, abv: 4.9 }) - 1) < 0.1);
});

test('a night lasts until 8:00 Ljubljana time, in winter and in summer', () => {
  assert.equal(night_of(Date.parse('2027-01-01T03:00:00+01:00')), '2026-12-31');
  assert.equal(night_of(Date.parse('2027-01-01T07:59:00+01:00')), '2026-12-31');
  assert.equal(night_of(Date.parse('2027-01-01T08:01:00+01:00')), '2027-01-01');
  assert.equal(night_of(Date.parse('2026-07-04T07:59:00+02:00')), '2026-07-03');
});

test('first beer: arrival + units + new drink', () => {
  assert.equal(compute_xp('ana', [drink('pivo05', 0)]).total, 20 + 19 + 15);
});

test('XP has no nightly limit, for alcohol or water', () => {
  const beers = Array.from({ length: 10 }, (_, i) => drink('pivo05', i * 10));
  assert.equal(compute_xp('ana', beers).total, 20 + 10 * 19 + 15);
  const waters = Array.from({ length: 10 }, (_, i) => drink('voda', 200 + i));
  assert.equal(compute_xp('ana', [...beers, ...waters]).total, 20 + 10 * 19 + 15 + 10 * 10 + 15);
});

test('opening more rooms in one night gives the arrival XP once', () => {
  const beers = Array.from({ length: 10 }, (_, i) => drink('pivo05', i, { room_id: `r${i}` }));
  assert.equal(compute_xp('ana', beers).total, 20 + 10 * 19 + 15);
});

test('logging for a friend gives the friend the drink and the logger 3 XP', () => {
  const d = drink('zganje', 0, { player_id: 'bor' });
  assert.equal(compute_xp('ana', [d]).total, 3);
  assert.equal(compute_xp('bor', [d]).total, 20 + 9 + 15);
});

test('the first level up takes three large beers', () => {
  const level = (n: number) => level_of(compute_xp('ana', Array.from({ length: n }, (_, i) => drink('pivo05', i))).total);
  assert.deepEqual([1, 2, 3].map(level), [1, 1, 2]);
});

test('a stronger ratio gives more alcohol, and the usual one matches the listed strength', () => {
  const spricer = DEFAULT_TYPES.find((t) => t.id === 'd:spricer')!;
  assert.deepEqual(['1:2', '1:1', '2:1', '3:1'].map((r) => mixed_abv(spricer.mix!, r)), [4, 6, 8, 9]);
  for (const t of DEFAULT_TYPES) if (t.mix) assert.ok(t.mix.ratios.includes(t.mix.usual) && t.abv === mixed_abv(t.mix, t.mix.usual), t.name);
});

test('driver: assists for the alcohol of others while on duty, or XP for own alcohol, whichever is more', () => {
  const at = (minutes: number) => START + minutes * 60_000;
  const bor = { player_id: 'bor', logged_by: 'bor' };
  const others = [0, 30, 60, 90].map((m) => drink('pivo05', m, bor));
  others.push(drink('voda', 40, bor), drink('pivo05', 40, { ...bor, room_id: 'other' }));
  const shift = { room_id: 'r', since: at(20), until: at(80) };
  const all_night = { ...shift, until: null };
  const xp = (drinks: Drink[], on: Shift = shift) => compute_xp('ana', drinks, [on]).total;
  assert.equal(xp(others), 2 * 5);
  assert.equal(xp(others, all_night), 3 * 5);
  assert.equal(xp([...others, drink('pivo05', 25 * 60, bor)], all_night), 3 * 5, 'the role ends with the night');
  assert.equal(xp([...others, drink('voda', 50)]), 2 * 5 + 20 + 10 + 15);
  assert.equal(xp([...others, drink('pivo05', 100)]), 19 + 20 + 15, 'own alcohol is more');
  assert.equal(xp([...others, drink('limonce', 100)]), 10 + 20 + 15, 'assists are more');
  assert.equal(xp([drink('pivo05', 30, { player_id: 'bor' })]), 5 + 3);
});

test('titles rise with the level and end with the boss', () => {
  assert.ok(TITLES.every(([level], i) => i === 0 || level > TITLES[i - 1][0]));
  assert.equal(new Set(TITLES.map(([, title]) => title)).size, TITLES.length);
  assert.deepEqual([1, 5, 6, 99, 100].map(title_of), ['Trezna duša', 'Mali šef', 'Mali šef', 'Polbog šanka', 'Pitje boss']);
});

test('levels are monotonic and end at 100', () => {
  for (let l = 1; l < 100; l++) assert.ok(xp_for_level(l + 1) > xp_for_level(l));
  assert.equal(level_of(0), 1);
  assert.equal(level_of(xp_for_level(100) - 1), 99);
  assert.equal(level_of(xp_for_level(100)), 100);
  assert.equal(level_of(1e9), 100);
});

test('personal lists merge into the room, identical drinks once', () => {
  const mine = { id: 'a', name: 'Dedkov  Šnopc', emoji: '🥃', category: 'kratko' as const, ml: 30, abv: 52 };
  const merged = merge_types([
    { ...mine, owner_id: 'ana' },
    { ...mine, id: 'b', name: 'dedkov snopc', owner_id: 'bor' },
    { ...mine, id: 'c', abv: 45, owner_id: 'cene' },
    { ...mine, id: 'd', name: 'pivo', ml: 500, abv: 4.9, owner_id: 'ana' },
  ]);
  assert.equal(merged.length, DEFAULT_TYPES.length + 2);
  assert.deepEqual(merged.find((t) => t.id === 'a')!.owners, ['ana', 'bor']);
});

test('amounts: the usual one first, a personal amount is kept, soft drinks are not asked', () => {
  const sizes = (id: string) => sizes_of(DEFAULT_TYPES.find((t) => t.id === `d:${id}`)!).map((s) => s.ml);
  assert.deepEqual(sizes('pivo05'), [500, 330]);
  assert.deepEqual(sizes('cider'), [330, 500]);
  assert.deepEqual(sizes('spricer'), [200, 300, 500]);
  assert.deepEqual(sizes('voda'), [250]);
  const mine = { id: 'a', name: 'Dedkov šnops', emoji: '🥃', category: 'kratko' as const, ml: 40, abv: 52 };
  assert.deepEqual(sizes_of(mine).map((s) => s.ml), [40, 30, 60]);
  assert.deepEqual([500, 330, 250, 30].map(fmt_volume), ['0,5 l', '0,33 l', '2,5 dl', '3 cl']);
});

test('Wrapped counts New Year morning to the old year', () => {
  const input = { drinks: [drink('pivo05', 0), drink('pivo05', 7 * 60), drink('voda', 24 * 60)], rooms: { r: 'Silvestrovo' }, friends: [], scribes: [] };
  const w = build_wrapped(2026, input)!;
  assert.equal(w.count, 2);
  assert.equal(w.doom.date, '2026-12-31');
  assert.equal(build_wrapped(2027, input)!.count, 1);
  assert.equal(build_wrapped(2025, input), null);
});

test('Wrapped season', () => {
  assert.equal(wrapped_season(new Date(2026, 11, 29)), 2026);
  assert.equal(wrapped_season(new Date(2027, 0, 15)), 2026);
  assert.equal(wrapped_season(new Date(2026, 6, 1)), null);
});

test('Slovenian plurals', () => {
  assert.deepEqual([1, 2, 3, 5, 11, 101, 102].map((n) => plural(n, 'a', 'b', 'c', 'd')), ['a', 'b', 'c', 'd', 'd', 'a', 'b']);
});
