import test from 'node:test';
import assert from 'node:assert/strict';
import { clean_ratio, fmt_volume, glass_choices, GLASSES, is_glass, kind_of, learn, mixed_abv, plural, ratio_choices, RATIOS, units_of, type Drink } from '../src/lib/drinks.ts';
import { STARTER } from '../src/lib/starter.ts';
import { compute_xp, level_of, night_of, title_of, TITLES, xp_for_level, type Shift } from '../src/lib/xp.ts';
import { build_wrapped, wrapped_season } from '../src/lib/wrapped.ts';

const START = Date.parse('2026-12-31T20:00:00+01:00');
let next = 0;
const drink = (name: string, minutes: number, extra: Partial<Drink> = {}): Drink => {
  const d = STARTER.find((s) => s.name === name)!;
  return {
    id: `x${next++}`, room_id: 'r', player_id: 'ana', logged_by: 'ana', barman: null, photo: null, photo_by: null, ts: START + minutes * 60_000,
    name, emoji: d.emoji, ml: d.ml, abv: mixed_abv(d.abv, d.ratio), mix: d.ratio, ...extra,
  };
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
  assert.equal(compute_xp('ana', [drink('Pivo', 0)]).total, 20 + 19 + 15);
});

test('XP has no nightly limit, for alcohol or water', () => {
  const beers = Array.from({ length: 10 }, (_, i) => drink('Pivo', i * 10));
  assert.equal(compute_xp('ana', beers).total, 20 + 10 * 19 + 15);
  const waters = Array.from({ length: 10 }, (_, i) => drink('Voda', 200 + i));
  assert.equal(compute_xp('ana', [...beers, ...waters]).total, 20 + 10 * 19 + 15 + 10 * 10 + 15);
});

test('opening more rooms in one night gives the arrival XP once', () => {
  const beers = Array.from({ length: 10 }, (_, i) => drink('Pivo', i, { room_id: `r${i}` }));
  assert.equal(compute_xp('ana', beers).total, 20 + 10 * 19 + 15);
});

test('logging for a friend gives the friend the drink and the logger 3 XP', () => {
  const d = drink('Šnops', 0, { player_id: 'bor' });
  assert.equal(compute_xp('ana', [d]).total, 3);
  assert.equal(compute_xp('bor', [d]).total, 20 + 9 + 15);
});

test('the first level up takes three large beers', () => {
  const level = (n: number) => level_of(compute_xp('ana', Array.from({ length: n }, (_, i) => drink('Pivo', i))).total);
  assert.deepEqual([1, 2, 3].map(level), [1, 1, 2]);
});

test('a stronger ratio gives more alcohol', () => {
  assert.deepEqual(['1:2', '1:1', '2:1', '3:1'].map((r) => mixed_abv(12, r)), [4, 6, 8, 9]);
  assert.equal(mixed_abv(4.9, null), 4.9);
});

test('the starter menu uses only known glasses and ratios', () => {
  for (const d of STARTER) {
    assert.ok(GLASSES.includes(d.ml), d.name);
    assert.ok(d.mixer ? RATIOS.includes(d.ratio!) : d.ratio === null, d.name);
  }
});

test('kinds come from strength: wine with water is wine, spirits with cola are mixed', () => {
  const kind = (name: string) => kind_of(drink(name, 0));
  assert.deepEqual(['Pivo', 'Špricer', 'Belo vino', 'Limonce', 'Štok kola', 'Voda'].map(kind), ['pivo', 'vino', 'vino', 'kratko', 'mesano', 'brez']);
  assert.equal(kind_of({ abv: mixed_abv(38, '1:1'), mix: '1:1' }), 'mesano');
});

test('usual glass and ratio: the most common of the last five, so one exception changes nothing', () => {
  const beers = [500, 500, 500, 330].map((ml, i) => drink('Pivo', i, { ml }));
  assert.deepEqual(learn(beers).pivo, { count: 4, glasses: [500, 330], ratio: null });
  const later = [330, 330, 330].map((ml, i) => drink('Pivo', 10 + i, { ml }));
  assert.equal(learn([...beers, ...later]).pivo.glasses[0], 330);
  const spritzers = ['2:1', '2:1', '3:1'].map((mix, i) => drink('Špricer', i, { mix }));
  assert.equal(learn(spritzers).spricer.ratio, '2:1');
});

test('driver: assists for the alcohol of others while on duty, or XP for own alcohol, whichever is more', () => {
  const at = (minutes: number) => START + minutes * 60_000;
  const bor = { player_id: 'bor', logged_by: 'bor' };
  const others = [0, 30, 60, 90].map((m) => drink('Pivo', m, bor));
  others.push(drink('Voda', 40, bor), drink('Pivo', 40, { ...bor, room_id: 'other' }));
  const shift = { room_id: 'r', since: at(20), until: at(80) };
  const all_night = { ...shift, until: null };
  const xp = (drinks: Drink[], on: Shift = shift) => compute_xp('ana', drinks, [on]).total;
  assert.equal(xp(others), 2 * 5);
  assert.equal(xp(others, all_night), 3 * 5);
  assert.equal(xp([...others, drink('Pivo', 25 * 60, bor)], all_night), 3 * 5, 'the role ends with the night');
  assert.equal(xp([...others, drink('Voda', 50)]), 2 * 5 + 20 + 10 + 15);
  assert.equal(xp([...others, drink('Pivo', 100)]), 19 + 20 + 15, 'own alcohol is more');
  assert.equal(xp([...others, drink('Limonce', 100)]), 10 + 20 + 15, 'assists are more');
  assert.equal(xp([drink('Pivo', 30, { player_id: 'bor' })]), 5 + 3);
});

test('barman: 5 XP for every drink brought to somebody else, water too, and nothing for the own glass', () => {
  const bor = { player_id: 'bor', logged_by: 'bor', barman: 'ana' };
  const round = [drink('Pivo', 0, bor), drink('Voda', 1, bor), drink('Pivo', 2, { barman: 'ana' })];
  const xp = compute_xp('ana', round);
  assert.equal(xp.total, 2 * 5 + 20 + 19 + 15);
  assert.equal(xp.by_drink[round[1].id], 5, 'it shows in the XP of the party');
  assert.equal(compute_xp('bor', round).total, 20 + 19 + 15 + 10 + 15, 'the drinker loses nothing');
  assert.equal(compute_xp('ana', [drink('Pivo', 0, { ...bor, logged_by: 'ana' })]).total, 5 + 3, 'bringing and logging add up');
  const driving = { room_id: 'r', since: START - 1, until: null };
  const driven = compute_xp('ana', [drink('Pivo', 0, bor)], [driving]);
  assert.equal(driven.total, 5 + 5, 'a driver who brings the drink gets the assist too');
  assert.equal(driven.by_drink[Object.keys(driven.by_drink)[0]], 5 + 5);
});

test('photo: XP for whoever took it, once for a whole round', () => {
  const by_ana = { player_id: 'bor', logged_by: 'ana', photo: 'a.jpg', photo_by: 'ana' };
  const round = [drink('Pivo', 0, by_ana), drink('Pivo', 0, { ...by_ana, player_id: 'cene' })];
  assert.equal(compute_xp('ana', round).total, 5 + 2 * 3);
  assert.equal(compute_xp('bor', [round[0]]).total, 20 + 19 + 15, 'the drinker gets nothing for it');
  assert.equal(compute_xp('ana', [drink('Pivo', 0, { photo: 'b.jpg', photo_by: 'ana' })]).total, 20 + 19 + 15 + 5);
});

test('typed glasses and ratios', () => {
  assert.deepEqual([10, 400, 2000, 9, 2001, 33.3, NaN, '400', null].map(is_glass), [true, true, true, false, false, false, false, false, false]);
  assert.deepEqual(['2:5', '2:4', '20:1', '0:1', '21:1', '1:', 'x', null].map(clean_ratio), ['2:5', '1:2', '20:1', null, null, null, null, null]);
  assert.deepEqual([400, 275, 355, 45].map(fmt_volume), ['0,4 l', '2,75 dl', '0,355 l', '4,5 cl']);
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

test('choices are the neighbours of the usual one', () => {
  assert.deepEqual(glass_choices(200), [200, 100, 250, 300, 500]);
  assert.deepEqual(glass_choices(100), [100, 200, 250, 300, 500]);
  assert.deepEqual(glass_choices(500), [500, 330, 400, 1000]);
  assert.deepEqual(glass_choices(30), [30, 20, 50, 60]);
  assert.deepEqual(ratio_choices('1:1'), ['1:2', '1:1', '2:1', '3:1']);
  assert.deepEqual(ratio_choices('2:3'), ['1:2', '2:3', '1:1', '2:1'], 'a typed ratio finds its place');
  assert.deepEqual(glass_choices(450), [450, 400, 500, 1000]);
  assert.deepEqual(glass_choices(40), [40, 20, 30, 50, 60]);
  assert.deepEqual([500, 330, 250, 30].map(fmt_volume), ['0,5 l', '0,33 l', '2,5 dl', '3 cl']);
});

test('Wrapped counts New Year morning to the old year', () => {
  const input = { drinks: [drink('Pivo', 0), drink('Pivo', 7 * 60), drink('Voda', 24 * 60)], rooms: { r: 'Silvestrovo' }, friends: [], scribes: [] };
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
